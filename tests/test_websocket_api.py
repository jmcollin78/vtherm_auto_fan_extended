"""Tests for the WebSocket configuration API.

The read command is expected to answer from what the thermostat actually has,
not from what the defaults say: a threshold whose entity is missing must be
absent from the answer rather than reported as zero, and the rest mode choices
must be the fan modes the thermostat offers.
"""

from __future__ import annotations

from typing import Any

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.vtherm_auto_fan_extended.const import (
    CONF_EXCLUSION_PATTERNS,
    CONF_FAN_MODE_SELECT_ENTITY,
    CONF_TARGET_VTHERM,
    DOMAIN,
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
    FAN_MODE_SOURCE_DOMAINS,
    THRESHOLD_MAX,
    THRESHOLD_MIN,
    DATA_WEBSOCKET_REGISTERED,
    ERR_INVALID_TYPE,
    ERR_LAST_CONFIG_ENTRY,
    ERR_NO_CONFIG_ENTRY,
    ERR_NOT_APPLIED,
    ERR_OUT_OF_RANGE,
    SCOPE_DEDICATED,
    SCOPE_GLOBAL,
    THRESHOLD_STEP,
    WS_GET_CONFIG,
    WS_SAVE_CONFIG,
    WS_SET_SCOPE,
)
from custom_components.vtherm_auto_fan_extended.registry import entity_bucket
from custom_components.vtherm_auto_fan_extended.websocket_api import (
    async_register_commands,
    async_setup_commands,
    async_unregister_commands,
)

from homeassistant.components import websocket_api
from homeassistant.util.unit_system import US_CUSTOMARY_SYSTEM

UID = "vt-uid-ws"
PATTERNS = ["low", "high.*"]
SELECT_ENTITY = "select.fan_modes"


class FakeNumber:
    """Stand-in for a threshold entity.

    The value lives in ``_attr_native_value`` and is read back through the
    property, as on the real entity: a save writes the attribute, so a fake
    exposing a plain attribute would not see its own write.
    """

    def __init__(self, value: float | None) -> None:
        """Store the reported native value."""
        self._attr_native_value = value

    @property
    def native_value(self) -> float | None:
        """Report the stored value."""
        return self._attr_native_value

    def async_write_ha_state(self) -> None:
        """Accept a state publication."""


class FakeSelect:
    """Stand-in for the rest mode select entity, shaped like the real one."""

    def __init__(self, option: str | None) -> None:
        """Store the reported option."""
        self._attr_current_option = option

    @property
    def current_option(self) -> str | None:
        """Report the stored option."""
        return self._attr_current_option

    def async_write_ha_state(self) -> None:
        """Accept a state publication."""


class FakeSwitch:
    """Stand-in for the enable switch entity, shaped like the real one."""

    def __init__(self, is_on: bool) -> None:
        """Store the reported state."""
        self._attr_is_on = is_on

    @property
    def is_on(self) -> bool:
        """Report the stored state."""
        return self._attr_is_on

    def async_write_ha_state(self) -> None:
        """Accept a state publication."""


class FakeManager:
    """Stand-in for a live feature manager."""

    def __init__(self, fan_modes: list[str]) -> None:
        """Store the fan modes the thermostat offers."""
        self.available_fan_modes = fan_modes


def _add_entry(
    hass,
    *,
    target: str = UID,
    patterns: list[str] = PATTERNS,
    select: str | None = None,
) -> MockConfigEntry:
    """Add a loaded config entry targeting a VTherm."""
    data: dict[str, Any] = {
        CONF_TARGET_VTHERM: target,
        CONF_EXCLUSION_PATTERNS: patterns,
    }
    if select is not None:
        data[CONF_FAN_MODE_SELECT_ENTITY] = select
    entry = MockConfigEntry(
        domain=DOMAIN,
        data=data,
        title=target,
        unique_id=target,
    )
    entry.add_to_hass(hass)
    return entry


def _populate(
    hass,
    *,
    thresholds: dict[str, float | None],
    rest_mode,
    enabled,
    hysteresis=None,
    min_delay=None,
) -> None:
    """Populate the entity bucket the way the platforms would."""
    bucket = entity_bucket(hass, UID)
    bucket["numbers"].update(
        {fan_mode: FakeNumber(value) for fan_mode, value in thresholds.items()}
    )
    bucket["select"] = FakeSelect(rest_mode) if rest_mode is not None else None
    bucket["switch"] = FakeSwitch(enabled) if enabled is not None else None
    bucket["hysteresis"] = FakeNumber(hysteresis) if hysteresis is not None else None
    bucket["min_delay"] = FakeNumber(min_delay) if min_delay is not None else None


