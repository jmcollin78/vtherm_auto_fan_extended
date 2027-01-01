"""Unit tests for the AutoFan feature manager wiring and evaluation.

These tests exercise the manager against a lightweight fake runtime thermostat
and fake config entities, without spinning up a full Home Assistant instance.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from custom_components.vtherm_auto_fan_extended import manager as manager_module
from homeassistant.exceptions import HomeAssistantError, ServiceNotFound

from custom_components.vtherm_auto_fan_extended.const import (
    ATTR_AUTO_FAN_SECTION,
    CONF_FAN_MODE_SELECT_ENTITY,
    CONF_TARGET_VTHERM,
    CONF_UNDERLYING_ENTITY_IDS,
    DOMAIN,
)
from custom_components.vtherm_auto_fan_extended.manager import AutoFanFeatureManager
from custom_components.vtherm_auto_fan_extended.registry import (
    ManagerBoundEntity,
    entity_bucket,
    managers,
)
from custom_components.vtherm_auto_fan_extended.selection import select_fan_mode

EPOCH = datetime(2024, 1, 1, 12, 0, 0, tzinfo=timezone.utc)
"""Reference runtime clock: a counter-based timeline is all these tests need."""


class FakeUnits:
    """Minimal unit system stub."""

    def __init__(self, temperature_unit: str = "°C") -> None:
        """Store the temperature unit."""
        self.temperature_unit = temperature_unit


class FakeConfig:
    """Minimal hass.config stub."""

    def __init__(self, temperature_unit: str = "°C") -> None:
        """Store the unit system."""
        self.units = FakeUnits(temperature_unit)


class FakeServices:
    """Minimal hass.services stub recording the service calls it receives."""

    def __init__(self) -> None:
        """Start with no recorded call."""
        self.calls: list[tuple[str, str, dict]] = []
        self.raises: Exception | None = None

    async def async_call(self, domain, service, data, blocking=False) -> None:
        """Record a service call, or raise the configured error."""
        self.calls.append((domain, service, data))
        if self.raises is not None:
            raise self.raises


class FakeState:
    """Minimal state object for the select entities read by the manager."""

    def __init__(self, state: str, options: list[str] | None = None) -> None:
        """Store the state and its ``options`` attribute."""
        self.state = state
        self.attributes = {"options": options} if options is not None else {}


class FakeStates:
    """Minimal hass.states stub backed by a dict."""

    def __init__(self, states: dict | None = None) -> None:
        """Store the initial states."""
        self._states = dict(states or {})

    def get(self, entity_id: str):
        """Return the state of one entity, if known."""
        return self._states.get(entity_id)


class FakeEntry:
    """Minimal config entry stub."""

    def __init__(self, data: dict) -> None:
        """Store the entry data."""
        self.data = data


class FakeConfigEntries:
    """Minimal hass.config_entries stub listing entries."""

    def __init__(self, entries: list[FakeEntry]) -> None:
        """Store the entries."""
        self.entries = entries

    def async_entries(self, domain: str) -> list[FakeEntry]:
        """Return the entries, whatever the domain."""
        return self.entries


class FakeHass:
    """Minimal hass stub used for data storage, config, states and services."""

    def __init__(self, temperature_unit: str = "°C") -> None:
        """Initialize an empty data mapping, a config and empty registries."""
        self.data: dict = {}
        self.config = FakeConfig(temperature_unit)
        self.services = FakeServices()
        self.states = FakeStates()


class FakeNumber(ManagerBoundEntity):
    """Fake threshold number entity."""

    def __init__(self, native_value: float) -> None:
        """Store the threshold value."""
        self.native_value = native_value


class FakeSelect(ManagerBoundEntity):
    """Fake rest-mode select entity."""

    def __init__(self, current_option: str) -> None:
        """Store the current option."""
        self.current_option = current_option


class FakeSwitch(ManagerBoundEntity):
    """Fake enable switch entity."""

    def __init__(self, is_on: bool = True) -> None:
        """Store the on/off state."""
        self.is_on = is_on


class FakeSensor(ManagerBoundEntity):
    """Fake current-fan-mode sensor recording every pushed mode."""

    def __init__(self) -> None:
        """Start with no recorded mode."""
        self.updated: list[str] = []

    def update_fan_mode(self, fan_mode: str) -> None:
        """Record a pushed fan mode."""
        self.updated.append(fan_mode)


class FakeRuntime:
    """Fake InterfaceThermostatRuntime for the auto fan tests."""

    def __init__(
        self,
        hass: FakeHass,
        fan_modes: list[str],
        target: float | None = None,
        current: float | None = None,
        hvac_mode: str | None = "heat",
        now: datetime | None = None,
        ema_temperature: float | None = None,
    ) -> None:
        """Store the runtime values exposed to the manager."""
        self.hass = hass
        self.name = "fake"
        self.unique_id = "uid-1"
        self.entity_id = "climate.fake"
        self.underlying_fan_modes = fan_modes
        # Mirrors BaseThermostat.entry_infos: a plain dict holding the VTherm
        # entry data, where the underlying entities are listed.
        self.entry_infos: dict = {}
        self.regulated_target_temperature = target
        self.target_temperature = target
        self.current_temperature = current
        self.ema_temperature = ema_temperature
        self.vtherm_hvac_mode = hvac_mode
        self.now = now if now is not None else EPOCH
        self.sent_fan_modes: list[str] = []
        # Mirrors BaseThermostat._attr_extra_state_attributes, which the real
        # thermostat uses as the published attribute dict.
        self._attr_extra_state_attributes: dict = {}

    async def async_set_underlying_fan_mode(self, fan_mode: str) -> None:
        """Record the fan mode sent to the underlying."""
        self.sent_fan_modes.append(fan_mode)

    def update_custom_attributes(self) -> None:
        """Rebuild the attribute dict like the real thermostat does.

        The real thermostat replaces the whole dict and then lets every
        registered manager republish its own section.
        """
        self._attr_extra_state_attributes = {}
        for manager in managers(self.hass).values():
            publish = getattr(manager, "add_custom_attributes", None)
            if callable(publish):
                publish(self._attr_extra_state_attributes)

    def async_write_ha_state(self) -> None:
        """No-op stub."""


def _setup(
    fan_modes: list[str],
    thresholds: dict[str, float],
    rest_mode: str,
    target: float | None = None,
    current: float | None = None,
    hvac_mode: str = "heat",
    enabled: bool = True,
    hysteresis: float | None = None,
    min_delay: int | None = None,
    now: datetime | None = None,
    ema_temperature: float | None = None,
    sensor: FakeSensor | None = None,
    temperature_unit: str = "°C",
) -> tuple[AutoFanFeatureManager, FakeRuntime]:
    """Build a manager with a populated entity bucket."""
    hass = FakeHass(temperature_unit)
    runtime = FakeRuntime(
        hass,
        fan_modes,
        target,
        current,
        hvac_mode,
        now=now,
        ema_temperature=ema_temperature,
    )
    manager = AutoFanFeatureManager(runtime, hass)
    bucket = entity_bucket(hass, runtime.unique_id)
    bucket["numbers"] = {fm: FakeNumber(val) for fm, val in thresholds.items()}
    bucket["select"] = FakeSelect(rest_mode)
    bucket["switch"] = FakeSwitch(enabled)
    if hysteresis is not None:
        bucket["hysteresis"] = FakeNumber(hysteresis)
    if min_delay is not None:
        bucket["min_delay"] = FakeNumber(min_delay)
    if sensor is not None:
        bucket["sensor"] = sensor
    return manager, runtime


ON_OFF_MODES = ["on_low", "on_high", "auto_low", "auto_high", "off"]
ON_OFF_THRESHOLDS = {
    "on_low": 1.0,
    "on_high": 2.5,
    "auto_low": 0.0,
    "auto_high": 0.0,
    "off": 0.0,
}


@pytest.mark.parametrize(
    "target, current, expected",
    [
        (20.5, 20.0, "off"),
        (21.8, 20.0, "on_low"),
        (23.0, 20.0, "on_high"),
    ],
)
async def test_evaluate_spec_example(target, current, expected) -> None:
    """The concrete spec example is applied to the underlying."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=target, current=current
    )
    changed = await manager._evaluate()  # noqa: SLF001
    assert changed is True
    assert runtime.sent_fan_modes == [expected]


