"""Tests for what the entities leave behind when Home Assistant removes them.

A feature manager finds the entity that holds each setting through the bucket
keyed by its thermostat unique_id: ``numbers[fan_mode]``, ``switch``,
``sensor``, ``select``, ``hysteresis`` and ``min_delay``. The configuration
store reads that same bucket, so a slot that empties itself takes the setting
with it: the value disappears from the resolved configuration and a save naming
it is refused.

Removal is the dangerous moment. Reconciling the threshold numbers removes the
``number`` of a fan_mode before creating its replacement, and that removal is
deferred to a task, so for a moment two entities claim the same slot. An entity
that clears the slot on its way out without checking that the slot is still its
own wipes out the entity that just took it over.
"""

from __future__ import annotations

from typing import Any

from pytest_homeassistant_custom_component.common import MockEntityPlatform

from custom_components.vtherm_auto_fan_extended.number import (
    AutoFanHysteresisNumber,
    AutoFanMinDelayNumber,
    ThresholdNumber,
)
from custom_components.vtherm_auto_fan_extended.registry import entity_bucket
from custom_components.vtherm_auto_fan_extended.select import RestModeSelect
from custom_components.vtherm_auto_fan_extended.sensor import (
    AutoFanCurrentFanModeSensor,
)
from custom_components.vtherm_auto_fan_extended.switch import AutoFanEnableSwitch

UID = "vt-uid-lifecycle"


class FakeManager:
    """The slice of a feature manager the entities actually touch."""

    def __init__(self, hass: Any, fan_modes: list[str]) -> None:
        """Expose the attributes the entities read while being added."""
        self._hass = hass
        self.vtherm_unique_id = UID
        self.available_fan_modes = fan_modes
        self.device_entry = None
        self.refreshes = 0

    @property
    def is_fahrenheit(self) -> bool:
        """Report the Celsius unit the fixtures use."""
        return False

    @property
    def temperature_unit(self) -> str:
        """Report the unit the threshold numbers publish."""
        return "°C"

    async def on_config_changed(self) -> None:
        """Record one refresh."""
        self.refreshes += 1


def _platform(hass) -> MockEntityPlatform:
    """Return a platform able to add entities for real."""
    return MockEntityPlatform(hass)


async def _add(platform: MockEntityPlatform, entity, unique_id: str):
    """Add an entity under its own unique_id and return it."""
    entity._attr_unique_id = unique_id
    await platform.async_add_entities([entity])
    return entity


def _slot(hass, key: str):
    """Return the bucket slot a setting is looked up through."""
    return entity_bucket(hass, UID)[key]


async def test_a_threshold_removed_after_its_replacement_keeps_the_slot(hass):
    """The replacement owns the slot once it registered, so the old one must not clear it."""
    manager = FakeManager(hass, ["low", "high"])
    platform = _platform(hass)

    first = await _add(
        platform, ThresholdNumber(manager, "low", 1.0, "°C"), "threshold_first"
    )
    second = await _add(
        platform, ThresholdNumber(manager, "low", 2.0, "°C"), "threshold_second"
    )
    assert _slot(hass, "numbers")["low"] is second

    await first.async_remove(force_remove=True)

    assert _slot(hass, "numbers")["low"] is second


async def test_a_threshold_clears_its_own_slot_when_it_leaves(hass):
    """The guard must still unregister an entity that really owns the slot."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    entity = await _add(
        platform, ThresholdNumber(manager, "low", 1.0, "°C"), "threshold_only"
    )
    assert _slot(hass, "numbers")["low"] is entity

    await entity.async_remove(force_remove=True)

    assert "low" not in _slot(hass, "numbers")


async def test_a_switch_removed_after_its_replacement_keeps_the_slot(hass):
    """The enable switch follows the same slot rule as the thresholds."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    first = await _add(platform, AutoFanEnableSwitch(manager), "switch_first")
    second = await _add(platform, AutoFanEnableSwitch(manager), "switch_second")
    assert _slot(hass, "switch") is second

    await first.async_remove(force_remove=True)

    assert _slot(hass, "switch") is second


async def test_a_switch_clears_its_own_slot_when_it_leaves(hass):
    """The guard must still unregister the switch that owns the slot."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    entity = await _add(platform, AutoFanEnableSwitch(manager), "switch_only")
    await entity.async_remove(force_remove=True)

    assert _slot(hass, "switch") is None


async def test_a_sensor_removed_after_its_replacement_keeps_the_slot(hass):
    """The current-fan-mode sensor follows the same slot rule."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    first = await _add(
        platform, AutoFanCurrentFanModeSensor(manager), "sensor_first"
    )
    second = await _add(
        platform, AutoFanCurrentFanModeSensor(manager), "sensor_second"
    )
    assert _slot(hass, "sensor") is second

    await first.async_remove(force_remove=True)

    assert _slot(hass, "sensor") is second


async def test_a_sensor_clears_its_own_slot_when_it_leaves(hass):
    """The guard must still unregister the sensor that owns the slot."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    entity = await _add(
        platform, AutoFanCurrentFanModeSensor(manager), "sensor_only"
    )
    await entity.async_remove(force_remove=True)

    assert _slot(hass, "sensor") is None


async def test_a_select_removed_after_its_replacement_keeps_the_slot(hass):
    """The rest-mode select follows the same slot rule."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    first = await _add(platform, RestModeSelect(manager, "low"), "select_first")
    second = await _add(platform, RestModeSelect(manager, "low"), "select_second")
    assert _slot(hass, "select") is second

    await first.async_remove(force_remove=True)

    assert _slot(hass, "select") is second


async def test_a_select_clears_its_own_slot_when_it_leaves(hass):
    """The guard must still unregister the select that owns the slot."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    entity = await _add(platform, RestModeSelect(manager, "low"), "select_only")
    await entity.async_remove(force_remove=True)

    assert _slot(hass, "select") is None


async def test_a_hysteresis_removed_after_its_replacement_keeps_the_slot(hass):
    """The settings numbers already guard their slot, and must keep doing so."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    first = await _add(
        platform, AutoFanHysteresisNumber(manager, "°C"), "hysteresis_first"
    )
    second = await _add(
        platform, AutoFanHysteresisNumber(manager, "°C"), "hysteresis_second"
    )
    await first.async_remove(force_remove=True)

    assert _slot(hass, "hysteresis") is second


async def test_a_minimum_delay_removed_after_its_replacement_keeps_the_slot(hass):
    """The minimum delay guards its slot the same way as the hysteresis."""
    manager = FakeManager(hass, ["low"])
    platform = _platform(hass)

    first = await _add(
        platform, AutoFanMinDelayNumber(manager, 1), "min_delay_first"
    )
    second = await _add(
        platform, AutoFanMinDelayNumber(manager, 3), "min_delay_second"
    )
    await first.async_remove(force_remove=True)

    assert _slot(hass, "min_delay") is second
