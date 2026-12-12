"""Shared validation, storage and read model for the auto fan configuration.

The native config flow and the dashboard WebSocket API write the same settings.
The rules live here so both writers refuse exactly the same input: a list of
patterns rejected in the Home Assistant form is rejected by the configuration
card too, with the same field and the same code.

The read model lives here for the same reason: the card and the native
configuration must report the same values. Nothing is invented. A threshold
whose entity does not exist is left out of the answer rather than reported as
``0``, and an unreadable setting stays ``None`` rather than becoming a default
nobody configured.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfTemperature

from .const import (
    CONF_EXCLUSION_PATTERNS,
    CONF_FAN_MODE_SELECT_ENTITY,
    CONF_TARGET_VTHERM,
    DEFAULT_AUTO_FAN_ENABLED,
    DEFAULT_EXCLUSION_PATTERNS,
    DEFAULT_HYSTERESIS_CELSIUS,
    DEFAULT_HYSTERESIS_FAHRENHEIT,
    DEFAULT_MIN_DELAY_MINUTES,
    DOMAIN,
    ERR_INVALID_REGEX,
    ERR_INVALID_TYPE,
    ERR_LAST_CONFIG_ENTRY,
    ERR_OUT_OF_RANGE,
    ERR_UNKNOWN_FIELD,
    FIELD_ENABLED,
    FIELD_EXCLUSION_PATTERNS,
    FIELD_FAN_MODE_SELECT_ENTITY,
    FIELD_HYSTERESIS,
    FIELD_MIN_DELAY,
    FIELD_REST_MODE,
    FIELD_THRESHOLD_PREFIX,
    FAN_MODE_SOURCE_DOMAINS,
    HYSTERESIS_MAX_CELSIUS,
    HYSTERESIS_MAX_FAHRENHEIT,
    HYSTERESIS_MIN,
    MIN_DELAY_MAX,
    MIN_DELAY_MIN,
    SCOPE_DEDICATED,
    SCOPE_GLOBAL,
    THRESHOLD_MAX,
    THRESHOLD_MIN,
)
from .registry import entity_bucket, get_manager
from .selection import (
    compile_exclusion_patterns,
    compute_default_rest_mode,
    filter_participants,
)

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant


def invalid_patterns(patterns: list[str]) -> list[str]:
    """Return the exclusion patterns that do not compile as regular expressions."""
    invalid: list[str] = []
    for pattern in patterns:
        try:
            re.compile(pattern)
        except (re.error, TypeError):
            invalid.append(pattern)
    return invalid


def validate_patterns(patterns: list[str]) -> dict[str, str]:
    """Return the per-field errors for an exclusion pattern list."""
    if invalid_patterns(patterns):
        return {CONF_EXCLUSION_PATTERNS: ERR_INVALID_REGEX}
    return {}


# ---------------------------------------------------------------------------
# Read model
# ---------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class EffectiveConfig:
    """The configuration in effect for one VTherm.

    ``values`` is keyed by the field keys the card edits, so a field and its
    value always travel together. ``fan_modes`` holds the rest-mode choices,
    which the card must not invent either. ``is_fahrenheit`` names the runtime
    temperature unit, which the hysteresis bounds follow. ``scope`` tells
    whether a dedicated config entry owns the settings or the thermostat runs
    on the central defaults, and ``can_revert`` tells whether removing the
    dedicated entry would leave the integration loaded.
    """

    thermostat: str
    entry_id: str | None
    values: dict[str, Any]
    fan_modes: tuple[str, ...]
    is_fahrenheit: bool = False
    scope: str = SCOPE_GLOBAL
    can_revert: bool = False


class ConfigStoreError(Exception):
    """A refused operation, carrying a stable code the frontend translates."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True, slots=True)
class SaveOutcome:
    """What one save left behind.

    ``effective`` is the configuration as it can now be read. ``not_applied``
    names the fields of the batch that had no entity to receive them: their
    value is valid, so they are not refused, but nothing holds them, and a save
    that reports a success for them would tell the user a setting was stored
    while the control that carries it is missing.
    """

    effective: EffectiveConfig
    not_applied: tuple[str, ...] = ()


def _config_entries(hass: Any) -> list[Any]:
    """Return the plugin config entries, or an empty list when unreadable."""
    config_entries = getattr(hass, "config_entries", None)
    if config_entries is None:
        return []
    try:
        return list(config_entries.async_entries(DOMAIN))
    except Exception:  # pylint: disable=broad-except
        return []