async def test_evaluate_not_resent_when_unchanged() -> None:
    """The fan mode is only sent when it differs from the last sent one."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    assert await manager._evaluate() is True  # noqa: SLF001
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == ["on_high"]


async def test_evaluate_disabled_switch_does_nothing() -> None:
    """When the switch is off the manager never drives the underlying."""
    manager, runtime = _setup(
        ON_OFF_MODES,
        ON_OFF_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        enabled=False,
    )
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == []


async def test_evaluate_off_hvac_applies_rest() -> None:
    """When HVAC is off the rest mode is applied."""
    manager, runtime = _setup(
        ON_OFF_MODES,
        ON_OFF_THRESHOLDS,
        "off",
        target=25.0,
        current=20.0,
        hvac_mode="off",
    )
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["off"]


async def test_evaluate_missing_temperature_returns_false() -> None:
    """Missing temperatures prevent any action."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=None, current=20.0
    )
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == []


async def test_evaluate_uses_vtherm_target_when_regulated_target_differs() -> None:
    """The fan gap uses the VTherm target, not the underlying target."""
    manager, runtime = _setup(
        ON_OFF_MODES,
        ON_OFF_THRESHOLDS,
        "off",
        target=21.5,
        current=20.5,
        ema_temperature=20.5,
    )
    runtime.regulated_target_temperature = 22.5

    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["on_low"]
    assert manager._last_target_temperature == 21.5  # noqa: SLF001
    assert manager._last_dtemp == 1.0  # noqa: SLF001


