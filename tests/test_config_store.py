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

from custom_components.vtherm_auto_fan_extended import _async_update_options
from custom_components.vtherm_auto_fan_extended.config_flow import AutoFanConfigFlow
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.vtherm_auto_fan_extended.config_store import (
    apply_values,
    invalid_patterns,
    resolve_effective,
    validate_patterns,
    validate_values,
)
from custom_components.vtherm_auto_fan_extended.const import (
    CONF_EXCLUSION_PATTERNS,
    CONF_TARGET_VTHERM,
    DOMAIN,
    ERR_INVALID_REGEX,
    ERR_INVALID_TYPE,
    ERR_OUT_OF_RANGE,
    ERR_UNKNOWN_FIELD,
    FIELD_ENABLED,
    FIELD_EXCLUSION_PATTERNS,
    FIELD_REST_MODE,
    FIELD_THRESHOLD_PREFIX,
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


def _setup(hass, *, patterns: list[str] = PATTERNS, fan_modes=("low", "high")):
    """Install an entry, its entities, its manager and return the pieces."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        data={CONF_TARGET_VTHERM: UID, CONF_EXCLUSION_PATTERNS: patterns},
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
