"""Unit tests for the eligibility answered by the feature-manager factory.

The factory is the sole gate on manager creation in the core, so these tests
lock in which thermostats get an auto fan manager at all. They exercise the
scope test only: the auto fan reads the fan modes of the underlying climate,
which is why the manager is offered to ``over_climate`` thermostats and to
nothing else.
"""

from __future__ import annotations

from typing import Any

import pytest

from custom_components.vtherm_auto_fan_extended.const import (
    CONF_FAN_MODE_SELECT_ENTITY,
    CONF_THERMOSTAT_CLIMATE,
    CONF_THERMOSTAT_TYPE,
    FEATURE_MANAGER_AUTO_FAN,
)
from custom_components.vtherm_auto_fan_extended.factory import (
    AutoFanManagerFactory,
)

OVER_SWITCH = "thermostat_over_switch"
SELECT = "select.quiet"
CLIMATE = "climate.living"


class FakeThermostat:
    """The slice of the runtime the factory is allowed to read."""

    def __init__(
        self,
        entry_infos: Any,
        underlying_fan_modes: list[str] | None = None,
    ) -> None:
        self.entry_infos = entry_infos
        self.underlying_fan_modes = underlying_fan_modes
        self.unique_id = "uid-1"
        self.entity_id = CLIMATE
        self.name = "Living"
        self.hass = object()


def _over_climate(
    select: str | None = None,
    underlying_fan_modes: list[str] | None = None,
) -> FakeThermostat:
    """Build an ``over_climate`` thermostat, optionally with a select."""
    data: dict[str, Any] = {CONF_THERMOSTAT_TYPE: CONF_THERMOSTAT_CLIMATE}
    if select is not None:
        data[CONF_FAN_MODE_SELECT_ENTITY] = select
    return FakeThermostat(data, underlying_fan_modes)


# ---------------------------------------------------------------------------
# Scope eligibility
# ---------------------------------------------------------------------------
def test_supports_over_climate_with_fan_modes() -> None:
    """An over_climate climate that publishes fan modes is eligible."""
    factory = AutoFanManagerFactory()
    assert factory.supports(_over_climate(underlying_fan_modes=["low", "high"])) is True


def test_supports_over_climate_without_modes_and_no_select() -> None:
    """A fan-less over_climate climate is eligible on the scope alone.

    The scope branch tests only the thermostat type, so it never consults the
    fan modes. This is what lets a fan-less climate be created and start its
    cycle work once a select publishes options later.
    """
    factory = AutoFanManagerFactory()
    thermostat = _over_climate(underlying_fan_modes=[])
    assert factory.supports(thermostat) is True


def test_supports_over_climate_without_modes_and_a_select() -> None:
    """Declaring a select keeps a fan-less over_climate climate eligible.

    The key lives in the plugin entry, not in ``entry_infos``, so the answer
    must not depend on it: the scope is what decides.
    """
    factory = AutoFanManagerFactory()
    thermostat = _over_climate(select=SELECT, underlying_fan_modes=[])
    assert factory.supports(thermostat) is True


def test_supports_refuses_a_non_over_climate_scope() -> None:
    """The manager is offered to over_climate thermostats and nothing else."""
    factory = AutoFanManagerFactory()
    thermostat = FakeThermostat(
        {CONF_THERMOSTAT_TYPE: OVER_SWITCH}, underlying_fan_modes=["low", "high"]
    )
    assert factory.supports(thermostat) is False


def test_supports_ignores_the_select_key_on_a_non_over_climate_scope() -> None:
    """A select key on the VTherm entry does not widen the eligible scope.

    The plugin never writes that key into the VTherm entry, so honouring it
    here would only make an unreachable case eligible and would break the
    "only over_climate is eligible" scope.
    """
    factory = AutoFanManagerFactory()
    thermostat = FakeThermostat(
        {
            CONF_THERMOSTAT_TYPE: OVER_SWITCH,
            CONF_FAN_MODE_SELECT_ENTITY: SELECT,
        },
        underlying_fan_modes=[],
    )
    assert factory.supports(thermostat) is False


# ---------------------------------------------------------------------------
# Defensive paths
# ---------------------------------------------------------------------------
def test_supports_is_false_when_entry_infos_cannot_be_read() -> None:
    """A runtime that raises while reading its entry is not claimed."""

    class Exploding:
        @property
        def entry_infos(self):
            raise RuntimeError("boom")

    factory = AutoFanManagerFactory()
    assert factory.supports(Exploding()) is False


def test_supports_falls_back_to_the_runtime_fan_modes() -> None:
    """A non-dict entry falls back to the fan modes the runtime exposes."""
    factory = AutoFanManagerFactory()
    thermostat = FakeThermostat(entry_infos=None, underlying_fan_modes=["low"])
    assert factory.supports(thermostat) is True


def test_supports_fallback_is_false_without_runtime_fan_modes() -> None:
    """The fallback only claims a runtime that actually exposes fan modes."""
    factory = AutoFanManagerFactory()
    thermostat = FakeThermostat(entry_infos=None, underlying_fan_modes=None)
    assert factory.supports(thermostat) is False


# ---------------------------------------------------------------------------
# Identity
# ---------------------------------------------------------------------------
def test_name_is_the_auto_fan_feature_identifier() -> None:
    """The factory announces the feature it creates, for core routing."""
    assert AutoFanManagerFactory().name == FEATURE_MANAGER_AUTO_FAN


def test_create_returns_a_manager_for_the_incoming_thermostat() -> None:
    """Creation is unconditional: the factory is only asked once it agreed."""
    factory = AutoFanManagerFactory()
    thermostat = _over_climate(underlying_fan_modes=["low"])
    manager = factory.create(thermostat)
    assert manager is not None


@pytest.mark.parametrize("modes", [None, []])
def test_fan_less_scopes_never_reach_create(modes) -> None:
    """A refused scope is never asked to create a manager."""
    factory = AutoFanManagerFactory()
    thermostat = FakeThermostat(
        {CONF_THERMOSTAT_TYPE: OVER_SWITCH}, underlying_fan_modes=modes
    )
    assert factory.supports(thermostat) is False