async def test_evaluate_missing_vtherm_target_ignores_regulated_target() -> None:
    """A regulated target must not substitute for a missing VTherm target."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=None, current=20.5
    )
    runtime.regulated_target_temperature = 22.5

    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == []


async def test_evaluate_rest_mode_disappeared_falls_back() -> None:
    """A rest mode that is not available anymore falls back to a valid mode."""
    manager, runtime = _setup(
        ON_OFF_MODES,
        ON_OFF_THRESHOLDS,
        "ghost",  # not part of the fan modes
        target=20.2,
        current=20.0,
    )
    # Gap 0.2 is below every threshold -> rest, but "ghost" is invalid so the
    # manager falls back to the computed default rest mode ("off").
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["off"]


def test_is_configured_and_detected() -> None:
    """The manager reports its configured/detected state from the entities."""
    manager, _ = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    assert manager.is_configured is True
    assert manager.is_detected is False


async def test_is_detected_true_when_driving() -> None:
    """is_detected becomes True once a non-rest mode is driven."""
    manager, _ = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    await manager._evaluate()  # noqa: SLF001
    assert manager.is_detected is True


def test_add_custom_attributes_section() -> None:
    """Custom attributes are exposed under the dedicated section."""
    manager, _ = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    attrs: dict = {}
    manager.add_custom_attributes(attrs)
    assert "auto_fan" in attrs
    section = attrs["auto_fan"]
    assert section["enabled"] is True
    assert section["rest_mode"] == "off"
    assert section["thresholds"] == ON_OFF_THRESHOLDS


def test_section_is_published_from_post_init() -> None:
    """The section exists as soon as the manager is created."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    assert runtime._attr_extra_state_attributes == {}  # noqa: SLF001

    manager.post_init({})

    assert ATTR_AUTO_FAN_SECTION in runtime._attr_extra_state_attributes  # noqa: SLF001


def test_section_is_published_before_any_evaluation() -> None:
    """The section is readable before the first evaluation ran."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    manager.post_init({})

    section = runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION]  # noqa: SLF001
    assert section["current_temperature"] is None
    assert section["target_temperature"] is None
    assert section["current_gap"] is None
    assert section["selected_fan_mode"] is None
    assert section["sent_fan_mode"] is None


def test_section_uses_a_single_top_level_key() -> None:
    """Publishing does not create a parallel representation of the values."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    manager.post_init({})
    manager.add_custom_attributes(runtime._attr_extra_state_attributes)  # noqa: SLF001

    assert list(runtime._attr_extra_state_attributes) == [ATTR_AUTO_FAN_SECTION]  # noqa: SLF001


def test_section_published_without_attribute_dict_is_a_noop() -> None:
    """A runtime without the attribute dict does not break the registration."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    del runtime._attr_extra_state_attributes  # noqa: SLF001

    manager.post_init({})

    assert managers(runtime.hass)[runtime.unique_id] is manager


#: Every key the dashboard may read from the section.
SECTION_KEYS = {
    "enabled",
    "current_temperature",
    "target_temperature",
    "current_gap",
    "selected_fan_mode",
    "sent_fan_mode",
    "rest_mode",
    "thresholds",
    "effective_hysteresis",
    "effective_min_delay",
    "fan_mode_source",
    "fan_mode_destination",
    "withheld_fan_mode",
    "withheld_remaining_seconds",
}


def _setup_without_entities(
    fan_modes: list[str],
) -> tuple[AutoFanFeatureManager, FakeRuntime]:
    """Build a manager whose entities have not been created yet."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, fan_modes, 23.0, 20.0, "heat")
    manager = AutoFanFeatureManager(runtime, hass)
    return manager, runtime


def test_section_declares_every_key_before_any_evaluation() -> None:
    """Every documented key exists before the first evaluation."""
    manager, runtime = _setup_without_entities(ON_OFF_MODES)

    manager.post_init({})

    section = runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION]  # noqa: SLF001
    assert set(section) == SECTION_KEYS


def test_missing_threshold_is_explicit_and_not_zero() -> None:
    """A threshold with no entity is unknown, not missing and not inactive."""
    manager, runtime = _setup_without_entities(ON_OFF_MODES)

    manager.post_init({})

    thresholds = runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION][  # noqa: SLF001
        "thresholds"
    ]
    assert set(thresholds) == set(ON_OFF_MODES)
    for fan_mode, threshold in thresholds.items():
        assert threshold is None, fan_mode
        assert threshold != 0, fan_mode


async def test_unknown_threshold_is_not_read_as_inactive() -> None:
    """An unknown threshold never activates its fan mode."""
    manager, runtime = _setup_without_entities(ON_OFF_MODES)
    bucket = entity_bucket(runtime.hass, runtime.unique_id)
    bucket["select"] = FakeSelect("off")
    bucket["switch"] = FakeSwitch()

    changed = await manager._evaluate()  # noqa: SLF001

    assert changed is True
    assert runtime.sent_fan_modes == ["off"]


async def test_zero_threshold_stays_inactive_not_unknown() -> None:
    """A threshold of 0 keeps meaning 'inactive', never 'unknown'."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )

    manager.post_init({})

    thresholds = runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION][  # noqa: SLF001
        "thresholds"
    ]
    assert thresholds == ON_OFF_THRESHOLDS
    assert thresholds["on_low"] == 1.0
    assert thresholds["auto_low"] == 0.0
    assert thresholds["auto_low"] is not None


async def test_on_config_changed_refreshes_the_published_section() -> None:
    """Both publish routes expose the same single section."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    manager.post_init({})
    assert runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION][  # noqa: SLF001
        "current_gap"
    ] is None

    await manager.on_config_changed()

    section = runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION]  # noqa: SLF001
    assert section["current_temperature"] == 20.0
    assert section["target_temperature"] == 23.0
    assert section["current_gap"] == 3.0
    assert section["selected_fan_mode"] == "on_high"
    assert section["sent_fan_mode"] == "on_high"
    assert section["thresholds"] == ON_OFF_THRESHOLDS


