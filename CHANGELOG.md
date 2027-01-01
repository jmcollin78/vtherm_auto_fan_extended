# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The released versions below correspond to the git tags of this repository. The
version being prepared is the one declared in
`custom_components/vtherm_auto_fan_extended/manifest.json`; once it is released,
its section is dated and moved here from `[Unreleased]`.

## [Unreleased]

## [1.3.0] — 2027-01-01

### Fixed

- Fan speed selection now uses the VTherm target temperature rather than the
  underlying climate's regulated target (#18, fixes #17). When the VTherm
  target is unavailable, no fan-mode command is sent.

### Upgrade

- Fan speeds may change when the regulated target differs from the VTherm
  target. Review the configured fan-mode thresholds after updating.

### Dependencies and maintenance

- Updated the development dependency on `vtherm_api` to `>=0.15.0`, `colorlog`
  to `6.12.0` and `@vtherm/dashboard-sdk` to `^0.5.2`. The Home Assistant
  version constraint is unchanged.
- Updated the UI development tools to happy-dom 21, TypeScript 7, Vite 8 and
  Vitest 5. UI development now requires Node.js `^22.12.0 || ^24.0.0 ||
  >=26.0.0`.
- Pinned `habluetooth==7.2.2` in test dependencies to keep the Home Assistant
  test plugin compatible.

## [1.2.0] — 2026-12-13

