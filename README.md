# Versatile Thermostat — Auto Fan plugin

[![HACS](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
[![GitHub Release](https://img.shields.io/github/release/jmcollin78/vtherm_auto_fan_extended.svg)](https://github.com/jmcollin78/vtherm_auto_fan_extended/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-FFDD00?style=flat-square&logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/jmcollin78)

<p align="center">
  <img src="custom_components/vtherm_auto_fan_extended/brand/icon@2x.png" alt="Auto Fan Logo" width="220" />
</p>

<p align="center">
  <strong>Threshold-based automatic fan control for Versatile Thermostat</strong>
</p>

<p align="center">
Automatically adapt the fan speed of an underlying climate to the temperature gap while keeping every threshold configurable from Home Assistant.
</p>

---

`vtherm_auto_fan_extended` is an external plugin for
[Versatile Thermostat](https://github.com/jmcollin78/versatile_thermostat) (VTherm).

It brings back the historical **auto-fan** feature — automatically driving the fan speed of an underlying climate depending on the temperature gap — as a standalone [Feature Manager](documentation/tech-docs/auto-fan-plugin.md) plugin instead of being hard-coded in the VTherm core.

## What it does

For every `over_climate` VTherm exposing `fan_modes`, the plugin creates a set of configuration entities and, at each control cycle:

1. Computes the temperature gap `dtemp = target − current`.
2. Selects the underlying `fan_mode` whose **activation threshold** is the greatest one that is `> 0` and `≤ |dtemp|`, provided it is coherent with the current HVAC mode (heating/cooling/off).
3. Otherwise it applies the configured **rest** `fan_mode`.
4. The chosen `fan_mode` is only sent to the underlying when it actually changes.

Each `fan_mode` gets its own user-configurable threshold (a threshold of `0` means the `fan_mode` never participates), so non-normalized `fan_modes` (e.g. `on_low` / `on_high` / `auto_low` / `off`) are supported out of the box.

## Requirements

- Home Assistant `2025.8.0+` — the same floor `hacs.json` declares, so HACS refuses an older installation rather than installing a build that cannot run.
- `versatile_thermostat` core with external Feature Manager support
- `vtherm_api >= 0.13.1`. That is the first release whose public UI plugin registry is stable: `register_ui_plugin` / `unregister_ui_plugin` do not exist in `0.9.0`, and no `0.10.x` was ever published.

The dashboard plugin described below is **optional**. It needs
[`vtherm_dashboard`](https://github.com/jmcollin78/vtherm_dashboard) `>= 0.3.0`
and stays inert when that integration is absent: nothing is served, nothing is registered, and no warning is logged for that absence alone.

## Installation

This plugin is **not yet published in the default HACS store**, so it must be added as a **custom repository**.

### HACS (custom repository)

1. Open *HACS* in Home Assistant.
2. Click the top-right menu (⋮) and choose **Custom repositories**.
3. Add the repository URL `https://github.com/jmcollin78/vtherm_auto_fan_extended` and select the **Integration** category, then click **Add**.
4. Search for **Versatile Thermostat Auto Fan** in HACS, install it.
5. Restart Home Assistant.

### Manual

Copy `custom_components/vtherm_auto_fan_extended` into your Home Assistant `config/custom_components/` folder, then restart Home Assistant.


## Configuration

Add the **Versatile Thermostat Auto Fan** integration from *Settings → Devices & Services* and pick the target `over_climate` VTherm. One entry is created per thermostat and exposes, attached to the VTherm device:

- one **`number`** *fan mode threshold* per underlying `fan_mode` (°C or °F, step `0.1`; `0` disables that `fan_mode`);
- one **`select`** *rest mode* (the `fan_mode` used when no threshold is reached);
- one **`switch`** *auto fan* to enable or disable the automation.

Sensible defaults are computed on first creation and can be adjusted from the UI; the values are restored across restarts.

## Exposed attributes

The manager exposes its state under the top-level `auto_fan` attribute section:

- `enabled` — whether the auto fan switch is on
- `current_temperature` — current temperature used by the last evaluation
- `target_temperature` — target temperature used by the last evaluation
- `current_gap` — last temperature gap `dtemp`
- `selected_fan_mode` — `fan_mode` chosen by the algorithm
- `sent_fan_mode` — `fan_mode` last sent to the underlying
- `rest_mode` — configured rest `fan_mode`
- `thresholds` — per `fan_mode` activation thresholds

## Dashboard plugin

When [`vtherm_dashboard`](https://github.com/jmcollin78/vtherm_dashboard) is installed, the integration contributes two native surfaces to it. Both are declared once per Home Assistant instance under the plugin id `auto_fan`, and withdrawn when the last config entry is removed.

### Opening the configuration

Open a compatible thermostat in the VTherm dashboard and select **Auto fan** from the thermostat menu:

![Auto fan entry in the thermostat menu](images/auto-fan-menu.png)

The entry is available only for thermostats detected as compatible with the Auto Fan feature. If the dashboard integration is not installed, this menu item is not registered.

### Configuring Auto Fan

The configuration page is divided into three sections:

- **Control**: turn Auto Fan on or off and select the **Rest mode** used when no threshold is reached.
- **Thresholds**: configure one activation threshold for each available `fan_mode`. A threshold of `0` disables that mode. Modes excluded by the exclusion patterns are not offered.
- **Settings**: maintain the regular-expression **Exclusion patterns** used to remove fan modes from Auto Fan.

Changes are local to the page until **Save** is pressed. A refused save reports the error next to the affected field and keeps the entered values available for correction.

![Auto Fan configuration page](images/auto-fan-config.png)

### Reading the thermostat widget

The read-only **Auto fan** widget is displayed on every compatible thermostat. It shows the values published by the manager, without recomputing the selection:

- **Current temperature** and **Target temperature** explain the displayed **Gap**. These are the temperatures used during the last evaluation.
- **Selected mode** is the mode chosen by the algorithm.
- **Sent mode** is the mode last sent to the underlying climate.
- **Rest mode** is the fallback mode used when no threshold is reached.
- **Thresholds** lists only modes with a known threshold. A threshold of `0` is shown as *inactive*; an unknown threshold is not listed.

When Auto Fan is disabled, the widget indicates that the feature is switched off while still showing the configured thresholds.

![Auto Fan widget on a thermostat](images/thermostat-widget.png)

The configuration card edits the same values as the entities — the per-`fan_mode` thresholds, the rest mode, the enable switch and the exclusion patterns — and saves through this integration's own WebSocket API.

The browser bundle is served from the component itself, at `/vtherm_auto_fan_extended_static/vtherm-auto-fan-extended.js?v=<version>`; the query string carries the integration version so a manifest bump invalidates the cached module.

See the two reference pages, both in French like the rest of `documentation/tech-docs/`:

- [Le plugin de tableau de bord](documentation/tech-docs/auto-fan-dashboard.md)
- [L'API WebSocket de configuration](documentation/tech-docs/auto-fan-websocket-api.md)

## Development

See [documentation/tech-docs/auto-fan-plugin.md](documentation/tech-docs/auto-fan-plugin.md) for the full migration plan and architecture.

Python tests:

```bash
pip install -r requirements_test.txt
pytest
```

TypeScript sources and tests live in `ui/`. The committed bundle under `custom_components/vtherm_auto_fan_extended/www/` is what Home Assistant serves, so rebuild it and commit the result after any change to `ui/src/`:

```bash
npm --prefix ui ci
npm --prefix ui test
npm --prefix ui run typecheck
npm --prefix ui run build
```

Changes between releases are listed in [CHANGELOG.md](CHANGELOG.md).

## Authors

- [@jmcollin78](https://github.com/jmcollin78)

## Support

If this plugin is useful to you, you can support its development here:

<p>
  <a href="https://www.buymeacoffee.com/jmcollin78" target="_blank" rel="noopener noreferrer">
    <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" width="217" height="60" />
  </a>
</p>

## License

MIT — see [LICENSE](LICENSE).
