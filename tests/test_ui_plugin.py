"""Tests for the declaration of the UI plugin to the VTherm dashboard."""

from __future__ import annotations

import logging
import threading
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import custom_components.vtherm_auto_fan_extended as init_module
from custom_components.vtherm_auto_fan_extended import dashboard as dashboard_module
from custom_components.vtherm_auto_fan_extended.const import (
    BUNDLE_NAME,
    DASHBOARD_DOMAIN,
    DASHBOARD_VERSION,
    DATA_UI_PLUGIN_REGISTERED,
    DOMAIN,
    STATIC_URL,
    UI_PLUGIN_ID,
    WWW_DIR,
)
from custom_components.vtherm_auto_fan_extended.dashboard import (
    async_manifest_version,
    async_register_dashboard,
    async_unregister_dashboard,
    bundle_url,
    manifest_version,
)
from vtherm_api.vtherm_api import VThermAPI


class FakeHttp:
    """Records the static paths registered through hass.http."""

    def __init__(self) -> None:
        """Initialize an empty registration list."""
        self.static_paths: list = []

    async def async_register_static_paths(self, configs) -> None:
        """Record every registered static path."""
        self.static_paths.extend(configs)


class FakeConfigEntries:
    """Minimal config entry manager stub."""

    def __init__(self) -> None:
        """Initialize the unload and query stubs."""
        self.async_unload_platforms = AsyncMock(return_value=True)
        self.async_entries = lambda _domain: []


class FakeConfig:
    """Minimal hass.config stub."""

    def __init__(self, components: list[str]) -> None:
        """Store the set-up components."""
        self.components = components


class FakeHass:
    """Minimal hass stub with data storage, components and http."""

    def __init__(
        self, components: list[str] | None = None, with_http: bool = True
    ) -> None:
        """Initialize the data mapping and the requested components."""
        self.data: dict = {}
        self.config = FakeConfig(
            list(components) if components is not None else [DASHBOARD_DOMAIN]
        )
        self.http = FakeHttp() if with_http else None
        self.config_entries = FakeConfigEntries()
        self.executor_calls: list = []

    async def async_add_executor_job(self, target, *args):
        """Record and execute a synchronous callable off the event loop."""
        self.executor_calls.append(target)
        return target(*args)


@pytest.fixture(autouse=True)
def _reset_vtherm_api():
    """Isolate the shared API instance between tests."""
    VThermAPI._hass = None
    yield
    VThermAPI._hass = None


def _api(hass: FakeHass) -> VThermAPI:
    """Return the shared API instance bound to the fake hass."""
    api = VThermAPI.get_vtherm_api(hass)
    assert api is not None
    return api


def _entry(entry_id: str, *, disabled_by: str | None = None) -> SimpleNamespace:
    """Build a fake config entry accepted by the unload and remove paths."""
    return SimpleNamespace(entry_id=entry_id, data={}, disabled_by=disabled_by)


async def test_absent_dashboard_is_a_silent_noop() -> None:
    """Without the dashboard nothing is served and nothing is declared."""
    hass = FakeHass(components=["versatile_thermostat"])

    assert await async_register_dashboard(hass) is False

    assert hass.http.static_paths == []
    assert _api(hass).get_ui_plugins() == []
    assert hass.data.get(DOMAIN, {}).get(DATA_UI_PLUGIN_REGISTERED) is None


async def test_missing_http_component_is_a_silent_noop() -> None:
    """A dashboard without the http component leaves the integration alone."""
    hass = FakeHass(with_http=False)

    assert await async_register_dashboard(hass) is False
    assert _api(hass).get_ui_plugins() == []


async def test_present_dashboard_serves_the_bundle_and_declares_the_plugin() -> None:
    """The dashboard gets the static route and the plugin declaration."""
    hass = FakeHass()

    assert await async_register_dashboard(hass) is True

    assert len(hass.http.static_paths) == 1
    static_path = hass.http.static_paths[0]
    assert static_path.url_path == STATIC_URL
    assert static_path.path == str(WWW_DIR)
    assert static_path.cache_headers is False

    plugins = _api(hass).get_ui_plugins()
    assert [plugin.id for plugin in plugins] == [UI_PLUGIN_ID]
    assert plugins[0].dashboard_version == DASHBOARD_VERSION
    assert plugins[0].js_url == bundle_url(manifest_version())
    assert hass.data[DOMAIN][DATA_UI_PLUGIN_REGISTERED] is True


async def test_repeated_registration_stays_idempotent() -> None:
    """Setting up twice keeps a single route and a single declaration."""
    hass = FakeHass()

    assert await async_register_dashboard(hass) is True
    assert await async_register_dashboard(hass) is True

    assert len(hass.http.static_paths) == 1
    assert len(_api(hass).get_ui_plugins()) == 1


async def test_registration_restores_a_withdrawn_declaration() -> None:
    """A declaration removed elsewhere is restored instead of being skipped."""
    hass = FakeHass()
    assert await async_register_dashboard(hass) is True

    _api(hass).unregister_ui_plugin(UI_PLUGIN_ID)
    assert _api(hass).get_ui_plugins() == []

    assert await async_register_dashboard(hass) is True
    assert len(_api(hass).get_ui_plugins()) == 1