def _register(hass) -> None:
    """Register the commands the way the integration does at setup."""
    async_register_commands(hass)


async def _get(client, thermostat: str | None = UID) -> dict[str, Any]:
    """Send a config/get and return its result."""
    payload: dict[str, Any] = {"type": WS_GET_CONFIG}
    if thermostat is not None:
        payload["thermostat"] = thermostat
    await client.send_json_auto_id(payload)
    response = await client.receive_json()
    assert response["success"], response
    return response["result"]


async def test_get_returns_the_thermostat_and_its_entry(hass, hass_ws_client):
    """The answer names the thermostat and the entry that owns its settings."""
    hass.data.setdefault(DOMAIN, {})
    entry = _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _get(client)

    assert result["thermostat"] == UID
    assert result["entry_id"] == entry.entry_id


async def test_values_are_the_seven_editable_settings(hass, hass_ws_client):
    """Every editable setting is reported, keyed by its field key."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass, select=SELECT_ENTITY)
    _populate(
        hass,
        thresholds={"low": 1.5, "high": 3.0},
        rest_mode="low",
        enabled=True,
        hysteresis=0.4,
        min_delay=5,
    )
    client = await hass_ws_client(hass)
    _register(hass)

    values = (await _get(client))["values"]

    assert values[FIELD_ENABLED] is True
    assert values[FIELD_REST_MODE] == "low"
    assert values[f"{FIELD_THRESHOLD_PREFIX}low"] == 1.5
    assert values[f"{FIELD_THRESHOLD_PREFIX}high"] == 3.0
    assert values[FIELD_FAN_MODE_SELECT_ENTITY] == SELECT_ENTITY
    assert values[FIELD_EXCLUSION_PATTERNS] == PATTERNS
    assert values[FIELD_HYSTERESIS] == 0.4
    assert values[FIELD_MIN_DELAY] == 5


async def test_threshold_entity_absent_from_the_answer_when_missing(hass, hass_ws_client):
    """A fan mode without a threshold entity contributes no value."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    values = (await _get(client))["values"]

    assert f"{FIELD_THRESHOLD_PREFIX}high" not in values


async def test_none_value_is_reported_as_none_not_zero(hass, hass_ws_client):
    """An existing entity with no value stays unknown."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": None}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    values = (await _get(client))["values"]

    assert values[f"{FIELD_THRESHOLD_PREFIX}low"] is None


async def test_fields_describe_one_control_per_value(hass, hass_ws_client):
    """Each value has exactly one field, and the keys line up one for one."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5, "high": 3.0}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _get(client)

    keys = [field["key"] for field in result["fields"]]
    assert len(keys) == len(set(keys))
    assert set(keys) == set(result["values"])


async def test_threshold_field_carries_the_python_bounds(hass, hass_ws_client):
    """Bounds, step and unit come from the constants, never from the card."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    fields = {field["key"]: field for field in (await _get(client))["fields"]}
    field = fields[f"{FIELD_THRESHOLD_PREFIX}low"]

    assert field["kind"] == KIND_NUMBER
    assert field["min"] == THRESHOLD_MIN
    assert field["max"] == THRESHOLD_MAX
    assert field["step"] == THRESHOLD_STEP


async def test_rest_mode_field_offers_the_fan_modes_present(hass, hass_ws_client):
    """The rest mode choices are the fan modes the thermostat offers."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5, "high": 3.0}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    fields = {field["key"]: field for field in (await _get(client))["fields"]}

    assert fields[FIELD_REST_MODE]["kind"] == KIND_SELECT
    assert fields[FIELD_REST_MODE]["options"] == ["low", "high"]
    assert fields[FIELD_ENABLED]["kind"] == KIND_BOOLEAN
    assert fields[FIELD_EXCLUSION_PATTERNS]["kind"] == KIND_TEXT_LIST


async def test_select_entity_field_precedes_the_exclusions(hass, hass_ws_client):
    """The select entity field is an entity picker restricted to both sources.

    Its rank in the served list is what places it on the card: the general
    group sorts by rank and the tie with the exclusions keeps the served
    order, so it must come before them here.
    """
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    fields = (await _get(client))["fields"]
    by_key = {field["key"]: field for field in fields}

    assert by_key[FIELD_FAN_MODE_SELECT_ENTITY]["kind"] == KIND_ENTITY
    assert by_key[FIELD_FAN_MODE_SELECT_ENTITY]["domains"] == list(
        FAN_MODE_SOURCE_DOMAINS
    )

    keys = [field["key"] for field in fields]
    select_index = keys.index(FIELD_FAN_MODE_SELECT_ENTITY)
    assert select_index < keys.index(FIELD_EXCLUSION_PATTERNS)