# --------------------------------------------------------------------------
# Group 3: smoothed gap, applied-mode anchor, minimum delay gate
# --------------------------------------------------------------------------

TWO_SPEED_MODES = ["low", "high", "off"]
"""Fan modes of the two-speed fixture: one threshold each plus a rest mode."""

TWO_SPEED_THRESHOLDS = {"low": 1.0, "high": 3.0}
"""Two thresholds far enough apart to exercise the hysteresis band."""


async def test_gap_follows_the_smoothed_temperature_when_published() -> None:
    """The smoothed temperature wins over the raw one for the gap."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        ema_temperature=21.5,
    )

    assert await manager._evaluate() is True  # noqa: SLF001
    # The raw temperature alone would have selected "high".
    assert runtime.sent_fan_modes == ["low"]

    manager.add_custom_attributes(runtime._attr_extra_state_attributes)  # noqa: SLF001
    section = runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION]  # noqa: SLF001
    assert section["current_temperature"] == 21.5
    assert section["current_gap"] == 1.5


async def test_gap_falls_back_to_the_raw_temperature() -> None:
    """Without a smoothed temperature the raw one is used for the gap."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        ema_temperature=None,
    )

    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]

    manager.add_custom_attributes(runtime._attr_extra_state_attributes)  # noqa: SLF001
    section = runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION]  # noqa: SLF001
    assert section["current_temperature"] == 20.0
    assert section["current_gap"] == 3.0


async def test_anchor_is_the_applied_mode_not_the_computed_one() -> None:
    """A withheld change must never become the hysteresis anchor."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        hysteresis=0.2,
        min_delay=1,
    )
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]

    # A release is computed but withheld: it must not become the anchor.
    runtime.regulated_target_temperature = 22.5
    runtime.target_temperature = 22.5
    runtime.now = EPOCH + timedelta(seconds=30)
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]
    assert manager._selected_fan_mode == "low"  # noqa: SLF001

    # Once allowed, the *applied* mode still owns its band: 2.85 is above
    # 3.0 - 0.2, so "high" is kept. Anchoring on the computed "low" would
    # have released here.
    runtime.regulated_target_temperature = 22.85
    runtime.target_temperature = 22.85
    runtime.now = EPOCH + timedelta(minutes=2)
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]


async def test_change_inside_the_delay_is_held_without_any_trace(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A withheld change sends nothing, logs nothing and stores nothing."""
    events: list[str] = []

    def recorder(*args: object) -> None:
        """Record the event log message."""
        events.append(str(args[-1]))

    monkeypatch.setattr(manager_module, "write_event_log", recorder)
    sensor = FakeSensor()
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=1,
        sensor=sensor,
    )

    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]
    assert sensor.updated == ["high"]
    assert len(events) == 1

    events.clear()
    runtime.regulated_target_temperature = 21.5
    runtime.target_temperature = 21.5
    runtime.now = EPOCH + timedelta(seconds=30)

    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]
    assert manager._last_sent_fan_mode == "high"  # noqa: SLF001
    assert manager._last_change_at == EPOCH  # noqa: SLF001
    assert events == []
    assert sensor.updated == ["high"]
    assert [name for name in vars(manager) if "pending" in name] == []

    # The same change goes through as soon as the delay has elapsed.
    runtime.now = EPOCH + timedelta(minutes=1)
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high", "low"]
    assert sensor.updated == ["high", "low"]
    assert len(events) == 1


async def test_zero_delay_makes_every_change_immediate() -> None:
    """A minimum delay of 0 reproduces the plain behaviour exactly."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=0,
    )

    assert await manager._evaluate() is True  # noqa: SLF001
    runtime.regulated_target_temperature = 21.5
    runtime.target_temperature = 21.5
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high", "low"]


async def test_a_reversal_during_the_wait_cancels_the_withheld_change() -> None:
    """A withheld change that is recomputed away is never sent."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=1,
    )
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]

    runtime.regulated_target_temperature = 21.5
    runtime.target_temperature = 21.5
    runtime.now = EPOCH + timedelta(seconds=30)
    assert await manager._evaluate() is False  # noqa: SLF001

    # Back to the applied mode before the delay elapses.
    runtime.regulated_target_temperature = 24.0
    runtime.target_temperature = 24.0
    runtime.now = EPOCH + timedelta(minutes=5)
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]


async def test_two_evaluations_in_one_cycle_share_the_clock() -> None:
    """Evaluating twice at the same instant accumulates nothing."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=1,
    )
    assert await manager._evaluate() is True  # noqa: SLF001
    assert manager._last_change_at == runtime.now  # noqa: SLF001

    runtime.regulated_target_temperature = 21.5
    runtime.target_temperature = 21.5

    assert await manager._evaluate() is False  # noqa: SLF001
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]
    assert manager._last_change_at == runtime.now  # noqa: SLF001


async def test_guard_bypasses_the_delay_for_the_same_rest_destination() -> None:
    """The coherence guard is decided before the destination is known."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=1,
    )
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]

    # Same rest-mode destination, reached by the guard: sent at once.
    runtime.vtherm_hvac_mode = "off"
    runtime.now = EPOCH + timedelta(seconds=30)
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high", "off"]


