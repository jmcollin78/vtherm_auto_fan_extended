"""The vtherm_auto_fan_extended integration."""

from __future__ import annotations

import asyncio
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import CoreState, HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import helper_integration

from vtherm_api.log_collector import get_vtherm_logger
from vtherm_api.vtherm_api import VThermAPI

from .const import (
    CONF_TARGET_VTHERM,
    CONF_THERMOSTAT_CLIMATE,
    CONF_THERMOSTAT_TYPE,
    DATA_ADD_ENTITIES,
    DATA_ENTITIES,
    DATA_FACTORY_REGISTERED,
    DATA_MANAGERS,
    DATA_UI_PLUGIN_REGISTERED,
    DATA_UI_PLUGIN_URL,
    DATA_UI_STATIC_REGISTERED,
    DATA_WEBSOCKET_REGISTERED,
    DOMAIN,
    FEATURE_MANAGER_AUTO_FAN,
)
from .dashboard import async_register_dashboard, async_unregister_dashboard
from .websocket_api import async_setup_commands, async_unregister_commands
from .factory import AutoFanManagerFactory
from .registry import discard_platforms, get_manager

VT_DOMAIN = "versatile_thermostat"

PLATFORMS = [Platform.NUMBER, Platform.SELECT, Platform.SWITCH, Platform.SENSOR]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

_LOGGER = get_vtherm_logger(__name__)


def _ensure_domain_data(hass: HomeAssistant) -> dict[str, Any]:
    """Return the plugin data storage in hass."""
    return hass.data.setdefault(DOMAIN, {})


def _register_factory(hass: HomeAssistant) -> bool:
    """Register the AutoFan factory in the shared VT API."""
    data = _ensure_domain_data(hass)
    if data.get(DATA_FACTORY_REGISTERED) is True:
        return True

    api = VThermAPI.get_vtherm_api(hass)
    if api is None:
        _LOGGER.warning(
            "Unable to register AutoFan factory because VThermAPI is unavailable"
        )
        return False

    factory = AutoFanManagerFactory()
    if api.get_feature_manager(factory.name) is None:
        api.register_feature_manager(factory)

    data[DATA_FACTORY_REGISTERED] = True
    return True


def _unregister_factory(hass: HomeAssistant) -> None:
    """Unregister the AutoFan factory from the shared VT API."""
    api = VThermAPI.get_vtherm_api(hass)
    if api is not None:
        api.unregister_feature_manager(FEATURE_MANAGER_AUTO_FAN)
    _ensure_domain_data(hass)[DATA_FACTORY_REGISTERED] = False


def _vtherm_entry_id(hass: HomeAssistant, target_uid: str) -> str | None:
    """Return the config entry id of the VTherm a target unique_id names.

    A VTherm takes its ``unique_id`` from its own config entry id, but the
    config entry does not keep the unique_id, so the entity registry is the
    only place the two can be joined.
    """
    ent_reg = er.async_get(hass)
    entity_id = ent_reg.async_get_entity_id(Platform.CLIMATE, VT_DOMAIN, target_uid)
    if entity_id is None:
        return None
    return getattr(ent_reg.async_get(entity_id), "config_entry_id", None)


async def _reload_auto_fan_vtherms(
    hass: HomeAssistant,
    source_entry: ConfigEntry | None = None,
) -> None:
    """Reload over_climate VTherm entries so they pick up the auto fan config."""
    target_uid: str | None = None
    if source_entry is not None:
        target_uid = source_entry.data.get(CONF_TARGET_VTHERM)

    reload_tasks = []
    if target_uid is not None:
        entry_id = _vtherm_entry_id(hass, target_uid)
        if entry_id is not None:
            reload_tasks.append(hass.config_entries.async_reload(entry_id))
    else:
        for entry in hass.config_entries.async_entries(VT_DOMAIN):
            if entry.data.get(CONF_THERMOSTAT_TYPE) != CONF_THERMOSTAT_CLIMATE:
                continue
            reload_tasks.append(hass.config_entries.async_reload(entry.entry_id))

    if reload_tasks:
        await asyncio.gather(*reload_tasks)


async def async_setup(hass: HomeAssistant, config: dict[str, Any]) -> bool:
    """Set up vtherm_auto_fan_extended from YAML."""
    del config
    _register_factory(hass)
    await async_register_dashboard(hass)
    await async_setup_commands(hass)
    return True


