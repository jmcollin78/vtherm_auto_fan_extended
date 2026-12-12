"""WebSocket configuration API for the auto fan dashboard card.

The dashboard does not persist the configuration of a third-party plugin, so
this module is the one write channel the card has. It is a channel rather than
a service call because the settings are one batch: the exclusion patterns
decide which thresholds exist, so writing them one call at a time would leave
the runtime evaluating incoherent intermediate states, and the bounds of each
field live in Python only.

The commands hold no semantics of their own. They resolve, validate and write
through :mod:`.config_store`, and they describe the fields from the constants
in :mod:`.const`, so a bound changed in Python reaches the card without the
bundle being rebuilt.

A refusal is answered as a result, not as a transport error: a transport error
carries one text that the card cannot place at the control it concerns. Only a
request with no resolvable target is a transport error.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.components.websocket_api.decorators import (
    async_response,
    require_admin,
    websocket_command,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.setup import async_setup_component
from homeassistant.const import UnitOfTemperature
from vtherm_api.log_collector import get_vtherm_logger

from .config_store import (
    ConfigStoreError,
    EffectiveConfig,
    async_create_dedicated_entry,
    async_remove_dedicated_entry,
    resolve_effective,
    save_values,
    sole_target,
    validate_values,
)
from .const import (
    CLIMATE_DOMAIN,
    DATA_WEBSOCKET_REGISTERED,
    ERR_NO_CONFIG_ENTRY,
    ERR_NOT_APPLIED,
    FAN_MODE_SOURCE_DOMAINS,
    FIELD_ENABLED,
    FIELD_EXCLUSION_PATTERNS,
    FIELD_FAN_MODE_SELECT_ENTITY,
    FIELD_HYSTERESIS,
    FIELD_MIN_DELAY,
    FIELD_REST_MODE,
    FIELD_THRESHOLD_PREFIX,
    HYSTERESIS_MAX_CELSIUS,
    HYSTERESIS_MAX_FAHRENHEIT,
    HYSTERESIS_MIN,
    HYSTERESIS_STEP,
    KIND_BOOLEAN,
    KIND_ENTITY,
    KIND_NUMBER,
    KIND_SELECT,
    KIND_TEXT_LIST,
    MIN_DELAY_MAX,
    MIN_DELAY_MIN,
    MIN_DELAY_STEP,
    SCOPE_DEDICATED,
    SCOPE_GLOBAL,
    THERMOSTAT_DOMAIN,
    THRESHOLD_MAX,
    THRESHOLD_MIN,
    THRESHOLD_STEP,
    WS_GET_CONFIG,
    WS_SAVE_CONFIG,
    WS_SET_SCOPE,
)
from .registry import domain_data

_LOGGER = get_vtherm_logger(__name__)

ATTR_THERMOSTAT = "thermostat"
ATTR_VALUES = "values"
ATTR_SCOPE = "scope"


def _threshold_field(fan_mode: str, unit: str | None) -> dict[str, Any]:
    """Describe one threshold field, bounds included."""
    return {
        "key": f"{FIELD_THRESHOLD_PREFIX}{fan_mode}",
        "kind": KIND_NUMBER,
        "min": THRESHOLD_MIN,
        "max": THRESHOLD_MAX,
        "step": THRESHOLD_STEP,
        "unit": unit,
    }


def _hysteresis_field(unit: str | None) -> dict[str, Any]:
    """Describe the hysteresis field, its maximum following the unit."""
    max_value = (
        HYSTERESIS_MAX_FAHRENHEIT
        if unit == UnitOfTemperature.FAHRENHEIT
        else HYSTERESIS_MAX_CELSIUS
    )
    return {
        "key": FIELD_HYSTERESIS,
        "kind": KIND_NUMBER,
        "min": HYSTERESIS_MIN,
        "max": max_value,
        "step": HYSTERESIS_STEP,
        "unit": unit,
    }


def _min_delay_field() -> dict[str, Any]:
    """Describe the minimum delay field: minutes, so no temperature unit."""
    return {
        "key": FIELD_MIN_DELAY,
        "kind": KIND_NUMBER,
        "min": MIN_DELAY_MIN,
        "max": MIN_DELAY_MAX,
        "step": MIN_DELAY_STEP,
        "unit": None,
    }


def _select_entity_field() -> dict[str, Any]:
    """Describe the optional fan-mode source entity field.

    The domain filter is served rather than baked into the card so the picker
    and the native form restrict to the same domains from one source.
    """
    return {
        "key": FIELD_FAN_MODE_SELECT_ENTITY,
        "kind": KIND_ENTITY,
        "domains": list(FAN_MODE_SOURCE_DOMAINS),
    }


def _fields_payload(effective: EffectiveConfig, unit: str | None) -> list[dict[str, Any]]:
    """Describe every editable field of the configuration.

    The list is built from the values in effect, so the card is never offered a
    threshold that has no entity: a fan_mode that disappeared from the
    underlying climate takes its threshold field with it.
    """
    fields: list[dict[str, Any]] = []
    for key in effective.values:
        if not key.startswith(FIELD_THRESHOLD_PREFIX):
            continue
        fields.append(_threshold_field(key[len(FIELD_THRESHOLD_PREFIX) :], unit))

    fields.append(
        {
            "key": FIELD_REST_MODE,
            "kind": KIND_SELECT,
            "options": list(effective.fan_modes),
        }
    )
    fields.append({"key": FIELD_ENABLED, "kind": KIND_BOOLEAN})
    fields.append(_select_entity_field())
    fields.append({"key": FIELD_EXCLUSION_PATTERNS, "kind": KIND_TEXT_LIST})
    fields.append(_hysteresis_field(unit))
    fields.append(_min_delay_field())
    return fields


def _config_payload(effective: EffectiveConfig, unit: str | None) -> dict[str, Any]:
    """Build the answer shared by the read, save and scope commands."""
    return {
        "thermostat": effective.thermostat,
        "scope": effective.scope,
        "can_revert": effective.can_revert,
        "entry_id": effective.entry_id,
        "values": effective.values,
        "fields": _fields_payload(effective, unit),
    }


def resolve_thermostat_name(hass: HomeAssistant, vtherm_uid: str) -> str:
    """Return the displayed name of a VTherm, for a dedicated entry title."""
    try:
        registry = er.async_get(hass)
        entity_id = registry.async_get_entity_id(
            CLIMATE_DOMAIN, THERMOSTAT_DOMAIN, vtherm_uid
        )
    except Exception:  # pylint: disable=broad-except
        return vtherm_uid
    if entity_id is None:
        return vtherm_uid
    state = hass.states.get(entity_id)
    name = state.name if state is not None else None
    return name or entity_id


def _temperature_unit(hass: HomeAssistant) -> str | None:
    """Return the HA temperature unit, or ``None`` when it cannot be read."""
    units = getattr(getattr(hass, "config", None), "units", None)
    return getattr(units, "temperature_unit", None)


@require_admin
@websocket_command(
    {
        vol.Required("type"): WS_GET_CONFIG,
        vol.Optional(ATTR_THERMOSTAT): vol.Any(None, cv.string),
    }
)
@callback
def ws_get_config(
    hass: HomeAssistant,
    connection: ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the configuration in effect for a VTherm."""
    thermostat = msg.get(ATTR_THERMOSTAT) or sole_target(hass)
    effective = resolve_effective(hass, thermostat or "")
    connection.send_result(
        msg["id"], _config_payload(effective, _temperature_unit(hass))
    )