async def test_omitted_thermostat_resolves_the_only_configured_target(hass, hass_ws_client):
    """A single configured thermostat answers a request that does not name one."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _get(client, thermostat=None)

    assert result["thermostat"] == UID


async def test_unknown_thermostat_answers_no_entry_and_no_values(hass, hass_ws_client):
    """An unknown target is answered, not invented."""
    hass.data.setdefault(DOMAIN, {})
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _get(client, thermostat="vt-unknown")

    assert result["thermostat"] == "vt-unknown"
    assert result["entry_id"] is None
    assert result["values"] == {
        FIELD_ENABLED: True,
        FIELD_REST_MODE: None,
        FIELD_EXCLUSION_PATTERNS: result["values"][FIELD_EXCLUSION_PATTERNS],
        FIELD_FAN_MODE_SELECT_ENTITY: None,
        FIELD_HYSTERESIS: result["values"][FIELD_HYSTERESIS],
        FIELD_MIN_DELAY: result["values"][FIELD_MIN_DELAY],
    }


async def _save(client, values: dict[str, Any], thermostat: str = UID) -> dict[str, Any]:
    """Send a config/save and return its result, refusing nothing."""
    await client.send_json_auto_id(
        {"type": WS_SAVE_CONFIG, "thermostat": thermostat, "values": values}
    )
    response = await client.receive_json()
    assert response["success"], response
    return response["result"]


async def test_save_reports_success_and_the_values_in_effect(hass, hass_ws_client):
    """A successful save says so and carries the values now in effect."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _save(client, {f"{FIELD_THRESHOLD_PREFIX}low": 2.5})

    assert result["saved"] is True
    assert result["errors"] == {}
    assert result["values"][f"{FIELD_THRESHOLD_PREFIX}low"] == 2.5


async def test_a_refused_save_is_a_result_not_a_transport_error(hass, hass_ws_client):
    """A refusal answers ``saved: false`` with per-field codes."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _save(client, {f"{FIELD_THRESHOLD_PREFIX}low": THRESHOLD_MAX + 1})

    assert result["saved"] is False
    assert result["errors"] == {f"{FIELD_THRESHOLD_PREFIX}low": ERR_OUT_OF_RANGE}


async def test_a_refused_save_writes_nothing(hass, hass_ws_client):
    """The values reported after a refusal are the ones still in effect."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _save(
        client,
        {f"{FIELD_THRESHOLD_PREFIX}low": 2.5, f"{FIELD_THRESHOLD_PREFIX}high": -1.0},
    )

    assert result["saved"] is False
    assert result["values"][f"{FIELD_THRESHOLD_PREFIX}low"] == 1.5


async def test_an_empty_number_is_refused_by_name_and_writes_nothing(
    hass, hass_ws_client
):
    """A cleared number box arrives as ``null`` and is refused, not ignored.

    The card cannot send ``undefined``, because JSON drops a key whose value is
    ``undefined`` and the integration would answer an empty batch with success.
    It sends ``null`` instead, which this side must refuse by name.
    """
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _save(client, {f"{FIELD_THRESHOLD_PREFIX}low": None})

    assert result["saved"] is False
    assert result["errors"] == {f"{FIELD_THRESHOLD_PREFIX}low": ERR_INVALID_TYPE}
    assert result["values"][f"{FIELD_THRESHOLD_PREFIX}low"] == 1.5


async def test_a_save_with_no_entity_reports_it_was_not_applied(hass, hass_ws_client):
    """A valid value with no control to hold it is not reported as saved.

    Nothing is stored anywhere for such a field, so answering a success would
    tell the user their setting was kept while the next read shows the old value
    again — the exact failure that makes a save look broken.
    """
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _save(client, {FIELD_HYSTERESIS: 0.6})

    assert result["saved"] is False
    assert result["errors"] == {FIELD_HYSTERESIS: ERR_NOT_APPLIED}


