"""Auto Fan feature manager for Versatile Thermostat over_climate thermostats.

This manager drives the ``fan_mode`` of the underlying climate from a set of
user-defined thresholds. For each ``fan_mode`` a ``number`` entity holds the
temperature gap above which that mode becomes a candidate; a ``select`` entity
holds the rest mode applied when the gap is below every active threshold; a
``switch`` entity enables or disables the whole feature. The manager reads
those entities and, at each cycle, applies the selected ``fan_mode`` to the
underlying climate.
"""

from __future__ import annotations

import re
from datetime import timedelta
from typing import Any, TYPE_CHECKING

from homeassistant.const import UnitOfTemperature
from homeassistant.core import HomeAssistant

from vtherm_api.log_collector import get_vtherm_logger, write_event_log

from .const import (
    ATTR_AUTO_FAN_SECTION,
    CONF_EXCLUSION_PATTERNS,
    CONF_TARGET_VTHERM,
    DEFAULT_EXCLUSION_PATTERNS,
    DEFAULT_HYSTERESIS_CELSIUS,
    DEFAULT_HYSTERESIS_FAHRENHEIT,
    DEFAULT_MIN_DELAY_MINUTES,
    DOMAIN,
    FEATURE_MANAGER_AUTO_FAN,
    PLATFORM_NUMBER,
    PLATFORM_SELECT,
    PLATFORM_SENSOR,
    PLATFORM_SWITCH,
)
from .registry import add_entities_registry, entity_bucket, managers
from .selection import (
    compile_exclusion_patterns,
    compute_default_rest_mode,
    compute_default_thresholds,
    filter_participants,
    is_coherence_guard,
    select_fan_mode,
)

if TYPE_CHECKING:
    from vtherm_api.interfaces import InterfaceThermostatRuntime

_LOGGER = get_vtherm_logger(__name__)


