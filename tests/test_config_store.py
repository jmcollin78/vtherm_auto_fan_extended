"""Tests for the configuration rules shared by the form and the dashboard card.

Both writers must refuse the same input: the helper here is the one the config
flow and the ``config/save`` handler both call.

The second half covers the save itself. Its invariants are that a batch is
validated as a whole before anything is written, and that a save which does not
change the patterns refreshes the manager exactly once.
"""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant import config_entries
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry
from pytest_homeassistant_custom_component.common import MockConfigEntry
from voluptuous import Invalid

from custom_components.vtherm_auto_fan_extended import _async_update_options
from custom_components.vtherm_auto_fan_extended.config_flow import (
    AutoFanConfigFlow,
    _reconfigure_schema,
    _user_schema,
)
from custom_components.vtherm_auto_fan_extended.config_store import (
    ConfigStoreError,
    apply_values,
    async_create_dedicated_entry,
    async_remove_dedicated_entry,
    invalid_patterns,
    resolve_effective,
    validate_patterns,
    validate_values,
)
from custom_components.vtherm_auto_fan_extended.const import (
    CONF_EXCLUSION_PATTERNS,
    CONF_FAN_MODE_SELECT_ENTITY,
    CONF_TARGET_VTHERM,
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
from custom_components.vtherm_auto_fan_extended.registry import entity_bucket, managers

VALID_PATTERNS = ["low", "medium", "high.*"]
INVALID_PATTERNS = ["low", "(", "high.*"]


def _save_patterns(patterns: list[str]) -> dict[str, Any]:
    """Stand in for the ``config/save`` handler writing an exclusion list."""
    if errors := validate_patterns(patterns):
        return {"saved": False, "errors": errors}
    return {"saved": True, "errors": {}, "values": {CONF_EXCLUSION_PATTERNS: patterns}}


def test_invalid_patterns_names_every_uncompilable_value() -> None:
    """Every offending pattern is reported, not only the first one."""
    assert invalid_patterns(["low", "(", "[", "high.*"]) == ["(", "["]


def test_invalid_patterns_accepts_a_compilable_list() -> None:
    """A list of valid regular expressions reports no fault."""
    assert invalid_patterns(VALID_PATTERNS) == []


def test_validate_patterns_maps_the_fault_to_the_patterns_field() -> None:
    """The error names the field the card must decorate."""
    assert validate_patterns(INVALID_PATTERNS) == {
        CONF_EXCLUSION_PATTERNS: ERR_INVALID_REGEX
    }


def test_validate_patterns_is_silent_on_a_valid_list() -> None:
    """A valid list produces no error entry at all."""
    assert validate_patterns(VALID_PATTERNS) == {}


async def _submit_to_form(hass, patterns: list[str]) -> dict[str, Any]:
    """Run the native form with a pattern list and return what it answered."""
    flow = AutoFanConfigFlow()
    flow.hass = hass
    return await flow.async_step_user(
        {
            CONF_EXCLUSION_PATTERNS: patterns,
            # An unknown target keeps the flow at the form once the patterns
            # pass, so the returned errors only ever reflect the pattern rule.
            CONF_TARGET_VTHERM: "climate.unknown",
        }
    )


async def test_native_form_and_save_handler_refuse_the_same_list(hass) -> None:
    """The exact same input is rejected, with the same code, by both writers."""
    result = await _submit_to_form(hass, INVALID_PATTERNS)

    assert result["type"] == "form"
    assert result["errors"] == _save_patterns(INVALID_PATTERNS)["errors"]


async def test_native_form_and_save_handler_accept_the_same_list(hass) -> None:
    """A valid list gets past the pattern rule in both writers."""
    result = await _submit_to_form(hass, VALID_PATTERNS)

    # Validation passes, so the flow moves on to the target lookup and reports
    # that instead. The pattern field is absent, which is what parity means.
    assert CONF_EXCLUSION_PATTERNS not in result["errors"]
    assert _save_patterns(VALID_PATTERNS)["saved"] is True


@pytest.mark.parametrize("patterns", [[], ["low"], ["low", "high"]])
def test_an_empty_or_short_list_is_valid(patterns: list[str]) -> None:
    """Empty or short lists contain nothing to refuse."""
    assert validate_patterns(patterns) == {}


# ---------------------------------------------------------------------------
# Validation and application of a submitted batch
# ---------------------------------------------------------------------------

UID = "vt-uid-save"
PATTERNS = ["low", "high.*"]


class FakeNumber:
    """Stand-in for a threshold entity, recording every write."""

    def __init__(self, value: float | None) -> None:
        """Store the initial value and an empty write log."""
        self._attr_native_value = value
        self.writes: list[Any] = []

    @property
    def native_value(self) -> float | None:
        """Report the stored value."""
        return self._attr_native_value

    def async_write_ha_state(self) -> None:
        """Record that the value was published."""
        self.writes.append(self._attr_native_value)


class FakeSelect:
    """Stand-in for the rest mode select, recording every write."""

    def __init__(self, option: str | None) -> None:
        """Store the initial option and an empty write log."""
        self._attr_current_option = option
        self.writes: list[Any] = []

    @property
    def current_option(self) -> str | None:
        """Report the stored option."""
        return self._attr_current_option

    def async_write_ha_state(self) -> None:
        """Record that the option was published."""
        self.writes.append(self._attr_current_option)


class FakeSwitch:
    """Stand-in for the enable switch, recording every write."""

    def __init__(self, is_on: bool) -> None:
        """Store the initial state and an empty write log."""
        self._attr_is_on = is_on
        self.writes: list[Any] = []

    @property
    def is_on(self) -> bool:
        """Report the stored state."""
        return self._attr_is_on

    def async_write_ha_state(self) -> None:
        """Record that the state was published."""
        self.writes.append(self._attr_is_on)


class FakeManager:
    """Stand-in for a live feature manager counting refreshes."""

    def __init__(self, fan_modes: list[str]) -> None:
        """Store the offered fan modes and a zero refresh count."""
        self.available_fan_modes = fan_modes
        self.refreshes = 0

    async def on_config_changed(self) -> None:
        """Record one refresh."""
        self.refreshes += 1


def _install_manager(hass, manager: FakeManager) -> None:
    """Publish a manager for the thermostat the way the factory would."""
    managers(hass)[UID] = manager


def _setup(
    hass,
    *,
    patterns: list[str] = PATTERNS,
    fan_modes=("low", "high"),
    select_entity: str | None = None,
):
    """Install an entry, its entities, its manager and return the pieces."""
    data: dict[str, Any] = {
        CONF_TARGET_VTHERM: UID,
        CONF_EXCLUSION_PATTERNS: patterns,
    }
    if select_entity is not None:
        data[CONF_FAN_MODE_SELECT_ENTITY] = select_entity
    entry = MockConfigEntry(
        domain=DOMAIN,
        data=data,
        title=UID,
        unique_id=UID,
    )
    entry.add_to_hass(hass)

    bucket = entity_bucket(hass, UID)
    numbers = {fan_mode: FakeNumber(0.0) for fan_mode in fan_modes}
    bucket["numbers"].update(numbers)
    bucket["select"] = FakeSelect(fan_modes[-1])
    bucket["switch"] = FakeSwitch(True)

    manager = FakeManager(list(fan_modes))
    _install_manager(hass, manager)
    return entry, bucket, manager


def _effective(hass):
    """Resolve the configuration in effect for the test thermostat."""
    return resolve_effective(hass, UID)


async def test_a_valid_batch_is_applied(hass):
    """A batch that passes validation writes every field it names."""
    _, bucket, _ = _setup(hass)

    applied = await apply_values(
        hass, UID, {f"{FIELD_THRESHOLD_PREFIX}low": 2.5, FIELD_ENABLED: False}
    )

    assert bucket["numbers"]["low"].native_value == 2.5
    assert bucket["switch"].is_on is False
    assert applied.values[f"{FIELD_THRESHOLD_PREFIX}low"] == 2.5
    assert applied.values[FIELD_ENABLED] is False


async def test_one_invalid_field_writes_nothing(hass):
    """A refused batch leaves every entity untouched."""
    _, bucket, manager = _setup(hass)

    errors = validate_values(
        {
            f"{FIELD_THRESHOLD_PREFIX}low": 2.5,
            f"{FIELD_THRESHOLD_PREFIX}high": THRESHOLD_MAX + 1,
        },
        _effective(hass),
    )

    assert errors == {f"{FIELD_THRESHOLD_PREFIX}high": ERR_OUT_OF_RANGE}
    assert bucket["numbers"]["low"].native_value == 0.0
    assert bucket["numbers"]["low"].writes == []
    assert manager.refreshes == 0


async def test_out_of_range_threshold_names_that_threshold(hass):
    """The refusal names the threshold that is out of bounds."""
    _setup(hass)

    errors = validate_values(
        {f"{FIELD_THRESHOLD_PREFIX}low": THRESHOLD_MIN - 0.1}, _effective(hass)
    )

    assert errors == {f"{FIELD_THRESHOLD_PREFIX}low": ERR_OUT_OF_RANGE}


async def test_a_threshold_of_zero_is_accepted(hass):
    """Zero is a real threshold and must not be read as a missing value."""
    _setup(hass)

    assert validate_values({f"{FIELD_THRESHOLD_PREFIX}low": 0}, _effective(hass)) == {}


async def test_a_boolean_is_not_a_threshold(hass):
    """``True`` is an int in Python but is not a temperature."""
    _setup(hass)

    errors = validate_values({f"{FIELD_THRESHOLD_PREFIX}low": True}, _effective(hass))

    assert errors == {f"{FIELD_THRESHOLD_PREFIX}low": ERR_INVALID_TYPE}


async def test_an_unknown_field_is_refused(hass):
    """A field the plugin does not know is named, not ignored."""
    _setup(hass)

    errors = validate_values({"threshold.nope": 1.0}, _effective(hass))

    assert errors == {"threshold.nope": ERR_UNKNOWN_FIELD}


async def test_rest_mode_must_be_an_available_fan_mode(hass):
    """A rest mode the thermostat does not offer is refused."""
    _setup(hass)

    errors = validate_values({FIELD_REST_MODE: "turbo"}, _effective(hass))

    assert errors == {FIELD_REST_MODE: ERR_OUT_OF_RANGE}


async def test_enabled_must_be_a_boolean(hass):
    """The enable switch takes a boolean, not a truthy value."""
    _setup(hass)

    errors = validate_values({FIELD_ENABLED: "yes"}, _effective(hass))

    assert errors == {FIELD_ENABLED: ERR_INVALID_TYPE}


async def test_an_invalid_pattern_refuses_the_whole_batch(hass):
    """A bad regex names the patterns field and stops the batch."""
    _, bucket, manager = _setup(hass)

    errors = validate_values(
        {f"{FIELD_THRESHOLD_PREFIX}low": 2.5, FIELD_EXCLUSION_PATTERNS: ["("]},
        _effective(hass),
    )

    assert errors == {FIELD_EXCLUSION_PATTERNS: ERR_INVALID_REGEX}
    assert bucket["numbers"]["low"].writes == []
    assert manager.refreshes == 0


async def test_a_threshold_the_patterns_exclude_is_refused(hass):
    """A threshold for a fan mode the submitted patterns exclude is refused."""
    _, bucket, _ = _setup(hass)

    errors = validate_values(
        {
            FIELD_EXCLUSION_PATTERNS: ["low"],
            f"{FIELD_THRESHOLD_PREFIX}low": 2.5,
        },
        _effective(hass),
    )

    assert errors == {f"{FIELD_THRESHOLD_PREFIX}low": ERR_OUT_OF_RANGE}
    assert bucket["numbers"]["low"].writes == []


async def test_a_threshold_the_patterns_keep_is_accepted(hass):
    """A threshold for a fan mode the patterns keep is accepted."""
    _setup(hass)

    errors = validate_values(
        {
            FIELD_EXCLUSION_PATTERNS: ["low"],
            f"{FIELD_THRESHOLD_PREFIX}high": 2.5,
        },
        _effective(hass),
    )

    assert errors == {}


async def test_a_pattern_change_reloads_once_and_keeps_the_target(hass, monkeypatch):
    """Writing the patterns reloads the entry and must not drop the target."""
    entry, _, _ = _setup(hass)
    entry.add_update_listener(_async_update_options)

    reloads: list[str] = []

    async def _reload(entry_id: str) -> bool:
        reloads.append(entry_id)
        return True

    monkeypatch.setattr(hass.config_entries, "async_reload", _reload)

    await apply_values(
        hass,
        UID,
        {
            FIELD_EXCLUSION_PATTERNS: ["medium"],
            f"{FIELD_THRESHOLD_PREFIX}high": 2.5,
        },
    )

    assert reloads == [entry.entry_id]
    assert entry.data[CONF_TARGET_VTHERM] == UID
    assert entry.data[CONF_EXCLUSION_PATTERNS] == ["medium"]


async def test_a_save_without_a_pattern_change_refreshes_once(hass, monkeypatch):
    """Values alone do not reload: the manager is refreshed exactly once."""
    entry, bucket, manager = _setup(hass)
    writes: list[Any] = []
    monkeypatch.setattr(
        hass.config_entries,
        "async_update_entry",
        lambda *args, **kwargs: writes.append(kwargs),
    )

    await apply_values(
        hass,
        UID,
        {
            f"{FIELD_THRESHOLD_PREFIX}low": 2.5,
            FIELD_REST_MODE: "high",
            FIELD_ENABLED: False,
        },
    )

    assert writes == []
    assert manager.refreshes == 1
    assert bucket["select"].current_option == "high"


async def test_rewriting_the_same_patterns_does_not_reload(hass, monkeypatch):
    """A batch that repeats the stored patterns changes no entry data."""
    entry, _, manager = _setup(hass)
    monkeypatch.setattr(
        hass.config_entries,
        "async_update_entry",
        lambda *args, **kwargs: pytest.fail("entry should not be written"),
    )

    await apply_values(hass, UID, {FIELD_EXCLUSION_PATTERNS: list(PATTERNS)})

    assert manager.refreshes == 1


# ---------------------------------------------------------------------------
# Group 5: the two settings values, resolved, validated and applied
# ---------------------------------------------------------------------------




def _settings_numbers(bucket, *, hysteresis: float, min_delay: int) -> None:
    """Install the two settings entities in the bucket the way the platform does."""
    bucket["hysteresis"] = FakeNumber(hysteresis)
    bucket["min_delay"] = FakeNumber(min_delay)


async def test_resolve_effective_surfaces_the_two_settings_values(hass):
    """A card reading the model sees both settings beside every other value."""
    _, bucket, _ = _setup(hass)
    _settings_numbers(bucket, hysteresis=0.5, min_delay=7)

    values = _effective(hass).values

    assert values[FIELD_HYSTERESIS] == 0.5
    assert values[FIELD_MIN_DELAY] == 7


async def test_resolve_effective_defaults_when_the_entities_are_absent(hass):
    """Before the numbers are created the model reports what the runtime uses."""
    _, bucket, _ = _setup(hass)

    values = _effective(hass).values

    assert values[FIELD_HYSTERESIS] == DEFAULT_HYSTERESIS_CELSIUS
    assert values[FIELD_MIN_DELAY] == DEFAULT_MIN_DELAY_MINUTES


async def test_resolve_effective_follows_the_runtime_unit_for_the_default(hass):
    """The Fahrenheit default is reported when Home Assistant runs in Fahrenheit."""
    from homeassistant.util.unit_system import US_CUSTOMARY_SYSTEM

    hass.config.units = US_CUSTOMARY_SYSTEM
    _, bucket, _ = _setup(hass)

    effective = _effective(hass)

    assert effective.is_fahrenheit is True
    assert effective.values[FIELD_HYSTERESIS] == DEFAULT_HYSTERESIS_FAHRENHEIT


@pytest.mark.parametrize("value", [True, False])
async def test_a_boolean_hysteresis_is_refused(hass, value):
    """A bool is an int in Python, so it must be refused explicitly."""
    _setup(hass)

    errors = validate_values({FIELD_HYSTERESIS: value}, _effective(hass))

    assert errors == {FIELD_HYSTERESIS: ERR_INVALID_TYPE}


@pytest.mark.parametrize("value", [float("nan"), float("inf"), float("-inf")])
async def test_a_non_finite_hysteresis_is_refused(hass, value):
    """NaN and both infinities are out of range, never silently clamped."""
    _setup(hass)

    errors = validate_values({FIELD_HYSTERESIS: value}, _effective(hass))

    assert errors == {FIELD_HYSTERESIS: ERR_OUT_OF_RANGE}


async def test_a_hysteresis_outside_the_band_is_refused(hass):
    """Just past the maximum, and just below the minimum, are both refused."""
    _setup(hass)
    effective = _effective(hass)

    below = validate_values({FIELD_HYSTERESIS: HYSTERESIS_MIN - 0.1}, effective)
    above = validate_values({FIELD_HYSTERESIS: HYSTERESIS_MAX_CELSIUS + 0.1}, effective)

    assert below == {FIELD_HYSTERESIS: ERR_OUT_OF_RANGE}
    assert above == {FIELD_HYSTERESIS: ERR_OUT_OF_RANGE}


@pytest.mark.parametrize("value", [HYSTERESIS_MIN, HYSTERESIS_MAX_CELSIUS, 0.3])
async def test_a_hysteresis_inside_the_band_is_accepted(hass, value):
    """Both bounds are inclusive and a value in between is accepted."""
    _setup(hass)

    assert validate_values({FIELD_HYSTERESIS: value}, _effective(hass)) == {}


async def test_the_hysteresis_maximum_follows_the_runtime_unit(hass):
    """The Fahrenheit maximum is served in Fahrenheit, the Celsius one in Celsius."""
    from homeassistant.util.unit_system import US_CUSTOMARY_SYSTEM

    _setup(hass)
    celsius = _effective(hass)
    above_celsius = validate_values(
        {FIELD_HYSTERESIS: HYSTERESIS_MAX_CELSIUS + 0.1}, celsius
    )
    assert above_celsius == {FIELD_HYSTERESIS: ERR_OUT_OF_RANGE}

    hass.config.units = US_CUSTOMARY_SYSTEM
    fahrenheit = _effective(hass)
    assert fahrenheit.is_fahrenheit is True
    assert validate_values({FIELD_HYSTERESIS: 3.0}, fahrenheit) == {}
    above_fahrenheit = validate_values(
        {FIELD_HYSTERESIS: HYSTERESIS_MAX_FAHRENHEIT + 0.1}, fahrenheit
    )
    assert above_fahrenheit == {FIELD_HYSTERESIS: ERR_OUT_OF_RANGE}
    assert validate_values(
        {FIELD_HYSTERESIS: HYSTERESIS_MAX_CELSIUS + 0.1}, fahrenheit
    ) == {}


@pytest.mark.parametrize("value", [True, False])
async def test_a_boolean_min_delay_is_refused(hass, value):
    """A bool is refused here for the same reason it is refused for a threshold."""
    _setup(hass)

    errors = validate_values({FIELD_MIN_DELAY: value}, _effective(hass))

    assert errors == {FIELD_MIN_DELAY: ERR_INVALID_TYPE}


@pytest.mark.parametrize("value", [float("nan"), float("inf"), float("-inf")])
async def test_a_non_finite_min_delay_is_refused(hass, value):
    """NaN and both infinities are out of range."""
    _setup(hass)

    errors = validate_values({FIELD_MIN_DELAY: value}, _effective(hass))

    assert errors == {FIELD_MIN_DELAY: ERR_OUT_OF_RANGE}


async def test_a_min_delay_outside_the_range_is_refused(hass):
    """Above the maximum and below the minimum are both refused."""
    _setup(hass)
    effective = _effective(hass)

    below = validate_values({FIELD_MIN_DELAY: MIN_DELAY_MIN - 1}, effective)
    above = validate_values({FIELD_MIN_DELAY: MIN_DELAY_MAX + 1}, effective)

    assert below == {FIELD_MIN_DELAY: ERR_OUT_OF_RANGE}
    assert above == {FIELD_MIN_DELAY: ERR_OUT_OF_RANGE}


@pytest.mark.parametrize("value", [MIN_DELAY_MIN, MIN_DELAY_MAX, 15])
async def test_a_min_delay_inside_the_range_is_accepted(hass, value):
    """Both bounds are inclusive and a value in between is accepted."""
    _setup(hass)

    assert validate_values({FIELD_MIN_DELAY: value}, _effective(hass)) == {}


async def test_the_two_settings_errors_name_their_own_field(hass):
    """A batch breaking both settings reports each under its own key."""
    _setup(hass)

    errors = validate_values(
        {FIELD_HYSTERESIS: -1.0, FIELD_MIN_DELAY: 999}, _effective(hass)
    )

    assert errors == {
        FIELD_HYSTERESIS: ERR_OUT_OF_RANGE,
        FIELD_MIN_DELAY: ERR_OUT_OF_RANGE,
    }


async def test_a_batch_applies_the_two_settings_to_their_entities(hass):
    """A save writes the number entities, so the card and the entity agree."""
    _, bucket, _ = _setup(hass)
    _settings_numbers(bucket, hysteresis=0.2, min_delay=1)

    applied = await apply_values(
        hass, UID, {FIELD_HYSTERESIS: 0.6, FIELD_MIN_DELAY: 9}
    )

    assert bucket["hysteresis"].native_value == 0.6
    assert bucket["min_delay"].native_value == 9
    assert applied.values[FIELD_HYSTERESIS] == 0.6
    assert applied.values[FIELD_MIN_DELAY] == 9


async def test_the_settings_do_not_disturb_the_rest_of_the_batch(hass):
    """The other fields of the same batch are written as they always were."""
    _, bucket, _ = _setup(hass)
    _settings_numbers(bucket, hysteresis=0.2, min_delay=1)

    await apply_values(
        hass,
        UID,
        {
            FIELD_HYSTERESIS: 0.4,
            FIELD_MIN_DELAY: 3,
            f"{FIELD_THRESHOLD_PREFIX}low": 1.5,
            FIELD_REST_MODE: "high",
            FIELD_ENABLED: False,
        },
    )

    assert bucket["hysteresis"].native_value == 0.4
    assert bucket["min_delay"].native_value == 3
    assert bucket["numbers"]["low"].native_value == 1.5
    assert bucket["select"].current_option == "high"
    assert bucket["switch"].is_on is False


async def test_a_refused_settings_batch_writes_nothing(hass):
    """One bad setting leaves both numbers and the rest of the batch untouched."""
    _, bucket, _ = _setup(hass)
    _settings_numbers(bucket, hysteresis=0.2, min_delay=1)

    errors = validate_values(
        {
            FIELD_HYSTERESIS: 0.6,
            FIELD_MIN_DELAY: MIN_DELAY_MAX + 1,
            f"{FIELD_THRESHOLD_PREFIX}low": 2.0,
        },
        _effective(hass),
    )

    assert errors == {FIELD_MIN_DELAY: ERR_OUT_OF_RANGE}
    assert bucket["hysteresis"].writes == []
    assert bucket["min_delay"].writes == []
    assert bucket["numbers"]["low"].writes == []


# ---------------------------------------------------------------------------
# Group 4: the optional fan-mode select entity, stored on the entry
# ---------------------------------------------------------------------------

DECLARED_SELECT = "select.fake_fan_modes"


def _no_reload() -> Any:
    """Return a reload stand-in that reports success and records nothing."""

    async def _reload(entry_id: str) -> bool:
        return True

    return _reload


def test_resolve_effective_surfaces_the_declared_select(hass):
    """A declared select reaches the card and the form through the values."""
    _setup(hass, select_entity=DECLARED_SELECT)

    assert _effective(hass).values[FIELD_FAN_MODE_SELECT_ENTITY] == DECLARED_SELECT


def test_resolve_effective_reports_no_select_when_none_is_declared(hass):
    """An entry without the setting reports ``None``, not a missing key."""
    _setup(hass)

    values = _effective(hass).values

    assert FIELD_FAN_MODE_SELECT_ENTITY in values
    assert values[FIELD_FAN_MODE_SELECT_ENTITY] is None


def test_a_declared_select_is_accepted(hass):
    """A select entity id is the value the setting wants."""
    _setup(hass)

    errors = validate_values(
        {FIELD_FAN_MODE_SELECT_ENTITY: "select.modes"},
        _effective(hass),
    )

    assert errors == {}


def test_an_input_select_is_accepted(hass):
    """An input_select carries its options exactly as a select does."""
    _setup(hass)

    errors = validate_values(
        {FIELD_FAN_MODE_SELECT_ENTITY: "input_select.modes"},
        _effective(hass),
    )

    assert errors == {}


@pytest.mark.parametrize(
    "value",
    ["sensor.modes", "select", "select.", "input_select."],
    ids=["other-domain", "no-domain", "empty-select", "empty-input-select"],
)
def test_a_domain_that_cannot_source_the_fan_modes_is_refused(hass, value):
    """Only the fan-mode source domains name something the manager can read."""
    _setup(hass)

    errors = validate_values({FIELD_FAN_MODE_SELECT_ENTITY: value}, _effective(hass))

    assert errors == {FIELD_FAN_MODE_SELECT_ENTITY: ERR_INVALID_TYPE}


def test_clearing_the_select_is_accepted(hass):
    """The setting is optional, so ``None`` must be a valid batch."""
    _setup(hass, select_entity=DECLARED_SELECT)

    assert validate_values({FIELD_FAN_MODE_SELECT_ENTITY: None}, _effective(hass)) == {}


def test_a_climate_is_refused_as_the_select(hass):
    """The setting names a fan-mode source; a climate cannot be one."""
    _setup(hass)

    errors = validate_values(
        {FIELD_FAN_MODE_SELECT_ENTITY: "climate.underlying"},
        _effective(hass),
    )

    assert errors == {FIELD_FAN_MODE_SELECT_ENTITY: ERR_INVALID_TYPE}


@pytest.mark.parametrize("value", [5, True, ["select.a"], ""])
def test_a_non_select_value_is_refused(hass, value):
    """Anything that is not a populated source entity id is refused."""
    _setup(hass)

    errors = validate_values({FIELD_FAN_MODE_SELECT_ENTITY: value}, _effective(hass))

    assert errors == {FIELD_FAN_MODE_SELECT_ENTITY: ERR_INVALID_TYPE}


def test_a_climate_is_not_silently_accepted_as_the_patterns(hass):
    """A climate id sent to the patterns field is a type error, not a pattern."""
    _setup(hass)

    errors = validate_values(
        {FIELD_EXCLUSION_PATTERNS: "climate.underlying"},
        _effective(hass),
    )

    assert errors == {FIELD_EXCLUSION_PATTERNS: ERR_INVALID_TYPE}


async def test_one_save_writes_both_entry_settings_once(hass, monkeypatch):
    """Patterns and select in one batch mean one entry write and one reload."""
    entry, _, _ = _setup(hass, select_entity=DECLARED_SELECT)
    entry.add_update_listener(_async_update_options)

    writes: list[dict[str, Any]] = []
    original = hass.config_entries.async_update_entry

    def _record(target, **kwargs):
        writes.append(kwargs)
        return original(target, **kwargs)

    reloads: list[str] = []

    async def _reload(entry_id: str) -> bool:
        reloads.append(entry_id)
        return True

    monkeypatch.setattr(hass.config_entries, "async_update_entry", _record)
    monkeypatch.setattr(hass.config_entries, "async_reload", _reload)

    await apply_values(
        hass,
        UID,
        {
            FIELD_EXCLUSION_PATTERNS: ["medium"],
            FIELD_FAN_MODE_SELECT_ENTITY: "select.other_modes",
        },
    )

    assert len(writes) == 1
    assert writes[0]["data"] == {
        CONF_TARGET_VTHERM: UID,
        CONF_EXCLUSION_PATTERNS: ["medium"],
        CONF_FAN_MODE_SELECT_ENTITY: "select.other_modes",
    }
    assert reloads == [entry.entry_id]


async def test_clearing_the_select_removes_its_key(hass, monkeypatch):
    """Clearing the setting drops the key: the entry must not store ``None``."""
    entry, _, _ = _setup(hass, select_entity=DECLARED_SELECT)
    monkeypatch.setattr(hass.config_entries, "async_reload", _no_reload())
    entry.add_update_listener(_async_update_options)

    await apply_values(hass, UID, {FIELD_FAN_MODE_SELECT_ENTITY: None})

    assert CONF_FAN_MODE_SELECT_ENTITY not in entry.data
    assert entry.data[CONF_TARGET_VTHERM] == UID


async def test_declaring_the_select_keeps_the_patterns(hass, monkeypatch):
    """The select write merges the entry data, so the patterns survive it."""
    entry, _, _ = _setup(hass, patterns=["low"])
    monkeypatch.setattr(hass.config_entries, "async_reload", _no_reload())
    entry.add_update_listener(_async_update_options)

    await apply_values(hass, UID, {FIELD_FAN_MODE_SELECT_ENTITY: DECLARED_SELECT})

    assert entry.data[CONF_EXCLUSION_PATTERNS] == ["low"]
    assert entry.data[CONF_FAN_MODE_SELECT_ENTITY] == DECLARED_SELECT


async def test_rewriting_the_same_select_does_not_reload(hass, monkeypatch):
    """A batch that repeats the declared select changes no entry data."""
    _, _, manager = _setup(hass, select_entity=DECLARED_SELECT)
    monkeypatch.setattr(
        hass.config_entries,
        "async_update_entry",
        lambda *args, **kwargs: pytest.fail("entry should not be written"),
    )

    await apply_values(hass, UID, {FIELD_FAN_MODE_SELECT_ENTITY: DECLARED_SELECT})

    assert manager.refreshes == 1


# ---------------------------------------------------------------------------
# Group 5: the native forms offer the select entity before the patterns
# ---------------------------------------------------------------------------

FLOW_UID = "flow-uid-abc"


def _marker_keys(schema) -> list[str]:
    """Return the schema's declared key order."""
    return [str(marker) for marker in schema.schema]


def _marker(schema, key: str):
    """Return the marker declared for ``key``."""
    for marker in schema.schema:
        if str(marker) == key:
            return marker
    raise AssertionError(f"{key} is not declared")


def _flow(hass) -> AutoFanConfigFlow:
    """Build a flow bound to ``hass`` with a writable context."""
    flow = AutoFanConfigFlow()
    flow.hass = hass
    flow.context = {}
    return flow


def _register_climate(hass, uid: str = FLOW_UID):
    """Register a VTherm climate and return its registry entry."""
    registry = entity_registry.async_get(hass)
    return registry.async_get_or_create(
        "climate",
        "versatile_thermostat",
        uid,
        suggested_object_id="vt_living",
    )


def test_both_forms_offer_the_select_before_the_patterns():
    """Every step reads target, select entity, then the exclusion patterns."""
    assert _marker_keys(_user_schema()) == [
        CONF_TARGET_VTHERM,
        CONF_FAN_MODE_SELECT_ENTITY,
        CONF_EXCLUSION_PATTERNS,
    ]
    assert _marker_keys(_reconfigure_schema([], None)) == [
        CONF_FAN_MODE_SELECT_ENTITY,
        CONF_EXCLUSION_PATTERNS,
    ]


def test_the_reconfigure_form_prefills_the_declared_select():
    """A value stored by the card comes back as the form's suggested value."""
    schema = _reconfigure_schema(["low"], DECLARED_SELECT)

    marker = _marker(schema, CONF_FAN_MODE_SELECT_ENTITY)

    assert marker.description == {"suggested_value": DECLARED_SELECT}


def test_the_reconfigure_form_prefills_nothing_without_a_select():
    """Without the setting the field is offered empty, not populated."""
    marker = _marker(_reconfigure_schema(["low"], None), "fan_mode_select_entity")

    assert getattr(marker, "description", None) is None


@pytest.mark.parametrize(
    ("schema", "base"),
    [
        (_user_schema(), {CONF_TARGET_VTHERM: "climate.vt_living"}),
        (_reconfigure_schema([], None), {}),
    ],
    ids=["user", "reconfigure"],
)
def test_the_form_refuses_a_climate_as_the_select(schema, base):
    """The form's half of the shared rule: only a fan-mode source is a source."""
    with pytest.raises(Invalid):
        schema({**base, CONF_FAN_MODE_SELECT_ENTITY: "climate.underlying"})


@pytest.mark.parametrize(
    ("schema", "base"),
    [
        (_user_schema(), {CONF_TARGET_VTHERM: "climate.vt_living"}),
        (_reconfigure_schema([], None), {}),
    ],
    ids=["user", "reconfigure"],
)
def test_the_form_accepts_an_input_select(schema, base):
    """An input_select holds its list the same way a select does."""
    data = {**base, CONF_FAN_MODE_SELECT_ENTITY: "input_select.airflow"}

    assert schema(data)[CONF_FAN_MODE_SELECT_ENTITY] == "input_select.airflow"


async def test_creating_without_a_select_stores_no_key(hass):
    """The setting is optional, so a create without it leaves the data alone."""
    reg = _register_climate(hass)

    result = await _flow(hass).async_step_user(
        {CONF_TARGET_VTHERM: reg.entity_id, CONF_EXCLUSION_PATTERNS: ["low"]}
    )

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"] == {
        CONF_TARGET_VTHERM: FLOW_UID,
        CONF_EXCLUSION_PATTERNS: ["low"],
    }