async def _cleanup_legacy_helper_devices(
    hass: HomeAssistant, entry: ConfigEntry
) -> None:
    """Detach any historical device this helper wrongly co-owned or forked.

    Older releases attached this plugin's config entry to the VTherm device by
    copying its identifiers into ``device_info``. Core 2026.8 restricts a device
    to a single config entry, so relink the plugin entities to the VTherm source
    device and drop the residual split/fork(s) owned by this entry.
    """

    target_uid = entry.data.get(CONF_TARGET_VTHERM)
    if target_uid is None:
        return

    ent_reg = er.async_get(hass)
    source_device_id: str | None = None
    source_entity_id = ent_reg.async_get_entity_id(
        Platform.CLIMATE, VT_DOMAIN, target_uid
    )
    if source_entity_id is not None:
        source_reg_entry = ent_reg.async_get(source_entity_id)
        if source_reg_entry is not None:
            source_device_id = source_reg_entry.device_id

    remove_helper_devices = getattr(
        helper_integration, "async_remove_helper_devices", None
    )
    if remove_helper_devices is not None:
        if source_device_id is not None:
            remove_helper_devices(
                hass,
                helper_config_entry_id=entry.entry_id,
                source_device_id=source_device_id,
            )
        remove_helper_devices(
            hass,
            helper_config_entry_id=entry.entry_id,
            source_device_id=None,
            remove_all_devices=True,
            keep_device_ids=(
                {source_device_id} if source_device_id is not None else set()
            ),
        )
        return

    # Core 2025.8 to 2026.7: only the per-source helper API is available.
    dev_reg = dr.async_get(hass)
    legacy_device_ids = {
        device.id
        for device in dr.async_entries_for_config_entry(dev_reg, entry.entry_id)
    }
    if source_device_id is not None:
        legacy_device_ids.add(source_device_id)
    for device_id in legacy_device_ids:
        helper_integration.async_remove_helper_config_entry_from_source_device(
            hass,
            helper_config_entry_id=entry.entry_id,
            source_device_id=device_id,
        )


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up vtherm_auto_fan_extended from a config entry."""
    _ensure_domain_data(hass)[entry.entry_id] = entry.entry_id
    _register_factory(hass)
    # The dashboard may have been installed after this integration set up, so the
    # declaration is retried here; it is memoised and cheap once complete.
    await async_register_dashboard(hass)
    await async_setup_commands(hass)

    await _cleanup_legacy_helper_devices(hass, entry)

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    entry.async_on_unload(entry.add_update_listener(_async_update_options))

    # During initial HA startup, VTherm restores its own entries independently.
    if hass.state == CoreState.running:
        await _reload_auto_fan_vtherms(hass, entry)

    return True


async def _async_update_options(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Reload the config entry when options change so new params are picked up."""
    await hass.config_entries.async_reload(entry.entry_id)


_DOMAIN_STATE_KEYS = frozenset(
    {
        DATA_FACTORY_REGISTERED,
        DATA_MANAGERS,
        DATA_ADD_ENTITIES,
        DATA_ENTITIES,
        DATA_UI_STATIC_REGISTERED,
        DATA_UI_PLUGIN_REGISTERED,
        DATA_UI_PLUGIN_URL,
        DATA_WEBSOCKET_REGISTERED,
    }
)


def _has_loaded_entries(hass: HomeAssistant) -> bool:
    """Return True while at least one plugin config entry remains loaded."""
    data = _ensure_domain_data(hass)
    return any(key not in _DOMAIN_STATE_KEYS for key in data)


async def _async_teardown_integration(hass: HomeAssistant) -> None:
    """Unregister shared plugin hooks once no config entry remains active."""
    data = _ensure_domain_data(hass)
    was_registered = bool(data.get(DATA_FACTORY_REGISTERED))
    _unregister_factory(hass)
    async_unregister_dashboard(hass)
    async_unregister_commands(hass)
    if was_registered and getattr(hass, "state", None) == CoreState.running:
        await _reload_auto_fan_vtherms(hass)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a vtherm_auto_fan_extended config entry."""
    await hass.config_entries.async_unload_platforms(entry, PLATFORMS)

    # The manager is owned by the VTherm and outlives this entry, so it must
    # forget the entities the platforms just destroyed; otherwise it would
    # consider them created forever and never create them again after a reload.
    target_uid = entry.data.get(CONF_TARGET_VTHERM)
    if target_uid is not None:
        manager = get_manager(hass, target_uid)
        if manager is not None:
            manager.reset_entities()
        discard_platforms(hass, target_uid)

    data = _ensure_domain_data(hass)
    data.pop(entry.entry_id, None)

    # Home Assistant also calls async_unload_entry during a reload, where the
    # entry is immediately set up again. Tearing down the shared factory on
    # reload would reload every over_climate VTherm while the factory is absent
    # and race with async_setup_entry. Only tear down here when the last active
    # entry is disabled; removal is handled in async_remove_entry.
    if (
        not _has_loaded_entries(hass)
        and getattr(entry, "disabled_by", None) is not None
    ):
        await _async_teardown_integration(hass)

    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Clean up shared plugin hooks when the last active config entry is removed."""
    del entry
    if not _has_loaded_entries(hass):
        await _async_teardown_integration(hass)