Consolidates all features and fixes introduced in `1.2.0-beta1` (#11, #12) and
adds the following fixes and dependency updates:

### Fixed

- **Non-blocking `manifest.json` read at startup (#14, fixes #13).** Reading the
  integration version in `dashboard.py` now runs in Home Assistant's executor
  thread via `hass.async_add_executor_job`, eliminating the blocking-call
  warning logged during startup.
- **Keep the shared factory registered when reloading the sole config entry
  (#15).** Reloading the only `vtherm_auto_fan_extended` config entry no longer
  unregisters the shared `AutoFanManagerFactory`, dashboard plugin or WebSocket
  commands, and no longer reloads unrelated `over_climate` VTherms. Global
  teardown now runs only when the last active config entry is removed
  (`async_remove_entry`) or disabled (`entry.disabled_by`).

### Changed

- Updated `vtherm_api` dependency constraint to `>=0.14.1` and
  `@vtherm/dashboard-sdk` to `^0.4.0`.

## [1.2.0-beta1] — 2026-12-12

### Added

- **Dedicated vs. central configuration scope on the dashboard card.** When an
  `over_climate` VTherm has no dedicated Auto Fan `ConfigEntry`, the card now
  states that it uses the central configuration, renders all fields read-only,
  and offers a button to personalise the thermostat immediately (creating its
  dedicated `ConfigEntry` via the new `vtherm_auto_fan_extended/config/scope`
  WebSocket command). When another entry exists, a dedicated thermostat can also
  revert to the central configuration; removing the sole remaining entry is
  refused with `last_config_entry`.
- **Optional fan-mode source entity.** A climate may keep its fan speeds in a
  separate `select` entity instead of publishing `fan_modes`, which until now
  locked the auto fan out of it. A new optional `Fan-mode source entity` setting
  declares that entity, in the native config flow and in the dashboard
  configuration card, where it sits before the exclusion patterns. When it is
  declared and usable, its `options` **replace** the `fan_modes` of the
  underlying climate; everything downstream works on that list unchanged — the
  exclusion patterns, the per-`fan_mode` thresholds, the rest-mode select,
  hysteresis, the minimum delay and the coherence guards.
- **The list is re-read every cycle.** The declared select's `options` are read
  from the entity on each evaluation, so a list that appears, changes or empties
  is followed with no reload and no configuration change. A select that reports
  `unavailable` or `unknown`, or that publishes an empty option list, is not
  used: the cycle falls back to the underlying climate and the reported source
  says which entity supplied the modes, so a deliberate fallback is
  distinguishable from a configuration that never declared a select.
- **The command follows the list.** The selected mode is written to the entity
  that supplied it — the `select_option` service of the declared entity's own
  domain, or the climate's own fan-mode command when the modes came from the
  climate. No
  fan-mode command is sent to a climate that exposes none, and a select write
  that fails is logged without being recorded as sent or claimed in the event
  log.
- **The `auto_fan` section gained two keys** — `fan_mode_source` and
  `fan_mode_destination` — naming the entity the modes came from and the one the
  command is written to. Both are declared unconditionally, so a consumer can
  tell an unknown value from a missing key. They name the same entity today and
  are published apart so a later split stays a local change.
- **The configuration card can edit the setting.** The WebSocket contract serves
  it as a new `entity` field kind carrying its domain filter, so the picker and
  the native form restrict to the same domain from a single source.

### Changed

- **The fan-mode source entity may be a `select` or an `input_select`.** Home
  Assistant's `input_select` publishes the same read model as a `select` — the
  current option as the state, the list in `options` — and offers a
  `select_option` service of the same shape, so it is accepted everywhere the
  setting is entered: the native config flow and the card's picker now offer
  both domains. The write path derives the service domain from the declared
  entity instead of hard-coding `select.select_option`, which also fixes a
  latent bug: an `input_select` stored in an entry was written to with
  `select.select_option` and silently ignored. Entries that declare no entity,
  or a `select`, behave exactly as before.
- **The general settings are drawn on two rows.** `Fan-mode source entity`,
  `Hysteresis` and `Minimum delay` keep sharing the first row, and the exclusion
  patterns take a full-width row of their own below them instead of being the
  last cell of the same grid. Each pattern is now an input block of its own,
  three blocks per line, with a compact cross (`×`) delete button per block and
  an action that appends an empty one; the setting is still a list of strings
  and the payload it sends is unchanged — blank blocks are dropped and an
  emptied list is saved as `[]`, so clearing every pattern stays possible. The
  patterns used to share one multi-line control, which grew with the list and
  left the settings beside it floating.
- **The card says when the fan modes it shows are still the saved ones.** The
  per-`fan_mode` thresholds and the rest-mode list are reconciled from the saved
  configuration, so changing `Fan-mode source entity` cannot refresh them before
  a save. While the draft names another entity than the saved one, the card says
  so next to the field and shows, read-only, the modes that entity offers right
  now — its `options` when it is usable, otherwise the `fan_modes` of the
  underlying climate, which is the fallback the plugin itself applies. Nothing
  is sent, no field is created, and the indication goes away at the next save or
  discard.
- **The three settings of the first row line up.** Home Assistant draws the
  label of an entity picker above the picker but the label of a box-mode number
  inside its box, so the first row of the card started one label-height apart
  for `Fan-mode source entity` and for `Hysteresis` and `Minimum delay`. The card
  now draws a title above each of the three, with the metrics of Home
  Assistant's own labels, and the three controls share one top edge. The titles
  reuse the field labels and are not headings, so the card still exposes the same
  three sections.
- **A climate without `fan_modes` is no longer inert.** The auto fan reports
  itself as configured from the effective fan-mode list rather than from the
  climate's own, so a select that supplies the modes is enough, and its entities
  are created or healed as soon as either source provides modes. The scope test
  is unchanged: `over_climate` thermostats only.

### Fixed

- **Live entities are rebound when the target VTherm is reloaded (#11, fixes
  #6).** Reloading a VTherm config entry creates a new `AutoFanFeatureManager`;
  `ensure_entities()` now adopts and rebinds the live entities already in
  `entity_bucket()` instead of trying to recreate them with duplicate unique
  IDs.
- **Saving without a dedicated config entry is refused explicitly.** Calling
  `config/save` for a thermostat that has no dedicated `ConfigEntry` now returns
  a `no_config_entry` error instead of silently discarding entry-level settings.
- **A saved setting is no longer reported as stored when nothing could hold
  it.** The `config/save` command now answers `saved: false` with a
  `not_applied` code per field when the batch named a setting whose control does
  not exist for that thermostat, instead of a blanket success that reverted on
  the next read. The card shows `This setting has no control to be applied to
  yet.` under the field and keeps what was typed.
- **Saving a configuration reloads the right VTherm again.** The reload now
  joins the target `unique_id` to its VTherm config entry through the entity
  registry: the previous comparison of `entry.unique_id` never matched, so a
  save updated the entry but the thermostat kept the old configuration and every
  value appeared to be lost.
- **A reloaded plugin entry recreates its entities cleanly.** The feature
  manager is owned by the VTherm and outlives a reload of the plugin config
  entry, so the unload now clears its created flags, empties its entity bucket
  in place and drops the `async_add_entities` callbacks of the unloaded
  platforms. Entity removal also checks slot ownership before clearing
  `entity_bucket` so a deferred removal cannot wipe out a newer entity.
- **No configuration field is drawn as required.** The card left the `required`
  flag of Home Assistant's selector unbound, and that control defaults it to on,
  so every field carried a required marker and the entity picker hid its clear
  button once a value was stored — which left a declared fan-mode select entity
  with no way out of the card. The flag is now bound to off explicitly, so the
  marker is gone and a stored entity can be cleared and saved away.

**Backward compatibility.** An entry that declares no select behaves exactly as
before: the underlying climate's `fan_modes` are the list, the climate receives
the command, and the two new keys name the climate once the first cycle has run.
No migration is needed — the datum is optional and clearing the setting removes
it from the entry.

## [1.1.0] — 2026-12-09

### Added

- **Configurable hysteresis.** A new `Auto fan hysteresis` number per thermostat
  holds the previously applied fan mode inside a release-only band, so a gap
  hovering on a threshold no longer switches the fan back and forth. A rise is
  still decided by the thresholds alone; only a drop is held, until the gap falls
  by the hysteresis below the applied mode's own threshold. Defaults to `0.2 °C`
  (`0.4 °F`), from `0` to `2 °C` (`3.6 °F`) in `0.1` steps, and restores across
  restarts. `0` is an exact no-op: the selection is then bit-for-bit the one
  without the band.
- **Minimum delay between two fan mode changes.** A new `Auto fan minimum delay`
  number, in minutes, holds a change that comes too soon after the previous one.
  While it is held nothing is written at all — no fan mode sent, no event log, no
  sensor update, no stored pending mode — and only the read model reports the
  held mode and the remaining wait. Defaults to `1` minute, from `0` to `60`, and
  restores across restarts. `0` is an exact no-op, and the heating/cooling
  coherence guard is never delayed: a reversal is always applied at once.
- **Gap computed from the smoothed temperature.** The delta is now measured from
  the thermostat's smoothed temperature (`ema_temperature`) when it publishes
  one, falling back to the raw current temperature otherwise. The value actually
  used is the one reported in the section, so a gap that no longer follows the
  raw sensor can be explained.
- **The `auto_fan` section gained four keys** — `effective_hysteresis`,
  `effective_min_delay`, `withheld_fan_mode` and `withheld_remaining_seconds` —
  and the widget and the configuration card render them. Both settings are served
  with their bounds and their unit, so the card never restates a limit of its own.

**Known limitation when combining both settings.** A rise that the minimum delay
blocks can afterwards be prevented by the hysteresis: by the time the delay
elapses, the applied mode may have re-entered its release band and the rise is
never applied. Keep one of the two settings at `0` when this matters.

## [1.0.0] — 2026-12-09

### Added

- **Versatile Thermostat Dashboard integration.** The integration now declares
  itself as a UI plugin to `vtherm_dashboard`, so the dashboard can load its
  widget and its configuration card. Declared through the passive registry of
  `vtherm_api`; the requested dashboard range is `>=0.3.0-0,<1.0`, and the
  registry is only withdrawn when the last config entry is unloaded.
- **Prebuilt dashboard bundle.** `www/vtherm-auto-fan-extended.js` ships
  compiled with the integration, with the `@vtherm/dashboard-sdk` inlined, so no
  Node.js step is needed to install or upgrade. The file is served under
  `/vtherm_auto_fan_extended_static/`, cache-busted by the manifest version.
- **Read-only widget** (`auto_fan.widget.overview`). Shows the current gap, the
  selected and sent fan mode, the rest mode and every threshold, and states
  plainly when the auto fan is switched off or has not evaluated yet.
- **Configuration card** (`auto_fan.config.auto_fan`). Edits the thresholds, the
  rest mode, the enable switch and the exclusion patterns. The card owns its
  save cycle and draws no dashboard save bar of its own.
- **WebSocket configuration API.** Two admin-only commands,
  `vtherm_auto_fan_extended/config/get` and `vtherm_auto_fan_extended/config/save`,
  carrying a whole batch in one call because the exclusion patterns decide which
  thresholds exist. A refusal is answered as a result with per-field codes rather
  than as a transport error.
- **`auto_fan` attribute section** published on the thermostat entity, so the
  widget reads one self-contained structure instead of assembling the state from
  several entities.

### Changed

- **The configuration card draws its own surface.** The dashboard inserts a
  plugin's configuration contribution as-is: it adds no card around it, and no
  action bar when `save_actions` is `"component"`. The card therefore draws the
  frame a native configuration section draws — a `ha-card` with
  `.card-content` and `.card-actions`, 1240 px wide, using the dashboard's
  `--vtherm-surface` and `--vtherm-border` tokens with Home Assistant's own
  variables as fallbacks — and now looks like the dashboard's other
  configuration widgets instead of a bare block. The frame also covers the
  loading, empty and read-failure states.
- **The enable switch and the rest mode sit in their own section.** They are
  entities, not stored configuration, so they left the "Settings" group for a
  new "Control" section that opens the card, ahead of the thresholds, with the
  switch first. The order is set by the card, not by the order the integration
  serves the fields in.
- **The widget now shows the current and target temperatures behind its gap.**
  Both values use the same Home Assistant temperature unit and precision as the
  displayed gap.
- **The thresholds table of the widget lists only fan modes that have a
  threshold.** A `fan_mode` published with `None` never participates in the
  selection, so it gets no row; drawing it as a dash read like a mode the
  regulation could pick while it cannot. A threshold of `0` is still drawn as
  "inactive", and the table is not drawn at all when no fan mode has one.
- **Thresholds are published per available fan mode.** A fan mode whose
  threshold entity is missing, or whose entity has no value yet, is reported as
  `None` rather than omitted or reported as `0`. `None` means unknown and never
  activates a fan mode; `0` remains a valid, inactive threshold.
- **`vtherm_api` floor raised to `>=0.13.1`** in `requirements_dev.txt`, the
  first release line whose UI plugin registry is byte-identical to the current
  one.
- **Six translation keys that nothing read are gone from the bundle**, shrinking
  it from 58.56 kB to 57.63 kB. They described a widget title, a card icon, two
  field help texts, a reload action and an unavailable state that the cards never
  rendered: the widget contribution has no `title` field at all, the card declares
  its icon literally, the served payload carries no help text and the load failure
  shows its own message.
- `manifest.json` declares `http` and `vtherm_dashboard` in `after_dependencies`
  — load-order hints, not hard dependencies. Without a dashboard the integration
  behaves exactly as before.

### Fixed

- The auto fan section is published while the thermostat is being built. Calling
  the thermostat's own update hook at that point cannot reach a manager that is
  not registered yet, and reads attributes that are assigned only after the
  external managers load; the section is written in place instead.
- Clearing a number box in the configuration card reported a save it had not
  made. The emptied control produced `undefined`, which JSON drops, so the
  integration received an empty batch, found nothing to refuse and answered
  `saved: true` while writing nothing. The card now sends `null` for an empty
  control, which the integration refuses by field, and the batch boundary
  discards any remaining `undefined` value.

### Documentation

- `documentation/tech-docs/auto-fan-dashboard.md` — plugin declaration, version
  range, widget, card scope, required permission and the reload consequence of a
  patterns change.
- `documentation/tech-docs/auto-fan-websocket-api.md` — the two commands, their
  payloads, their per-field error codes and their test coverage.

## [0.1.2] — 2026-08-16

### Fixed

- Device linking for single config entry ownership, for Home Assistant 2026.8.

## [0.1.1] — 2026-08-16

### Fixed

- The auto fan stayed active in non-heating HVAC modes.
- Hassfest manifest and config schema validation.

## [0.1.0] — 2026-08-16

### Added

- First release: the `auto_fan` external feature manager for Versatile
  Thermostat, with one threshold number entity per fan mode.
- Configurable fan mode exclusion list.

[Unreleased]: https://github.com/jmcollin78/vtherm_auto_fan_extended/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/jmcollin78/vtherm_auto_fan_extended/compare/v1.2.0-beta1...v1.2.0
[1.2.0-beta1]: https://github.com/jmcollin78/vtherm_auto_fan_extended/compare/v1.1.0...v1.2.0-beta1
[1.1.0]: https://github.com/jmcollin78/vtherm_auto_fan_extended/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/jmcollin78/vtherm_auto_fan_extended/compare/0.1.2...v1.0.0
[0.1.2]: https://github.com/jmcollin78/vtherm_auto_fan_extended/compare/0.1.1...0.1.2
[0.1.1]: https://github.com/jmcollin78/vtherm_auto_fan_extended/compare/0.1.0...0.1.1
[0.1.0]: https://github.com/jmcollin78/vtherm_auto_fan_extended/releases/tag/0.1.0