async def test_a_partly_written_save_names_only_the_missing_controls(
    hass, hass_ws_client
):
    """The fields that found their entity are written, and only the others fail.

    The batch is applied as far as it can be: refusing all of it would throw away
    a valid change because an unrelated control is missing.
    """
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _save(
        client, {f"{FIELD_THRESHOLD_PREFIX}low": 2.5, FIELD_MIN_DELAY: 3}
    )

    assert result["saved"] is False
    assert result["errors"] == {FIELD_MIN_DELAY: ERR_NOT_APPLIED}
    assert result["values"][f"{FIELD_THRESHOLD_PREFIX}low"] == 2.5


async def test_a_non_administrator_cannot_read_the_configuration(
    hass, hass_ws_client, hass_read_only_access_token
):
    """The read discloses thresholds and patterns, so it is not a public read."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass, access_token=hass_read_only_access_token)
    _register(hass)

    await client.send_json_auto_id({"type": WS_GET_CONFIG, "thermostat": UID})
    response = await client.receive_json()

    assert not response["success"]
    assert response["error"]["code"] == "unauthorized"


async def test_a_non_administrator_cannot_save_and_nothing_is_written(
    hass, hass_ws_client, hass_read_only_access_token
):
    """A refused write leaves the entities untouched."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass, access_token=hass_read_only_access_token)
    _register(hass)

    await client.send_json_auto_id(
        {
            "type": WS_SAVE_CONFIG,
            "thermostat": UID,
            "values": {f"{FIELD_THRESHOLD_PREFIX}low": 2.5},
        }
    )
    response = await client.receive_json()

    assert not response["success"]
    assert response["error"]["code"] == "unauthorized"
    bucket = entity_bucket(hass, UID)
    assert bucket["numbers"]["low"].native_value == 1.5


async def test_setting_up_twice_leaves_a_single_handler(hass):
    """Repeating the setup must not duplicate a command."""
    first = await async_setup_commands(hass)
    registered = dict(hass.data[websocket_api.const.DOMAIN])
    second = await async_setup_commands(hass)

    assert first is True
    assert second is True
    assert hass.data[DOMAIN][DATA_WEBSOCKET_REGISTERED] is True
    handlers = hass.data[websocket_api.const.DOMAIN]
    assert set(handlers) == set(registered)
    assert handlers[WS_GET_CONFIG] is registered[WS_GET_CONFIG]
    assert handlers[WS_SAVE_CONFIG] is registered[WS_SAVE_CONFIG]
    assert handlers[WS_SET_SCOPE] is registered[WS_SET_SCOPE]


async def test_unregistering_removes_all_three_commands_once(hass):
    """Unloading the last entry withdraws the commands, harmlessly twice."""
    await async_setup_commands(hass)

    async_unregister_commands(hass)
    async_unregister_commands(hass)

    handlers = hass.data.get(websocket_api.const.DOMAIN, {})
    assert WS_GET_CONFIG not in handlers
    assert WS_SAVE_CONFIG not in handlers
    assert WS_SET_SCOPE not in handlers
    assert hass.data[DOMAIN][DATA_WEBSOCKET_REGISTERED] is False


async def test_hysteresis_field_carries_the_celsius_bounds(hass, hass_ws_client):
    """The hysteresis bounds follow the runtime unit, like the thresholds do."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    fields = {field["key"]: field for field in (await _get(client))["fields"]}
    field = fields[FIELD_HYSTERESIS]

    assert field["kind"] == KIND_NUMBER
    assert field["min"] == HYSTERESIS_MIN
    assert field["max"] == HYSTERESIS_MAX_CELSIUS
    assert field["step"] == HYSTERESIS_STEP
    assert field["unit"] == "°C"


async def test_hysteresis_field_carries_the_fahrenheit_bounds(hass, hass_ws_client):
    """A Fahrenheit installation is served the Fahrenheit maximum."""
    hass.config.units = US_CUSTOMARY_SYSTEM
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    fields = {field["key"]: field for field in (await _get(client))["fields"]}
    field = fields[FIELD_HYSTERESIS]

    assert field["max"] == HYSTERESIS_MAX_FAHRENHEIT
    assert field["unit"] == "°F"


async def test_min_delay_field_is_unitless_and_in_minutes(hass, hass_ws_client):
    """A duration carries no temperature unit and its own range."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(hass, thresholds={"low": 1.5}, rest_mode="low", enabled=True)
    client = await hass_ws_client(hass)
    _register(hass)

    fields = {field["key"]: field for field in (await _get(client))["fields"]}
    field = fields[FIELD_MIN_DELAY]

    assert field["kind"] == KIND_NUMBER
    assert field["min"] == MIN_DELAY_MIN
    assert field["max"] == MIN_DELAY_MAX
    assert field["step"] == MIN_DELAY_STEP
    assert field["unit"] is None