async def test_normal_release_to_the_rest_mode_is_held_by_the_delay() -> None:
    """The very same rest destination is withheld on a normal release."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=1,
    )
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]

    runtime.regulated_target_temperature = 20.5
    runtime.target_temperature = 20.5
    runtime.now = EPOCH + timedelta(seconds=30)
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]

    runtime.now = EPOCH + timedelta(minutes=1)
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high", "off"]


async def test_a_fresh_manager_sends_its_first_change_immediately() -> None:
    """The last change time is not persisted across a restart."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=60,
    )
    assert manager._last_change_at is None  # noqa: SLF001

    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]

    # The delay does apply from the second change on.
    runtime.regulated_target_temperature = 21.5
    runtime.target_temperature = 21.5
    assert await manager._evaluate() is False  # noqa: SLF001
    assert runtime.sent_fan_modes == ["high"]


async def test_effective_hysteresis_and_delay_defaults() -> None:
    """Both values default by temperature unit and honour an explicit 0."""
    manager, _ = _setup(
        TWO_SPEED_MODES, TWO_SPEED_THRESHOLDS, "off", target=23.0, current=20.0
    )
    assert manager._hysteresis() == 0.2  # noqa: SLF001
    assert manager._min_delay() == 1  # noqa: SLF001

    manager_f, _ = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=77.0,
        current=68.0,
        temperature_unit="°F",
    )
    assert manager_f._hysteresis() == 0.4  # noqa: SLF001

    manager_set, _ = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        hysteresis=1.5,
        min_delay=7,
    )
    assert manager_set._hysteresis() == 1.5  # noqa: SLF001
    assert manager_set._min_delay() == 7  # noqa: SLF001

    manager_zero, _ = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        hysteresis=0.0,
        min_delay=0,
    )
    assert manager_zero._hysteresis() == 0.0  # noqa: SLF001
    assert manager_zero._min_delay() == 0  # noqa: SLF001


# ---------------------------------------------------------------------------
# Group 6: the published section reports the three diagnostics and the
# withheld change.
# ---------------------------------------------------------------------------

#: Keys the section uses to report a change the delay is holding back.
WITHHELD_KEYS = {"withheld_fan_mode", "withheld_remaining_seconds"}


def _section_of(runtime: FakeRuntime) -> dict:
    """Return the published auto fan section."""
    return runtime._attr_extra_state_attributes[ATTR_AUTO_FAN_SECTION]  # noqa: SLF001


def test_section_reports_the_effective_settings() -> None:
    """The section reports the hysteresis and the delay actually in use."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        hysteresis=1.5,
        min_delay=7,
    )

    manager.post_init({})
    section = _section_of(runtime)

    assert section["effective_hysteresis"] == 1.5
    assert section["effective_min_delay"] == 7


def test_section_reports_the_defaults_before_any_evaluation() -> None:
    """The two settings are reported even with no entity and no evaluation."""
    manager, runtime = _setup_without_entities(ON_OFF_MODES)

    manager.post_init({})
    section = _section_of(runtime)

    assert section["effective_hysteresis"] == 0.2
    assert section["effective_min_delay"] == 1
    assert WITHHELD_KEYS.isdisjoint(
        key for key, value in section.items() if value is not None
    )


async def test_section_reports_the_smoothed_temperature_when_used() -> None:
    """The reported temperature is the one the gap was computed from."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        ema_temperature=22.5,
    )

    manager.post_init({})
    assert await manager._evaluate() is True  # noqa: SLF001

    runtime.update_custom_attributes()
    section = _section_of(runtime)

    assert section["current_temperature"] == 22.5
    assert section["current_gap"] == pytest.approx(1.5)


async def test_section_reports_the_raw_temperature_without_a_smoothed_one() -> None:
    """With no smoothed temperature the raw one is reported."""
    manager, runtime = _setup(
        TWO_SPEED_MODES, TWO_SPEED_THRESHOLDS, "off", target=24.0, current=20.0
    )

    manager.post_init({})
    assert await manager._evaluate() is True  # noqa: SLF001

    runtime.update_custom_attributes()
    section = _section_of(runtime)

    assert section["current_temperature"] == 20.0
    assert section["current_gap"] == pytest.approx(4.0)


def test_no_evaluation_reports_no_withheld_change() -> None:
    """Before any evaluation nothing is being withheld."""
    manager, runtime = _setup_without_entities(ON_OFF_MODES)

    manager.post_init({})
    section = _section_of(runtime)

    assert section["withheld_fan_mode"] is None
    assert section["withheld_remaining_seconds"] is None


