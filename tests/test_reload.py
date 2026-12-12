"""Tests for the VTherm reload and the unload cleanup of a plugin entry.

A save reaches the VTherm only when that VTherm reloads, so the reload must
target exactly the entry the saved configuration belongs to. The manager, on
the other hand, is owned by the VTherm and outlives a reload of the plugin
entry, so the unload has to make it forget what the platforms destroyed.
"""

from __future__ import annotations

from typing import Any
from unittest.mock import Mock

from homeassistant.helpers import entity_registry
from pytest_homeassistant_custom_component.common import MockConfigEntry

import custom_components.vtherm_auto_fan_extended as init_module
from custom_components.vtherm_auto_fan_extended import (
    _reload_auto_fan_vtherms,
    _vtherm_entry_id,
)
from custom_components.vtherm_auto_fan_extended.const import (
    CONF_TARGET_VTHERM,
    CONF_THERMOSTAT_CLIMATE,
    CONF_THERMOSTAT_TYPE,
    DOMAIN,
    PLATFORM_SWITCH,
)
from custom_components.vtherm_auto_fan_extended.registry import (
    add_entities_registry,
    entity_bucket,
    managers,
)

UID = "vt-salon"
OTHER_UID = "vt-chambre"


def _plugin_entry(target: str | None = UID) -> MockConfigEntry:
    """Build a plugin config entry naming a target VTherm."""
    data: dict[str, Any] = {}
    if target is not None:
        data[CONF_TARGET_VTHERM] = target
    return MockConfigEntry(domain=DOMAIN, data=data, title="Auto fan")


def _vtherm_entry(thermostat_type: str = CONF_THERMOSTAT_CLIMATE) -> MockConfigEntry:
    """Build a VTherm config entry of the requested type."""
    return MockConfigEntry(
        domain=init_module.VT_DOMAIN,
        data={CONF_THERMOSTAT_TYPE: thermostat_type},
        title="VTherm",
    )


def _register_climate(hass, uid: str, entry: MockConfigEntry) -> None:
    """Register the VTherm climate entity owned by ``entry``."""
    entity_registry.async_get(hass).async_get_or_create(
        "climate",
        init_module.VT_DOMAIN,
        uid,
        suggested_object_id=uid.replace("-", "_"),
        config_entry=entry,
    )


def _record_reloads(hass, monkeypatch, reloads: list[str]) -> None:
    """Make every reload request land in ``reloads`` instead of running."""

    async def _reload(entry_id: str) -> bool:
        reloads.append(entry_id)
        return True

    monkeypatch.setattr(hass.config_entries, "async_reload", _reload)


async def test_the_target_uid_resolves_through_the_entity_registry(hass) -> None:
    """The join from a VTherm unique_id to its config entry needs the registry.

    A VTherm takes its unique_id from its own config entry id, but the entry
    does not keep the unique_id back, so comparing the entry data cannot find
    the VTherm that has to be reloaded.
    """
    entry = _vtherm_entry()
    entry.add_to_hass(hass)
    _register_climate(hass, UID, entry)

    assert _vtherm_entry_id(hass, UID) == entry.entry_id
    assert _vtherm_entry_id(hass, "vt-unknown") is None


async def test_a_save_reloads_only_the_targeted_vtherm(hass, monkeypatch) -> None:
    """Saving one configuration must not restart the other thermostats."""
    salon = _vtherm_entry()
    salon.add_to_hass(hass)
    chambre = _vtherm_entry()
    chambre.add_to_hass(hass)
    _register_climate(hass, UID, salon)
    _register_climate(hass, OTHER_UID, chambre)
    reloads: list[str] = []
    _record_reloads(hass, monkeypatch, reloads)

    await _reload_auto_fan_vtherms(hass, _plugin_entry(UID))

    assert reloads == [salon.entry_id]


async def test_an_unknown_target_reloads_nothing(hass, monkeypatch) -> None:
    """A target that has no climate yet is left to the next reload."""
    other = _vtherm_entry()
    other.add_to_hass(hass)
    reloads: list[str] = []
    _record_reloads(hass, monkeypatch, reloads)

    await _reload_auto_fan_vtherms(hass, _plugin_entry("vt-unknown"))

    assert reloads == []


async def test_without_a_source_entry_every_over_climate_reloads(
    hass, monkeypatch
) -> None:
    """The unconditional path refreshes all over_climate VTherms, nothing else."""
    kept = _vtherm_entry()
    kept.add_to_hass(hass)
    skipped = _vtherm_entry("thermostat_over_valve")
    skipped.add_to_hass(hass)
    other_kept = _vtherm_entry()
    other_kept.add_to_hass(hass)
    reloads: list[str] = []
    _record_reloads(hass, monkeypatch, reloads)

    await _reload_auto_fan_vtherms(hass)

    assert reloads == [kept.entry_id, other_kept.entry_id]


async def test_unload_makes_the_manager_forget_the_destroyed_entities(hass) -> None:
    """A reload rebuilds the entities, so the manager must clear its flags.

    The manager is owned by the VTherm and survives the unload of the plugin
    entry. Keeping the created flags would make every later cycle skip the
    creation and leave the VTherm without any control to save into.
    """
    manager = Mock()
    managers(hass)[UID] = manager
    entity_bucket(hass, UID)["switch"] = object()
    add_entities_registry(hass)[UID] = {PLATFORM_SWITCH: Mock()}
    entry = _plugin_entry()
    entry.add_to_hass(hass)

    assert await init_module.async_unload_entry(hass, entry) is True

    manager.reset_entities.assert_called_once_with()
    assert UID not in add_entities_registry(hass)


async def test_unload_without_a_target_leaves_the_registries_alone(hass) -> None:
    """An entry that names no VTherm has nothing to forget."""
    add_entities_registry(hass)[UID] = {PLATFORM_SWITCH: Mock()}
    entry = _plugin_entry(target=None)
    entry.add_to_hass(hass)

    assert await init_module.async_unload_entry(hass, entry) is True

    assert UID in add_entities_registry(hass)