async def test_three_entries_keep_the_plugin_until_the_last_removal() -> None:
    """The declaration survives reloads and stays until the last entry is removed."""
    hass = FakeHass()
    assert await async_register_dashboard(hass) is True

    data = hass.data.setdefault(DOMAIN, {})
    for entry_id in ("entry-1", "entry-2", "entry-3"):
        data[entry_id] = entry_id

    for entry_id in ("entry-1", "entry-2"):
        entry = _entry(entry_id)
        assert await init_module.async_unload_entry(hass, entry) is True
        await init_module.async_remove_entry(hass, entry)
        assert len(_api(hass).get_ui_plugins()) == 1

    last_entry = _entry("entry-3")
    # Unloading without removal (reload path) keeps the plugin registered.
    assert await init_module.async_unload_entry(hass, last_entry) is True
    assert len(_api(hass).get_ui_plugins()) == 1

    # Removing the last entry withdraws the declaration.
    await init_module.async_remove_entry(hass, last_entry)
    assert _api(hass).get_ui_plugins() == []
    assert hass.data[DOMAIN][DATA_UI_PLUGIN_REGISTERED] is False

    assert await async_register_dashboard(hass) is True
    assert len(_api(hass).get_ui_plugins()) == 1


async def test_disabling_the_last_entry_unregisters_the_plugin() -> None:
    """Disabling the last active config entry withdraws the UI plugin."""
    hass = FakeHass()
    assert await async_register_dashboard(hass) is True
    hass.data.setdefault(DOMAIN, {})["entry-1"] = "entry-1"

    assert (
        await init_module.async_unload_entry(
            hass, _entry("entry-1", disabled_by="user")
        )
        is True
    )
    assert _api(hass).get_ui_plugins() == []
    assert hass.data[DOMAIN][DATA_UI_PLUGIN_REGISTERED] is False


async def test_unregister_without_declaration_is_a_noop() -> None:
    """Withdrawing twice is harmless."""
    hass = FakeHass()

    async_unregister_dashboard(hass)
    async_unregister_dashboard(hass)

    assert _api(hass).get_ui_plugins() == []


def test_served_url_carries_the_manifest_version() -> None:
    """The served URL carries the version read from the manifest."""
    assert manifest_version() == "1.2.0-beta1"
    assert bundle_url(manifest_version()) == f"{STATIC_URL}/{BUNDLE_NAME}?v=1.2.0-beta1"


def test_served_url_differs_between_two_versions() -> None:
    """Two manifest versions produce two distinct URLs."""
    first = bundle_url("0.1.0")
    second = bundle_url("1.1.0")

    assert first == f"{STATIC_URL}/{BUNDLE_NAME}?v=0.1.0"
    assert second == f"{STATIC_URL}/{BUNDLE_NAME}?v=1.1.0"
    assert first != second


async def test_manifest_version_read_runs_in_executor() -> None:
    """Reading manifest.json during registration must go through the executor."""
    hass = FakeHass()

    assert await async_register_dashboard(hass) is True
    assert hass.executor_calls == [manifest_version]

    hass.executor_calls.clear()
    assert await async_register_dashboard(hass, version="9.9.9") is True
    assert hass.executor_calls == []


async def test_async_manifest_version_runs_off_the_event_loop_thread(
    hass, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    """Reading the manifest on a real HomeAssistant instance runs in a worker thread."""
    loop_thread = threading.current_thread()
    caller_threads: list[threading.Thread] = []
    real_manifest_version = dashboard_module.manifest_version

    def _recording_manifest_version() -> str:
        caller_threads.append(threading.current_thread())
        return real_manifest_version()

    monkeypatch.setattr(
        dashboard_module, "manifest_version", _recording_manifest_version
    )
    caplog.set_level(logging.WARNING, logger="homeassistant.util.loop")

    version = await async_manifest_version(hass)

    assert version == real_manifest_version()
    assert len(caller_threads) == 1
    assert caller_threads[0] is not loop_thread
    assert not [
        record
        for record in caplog.records
        if "Detected blocking call" in record.getMessage()
    ]


async def test_register_dashboard_on_real_hass_does_not_block_event_loop(
    hass, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    """Registering the UI plugin on a real hass reads manifest.json off the event loop."""
    loop_thread = threading.current_thread()
    caller_threads: list[threading.Thread] = []
    real_manifest_version = dashboard_module.manifest_version

    def _recording_manifest_version() -> str:
        caller_threads.append(threading.current_thread())
        return real_manifest_version()

    monkeypatch.setattr(
        dashboard_module, "manifest_version", _recording_manifest_version
    )
    hass.config.components.add(DASHBOARD_DOMAIN)
    hass.http = FakeHttp()
    caplog.set_level(logging.WARNING, logger="homeassistant.util.loop")

    assert await async_register_dashboard(hass) is True

    assert len(caller_threads) == 1
    assert caller_threads[0] is not loop_thread
    assert not [
        record
        for record in caplog.records
        if "Detected blocking call" in record.getMessage()
    ]
    plugins = _api(hass).get_ui_plugins()
    assert len(plugins) == 1
    assert plugins[0].js_url == bundle_url(real_manifest_version())