async def test_a_withheld_change_reports_both_values() -> None:
    """A held change names its fan_mode and the wait still to run."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=1,
    )
    manager.post_init({})

    assert await manager._evaluate() is True  # noqa: SLF001
    runtime.update_custom_attributes()
    assert _section_of(runtime)["withheld_fan_mode"] is None

    runtime.regulated_target_temperature = 21.5
    runtime.target_temperature = 21.5
    runtime.now = EPOCH + timedelta(seconds=30)
    assert await manager._evaluate() is False  # noqa: SLF001

    runtime.update_custom_attributes()
    section = _section_of(runtime)

    # The applied mode is untouched and the computed one is reported as held.
    assert section["sent_fan_mode"] == "high"
    assert section["selected_fan_mode"] == "low"
    assert section["withheld_fan_mode"] == "low"
    assert section["withheld_remaining_seconds"] == 30


async def test_an_applied_change_reports_no_withheld_change() -> None:
    """Once the change goes through nothing is reported as withheld."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=1,
    )
    manager.post_init({})

    assert await manager._evaluate() is True  # noqa: SLF001
    runtime.regulated_target_temperature = 21.5
    runtime.target_temperature = 21.5
    runtime.now = EPOCH + timedelta(seconds=30)
    assert await manager._evaluate() is False  # noqa: SLF001

    # The delay has elapsed: the same change is applied and cleared.
    runtime.now = EPOCH + timedelta(minutes=2)
    assert await manager._evaluate() is True  # noqa: SLF001

    runtime.update_custom_attributes()
    section = _section_of(runtime)

    assert section["sent_fan_mode"] == "low"
    assert section["withheld_fan_mode"] is None
    assert section["withheld_remaining_seconds"] is None


async def test_a_change_cancelled_by_a_reversal_leaves_nothing_withheld() -> None:
    """A withheld change is not reported once the gap no longer asks for it."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=24.0,
        current=20.0,
        min_delay=1,
    )
    manager.post_init({})

    assert await manager._evaluate() is True  # noqa: SLF001
    runtime.regulated_target_temperature = 21.5
    runtime.target_temperature = 21.5
    runtime.now = EPOCH + timedelta(seconds=30)
    assert await manager._evaluate() is False  # noqa: SLF001
    runtime.update_custom_attributes()
    assert _section_of(runtime)["withheld_fan_mode"] == "low"

    # The gap goes back to asking for the mode already applied.
    runtime.regulated_target_temperature = 24.0
    runtime.target_temperature = 24.0
    assert await manager._evaluate() is False  # noqa: SLF001

    runtime.update_custom_attributes()
    section = _section_of(runtime)

    assert section["withheld_fan_mode"] is None
    assert section["withheld_remaining_seconds"] is None


async def test_the_withheld_debug_entry_names_the_remaining_wait(caplog) -> None:
    """A held change is traceable: mode and remaining wait both appear."""
    manager, runtime = _setup_without_entities(TWO_SPEED_MODES)
    bucket = entity_bucket(runtime.hass, runtime.unique_id)
    bucket["numbers"] = {
        fm: FakeNumber(val) for fm, val in TWO_SPEED_THRESHOLDS.items()
    }
    bucket["select"] = FakeSelect("off")
    bucket["switch"] = FakeSwitch(True)
    bucket["min_delay"] = FakeNumber(1)
    runtime.regulated_target_temperature = 24.0
    runtime.target_temperature = 24.0
    runtime.current_temperature = 20.0

    with caplog.at_level("DEBUG", logger=manager_module.__name__):
        assert await manager._evaluate() is True  # noqa: SLF001
        runtime.regulated_target_temperature = 21.5
        runtime.target_temperature = 21.5
        runtime.now = EPOCH + timedelta(seconds=30)
        assert await manager._evaluate() is False  # noqa: SLF001

    held = [r.getMessage() for r in caplog.records if "withheld" in r.getMessage()]
    assert len(held) == 1
    assert "'low'" in held[0]
    assert "30s still to wait" in held[0]


# ---------------------------------------------------------------------------
# Group 8: both dampers neutralised must reproduce the previous behaviour.
# ---------------------------------------------------------------------------

#: Gaps walked by the equivalence test. The 2.95 step is the one a non-zero
#: hysteresis would damp: with a 0.2 band the applied "high" (threshold 3.0)
#: is kept down to 2.8, so a hysteresis of 0 has to release it.
NEUTRAL_GAPS = [3.5, 3.2, 2.9, 1.05, 0.9, -0.5, 0.5, 1.0, 3.4, 2.95, 0.0, -2.0, 0.95, 1.0, 3.0]
"""Gap sequence covering rises, falls, rest returns and guard crossings."""


def _baseline_sequence(gaps: list[float]) -> list[str]:
    """Return the sent modes the pre-change selection would produce.

    ``select_fan_mode`` called without ``active_fan_mode`` and ``hysteresis``
    is exactly the previous rule, and the previous manager sent a mode only
    when it differed from the last one sent.
    """
    sent: list[str] = []
    for dtemp in gaps:
        mode = select_fan_mode(dtemp, TWO_SPEED_THRESHOLDS, "off", "heat")
        if mode is not None and mode != (sent[-1] if sent else None):
            sent.append(mode)
    return sent


async def test_zero_settings_reproduce_the_previous_sequence() -> None:
    """With both dampers at 0 the sent modes are the ones of the old rule."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        hysteresis=0.0,
        min_delay=0,
    )

    for index, dtemp in enumerate(NEUTRAL_GAPS):
        runtime.regulated_target_temperature = 23.0 + dtemp
        runtime.target_temperature = 23.0 + dtemp
        runtime.current_temperature = 23.0
        runtime.now = EPOCH + timedelta(seconds=5 * index)
        await manager._evaluate()  # noqa: SLF001

    expected = _baseline_sequence(NEUTRAL_GAPS)
    assert runtime.sent_fan_modes == expected
    # The sequence has to contain a fall, otherwise it would prove nothing.
    assert "high" in expected
    assert expected.index("high") < len(expected) - 1


