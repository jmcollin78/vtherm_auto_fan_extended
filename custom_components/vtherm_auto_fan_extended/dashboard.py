"""Declare the auto-fan UI plugin to the Versatile Thermostat dashboard.

The plugin is optional: when the dashboard is not installed the integration
keeps working unchanged and this module does nothing.
"""

from __future__ import annotations

import json
from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from vtherm_api.vtherm_api import VThermAPI

from .const import (
    BUNDLE_NAME,
    DASHBOARD_DOMAIN,
    DASHBOARD_VERSION,
    DATA_UI_PLUGIN_REGISTERED,
    DATA_UI_PLUGIN_URL,
    DATA_UI_STATIC_REGISTERED,
    STATIC_URL,
    UI_PLUGIN_ID,
    WWW_DIR,
)
from .registry import domain_data
from vtherm_api.log_collector import get_vtherm_logger

MANIFEST_PATH = Path(__file__).parent / "manifest.json"

_LOGGER = get_vtherm_logger(__name__)


def _declared(api: VThermAPI) -> bool:
    """Tell whether the plugin is still declared in the shared API."""
    return any(plugin.id == UI_PLUGIN_ID for plugin in api.get_ui_plugins())


def manifest_version() -> str:
    """Return the integration version, used to bust the browser cache."""
    with MANIFEST_PATH.open(encoding="utf-8") as manifest_file:
        return str(json.load(manifest_file).get("version", "0"))


async def async_manifest_version(hass: HomeAssistant) -> str:
    """Return the integration version without blocking the event loop."""
    return await hass.async_add_executor_job(manifest_version)


def bundle_url(version: str) -> str:
    """Return the URL the dashboard loads the plugin bundle from."""
    return f"{STATIC_URL}/{BUNDLE_NAME}?v={version}"


def dashboard_available(hass: HomeAssistant) -> bool:
    """Tell whether the dashboard that hosts the plugin is set up."""
    return DASHBOARD_DOMAIN in hass.config.components


async def async_register_dashboard(
    hass: HomeAssistant, version: str | None = None
) -> bool:
    """Serve the bundle and declare the plugin, once per Home Assistant instance.

    Returns ``True`` when the plugin is declared. A missing dashboard, a missing
    ``http`` component or an unavailable API are normal, silent outcomes.
    """
    if not dashboard_available(hass):
        return False

    http = getattr(hass, "http", None)
    if http is None:
        return False

    data = domain_data(hass)
    if data.get(DATA_UI_STATIC_REGISTERED) is not True:
        await http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(WWW_DIR), cache_headers=False)]
        )
        data[DATA_UI_STATIC_REGISTERED] = True

    api = VThermAPI.get_vtherm_api(hass)
    if api is None:
        _LOGGER.warning(
            "Unable to declare the AutoFan UI plugin because VThermAPI is unavailable"
        )
        return False

    plugin_version = (
        version if version is not None else await async_manifest_version(hass)
    )
    url = bundle_url(plugin_version)
    if (
        data.get(DATA_UI_PLUGIN_REGISTERED) is True
        and data.get(DATA_UI_PLUGIN_URL) == url
        and _declared(api)
    ):
        return True
    # Declaring the same identifier again with another URL is refused, so drop the
    # previous declaration first. This also picks up a manifest version change
    # without requiring a Home Assistant restart.
    api.unregister_ui_plugin(UI_PLUGIN_ID)
    api.register_ui_plugin(UI_PLUGIN_ID, url, DASHBOARD_VERSION)
    data[DATA_UI_PLUGIN_REGISTERED] = True
    data[DATA_UI_PLUGIN_URL] = url
    _LOGGER.debug("Declared the AutoFan UI plugin serving %s", url)
    return True


def async_unregister_dashboard(hass: HomeAssistant) -> None:
    """Withdraw the plugin declaration when no config entry remains."""
    data = domain_data(hass)
    if data.get(DATA_UI_PLUGIN_REGISTERED) is not True:
        return

    api = VThermAPI.get_vtherm_api(hass)
    if api is not None:
        api.unregister_ui_plugin(UI_PLUGIN_ID)
    data[DATA_UI_PLUGIN_REGISTERED] = False
    _LOGGER.debug("Withdrew the AutoFan UI plugin declaration")