def target_entry(hass: Any, vtherm_uid: str) -> Any | None:
    """Return the config entry that owns the settings of a VTherm."""
    if not vtherm_uid:
        return None
    for entry in _config_entries(hass):
        if entry.data.get(CONF_TARGET_VTHERM) == vtherm_uid:
            return entry
    return None


def sole_target(hass: Any) -> str | None:
    """Return the only configured target unique_id, when there is exactly one.

    The card always names its thermostat. A caller that omits it is answered
    only when there is no ambiguity about which configuration is meant.
    """
    targets = {
        entry.data.get(CONF_TARGET_VTHERM)
        for entry in _config_entries(hass)
        if entry.data.get(CONF_TARGET_VTHERM)
    }
    if len(targets) == 1:
        return targets.pop()
    return None


def available_fan_modes(hass: Any, vtherm_uid: str) -> list[str]:
    """Return the fan modes the rest mode may be chosen from.

    The live manager knows the underlying fan modes. Without it the threshold
    entities are the only evidence, and an empty answer is better than a
    guessed list: the card then offers no choice instead of a wrong one.
    """
    manager = get_manager(hass, vtherm_uid)
    if manager is not None:
        return list(manager.available_fan_modes)
    return list(entity_bucket(hass, vtherm_uid)["numbers"])


def _stored_patterns(entry: Any) -> list[str]:
    """Return the exclusion patterns stored on the entry."""
    if entry is None:
        return list(DEFAULT_EXCLUSION_PATTERNS)
    return list(entry.data.get(CONF_EXCLUSION_PATTERNS, DEFAULT_EXCLUSION_PATTERNS))


def _stored_select_entity(entry: Any) -> str | None:
    """Return the declared fan-mode select entity, or ``None``.

    The setting is optional, so an entry that never declared one has no key at
    all. ``None`` is the answer the manager resolves too: no select means the
    underlying climate supplies the modes.
    """
    if entry is None:
        return None
    value = entry.data.get(CONF_FAN_MODE_SELECT_ENTITY)
    return value if isinstance(value, str) and value else None


def _enabled_value(bucket: dict[str, Any]) -> bool:
    """Return the enable switch value, or its creation default."""
    switch = bucket["switch"]
    if switch is None:
        return DEFAULT_AUTO_FAN_ENABLED
    return bool(switch.is_on)


def _is_fahrenheit(hass: Any) -> bool:
    """Return True when the runtime temperature unit is Fahrenheit.

    The hysteresis is the only setting whose default and bounds depend on the
    unit, and the entity picks them from the same source, so the answered value
    and the bound the card shows can never disagree.
    """
    units = getattr(getattr(hass, "config", None), "units", None)
    return getattr(units, "temperature_unit", None) == UnitOfTemperature.FAHRENHEIT


def _default_hysteresis(hass: Any) -> float:
    """Return the hysteresis creation default for the runtime unit."""
    if _is_fahrenheit(hass):
        return float(DEFAULT_HYSTERESIS_FAHRENHEIT)
    return float(DEFAULT_HYSTERESIS_CELSIUS)


def _hysteresis_value(hass: Any, bucket: dict[str, Any]) -> float:
    """Return the hysteresis in effect, or its creation default.

    A missing entity means the number has not been created yet; the manager
    applies the same default in that case, so the answer is what the runtime
    actually uses rather than an invented value.
    """
    entity = bucket.get("hysteresis")
    value = getattr(entity, "native_value", None)
    return float(value) if value is not None else _default_hysteresis(hass)


def _min_delay_value(bucket: dict[str, Any]) -> int:
    """Return the minimum delay in effect, or its creation default."""
    entity = bucket.get("min_delay")
    value = getattr(entity, "native_value", None)
    return int(value) if value is not None else int(DEFAULT_MIN_DELAY_MINUTES)


def _rest_mode_value(bucket: dict[str, Any], fan_modes: list[str]) -> str | None:
    """Return the rest mode in effect.

    Mirrors the manager: a stored option that no longer exists is replaced by
    the default rest mode, because that is what the runtime actually uses.
    """
    select = bucket["select"]
    if select is not None and select.current_option in fan_modes:
        return select.current_option
    return compute_default_rest_mode(fan_modes)