async def test_a_non_zero_hysteresis_does_change_that_sequence() -> None:
    """The equivalence test above is not vacuous: a band keeps the mode."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        hysteresis=0.2,
        min_delay=0,
    )

    for index, dtemp in enumerate(NEUTRAL_GAPS):
        runtime.regulated_target_temperature = 23.0 + dtemp
        runtime.target_temperature = 23.0 + dtemp
        runtime.current_temperature = 23.0
        runtime.now = EPOCH + timedelta(seconds=5 * index)
        await manager._evaluate()  # noqa: SLF001

    assert runtime.sent_fan_modes != _baseline_sequence(NEUTRAL_GAPS)


async def test_a_non_zero_delay_does_change_that_sequence() -> None:
    """The delay is neutralised too: any value above 0 would hold a change."""
    manager, runtime = _setup(
        TWO_SPEED_MODES,
        TWO_SPEED_THRESHOLDS,
        "off",
        target=23.0,
        current=20.0,
        hysteresis=0.0,
        min_delay=1,
    )

    for index, dtemp in enumerate(NEUTRAL_GAPS):
        runtime.regulated_target_temperature = 23.0 + dtemp
        runtime.target_temperature = 23.0 + dtemp
        runtime.current_temperature = 23.0
        runtime.now = EPOCH + timedelta(seconds=5 * index)
        await manager._evaluate()  # noqa: SLF001

    # Five seconds apart is far inside a one minute delay, so almost every
    # change is held and the sequence collapses.
    assert runtime.sent_fan_modes != _baseline_sequence(NEUTRAL_GAPS)


# ---------------------------------------------------------------------------
# Declared fan-mode select entity (task group 3)
# ---------------------------------------------------------------------------

SELECT_ENTITY = "select.fake_fan_modes"
INPUT_SELECT_ENTITY = "input_select.fake_fan_modes"
CLIMATE_ENTITY = "climate.underlying"


def _declare_select(
    runtime: FakeRuntime,
    entity_id: str = SELECT_ENTITY,
    state: str = "low",
    options: list[str] | None = None,
    underlying: list[str] | None = None,
    climate_entity_id: str = CLIMATE_ENTITY,
) -> None:
    """Declare a fan-mode select entity on the runtime's hass and entry."""
    runtime.hass.config_entries = FakeConfigEntries(
        [FakeEntry({CONF_TARGET_VTHERM: runtime.unique_id,
                    CONF_FAN_MODE_SELECT_ENTITY: entity_id})]
    )
    runtime.hass.states = FakeStates(
        {entity_id: FakeState(state, options if options is not None else ON_OFF_MODES)}
    )
    runtime.entry_infos = {
        CONF_UNDERLYING_ENTITY_IDS: [climate_entity_id]
        if underlying is None
        else underlying
    }


def test_underlying_climate_entity_id_picks_the_climate() -> None:
    """The climate entry of the underlying list wins over the others."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    runtime.entry_infos = {CONF_UNDERLYING_ENTITY_IDS: ["switch.s", CLIMATE_ENTITY]}

    assert manager._underlying_climate_entity_id() == CLIMATE_ENTITY  # noqa: SLF001


def test_underlying_climate_entity_id_falls_back_to_the_thermostat() -> None:
    """Without a climate entry the thermostat's own entity id is used."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )

    # No entry_infos key at all.
    runtime.entry_infos = {}
    assert manager._underlying_climate_entity_id() == runtime.entity_id  # noqa: SLF001

    # Only non-climate underlyings.
    runtime.entry_infos = {CONF_UNDERLYING_ENTITY_IDS: ["switch.s"]}
    assert manager._underlying_climate_entity_id() == runtime.entity_id  # noqa: SLF001


