# Proposal

## Why

The plugin is fully usable from Home Assistant today — thresholds, rest mode and
the enable switch are four groups of entities on the VTherm device — but a user
who also runs `vtherm_dashboard` has no way to see what the feature is deciding,
nor to tune it from the page where every other VTherm setting lives. The
`auto_fan` custom attribute is already published and already reports the gap,
the selected and the last sent `fan_mode` and the thresholds; nothing surfaces
it, so the user must read raw state attributes to understand a decision.

The dashboard contract is now stable enough to close that gap: dashboard 0.3.1
accepts third-party contributions, negotiates compatibility server-side, and
documents that it will not persist a plugin's own fields. The plugin therefore
has to own the whole configuration cycle itself.

## What Changes

- Register the plugin as a dashboard UI plugin (`vtherm_dashboard` stays
  optional: absent or too old means normal Home Assistant operation, silently).
- Serve the built UI bundle from the component as a versioned ES module.
- Add a read-only **thermostat widget** synthesising the `auto_fan` section:
  temperature gap, selected `fan_mode`, last sent `fan_mode`, effective rest
  mode, current thresholds, and an explicit distinction between missing, zero
  and `false`.
- Add a **thermostat configuration card** that edits the three control groups
  (thresholds, rest mode, enable) and the exclusion patterns, with a real
  **Save** button: the card owns read, local draft, discard and save, and
  declares `save_actions: "component"` so the dashboard draws no footer of its
  own.
- Add a dedicated WebSocket API (`config/get`, `config/save`) behind
  `@require_admin`, validating the whole batch before writing anything and
  answering per-field error codes so a refusal names the faulty control.
- Publish the `auto_fan` section from the moment the feature manager exists,
  even disabled or before `fan_modes` are known, so the widget's discovery has
  one reliable source.
- Publish a real built bundle in `www/` with its sources, since the repository
  has no Node CI.
- No **BREAKING** change: entity `unique_id`s, `entity_id`s, entry model and
  naming are untouched; no `translation_key` is introduced.

## Capabilities

### New Capabilities

- `auto-fan-dashboard`: how the plugin registers itself with
  `vtherm_dashboard`, how a dashboard-side component discovers that a
  thermostat has the feature, what the read-only widget displays, what the
  configuration card edits and how it owns its draft/save cycle, and the
  WebSocket contract that carries reads and writes with their validation,
  authorization and reload semantics.

### Modified Capabilities

- `auto-fan-configuration`: exclusion patterns become editable from the
  dashboard card as well as from the native reconfigure step, sharing one
  validation path and one storage location, and a card write merges into the
  existing entry data instead of replacing it.
- `auto-fan-observability`: the `auto_fan` section is required from feature
  manager creation (not only once an evaluation has run) and becomes the read
  model of the dashboard widget, so every declared key must be present and
  distinguishable when unknown.

## Impact

- **New code**: `custom_components/vtherm_auto_fan_extended/websocket_api.py`,
  a new `ui/` workspace (Vite + Lit + bundled `@vtherm/dashboard-sdk`), the
  built `www/vtherm-auto-fan-extended.js`.
- **Modified code**: `__init__.py` (static path, register/unregister, WebSocket
  setup), `const.py` (dashboard constants), `manifest.json`
  (`after_dependencies`), `manager.py` (publish the section unconditionally),
  `config_flow.py` (share the pattern validation helper).
- **New tests**: `tests/test_websocket_api.py`, `tests/test_ui_plugin.py`,
  `ui/test/{plugin,entities,config-card}.test.ts`.
- **Dependencies**: `vtherm_api` (already required) for
  `register_ui_plugin`; `@vtherm/dashboard-sdk` >= 0.3.0 at build time only,
  embedded in the bundle. No new runtime Python dependency.
- **Packaging**: the built bundle must be committed and shipped inside the
  existing HACS zip; `manifest.json` version, the `?v=` cache-busting token and
  the release notes must agree.
- **Not in scope**: a `global_config` contribution (no global entry exists — every
  entry targets one thermostat), an `auto_fan` card outside the dashboard, any
  change to the regulation or selection algorithms, and any `translation_key`
  migration of existing entities.