def resolve_effective(hass: Any, vtherm_uid: str) -> EffectiveConfig:
    """Resolve the configuration in effect for one VTherm."""
    bucket = entity_bucket(hass, vtherm_uid)
    entry = target_entry(hass, vtherm_uid)
    fan_modes = available_fan_modes(hass, vtherm_uid) if vtherm_uid else []

    values: dict[str, Any] = {
        FIELD_ENABLED: _enabled_value(bucket),
        FIELD_REST_MODE: _rest_mode_value(bucket, fan_modes),
        FIELD_HYSTERESIS: _hysteresis_value(hass, bucket),
        FIELD_MIN_DELAY: _min_delay_value(bucket),
    }
    for fan_mode, entity in bucket["numbers"].items():
        value = entity.native_value
        values[f"{FIELD_THRESHOLD_PREFIX}{fan_mode}"] = (
            float(value) if value is not None else None
        )
    values[FIELD_EXCLUSION_PATTERNS] = _stored_patterns(entry)
    values[FIELD_FAN_MODE_SELECT_ENTITY] = _stored_select_entity(entry)

    entries = _config_entries(hass)
    return EffectiveConfig(
        thermostat=vtherm_uid,
        entry_id=entry.entry_id if entry is not None else None,
        values=values,
        fan_modes=tuple(fan_modes),
        is_fahrenheit=_is_fahrenheit(hass),
        scope=SCOPE_DEDICATED if entry is not None else SCOPE_GLOBAL,
        can_revert=entry is not None and len(entries) > 1,
    )


# ---------------------------------------------------------------------------
# Validation of a submitted batch
# ---------------------------------------------------------------------------


def _threshold_fan_mode(key: str) -> str | None:
    """Return the fan_mode a threshold key names, or ``None`` for another key."""
    if not key.startswith(FIELD_THRESHOLD_PREFIX):
        return None
    return key[len(FIELD_THRESHOLD_PREFIX) :]


def _check_threshold(value: Any) -> str | None:
    """Return the error code for one threshold value, or ``None`` when valid.

    The bounds are the ones the threshold entity declares, so a value accepted
    here is a value the entity accepts. ``bool`` is refused explicitly: it is
    an ``int`` in Python, and ``True`` must not become a one degree threshold.
    """
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return ERR_INVALID_TYPE
    if value != value or value in (float("inf"), float("-inf")):
        return ERR_OUT_OF_RANGE
    if not THRESHOLD_MIN <= float(value) <= THRESHOLD_MAX:
        return ERR_OUT_OF_RANGE
    return None


def _check_hysteresis(value: Any, is_fahrenheit: bool) -> str | None:
    """Return the error code for one hysteresis value, or ``None`` when valid.

    The bounds are the ones the hysteresis entity declares for the runtime unit,
    so a value accepted here is a value the entity accepts. Only the maximum
    depends on the unit: the band is a temperature, and the same tenth of a
    degree is offered in both units.
    """
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return ERR_INVALID_TYPE
    if value != value or value in (float("inf"), float("-inf")):
        return ERR_OUT_OF_RANGE
    maximum = HYSTERESIS_MAX_FAHRENHEIT if is_fahrenheit else HYSTERESIS_MAX_CELSIUS
    if not HYSTERESIS_MIN <= float(value) <= maximum:
        return ERR_OUT_OF_RANGE
    return None


def _check_min_delay(value: Any) -> str | None:
    """Return the error code for one minimum-delay value, or ``None``.

    A ``bool`` is refused explicitly for the same reason a threshold refuses
    one: it is an ``int`` in Python, and ``True`` must not become a one minute
    delay by accident.
    """
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return ERR_INVALID_TYPE
    if value != value or value in (float("inf"), float("-inf")):
        return ERR_OUT_OF_RANGE
    if not MIN_DELAY_MIN <= float(value) <= MIN_DELAY_MAX:
        return ERR_OUT_OF_RANGE
    return None


def _check_select_entity(value: Any) -> str | None:
    """Return the error code for a fan-mode source entity, or ``None``.

    The setting is optional, so ``None`` clears it and is valid. Anything else
    must name an entity of a fan-mode source domain: the value is an entity id
    the manager will read its options from, and a ``climate.*`` id would be read
    as a source that never exists. The domain is checked by string split because
    the entity is not required to exist yet when the setting is saved.
    """
    if value is None:
        return None
    if not isinstance(value, str):
        return ERR_INVALID_TYPE
    domain, _, object_id = value.partition(".")
    if object_id and domain in FAN_MODE_SOURCE_DOMAINS:
        return None
    return ERR_INVALID_TYPE