def test_fan_mode_source_degrades_without_a_reachable_entry() -> None:
    """An unreachable config entry resolves nothing and raises nothing."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )

    manager.post_init({})

    assert manager._fan_mode_select_entity_id is None  # noqa: SLF001
    assert manager._fan_mode_select_entity() is None  # noqa: SLF001
    assert manager._fan_mode_options() == ON_OFF_MODES  # noqa: SLF001
    assert manager._fan_mode_destination() == runtime.entity_id  # noqa: SLF001


def test_fan_mode_source_degrades_to_the_climate_when_select_unavailable() -> None:
    """An unavailable select entity hands the list back to the climate."""
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )
    _declare_select(runtime, state="unavailable")

    manager.ensure_entities()

    assert manager._fan_mode_options() == ON_OFF_MODES  # noqa: SLF001
    assert manager._fan_mode_destination() == CLIMATE_ENTITY  # noqa: SLF001
    # The declared entity is still remembered, so the write branch can tell
    # that the select is configured even while it is not in use.
    assert manager._fan_mode_select_entity() == SELECT_ENTITY  # noqa: SLF001


def test_fan_mode_select_entity_supplies_the_list_without_climate_modes() -> None:
    """A declared, usable select makes a mode-less climate configurable."""
    manager, runtime = _setup([], {}, "off", target=23.0, current=20.0)
    _declare_select(runtime, state="low")

    manager.ensure_entities()

    assert manager._fan_mode_options() == ON_OFF_MODES  # noqa: SLF001
    assert manager._fan_mode_destination() == SELECT_ENTITY  # noqa: SLF001
    # Task 3.7: the widest ``is_configured`` follows from the resolved list.
    assert manager.is_configured is True


@pytest.mark.parametrize(
    ("entity_id", "domain"),
    [
        (SELECT_ENTITY, "select"),
        (INPUT_SELECT_ENTITY, "input_select"),
    ],
    ids=["select", "input_select"],
)
async def test_evaluate_writes_to_the_declared_select(
    entity_id: str, domain: str
) -> None:
    """The selected mode is applied with ``select_option`` on its own domain."""
    manager, runtime = _setup([], ON_OFF_THRESHOLDS, "off",
                              target=23.0, current=20.0)
    _declare_select(runtime, entity_id=entity_id, state="low")
    manager.ensure_entities()

    changed = await manager._evaluate()  # noqa: SLF001

    assert changed is True
    assert runtime.sent_fan_modes == []
    assert runtime.hass.services.calls == [
        (
            domain,
            "select_option",
            {"entity_id": entity_id, "option": "on_high"},
        )
    ]


def _translation_backed_service_not_found() -> ServiceNotFound:
    """Return a ``ServiceNotFound`` whose ``str()`` works without a hass.

    ``ServiceNotFound`` is built from a translation key, so ``__str__`` would
    reach for Home Assistant's translation helper and needs a live instance.
    Setting ``_message`` short-circuits that, keeping the real exception type
    (the ``except`` arm under test) without the logging side effect.
    """
    error = ServiceNotFound("select", "select_option")
    error._message = "Service select.select_option not found"  # noqa: SLF001
    return error


@pytest.mark.parametrize("error", [_translation_backed_service_not_found(),
                                   HomeAssistantError("boom")])
async def test_evaluate_survives_a_failing_select_call(
    error, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A failing select call is logged, not recorded and does not raise."""
    events: list[str] = []

    def recorder(*args: object) -> None:
        """Record the event log message."""
        events.append(str(args[-1]))

    monkeypatch.setattr(manager_module, "write_event_log", recorder)
    manager, runtime = _setup([], ON_OFF_THRESHOLDS, "off",
                              target=23.0, current=20.0)
    _declare_select(runtime, state="low")
    manager.ensure_entities()
    runtime.hass.services.raises = error

    changed = await manager._evaluate()  # noqa: SLF001

    assert changed is False
    assert manager._last_sent_fan_mode is None  # noqa: SLF001
    assert manager._last_sent_pair is None  # noqa: SLF001
    # The attempt is stamped so the minimum-delay gate bounds the retry rate.
    assert manager._last_change_at is not None  # noqa: SLF001
    # A refused command is not reported as an applied one.
    assert events == []


async def test_evaluate_skips_an_unchanged_pair() -> None:
    """An unchanged (mode, destination) pair is not written twice."""
    manager, runtime = _setup([], ON_OFF_THRESHOLDS, "off",
                              target=23.0, current=20.0)
    _declare_select(runtime, state="low")
    manager.ensure_entities()

    assert await manager._evaluate() is True  # noqa: SLF001
    assert await manager._evaluate() is False  # noqa: SLF001
    assert len(runtime.hass.services.calls) == 1


async def test_a_source_switch_rewrites_the_same_mode() -> None:
    """The pair, not the mode alone, decides whether a write is due."""
    manager, runtime = _setup(ON_OFF_MODES, ON_OFF_THRESHOLDS, "off",
                              target=23.0, current=20.0, min_delay=0)
    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.sent_fan_modes == ["on_high"]

    # The select now supplies the very same mode list: the mode string does
    # not change but the destination does.
    _declare_select(runtime, state="on_high")
    manager.ensure_entities()

    assert await manager._evaluate() is True  # noqa: SLF001
    assert runtime.hass.services.calls == [
        (
            "select",
            "select_option",
            {"entity_id": SELECT_ENTITY, "option": "on_high"},
        )
    ]


def test_section_declares_the_source_and_destination_before_resolution() -> None:
    """Both keys are present before the first resolution.

    Only the source is unknown at that point; the destination already names
    the thermostat, the entity the mode would be written to by default.
    """
    manager, runtime = _setup(
        ON_OFF_MODES, ON_OFF_THRESHOLDS, "off", target=23.0, current=20.0
    )

    section = manager._section()  # noqa: SLF001

    assert section["fan_mode_source"] is None
    assert section["fan_mode_destination"] == runtime.entity_id


def test_section_reports_the_resolved_source_and_destination() -> None:
    """After a resolution the section names the entity that supplied the list."""
    manager, runtime = _setup([], {}, "off", target=23.0, current=20.0)
    _declare_select(runtime, state="low")

    manager.ensure_entities()

    section = manager._section()  # noqa: SLF001
    assert section["fan_mode_source"] == SELECT_ENTITY
    assert section["fan_mode_destination"] == SELECT_ENTITY