@require_admin
@websocket_command(
    {
        vol.Required("type"): WS_SAVE_CONFIG,
        vol.Optional(ATTR_THERMOSTAT): vol.Any(None, cv.string),
        vol.Required(ATTR_VALUES): dict,
    }
)
@async_response
async def ws_save_config(
    hass: HomeAssistant,
    connection: ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Write a batch of settings after validating all of it.

    Nothing is written until the whole batch is valid: one faulty field refuses
    the entire request, so the card never reports a success for a batch that was
    only partly applied. A refusal is a result carrying the values in effect and
    the per-field codes, because a transport error could only carry one text
    that the card has nowhere to place.
    """
    thermostat = msg.get(ATTR_THERMOSTAT) or sole_target(hass)
    unit = _temperature_unit(hass)
    changes = dict(msg[ATTR_VALUES])

    effective = resolve_effective(hass, thermostat or "")
    if effective.entry_id is None:
        connection.send_error(
            msg["id"],
            ERR_NO_CONFIG_ENTRY,
            "No configuration entry owns the settings of this thermostat",
        )
        return

    errors = validate_values(changes, effective)

    if errors:
        connection.send_result(
            msg["id"],
            {
                **_config_payload(effective, unit),
                "errors": errors,
                "saved": False,
            },
        )
        return

    applied = await save_values(hass, thermostat or "", changes)

    not_applied = {key: ERR_NOT_APPLIED for key in applied.not_applied}

    connection.send_result(
        msg["id"],
        {
            **_config_payload(applied.effective, unit),
            "errors": not_applied,
            "saved": not not_applied,
        },
    )


@require_admin
@websocket_command(
    {
        vol.Required("type"): WS_SET_SCOPE,
        vol.Required(ATTR_THERMOSTAT): cv.string,
        vol.Required(ATTR_SCOPE): vol.In([SCOPE_GLOBAL, SCOPE_DEDICATED]),
    }
)
@async_response
async def ws_set_scope(
    hass: HomeAssistant,
    connection: ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Create or remove the dedicated config entry of a VTherm.

    The change takes effect immediately and does not wait for the card's save
    action: creating or removing a config entry is a structural change that a
    local draft must not be able to undo.
    """
    thermostat = msg[ATTR_THERMOSTAT]
    scope = msg[ATTR_SCOPE]

    try:
        if scope == SCOPE_DEDICATED:
            await async_create_dedicated_entry(
                hass, thermostat, resolve_thermostat_name(hass, thermostat)
            )
        else:
            await async_remove_dedicated_entry(hass, thermostat)
    except ConfigStoreError as err:
        connection.send_error(msg["id"], err.code, err.message)
        return

    effective = resolve_effective(hass, thermostat)
    connection.send_result(
        msg["id"], _config_payload(effective, _temperature_unit(hass))
    )


def async_register_commands(hass: HomeAssistant) -> None:
    """Register the three commands, replacing any previous handler."""
    websocket_api.async_register_command(hass, ws_get_config)
    websocket_api.async_register_command(hass, ws_save_config)
    websocket_api.async_register_command(hass, ws_set_scope)


async def async_setup_commands(hass: HomeAssistant) -> bool:
    """Register the commands once per Home Assistant instance.

    Registering a command again replaces its handler in place rather than adding
    a second one, so repeating the setup cannot duplicate a command; the flag
    only spares the redundant work.
    """
    if domain_data(hass).get(DATA_WEBSOCKET_REGISTERED) is True:
        return True

    if not await async_setup_component(hass, "websocket_api", {}):
        return False

    async_register_commands(hass)
    domain_data(hass)[DATA_WEBSOCKET_REGISTERED] = True
    _LOGGER.debug("Registered the AutoFan dashboard configuration API")
    return True


def async_unregister_commands(hass: HomeAssistant) -> None:
    """Drop all three commands when no config entry remains."""
    if domain_data(hass).get(DATA_WEBSOCKET_REGISTERED) is not True:
        return

    handlers = hass.data.get(websocket_api.const.DOMAIN, {})
    for command in (WS_GET_CONFIG, WS_SAVE_CONFIG, WS_SET_SCOPE):
        handlers.pop(command, None)
    domain_data(hass)[DATA_WEBSOCKET_REGISTERED] = False
    _LOGGER.debug("Unregistered the AutoFan dashboard configuration API")