def validate_values(
    changes: dict[str, Any], effective: EffectiveConfig
) -> dict[str, str]:
    """Return the per-field errors for a submitted batch.

    Every faulty field is reported, not only the first: the card shows a
    message at each control that needs one, and fixing a form one refusal at a
    time would make a mistyped batch tedious.

    An unknown key is refused rather than ignored. A card that names a field
    the plugin does not know is out of step with it, and silently dropping the
    value would let it report a success that did not happen.
    """
    errors: dict[str, str] = {}
    known = effective.values

    for key, value in changes.items():
        if key not in known:
            errors[key] = ERR_UNKNOWN_FIELD
            continue

        fan_mode = _threshold_fan_mode(key)
        if fan_mode is not None:
            error = _check_threshold(value)
        elif key == FIELD_HYSTERESIS:
            error = _check_hysteresis(value, effective.is_fahrenheit)
        elif key == FIELD_MIN_DELAY:
            error = _check_min_delay(value)
        elif key == FIELD_ENABLED:
            error = None if isinstance(value, bool) else ERR_INVALID_TYPE
        elif key == FIELD_REST_MODE:
            error = (
                None
                if isinstance(value, str) and value in effective.fan_modes
                else ERR_OUT_OF_RANGE
            )
        elif key == FIELD_FAN_MODE_SELECT_ENTITY:
            error = _check_select_entity(value)
        else:
            error = (
                None
                if isinstance(value, list) and all(isinstance(p, str) for p in value)
                else ERR_INVALID_TYPE
            )
        if error is not None:
            errors[key] = error

    if FIELD_EXCLUSION_PATTERNS in changes and FIELD_EXCLUSION_PATTERNS not in errors:
        errors.update(validate_patterns(changes[FIELD_EXCLUSION_PATTERNS]))

    if not errors:
        errors.update(_validate_participants(changes, effective))

    return errors


def _validate_participants(
    changes: dict[str, Any], effective: EffectiveConfig
) -> dict[str, str]:
    """Refuse a threshold the submitted patterns would exclude.

    The patterns in the batch decide which thresholds exist after the save, so a
    threshold for a fan mode the new patterns exclude describes a control that
    will not be there. Accepting it would write a value nothing reads and then
    delete the entity in the same save.
    """
    submitted = changes.get(FIELD_EXCLUSION_PATTERNS)
    if submitted is None:
        return {}

    participants = set(
        filter_participants(
            list(effective.fan_modes), compile_exclusion_patterns(submitted)
        )
    )
    errors: dict[str, str] = {}
    for key in changes:
        fan_mode = _threshold_fan_mode(key)
        if fan_mode is not None and fan_mode not in participants:
            errors[key] = ERR_OUT_OF_RANGE
    return errors


# ---------------------------------------------------------------------------
# Applying a validated batch
# ---------------------------------------------------------------------------


def _publish(entity: Any, attribute: str, value: Any) -> bool:
    """Write one entity attribute and publish it.

    The ``_attr_*`` assignment is the write the entity's own setter performs, and
    it cannot fail once the batch is validated. A missing entity means the
    setting has no control right now, which is not an error: the pattern that
    removed it is in the same batch. It does mean nothing holds the value, so
    the caller is told so instead of believing the write landed.
    """
    if entity is None:
        return False
    setattr(entity, attribute, value)
    write_state = getattr(entity, "async_write_ha_state", None)
    if write_state is not None:
        write_state()
    return True


async def save_values(
    hass: HomeAssistant, thermostat: str, changes: dict[str, Any]
) -> SaveOutcome:
    """Write a batch that :func:`validate_values` has already accepted.

    The order is deliberate. Entity values are written first because they cannot
    fail once validated. The settings that live on the entry go in last and in a
    single ``async_update_entry``: the entry data holds the target as well as the
    settings, so a bare ``data={...}`` would drop the target and orphan the
    configuration, and two separate writes would reload the integration twice for
    one save.

    Clearing the select removes its key rather than storing ``None``. The
    setting is optional, and an entry that never declared a select must look the
    same as one whose select was just withdrawn.

    An entry-data change reloads the integration, which reconciles the threshold
    entities and re-evaluates everything, so the manager is not refreshed a
    second time here. When no entry data changed no reload happens, and the
    manager is refreshed exactly once for the whole batch — not once per field.

    The fields that found no entity are returned rather than dropped silently:
    the caller reports the save as written only for the fields that were.
    """
    entry = target_entry(hass, thermostat)
    bucket = entity_bucket(hass, thermostat)
    not_applied: list[str] = []

    for key, value in changes.items():
        fan_mode = _threshold_fan_mode(key)
        written = True
        if fan_mode is not None:
            written = _publish(
                bucket["numbers"].get(fan_mode), "_attr_native_value", float(value)
            )
        elif key == FIELD_REST_MODE:
            written = _publish(bucket["select"], "_attr_current_option", value)
        elif key == FIELD_ENABLED:
            written = _publish(bucket["switch"], "_attr_is_on", value)
        elif key == FIELD_HYSTERESIS:
            written = _publish(
                bucket.get("hysteresis"), "_attr_native_value", float(value)
            )
        elif key == FIELD_MIN_DELAY:
            written = _publish(
                bucket.get("min_delay"), "_attr_native_value", int(value)
            )
        if not written:
            not_applied.append(key)

    data = _merged_entry_data(entry, changes)

    if data is not None:
        hass.config_entries.async_update_entry(entry, data=data)
    else:
        manager = get_manager(hass, thermostat)
        if manager is not None:
            await manager.on_config_changed()

    return SaveOutcome(
        effective=resolve_effective(hass, thermostat),
        not_applied=tuple(not_applied),
    )