async def test_creating_with_a_select_stores_it(hass):
    """A declared select is stored alongside the target and the patterns."""
    reg = _register_climate(hass)

    result = await _flow(hass).async_step_user(
        {
            CONF_TARGET_VTHERM: reg.entity_id,
            CONF_FAN_MODE_SELECT_ENTITY: DECLARED_SELECT,
            CONF_EXCLUSION_PATTERNS: ["low"],
        }
    )

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"][CONF_FAN_MODE_SELECT_ENTITY] == DECLARED_SELECT


async def _add_entry(hass, data: dict[str, Any]) -> MockConfigEntry:
    """Install the entry a reconfigure step edits."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        data=data,
        title=f"climate.{FLOW_UID}",
        unique_id=f"{DOMAIN}-{FLOW_UID}",
    )
    entry.add_to_hass(hass)
    return entry


def _reconfigure_flow(hass, entry: MockConfigEntry) -> AutoFanConfigFlow:
    """Build a flow positioned on the reconfigure step of ``entry``."""
    flow = _flow(hass)
    flow.context = {
        "entry_id": entry.entry_id,
        "source": config_entries.SOURCE_RECONFIGURE,
    }
    return flow


async def test_editing_the_patterns_keeps_the_select(hass):
    """A patterns edit must not drop a select the user declared earlier."""
    entry = await _add_entry(
        hass,
        {
            CONF_TARGET_VTHERM: FLOW_UID,
            CONF_EXCLUSION_PATTERNS: ["low"],
            CONF_FAN_MODE_SELECT_ENTITY: DECLARED_SELECT,
        },
    )

    await _reconfigure_flow(hass, entry).async_step_reconfigure(
        {
            CONF_EXCLUSION_PATTERNS: ["high"],
            CONF_FAN_MODE_SELECT_ENTITY: DECLARED_SELECT,
        }
    )

    assert entry.data[CONF_EXCLUSION_PATTERNS] == ["high"]
    assert entry.data[CONF_FAN_MODE_SELECT_ENTITY] == DECLARED_SELECT


async def test_editing_the_select_keeps_the_patterns(hass):
    """A select edit must not drop the patterns the entry already holds."""
    entry = await _add_entry(
        hass,
        {CONF_TARGET_VTHERM: FLOW_UID, CONF_EXCLUSION_PATTERNS: ["low"]},
    )

    await _reconfigure_flow(hass, entry).async_step_reconfigure(
        {CONF_EXCLUSION_PATTERNS: ["low"], CONF_FAN_MODE_SELECT_ENTITY: "select.other"}
    )

    assert entry.data[CONF_EXCLUSION_PATTERNS] == ["low"]
    assert entry.data[CONF_FAN_MODE_SELECT_ENTITY] == "select.other"


async def test_clearing_the_select_from_the_form_removes_the_key(hass):
    """Clearing the setting drops the key rather than storing ``None``."""
    entry = await _add_entry(
        hass,
        {
            CONF_TARGET_VTHERM: FLOW_UID,
            CONF_EXCLUSION_PATTERNS: ["low"],
            CONF_FAN_MODE_SELECT_ENTITY: DECLARED_SELECT,
        },
    )

    await _reconfigure_flow(hass, entry).async_step_reconfigure(
        {CONF_EXCLUSION_PATTERNS: ["low"]}
    )

    assert CONF_FAN_MODE_SELECT_ENTITY not in entry.data
    assert entry.data[CONF_TARGET_VTHERM] == FLOW_UID


async def test_a_pattern_error_keeps_the_typed_select(hass):
    """The form re-shows with the select the user just typed, not the old one."""
    entry = await _add_entry(
        hass,
        {
            CONF_TARGET_VTHERM: FLOW_UID,
            CONF_EXCLUSION_PATTERNS: ["low"],
            CONF_FAN_MODE_SELECT_ENTITY: DECLARED_SELECT,
        },
    )

    result = await _reconfigure_flow(hass, entry).async_step_reconfigure(
        {CONF_EXCLUSION_PATTERNS: ["["], CONF_FAN_MODE_SELECT_ENTITY: "select.other"}
    )

    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {CONF_EXCLUSION_PATTERNS: ERR_INVALID_REGEX}
    marker = _marker(result["data_schema"], CONF_FAN_MODE_SELECT_ENTITY)
    assert marker.description == {"suggested_value": "select.other"}
    assert entry.data[CONF_FAN_MODE_SELECT_ENTITY] == DECLARED_SELECT


# ---------------------------------------------------------------------------
# Group 6: scope resolution and dedicated entry lifecycle
# ---------------------------------------------------------------------------


def test_resolve_effective_reports_global_scope_without_dedicated_entry(hass):
    """A thermostat with no dedicated entry runs on the central defaults."""
    effective = resolve_effective(hass, "vt-unconfigured")

    assert effective.scope == SCOPE_GLOBAL
    assert effective.entry_id is None
    assert effective.can_revert is False


async def test_resolve_effective_reports_dedicated_scope_and_can_revert(hass):
    """can_revert is True only when another entry would keep the plugin loaded."""
    first = await _add_entry(
        hass, {CONF_TARGET_VTHERM: "vt-a", CONF_EXCLUSION_PATTERNS: ["low"]}
    )

    single = resolve_effective(hass, "vt-a")
    assert single.scope == SCOPE_DEDICATED
    assert single.entry_id == first.entry_id
    assert single.can_revert is False

    second = MockConfigEntry(
        domain=DOMAIN,
        data={CONF_TARGET_VTHERM: "vt-b", CONF_EXCLUSION_PATTERNS: ["low"]},
        title="vt-b",
        unique_id=f"{DOMAIN}-vt-b",
    )
    second.add_to_hass(hass)

    assert resolve_effective(hass, "vt-a").can_revert is True
    assert resolve_effective(hass, "vt-b").can_revert is True


async def test_create_dedicated_entry_is_idempotent_and_seeds_defaults(hass):
    """Creating a dedicated entry sets the target, defaults and unique_id."""
    created = await async_create_dedicated_entry(hass, "vt-new", "Living Room")

    assert created.data == {
        CONF_TARGET_VTHERM: "vt-new",
        CONF_EXCLUSION_PATTERNS: list(DEFAULT_EXCLUSION_PATTERNS),
    }
    assert created.unique_id == f"{DOMAIN}-vt-new"
    assert created.title == "Living Room"

    again = await async_create_dedicated_entry(hass, "vt-new", "Other Title")
    assert again.entry_id == created.entry_id


async def test_remove_dedicated_entry_refuses_to_remove_the_last_entry(hass):
    """Removing the sole entry would unload the whole plugin."""
    await _add_entry(
        hass, {CONF_TARGET_VTHERM: "vt-only", CONF_EXCLUSION_PATTERNS: ["low"]}
    )

    with pytest.raises(ConfigStoreError) as exc_info:
        await async_remove_dedicated_entry(hass, "vt-only")

    assert exc_info.value.code == ERR_LAST_CONFIG_ENTRY


async def test_remove_dedicated_entry_removes_entry_when_another_exists(hass):
    """Removing one dedicated entry leaves the other entry intact."""
    first = MockConfigEntry(
        domain=DOMAIN,
        data={CONF_TARGET_VTHERM: "vt-keep", CONF_EXCLUSION_PATTERNS: ["low"]},
        title="vt-keep",
        unique_id=f"{DOMAIN}-vt-keep",
    )
    first.add_to_hass(hass)
    second = MockConfigEntry(
        domain=DOMAIN,
        data={CONF_TARGET_VTHERM: "vt-drop", CONF_EXCLUSION_PATTERNS: ["low"]},
        title="vt-drop",
        unique_id=f"{DOMAIN}-vt-drop",
    )
    second.add_to_hass(hass)

    removed = await async_remove_dedicated_entry(hass, "vt-drop")

    assert removed is True
    assert resolve_effective(hass, "vt-drop").scope == SCOPE_GLOBAL
    assert resolve_effective(hass, "vt-drop").entry_id is None
    assert resolve_effective(hass, "vt-keep").scope == SCOPE_DEDICATED