class AutoFanFeatureManager:
    """Feature manager implementing the threshold-based auto fan for a VTherm."""

    #: Recorder can only filter top-level keys, so all auto-fan attributes live
    #: under a single top-level section which is declared here.
    unrecorded_attributes = frozenset({ATTR_AUTO_FAN_SECTION})

    def __init__(self, thermostat: "InterfaceThermostatRuntime", hass: HomeAssistant):
        """Initialize the manager bound to a runtime thermostat."""
        self._vtherm = thermostat
        self._hass = hass
        self._name = thermostat.name

        # The last fan_mode we sent to the underlying (to avoid resending).
        self._last_sent_fan_mode: str | None = None
        # Runtime clock when the last fan_mode was actually sent. Never
        # persisted: a restart must be able to send its first change at once.
        self._last_change_at: Any = None
        # Latest evaluated values, exposed as custom attributes.
        self._last_current_temperature: float | None = None
        self._last_target_temperature: float | None = None
        self._last_dtemp: float | None = None
        self._selected_fan_mode: str | None = None
        # The mode the minimum delay is currently holding back, and the wait
        # still to run. Both ``None`` whenever nothing is being withheld.
        self._withheld_fan_mode: str | None = None
        self._withheld_remaining_seconds: int | None = None
        # fan_modes for which a threshold number has already been created.
        self._created_number_fan_modes: set[str] = set()
        self._rest_select_created = False
        self._switch_created = False
        self._sensor_created = False
        # The two settings numbers do not depend on the fan modes.
        self._hysteresis_created = False
        self._min_delay_created = False
        # Cached VTherm device the entities link to (never owned by the plugin).
        self._device_entry: Any = None

        # Exclusion patterns (raw + compiled), read from the config entry.
        self._exclusion_patterns_raw: list[str] = []
        self._exclusion_patterns: list[re.Pattern[str]] = []

        self._active_listener: list = []

    # ------------------------------------------------------------------
    # Lifecycle (InterfaceFeatureManager contract)
    # ------------------------------------------------------------------
    def post_init(self, entry_infos: Any) -> None:
        """Register the manager, create its entities and publish its section."""
        del entry_infos
        managers(self._hass)[self._vtherm.unique_id] = self
        _LOGGER.info(
            "%s - Auto fan plugin registered for VTherm %s",
            self,
            self._vtherm.unique_id,
        )
        self.ensure_entities()
        self._publish_section()

    async def start_listening(self, force: bool = False) -> None:
        """Create the entities once the underlying fan_modes are known."""
        del force
        self.stop_listening()
        self.ensure_entities()

    def stop_listening(self) -> bool | None:
        """Remove all active listeners."""
        while self._active_listener:
            self._active_listener.pop()()
        return None

    async def refresh_state(self) -> bool:
        """Reconcile entities then evaluate and apply the fan mode."""
        _LOGGER.debug("%s - refresh_state called", self)
        # The underlying may not have published its fan_modes at startup: retry
        # the entity creation here so the auto fan can self-heal.
        self.ensure_entities()
        return await self._evaluate()

    def restore_state(self, old_state: Any) -> None:
        """No-op: the entities restore their own state on startup."""
        del old_state

    def add_listener(self, func) -> None:
        """Add a callback to be removed on stop."""
        self._active_listener.append(func)

    def add_custom_attributes(self, extra_state_attributes: dict[str, Any]) -> None:
        """Expose the auto fan attributes under a dedicated top-level section."""
        extra_state_attributes[ATTR_AUTO_FAN_SECTION] = self._section()

    def _section(self) -> dict[str, Any]:
        """Build the ``auto_fan`` section read model.

        Every documented key is declared even before the first evaluation so a
        consumer can tell an unknown value from a missing key.
        """
        return {
            "enabled": self._enabled(),
            "current_temperature": self._last_current_temperature,
            "target_temperature": self._last_target_temperature,
            "current_gap": self._last_dtemp,
            "selected_fan_mode": self._selected_fan_mode,
            "sent_fan_mode": self._last_sent_fan_mode,
            "rest_mode": self._rest_mode(),
            "thresholds": self._current_thresholds(),
            "effective_hysteresis": self._hysteresis(),
            "effective_min_delay": self._min_delay(),
            # The mode the delay is currently holding back, and how long it is
            # still held: both ``None`` whenever nothing is being withheld.
            "withheld_fan_mode": self._withheld_fan_mode,
            "withheld_remaining_seconds": self._withheld_remaining_seconds,
        }

    def _publish_section(self) -> None:
        """Publish the section into the thermostat attributes.

        ``post_init`` runs while the thermostat is still being built: the
        manager is not registered in the thermostat manager list yet, so
        ``update_custom_attributes()`` would not reach it. It would also raise
        because some attributes it reads are only assigned after the external
        managers are loaded. Writing the section directly keeps the single
        top-level key reachable as soon as the manager exists.
        """
        attributes = getattr(self._vtherm, "_attr_extra_state_attributes", None)
        if not isinstance(attributes, dict):
            _LOGGER.debug("%s - No attribute dict to publish the section into", self)
            return
        attributes[ATTR_AUTO_FAN_SECTION] = self._section()

    # ------------------------------------------------------------------
    # Properties
    # ------------------------------------------------------------------
    @property
    def name(self) -> str:
        """Logical name of the manager."""
        return FEATURE_MANAGER_AUTO_FAN

    @property
    def hass(self) -> HomeAssistant:
        """Home Assistant instance."""
        return self._hass

    @property
    def vtherm(self) -> "InterfaceThermostatRuntime":
        """The runtime thermostat bound to this manager."""
        return self._vtherm

    @property
    def vtherm_unique_id(self) -> str:
        """The unique_id of the bound VTherm."""
        return self._vtherm.unique_id

    @property
    def vtherm_name(self) -> str:
        """The name of the bound VTherm."""
        return self._name

    @property
    def available_fan_modes(self) -> list[str]:
        """The fan modes currently exposed by the underlying climate."""
        return list(self._vtherm.underlying_fan_modes or [])

    @property
    def device_entry(self) -> Any:
        """Return the VTherm ``DeviceEntry`` the auto fan entities link to.

        The entities attach to the VTherm device via ``Entity.device_entry``
        without copying its identity, so Home Assistant keeps a single
        config-entry owner per device (Core 2026.8 device registry model).
        """
        if self._device_entry is not None:
            return self._device_entry

        self._device_entry = self._resolve_device_entry()
        return self._device_entry

    @property
    def is_fahrenheit(self) -> bool:
        """True when the HA environment uses Fahrenheit."""
        return self._temperature_unit == UnitOfTemperature.FAHRENHEIT

    @property
    def is_configured(self) -> bool:
        """True when the auto fan is enabled and has usable fan modes."""
        return self._enabled() and bool(self._vtherm.underlying_fan_modes)

    @property
    def is_detected(self) -> bool:
        """True when the auto fan currently drives a non-rest fan mode."""
        return (
            self._enabled()
            and self._last_sent_fan_mode is not None
            and self._last_sent_fan_mode != self._rest_mode()
        )

    # ------------------------------------------------------------------
    # Entity callbacks
    # ------------------------------------------------------------------
    async def on_config_changed(self) -> None:
        """Re-evaluate and apply the fan mode after a config entity changed."""
        await self._evaluate()
        self._vtherm.update_custom_attributes()
        self._vtherm.async_write_ha_state()

    # ------------------------------------------------------------------
    # Internal logic
    # ------------------------------------------------------------------
    @property
    def _temperature_unit(self) -> str:
        """Return the HA temperature unit."""
        return self._hass.config.units.temperature_unit

    def _read_exclusion_patterns_raw(self) -> list[str]:
        """Read the raw exclusion patterns from the plugin config entry.

        Falls back to the defaults when the config entry cannot be reached (for
        example during early startup or in unit tests).
        """
        config_entries = getattr(self._hass, "config_entries", None)
        if config_entries is not None:
            try:
                entries = config_entries.async_entries(DOMAIN)
            except Exception:  # pylint: disable=broad-except
                entries = []
            for entry in entries:
                if entry.data.get(CONF_TARGET_VTHERM) == self._vtherm.unique_id:
                    return list(
                        entry.data.get(
                            CONF_EXCLUSION_PATTERNS, DEFAULT_EXCLUSION_PATTERNS
                        )
                    )
        return list(DEFAULT_EXCLUSION_PATTERNS)

    def _refresh_exclusion_patterns(self) -> None:
        """Recompile the exclusion patterns when the raw list changed."""
        raw = self._read_exclusion_patterns_raw()
        if raw != self._exclusion_patterns_raw:
            self._exclusion_patterns_raw = raw
            self._exclusion_patterns = compile_exclusion_patterns(raw)

    def _bucket(self) -> dict[str, Any]:
        """Return the live entity bucket for this VTherm."""
        return entity_bucket(self._hass, self._vtherm.unique_id)

    def _current_thresholds(self) -> dict[str, float | None]:
        """Return one threshold entry per available fan mode.

        A fan mode whose number entity is missing, or has no value yet, is
        reported with an explicit ``None`` rather than being left out: a
        consumer must be able to tell an unknown threshold from an inactive one
        (the inactive threshold being the number ``0``).
        """
        numbers = self._bucket()["numbers"]
        fan_modes = self._vtherm.underlying_fan_modes or []
        thresholds: dict[str, float | None] = {}
        for fan_mode in fan_modes:
            entity = numbers.get(fan_mode)
            value = entity.native_value if entity is not None else None
            thresholds[fan_mode] = float(value) if value is not None else None
        return thresholds

    def _rest_mode(self) -> str | None:
        """Return the effective rest fan mode."""
        fan_modes = self._vtherm.underlying_fan_modes or []
        select = self._bucket()["select"]
        if select is not None and select.current_option in fan_modes:
            return select.current_option
        # The configured rest mode disappeared (or no select yet): fall back.
        return compute_default_rest_mode(fan_modes)

    def _enabled(self) -> bool:
        """Return True when the auto fan switch is on."""
        switch = self._bucket()["switch"]
        return bool(switch.is_on) if switch is not None else False

    def _hysteresis(self) -> float:
        """Return the hysteresis band in effect, in temperature units."""
        default = (
            DEFAULT_HYSTERESIS_FAHRENHEIT
            if self.is_fahrenheit
            else DEFAULT_HYSTERESIS_CELSIUS
        )
        entity = self._bucket().get("hysteresis")
        value = getattr(entity, "native_value", None)
        return float(value) if value is not None else float(default)

    def _min_delay(self) -> int:
        """Return the minimum delay between two changes, in minutes."""
        entity = self._bucket().get("min_delay")
        value = getattr(entity, "native_value", None)
        return int(value) if value is not None else int(DEFAULT_MIN_DELAY_MINUTES)

    def _current_temperature_for_gap(self) -> float | None:
        """Return the temperature the gap is computed from.

        The smoothed temperature is preferred because it damps the sensor
        noise that would otherwise make the selection oscillate; the raw
        temperature remains the fallback when the runtime does not publish one.
        """
        smoothed = getattr(self._vtherm, "ema_temperature", None)
        if smoothed is not None:
            return smoothed
        return self._vtherm.current_temperature

    def _delay_elapsed(self, now: Any) -> bool:
        """Return True when a new change is allowed at ``now``.

        The minimum delay is bypassed by the heating/cooling coherence guard,
        which is decided by the caller before the destination is known.
        """
        delay = self._min_delay()
        if delay <= 0 or self._last_change_at is None or now is None:
            return True
        return now - self._last_change_at >= timedelta(minutes=delay)

    def _remaining_wait(self, now: Any) -> int | None:
        """Return the seconds still to wait before a change is allowed.

        Read only by the section, so a withheld change can say how long it is
        held. ``None`` when the delay is disabled or the clock is unusable.
        """
        delay = self._min_delay()
        if delay <= 0 or self._last_change_at is None or now is None:
            return None
        remaining = timedelta(minutes=delay) - (now - self._last_change_at)
        return max(0, int(remaining.total_seconds()))

    async def _evaluate(self) -> bool:
        """Evaluate the selection and apply it to the underlying if needed."""
        fan_modes = self._vtherm.underlying_fan_modes or []
        if not fan_modes or not self._enabled():
            return False

        target = self._vtherm.regulated_target_temperature
        if target is None:
            target = self._vtherm.target_temperature
        current = self._current_temperature_for_gap()
        if target is None or current is None:
            return False

        dtemp = target - current
        self._last_current_temperature = current
        self._last_target_temperature = target
        thresholds = self._current_thresholds()
        rest_mode = self._rest_mode()
        hvac_mode = self._vtherm.vtherm_hvac_mode
        # Decided before the destination is known: the guard and a normal
        # release can both return the rest mode, so the reason cannot be read
        # back from the selected mode.
        guard = is_coherence_guard(dtemp, hvac_mode)

        selected = select_fan_mode(
            dtemp,
            thresholds,
            rest_mode,
            hvac_mode,
            active_fan_mode=self._last_sent_fan_mode,
            hysteresis=self._hysteresis(),
        )
        self._last_dtemp = dtemp
        self._selected_fan_mode = selected

        now = getattr(self._vtherm, "now", None)
        delay = self._min_delay()

        _LOGGER.debug(
            "%s - evaluate dtemp=%.2f current=%.2f thresholds=%s rest=%s "
            "hvac=%s hysteresis=%.2f min_delay=%d -> %s",
            self,
            dtemp,
            current,
            thresholds,
            rest_mode,
            hvac_mode,
            self._hysteresis(),
            delay,
            selected,
        )

        if selected is None:
            return False

        # Guard against a fan_mode that no longer exists on the underlying.
        if selected not in fan_modes:
            _LOGGER.warning(
                "%s - selected fan mode %s is not available anymore, falling "
                "back to a valid mode",
                self,
                selected,
            )
            if rest_mode in fan_modes:
                selected = rest_mode
            elif fan_modes:
                selected = fan_modes[0]
            else:
                return False

        if selected == self._last_sent_fan_mode:
            # The gap no longer asks for anything else: whatever the delay was
            # holding back is no longer pending.
            self._withheld_fan_mode = None
            self._withheld_remaining_seconds = None
            return False

        # A withheld change writes nothing at all: no event log, no sensor
        # update and no stored pending mode. Only the read model reports it, so
        # a mode that does not follow the gap can be explained.
        if not guard and not self._delay_elapsed(now):
            self._withheld_fan_mode = selected
            self._withheld_remaining_seconds = self._remaining_wait(now)
            _LOGGER.debug(
                "%s - fan mode change to '%s' withheld by the minimum delay, "
                "%ds still to wait",
                self,
                selected,
                self._withheld_remaining_seconds,
            )
            return False

        self._withheld_fan_mode = None
        self._withheld_remaining_seconds = None
        write_event_log(
            _LOGGER,
            self._vtherm,
            f"Auto fan: setting underlying fan mode to '{selected}' "
            f"because delta temp is {dtemp:.2f}",
        )
        await self._vtherm.async_set_underlying_fan_mode(selected)
        self._last_sent_fan_mode = selected
        self._last_change_at = now
        self._update_sensor(selected)
        return True

    def _update_sensor(self, fan_mode: str) -> None:
        """Push the sent fan_mode to the current-fan-mode sensor, if present."""
        sensor = self._bucket().get("sensor")
        if sensor is not None:
            sensor.update_fan_mode(fan_mode)

    def _resolve_device_entry(self) -> Any:
        """Resolve the VTherm ``DeviceEntry`` from the entity/device registries.

        Returns ``None`` until the VTherm device is registered; callers retry
        on the next cycle so the link self-heals.
        """
        from homeassistant.helpers import device_registry as dr
        from homeassistant.helpers import entity_registry as er

        try:
            ent_reg = er.async_get(self._hass)
            entry = ent_reg.async_get(self._vtherm.entity_id)
            if entry is None or entry.device_id is None:
                return None
            dev_reg = dr.async_get(self._hass)
            return dev_reg.async_get(entry.device_id)
        except (KeyError, AttributeError):
            return None

    def ensure_entities(self) -> None:
        """Create the auto fan entities as soon as they can be created.

        The switch and the current-fan-mode sensor do not depend on the fan
        modes and are created as soon as their platform callbacks are
        available. The hysteresis and minimum-delay numbers do not depend on
        the fan modes either, so they are created at the same time. The
        threshold numbers and the rest select are created once the underlying
        fan_modes are available. This is called at each cycle so the entities
        self-heal when the underlying publishes (or changes) its fan_modes
        later, and the threshold numbers are reconciled against the exclusion
        patterns.
        """
        self._refresh_exclusion_patterns()
        self._adopt_live_entities()

        registry = add_entities_registry(self._hass).get(self._vtherm.unique_id)
        if not registry:
            return

        switch_cb = registry.get(PLATFORM_SWITCH)
        if switch_cb is not None and not self._switch_created:
            self._create_switch(switch_cb)

        sensor_cb = registry.get(PLATFORM_SENSOR)
        if sensor_cb is not None and not self._sensor_created:
            self._create_sensor(sensor_cb)

        number_cb = registry.get(PLATFORM_NUMBER)
        if number_cb is not None:
            self._create_settings_numbers(number_cb)

        fan_modes = self._vtherm.underlying_fan_modes or []
        if not fan_modes:
            return

        if number_cb is not None:
            self._reconcile_threshold_numbers(fan_modes, number_cb)

        select_cb = registry.get(PLATFORM_SELECT)
        if select_cb is not None and not self._rest_select_created:
            self._create_rest_select(fan_modes, select_cb)

    def _adopt_live_entities(self) -> None:
        bucket = self._bucket()
        self._switch_created = self._switch_created or self._adopt(bucket.get("switch"))
        self._sensor_created = self._sensor_created or self._adopt(bucket.get("sensor"))
        self._rest_select_created = self._rest_select_created or self._adopt(
            bucket.get("select")
        )
        self._hysteresis_created = self._hysteresis_created or self._adopt(
            bucket.get("hysteresis")
        )
        self._min_delay_created = self._min_delay_created or self._adopt(
            bucket.get("min_delay")
        )
        for fan_mode, entity in bucket["numbers"].items():
            if fan_mode not in self._created_number_fan_modes and self._adopt(entity):
                self._created_number_fan_modes.add(fan_mode)

    def _adopt(self, entity) -> bool:
        if entity is None:
            return False
        entity.bind_manager(self)
        return True

    def _create_settings_numbers(self, add_entities) -> None:
        """Create the hysteresis and minimum-delay ``number`` entities.

        These two settings are per VTherm and independent of the fan modes, so
        they are created before the ``fan_modes`` guard and never depend on it.
        """
        from .number import (  # local import to avoid a cycle
            AutoFanHysteresisNumber,
            AutoFanMinDelayNumber,
        )

        new_entities = []
        if not self._hysteresis_created:
            new_entities.append(AutoFanHysteresisNumber(self, self._temperature_unit))
            self._hysteresis_created = True
        if not self._min_delay_created:
            new_entities.append(AutoFanMinDelayNumber(self))
            self._min_delay_created = True
        if new_entities:
            add_entities(new_entities)

    def _create_switch(self, add_entities) -> None:
        """Create the auto fan enable ``switch`` entity."""
        from .switch import AutoFanEnableSwitch  # local import to avoid a cycle

        add_entities([AutoFanEnableSwitch(self)])
        self._switch_created = True

    def _create_sensor(self, add_entities) -> None:
        """Create the current-fan-mode ``sensor`` entity."""
        from .sensor import AutoFanCurrentFanModeSensor  # local import (cycle)

        add_entities([AutoFanCurrentFanModeSensor(self)])
        self._sensor_created = True

    def _reconcile_threshold_numbers(self, fan_modes: list[str], add_entities) -> None:
        """Create numbers for participants and remove obsolete ones.

        A threshold ``number`` exists only for participant fan_modes (those not
        matched by an exclusion pattern) that are currently exposed by the
        underlying. Numbers whose fan_mode became excluded or disappeared are
        removed.
        """
        from .number import ThresholdNumber  # local import to avoid a cycle

        participants = filter_participants(fan_modes, self._exclusion_patterns)
        participant_set = set(participants)

        obsolete = self._created_number_fan_modes - participant_set
        for fan_mode in obsolete:
            self._remove_number(fan_mode)

        defaults = compute_default_thresholds(
            fan_modes, self._exclusion_patterns, self.is_fahrenheit
        )
        new_entities = []
        for fan_mode in participants:
            if fan_mode in self._created_number_fan_modes:
                continue
            new_entities.append(
                ThresholdNumber(
                    self,
                    fan_mode,
                    defaults.get(fan_mode, 0.0),
                    self._temperature_unit,
                )
            )
            self._created_number_fan_modes.add(fan_mode)

        if new_entities:
            add_entities(new_entities)

    def _remove_number(self, fan_mode: str) -> None:
        """Remove the threshold ``number`` entity of a fan_mode."""
        self._created_number_fan_modes.discard(fan_mode)
        entity = self._bucket()["numbers"].get(fan_mode)
        if entity is None:
            return
        create_task = getattr(self._hass, "async_create_task", None)
        if create_task is not None:
            create_task(self._async_remove_entity(entity))

    async def _async_remove_entity(self, entity) -> None:
        """Remove an entity from HA and from the entity registry."""
        from homeassistant.helpers import entity_registry as er

        entity_id = entity.entity_id
        await entity.async_remove(force_remove=True)
        ent_reg = er.async_get(self._hass)
        if entity_id and ent_reg.async_get(entity_id) is not None:
            ent_reg.async_remove(entity_id)

    def _create_rest_select(self, fan_modes: list[str], add_entities) -> None:
        """Create the rest-mode ``select`` entity."""
        from .select import RestModeSelect  # local import to avoid a cycle

        default_rest = compute_default_rest_mode(fan_modes)
        add_entities([RestModeSelect(self, default_rest)])
        self._rest_select_created = True

    def __str__(self) -> str:
        """Readable representation used in logs."""
        return f"AutoFanManager-{self._name}"