async def apply_values(
    hass: HomeAssistant, thermostat: str, changes: dict[str, Any]
) -> EffectiveConfig:
    """Write a batch and return the configuration now in effect."""
    outcome = await save_values(hass, thermostat, changes)
    return outcome.effective


def _merged_entry_data(entry: Any, changes: dict[str, Any]) -> dict[str, Any] | None:
    """Return the entry data a batch asks for, or ``None`` when nothing changed.

    ``None`` is the answer for a batch that touches no stored setting, and it is
    also the answer for one that sets every stored setting to what it already
    is: reloading the integration for a no-op save would restart the thermostat
    for nothing.
    """
    if entry is None:
        return None

    data = dict(entry.data)
    changed = False

    if FIELD_EXCLUSION_PATTERNS in changes:
        patterns = list(changes[FIELD_EXCLUSION_PATTERNS])
        if patterns != _stored_patterns(entry):
            data[CONF_EXCLUSION_PATTERNS] = patterns
            changed = True

    if FIELD_FAN_MODE_SELECT_ENTITY in changes:
        submitted = changes[FIELD_FAN_MODE_SELECT_ENTITY]
        if _stored_select_entity(entry) != submitted:
            if submitted is None:
                data.pop(CONF_FAN_MODE_SELECT_ENTITY, None)
            else:
                data[CONF_FAN_MODE_SELECT_ENTITY] = submitted
            changed = True

    return data if changed else None


# ---------------------------------------------------------------------------
# Dedicated entry lifecycle
# ---------------------------------------------------------------------------


def _new_dedicated_entry(vtherm_uid: str, title: str) -> ConfigEntry:
    """Build a dedicated config entry seeded with the default patterns."""
    return ConfigEntry(
        domain=DOMAIN,
        data={
            CONF_TARGET_VTHERM: vtherm_uid,
            CONF_EXCLUSION_PATTERNS: list(DEFAULT_EXCLUSION_PATTERNS),
        },
        options={},
        title=title,
        unique_id=f"{DOMAIN}-{vtherm_uid}",
        source="user",
        minor_version=1,
        version=1,
        discovery_keys={},
        subentries_data=None,
    )


async def async_create_dedicated_entry(
    hass: HomeAssistant,
    vtherm_uid: str,
    title: str,
) -> ConfigEntry:
    """Create and add the dedicated config entry of a VTherm.

    Idempotent: if the thermostat already has a dedicated entry, it is returned
    as is. Adding the entry triggers ``async_setup_entry``, which forwards the
    platforms and creates the entities for the target VTherm.
    """
    existing = target_entry(hass, vtherm_uid)
    if existing is not None:
        return existing

    entry = _new_dedicated_entry(vtherm_uid, title)
    await hass.config_entries.async_add(entry)
    return entry


async def async_remove_dedicated_entry(
    hass: HomeAssistant,
    vtherm_uid: str,
) -> bool:
    """Remove the dedicated config entry of a VTherm, returning to defaults.

    Refuses to remove the sole remaining entry of the integration: unloading
    the last entry withdraws the factory, dashboard plugin and WebSocket
    commands for every thermostat.
    """
    entry = target_entry(hass, vtherm_uid)
    if entry is None:
        return False
    if len(_config_entries(hass)) <= 1:
        raise ConfigStoreError(
            ERR_LAST_CONFIG_ENTRY,
            "Cannot remove the only configuration entry of the integration",
        )
    await hass.config_entries.async_remove(entry.entry_id)
    return True


