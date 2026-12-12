# Proposal

## Why

Some climates do not expose their fan speeds as `fan_modes`: the speeds live in
a separate `select` entity, so the underlying climate publishes no `fan_modes`
at all and the auto fan has nothing to work with. The feature can only drive
`over_climate` thermostats whose climate exposes `fan_modes` today, so those
installations are locked out even though the hardware does have several speeds.

## What Changes

- Add an optional **fan-mode select entity** to the configuration entry: a
  `select` entity whose options are the fan speeds the hardware offers. It is
  declared in the native config flow (optional field, `select` domain) and can
  also be edited from the dashboard configuration card.
- Resolve the **effective fan-mode list** at each cycle: the declared select's
  options when the select is usable, otherwise the underlying climate's
  `fan_modes`. Everything downstream keeps working unchanged on that list:
  exclusion-pattern classification, the per-`fan_mode` threshold numbers, the
  rest-mode select, hysteresis, the minimum delay and the coherence guards.
- Route the command to the entity that supplied the list: `climate.set_fan_mode`
  on the underlying climate when the modes come from the climate, or
  `select.select_option` on the declared select when the modes come from it. No
  `fan_mode` command is sent to a climate that has none.
- Report the fan-mode source in the `auto_fan` attributes and in the debug
  trace, so a reader can tell which entity the plugin is driving.
- Serve the new setting through the dashboard WebSocket contract with a new
  `entity` field kind, and mirror it in the UI plugin.
- Eligibility becomes: `over_climate` **and** a usable fan-mode list from
  either source.
- Release `1.2.0-beta1`.

## Capabilities

### New Capabilities

- `fan-mode-source`: how the plugin resolves which entity provides the fan-mode
  list and which entity therefore receives the fan-mode command, including the
  fallback when the declared select is unusable and the live re-read of its
  options.

### Modified Capabilities

- `auto-fan-configuration`: the configuration entry now keeps a third datum
  (the optional fan-mode select entity) with a single storage location, a
  native form field, and a reconfigure step that can change it; eligibility is
  widened from "exposes `fan_modes`" to "has a usable fan-mode list".
- `auto-fan-entities`: the rest-mode select options follow the **effective**
  fan-mode list, not the underlying climate alone, and entity creation self-heals
  as soon as either source provides modes.
- `fan-mode-selection`: the vanished-`fan_mode` fallback and the
  skip-without-usable-inputs rule are stated against the effective list and
  against the entity actually driven.
- `auto-fan-observability`: the `auto_fan` section gains the fan-mode source key,
  and the debug trace names the entity the command was sent to.
- `auto-fan-dashboard`: the configuration card may also edit the fan-mode select
  entity, served as a new `entity` field with its own domain filter, and the
  WebSocket contract carries it through read, validation, refusal and save.

## Impact

- `custom_components/vtherm_auto_fan_extended/`: `const.py` (new config key,
  field key and `entity` kind), `config_flow.py` (optional select selector, user
  and reconfigure schemas), `config_store.py` (effective-list resolution and the
  new field in the read model, validation and apply), `manager.py` (every
  `underlying_fan_modes` read, the write target, the `auto_fan` section),
  `selection.py` (pure effective-list and destination resolution helpers),
  `select.py` (rest-mode options), `factory.py` (eligibility),
  `websocket_api.py` (served field), `manifest.json` and `CHANGELOG.md`
  (1.2.0-beta1).
- `ui/src/keys.ts` and `ui/src/fields.ts`: the new field key and `entity` kind
  must be mirrored; a test asserts Python/TypeScript identifier parity.
- Translations: `strings.json` and `translations/en.json` gain the flow field
  label and description; the UI plugin gains its own message keys.
- Requirements: existing entries stay valid with no select declared, and
  behaviour is unchanged for every installation that works today. No migration
  is needed; the new datum is optional.
- Tests: `test_selection.py` (pure resolution), `test_config_store.py` (read,
  validate, apply), `test_auto_fan_mode.py` (routing and fallback),
  `test_entities.py` (options and self-heal), plus the flow and UI plugin tests.