async def test_get_reports_scope_and_can_revert(hass, hass_ws_client):
    """Config read reports global scope without an entry and dedicated with one."""
    hass.data.setdefault(DOMAIN, {})
    client = await hass_ws_client(hass)
    _register(hass)

    without_entry = await _get(client, thermostat="vt-central")
    assert without_entry["scope"] == SCOPE_GLOBAL
    assert without_entry["entry_id"] is None
    assert without_entry["can_revert"] is False

    entry = _add_entry(hass, target="vt-dedicated")
    with_entry = await _get(client, thermostat="vt-dedicated")
    assert with_entry["scope"] == SCOPE_DEDICATED
    assert with_entry["entry_id"] == entry.entry_id
    assert with_entry["can_revert"] is False

    _add_entry(hass, target="vt-other")
    with_two = await _get(client, thermostat="vt-dedicated")
    assert with_two["can_revert"] is True


async def test_save_refuses_thermostat_without_dedicated_entry(hass, hass_ws_client):
    """Saving settings for a thermostat with no dedicated entry returns an error."""
    hass.data.setdefault(DOMAIN, {})
    client = await hass_ws_client(hass)
    _register(hass)

    await client.send_json_auto_id(
        {
            "type": WS_SAVE_CONFIG,
            "thermostat": "vt-no-entry",
            "values": {FIELD_EXCLUSION_PATTERNS: ["auto"]},
        }
    )
    response = await client.receive_json()

    assert not response["success"]
    assert response["error"]["code"] == ERR_NO_CONFIG_ENTRY


async def test_set_scope_creates_and_removes_dedicated_entry(hass, hass_ws_client):
    """Switching scope creates a dedicated entry and can revert when another exists."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass, target="vt-existing")
    client = await hass_ws_client(hass)
    _register(hass)

    await client.send_json_auto_id(
        {
            "type": WS_SET_SCOPE,
            "thermostat": "vt-new",
            "scope": SCOPE_DEDICATED,
        }
    )
    created = await client.receive_json()
    assert created["success"], created
    assert created["result"]["scope"] == SCOPE_DEDICATED
    assert created["result"]["entry_id"] is not None
    assert created["result"]["can_revert"] is True

    await client.send_json_auto_id(
        {
            "type": WS_SET_SCOPE,
            "thermostat": "vt-new",
            "scope": SCOPE_GLOBAL,
        }
    )
    reverted = await client.receive_json()
    assert reverted["success"], reverted
    assert reverted["result"]["scope"] == SCOPE_GLOBAL
    assert reverted["result"]["entry_id"] is None
    assert reverted["result"]["can_revert"] is False


async def test_set_scope_refuses_removing_the_only_entry(hass, hass_ws_client):
    """Reverting the sole entry returns ERR_LAST_CONFIG_ENTRY."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass, target=UID)
    client = await hass_ws_client(hass)
    _register(hass)

    await client.send_json_auto_id(
        {
            "type": WS_SET_SCOPE,
            "thermostat": UID,
            "scope": SCOPE_GLOBAL,
        }
    )
    response = await client.receive_json()

    assert not response["success"]
    assert response["error"]["code"] == ERR_LAST_CONFIG_ENTRY


async def test_a_non_administrator_cannot_switch_scope(
    hass, hass_ws_client, hass_read_only_access_token
):
    """Switching scope creates or removes config entries and requires admin."""
    hass.data.setdefault(DOMAIN, {})
    client = await hass_ws_client(hass, access_token=hass_read_only_access_token)
    _register(hass)

    await client.send_json_auto_id(
        {
            "type": WS_SET_SCOPE,
            "thermostat": UID,
            "scope": SCOPE_DEDICATED,
        }
    )
    response = await client.receive_json()

    assert not response["success"]
    assert response["error"]["code"] == "unauthorized"



async def test_the_settings_save_through_the_same_batch(hass, hass_ws_client):
    """The two new settings are written by the one save command."""
    hass.data.setdefault(DOMAIN, {})
    _add_entry(hass)
    _populate(
        hass,
        thresholds={"low": 1.5},
        rest_mode="low",
        enabled=True,
        hysteresis=0.2,
        min_delay=1,
    )
    client = await hass_ws_client(hass)
    _register(hass)

    result = await _save(client, {FIELD_HYSTERESIS: 0.6, FIELD_MIN_DELAY: 9})

    assert result["values"][FIELD_HYSTERESIS] == 0.6
    assert result["values"][FIELD_MIN_DELAY] == 9
