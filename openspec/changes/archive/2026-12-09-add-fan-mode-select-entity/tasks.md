# Tasks

## 1. Shared identifiers and domain constants

- [x] 1.1 Add `CONF_FAN_MODE_SELECT_ENTITY = "fan_mode_select_entity"` and
      `CONF_UNDERLYING_ENTITY_IDS = "underlying_entity_ids"` to
      `custom_components/vtherm_auto_fan_extended/const.py` next to
      `CONF_TARGET_VTHERM` and `CONF_EXCLUSION_PATTERNS`, each with a one-line
      docstring saying which entry data it belongs to (the second mirrors the
      core's `CONF_UNDERLYING_LIST`, which `vtherm_api` does not export).
      Verify with `python -c "from custom_components.vtherm_auto_fan_extended import const; assert const.CONF_FAN_MODE_SELECT_ENTITY == 'fan_mode_select_entity' and const.CONF_UNDERLYING_ENTITY_IDS == 'underlying_entity_ids'"`.
- [x] 1.2 Add the `SELECT_DOMAIN = "select"` and `CLIMATE_DOMAIN = "climate"`
      constants beside `DASHBOARD_DOMAIN`, and switch `config_flow.py:8` from its
      local `homeassistant.components.climate` import to the shared constant.
      Verify `tests/test_config_store.py` and `tests/test_ui_plugin.py` still pass
      and that the flow loads (`pytest tests/test_ui_plugin.py -q` includes the
      flow's setup).
- [x] 1.3 Add `FIELD_FAN_MODE_SELECT_ENTITY` and `KIND_ENTITY = "entity"` to the
      existing `FIELD_*` / `KIND_*` blocks, keeping the banners' wording accurate
      (the `FIELD_*` banner says a field and its value always travel together;
      the new one obeys it). Verify with
      `python -c "from custom_components.vtherm_auto_fan_extended import const; print(const.FIELD_FAN_MODE_SELECT_ENTITY, const.KIND_ENTITY)"`.

## 2. Pure fan-mode source resolution

- [x] 2.1 Add a frozen `FanModeSource` value object to
      `custom_components/vtherm_auto_fan_extended/selection.py` holding
      `options: tuple[str, ...]`, `source: str | None` and
      `destination: str | None`, with the module's existing no-Home-Assistant
      rule preserved (no new import). Verify
      `grep -c "homeassistant" custom_components/vtherm_auto_fan_extended/selection.py`
      is still zero.
- [x] 2.2 Add `resolve_fan_mode_source(select_entity_id, select_state,
      select_options, climate_entity_id, climate_fan_modes)` implementing design
      decision 2: the select wins only when it is declared, its state is neither
      `"unavailable"` nor `"unknown"`, and its options are non-empty; otherwise
      the climate supplies the list. Both `source` and `destination` name the
      winning entity, including a climate with no modes. Verify with
      `pytest tests/test_selection.py -q`.
- [x] 2.3 Cover the fallback truth table in `tests/test_selection.py`: usable
      select, `unavailable` select, `unknown` select, empty options, no select
      declared, and neither source usable - each asserting `options`, `source`
      and `destination` together. Verify `pytest tests/test_selection.py -q`
      passes and that the new cases fail if the usability test is inverted.

## 3. Manager: one resolved source, a routed write, widened reporting

- [x] 3.1 Add `_underlying_climate_entity_id()` to `manager.py` per design
      decision 3: read `CONF_UNDERLYING_ENTITY_IDS` from
      `self._vtherm.entry_infos` with `.get()` inside a `try`, keep the first
      entry whose domain is `climate`, and fall back to
      `self._vtherm.entity_id`. Verify with a unit test in
      `tests/test_auto_fan_mode.py` using entry data that holds a switch then a
      climate, and entry data that holds no key at all.
- [x] 3.2 Add the `_read_fan_mode_select_entity_raw()` /
      `_refresh_fan_mode_select_entity()` pair modelled on the existing
      exclusion-patterns pair, reading the declared entity id from the config
      entry and the options from `hass.states` inside a `try`, and degrading to
      `None` when either is unavailable (the `post_init()` constraint of design
      decision 11). Verify with a test that calls `post_init()` with no reachable
      entry and asserts no exception and a `None` select.
      Note: implemented as `_refresh_fan_mode_source()` (design decision 1: one
      resolution, one cached `FanModeSource`) rather than a select-only refresh;
      behaviour and test coverage are as specified.
- [x] 3.3 Cache the resulting `FanModeSource` and make the six existing readers
      consume it: `available_fan_modes` (:213), `is_configured` (:237),
      `_current_thresholds` (:308), `_rest_mode` (:318), `_evaluate` (:384) and
      `ensure_entities` (:544). Call the refresh from `ensure_entities()`
      immediately after `_refresh_exclusion_patterns()` and **before** the
      `fan_modes` guard. Verify with `pytest tests/test_auto_fan_mode.py tests/test_entities.py -q`.
- [x] 3.4 Branch the single write site (:482) on the destination per design
      decision 4: `hass.services.async_call(SELECT_DOMAIN, SERVICE_SELECT_OPTION,
      {"entity_id": ..., ATTR_OPTION: selected}, blocking=True)` when the select
      supplied the list, `async_set_underlying_fan_mode` when the climate did,
      and no write at all when the climate has no modes. Catch `ServiceNotFound`
      and `HomeAssistantError`, warn with the destination and the mode, leave
      `_last_sent_fan_mode` unchanged and stamp `_last_change_at`. Verify with
      tests asserting the target of each branch, and one asserting a raising
      service leaves the last sent mode untouched while advancing the delay
      clock.
- [x] 3.5 Replace the redundancy test with the (mode, destination) pair so a
      source switch is always written, and move the `write_event_log` call after
      the command, rewording it to name the destination. Verify with a test that
      switches the source while the mode string is unchanged and asserts a
      command was sent, and a test that a refused command writes no event.
- [x] 3.6 Declare `fan_mode_source` and `fan_mode_destination` in `_section()`
      and add `source=%s destination=%s` to the `_evaluate()` debug line, keeping
      every existing positional value in place. Verify with a test that the
      section reports both keys as `None` before the first evaluation and names
      the driven entity after it.
      Note: the section reports `fan_mode_destination` as the driven entity
      before the first evaluation, not `None` — that is the default write
      target, so only `fan_mode_source` is unknown pre-resolution. Design
      decision 11 and the `_section()` comment were corrected accordingly.
- [x] 3.7 Widen `is_configured` to "enabled and the effective list is non-empty"
      and update the module docstring from "the underlying climate" to the driven
      entity. Verify with a test where a declared select supplies the modes and
      the climate exposes none, asserting `is_configured` is `True`.
- [x] 3.8 Update `documentation/tech-docs/auto-fan-plugin.md` for the new
      setting, the routed write, the two new `auto_fan` keys and the widened
      eligibility, and `documentation/tech-docs/specifications-fr.md` where it
      states that fan modes come from the underlying climate. Verify every
      attribute name quoted in the docs exists in `_section()`.

## 4. Configuration store: read, validate, apply

- [x] 4.1 Add the new field to `resolve_effective()`'s `values` literal, reading
      the stored value with `.get()` so an absent key reports `None`. Verify with
      `pytest tests/test_config_store.py -q`.
- [x] 4.2 Add the `validate_values()` branch **before** the trailing
      exclusion-patterns `else`, accepting `None` and a `select.*` string and
      refusing anything else with the existing `ERR_INVALID_TYPE`. Verify with
      tests for `None`, `select.x`, `climate.x` and a non-string, and with a test
      proving a `climate.x` value is not silently accepted as a pattern list.
- [x] 4.3 Fold the two entry-data writes in `apply_values()` into one
      `async_update_entry(entry, data={**entry.data, ...})` covering both the
      patterns and the select, keeping the target via the merge, so one save
      triggers one reload; keep the single `manager.on_config_changed()`
      refresh for the no-entry-data-change path. Verify with a test asserting one
      update call and one reload when both fields change in one batch, and that
      `CONF_TARGET_VTHERM` survives.

      Note: the test wraps the original `async_update_entry` instead of replacing
      it, because the reload only fires through the real entry update listener.
- [x] 4.4 Removing the setting must drop the key rather than store `None`; verify
      with a test that saving `None` over a declared select leaves an entry whose
      data has no `fan_mode_select_entity` key.

## 5. Config flow and native translations

- [x] 5.1 Add the optional fan-mode select entity to `_user_schema()` and
      `_reconfigure_schema()`, using an `EntitySelector(domain=SELECT_DOMAIN)`
      with `vol.Optional`, and store it in the entry data only when set. Place it
      **ahead of** the `CONF_EXCLUSION_PATTERNS` entry in both schemas, so the two
      steps read target, select entity, exclusion patterns. Verify that creating
      an entry without it produces the same data as before, with it produces the
      extra key, and that the schema's declared order is the expected one
      (`pytest tests/ -k "config_flow or flow" -q`).
- [x] 5.2 Keep the reconfigure merge intact so a patterns edit preserves the
      select and a select edit preserves the patterns; verify with a test on
      `async_step_reconfigure`'s resulting entry data in both directions.
- [x] 5.3 Add the flow field label and description to `strings.json` and
      `translations/en.json` for both the `user` and `reconfigure` steps. Verify
      the JSON parses and that every key used by the schemas has a label:
      `python -c "import json;[json.load(open(p)) for p in ('custom_components/vtherm_auto_fan_extended/strings.json','custom_components/vtherm_auto_fan_extended/translations/en.json')]"`.
      Note: `translations/fr.json` was updated with the same two keys as well,
      because that file already carries French text for every other field and a
      French card without this label would silently fall back to English.

## 6. Eligibility

- [x] 6.1 Confirm `factory.supports()` already answers `True` for a fan-less
      `over_climate` thermostat, because its `isinstance(dict)` branch tests only
      `CONF_THERMOSTAT_TYPE` and never consults `underlying_fan_modes`; no
      production change is expected. Verify with tests for the four combinations
      (climate with modes, climate without modes and a select declared, climate
      without modes and no select, non-`over_climate` scope), plus the
      `getattr` fallback for a non-`dict` `entry_infos`.
      Note: no production change was needed - the scope test
      already answers True for any over_climate thermostat. Locked in by
      tests/test_factory.py (12 tests).
- [x] 6.2 Confirm the plugin's entities are created for a fan-less climate once
      the declared select publishes its options, through the refreshed
      `ensure_entities()` path; verify with a `tests/test_entities.py` case that
      starts with no modes and adds options afterwards, then asserts the
      threshold numbers and the rest-mode select exist.
      Note: no production change was needed either - `ensure_entities()`
      already refreshes the source before the registry guard. Locked in by
      two tests in tests/test_entities.py (15 tests).

## 7. WebSocket contract

- [x] 7.1 Serve the new field from `_fields_payload()` with `KIND_ENTITY` and a
      `domains: [SELECT_DOMAIN]` filter, keeping it out of the threshold fields
      so it survives a vanished fan mode. Insert it **between** the
      `FIELD_ENABLED` entry and the `FIELD_EXCLUSION_PATTERNS` entry, which is
      what places it there on the card (the general group sorts by rank, and the
      tie is broken by the served order). Verify with
      `pytest tests/test_websocket_api.py -q`, an assertion on the new field's
      `kind` and `domains`, and an assertion that its index in the served list is
      below the exclusion patterns field's index.
      Note: served at index 3, between the enable switch and the
      exclusion patterns, so the card's rank tie keeps it before them.
      Locked in by tests/test_websocket_api.py (21 passing).
- [x] 7.2 Update the "six editable settings" test to seven and keep the
      field↔value parity test holding for the new field. Verify that every served
      field has exactly one value and vice versa, and that the parity test fails
      when the field is served without a value.
      Note: proven by two mutation runs - dropping the served field fails the parity test and the placement test, dropping the resolved value fails the parity, the seven-setting and the unknown-target tests. Locked in by tests/test_websocket_api.py (22 passing).
- [x] 7.3 Document the new field, its kind and its domain filter in
      `documentation/tech-docs/auto-fan-websocket-api.md`. Verify the documented
      payload matches what `ws_get_config` returns in the test fixture.
      Note: the whole document was revised - field table row, unknown-target literal,
      section 3.4 order list, section 5 kind and domains, 5.3, 5.5, 7.1, section 8
      single-write, section 10 (22 tests), section 11 payload - then re-read end to end
      against the live probe payload and the real test fixture.

## 8. UI plugin

- [x] 8.1 Mirror `FIELD_FAN_MODE_SELECT_ENTITY` and `KIND_ENTITY` in
      `ui/src/keys.ts`, and note in its docstring that the parity test covers only
      the three identifiers it actually asserts. Verify
      `cd ui && npm run typecheck` passes.
      Note: FIELD_FAN_MODE_SELECT_ENTITY added between the exclusion patterns and
      the hysteresis; KIND_ENTITY added after KIND_SELECT. The docstring now says the
      parity test covers only the identifier, the attribute and the component domain.
- [x] 8.2 Add the optional `domains?: readonly string[]` to `FieldPayload` in
      `ui/src/config-api.ts`, matching the dashboard SDK's `EntityFilter`, and an
      explicit `KIND_ENTITY` branch in `ui/src/fields.ts` producing an
      `{type: "entity", domains}` definition (never falling through to the text
      default). Verify with a `ui/test` case asserting the produced definition and
      its `domains`, run with `cd ui && npm test`.
      Note: `domains` added to FieldPayload as an optional key matching the
      SDK's EntityFilter, and an explicit KIND_ENTITY case in fields.ts spread
      conditionally so an absent filter stays absent. Three cases in
      ui/test/fields.test.ts; removing the case fails all three, dropping only
      the `domains` spread fails the two that assert it.
- [x] 8.3 Add `config.field.fan_mode_select_entity` to `ui/src/translations.ts`
      in both languages so `labelOf()` does not fall back to the card title.
      Verify with a `ui/test` case asserting the rendered label is not the card
      title.
      Note: the card derives `config.field.<key>` and answers the card title
      when the catalog has no such entry, so both languages carry the key.
      Two cases in ui/test/config-card.test.ts; removing both entries fails both.
- [x] 8.4 Cover the card's own behaviour for the new field: a cleared picker is
      submitted as `null` (never `undefined`, which JSON drops) and an unchanged
      value is not sent. Also assert the field is **drawn above the exclusion
      patterns** without adding a `FIELD_RANKS` entry - the tie at rank `0` must
      resolve to the served order - and that the card applies no reordering of
      its own. Verify with `cd ui && npm test`.
      Note: Four cases in ui/test/config-card.test.ts. Mutations confirmed
      both: `coerce` returning `value` instead of `null` fails the cleared
      picker case; serving the field after the exclusions fails the order case.
- [x] 8.5 Rebuild the bundle with `cd ui && npm run build` and confirm
      `custom_components/vtherm_auto_fan_extended/www/vtherm-auto-fan-extended.js`
      changed and contains the new kind. Verify `npm run typecheck` and
      `pytest tests/test_ui_plugin.py -q` both pass.
      Note: The bundle grew from 64580 to 64889 bytes and now carries the
      "entity" kind branch, its `domains` spread and both new catalogue
      entries. Typecheck silent; tests/test_ui_plugin.py 9 passed.
- [x] 8.6 Document the new editable field, its entity picker and its position
      before the exclusion patterns in `documentation/tech-docs/auto-fan-dashboard.md`.
      Verify the documented field key matches `FIELD_FAN_MODE_SELECT_ENTITY` and
      that the documented order matches the order served in group 7.
      Note: Rewrote sections 1, 5.4, 5.5 (new), 5.6, 7 and 7.2. The new
      subsection documents the served payload, the single-source domain
      filter, the optional `domains`, `undefined` -> `null` -> key removed
      by `apply_values`, and that no existence check happens. The picker
      is documented before `exclusion_patterns` and the stable-sort rank
      tie explains why no `FIELD_RANKS` entry is needed.

- [x] 8.7 Bring section 3 of `documentation/tech-docs/auto-fan-dashboard.md`
      up to date: it still says "les douze mêmes clés" and lists twelve
      rows, while `manager._section()` publishes fourteen. Add
      `fan_mode_source` and `fan_mode_destination` in the order the manager
      publishes them, update the count word, and describe each key's
      meaning.
      Note: Section 3 now announces and lists fourteen keys. `fan_mode_source`
      and `fan_mode_destination` sit after `thresholds` and before
      `effective_hysteresis`, matching the order `_section()` publishes. A new
      paragraph explains both keys: they name the same entity today and only
      diverge before the first resolution (source `None`, destination already
      the thermostat's `entity_id`). Count-word sweep clean; no `douze` left.

- [x] 8.8 Stop the card from drawing its fields as required. `ha-selector`
      defaults `required` to `true`, `_renderField()` never binds it, so every
      field renders with a trailing asterisk and `ha-picker-field` also hides its
      clear button once a value is present - which makes a stored fan-mode
      select entity impossible to remove from the card. Bind `.required` to
      `false` explicitly, with a comment saying why no field of this card is
      required. Verify with a `ui/test` case asserting the rendered
      `ha-selector` carries a falsy `required`, run with `cd ui && npm test`.
      Note: `.required=${false}` is bound in `_renderField()` with a JSDoc
      saying why nothing in the card is required. Two cases in
      `ui/test/config-card.test.ts` cover it: every rendered control is not
      required, and a stored `select` stays removable. The SDK mock leaves
      `required` at `false` - the opposite of the real component - so the file
      defines `ha-selector` with the real default before `defineHaControlMocks()`
      and the default is observable. Mutation-checked: dropping the binding
      fails exactly those two cases (76 passed, 2 failed). Gates green:
      `npm test` 78, `npm run typecheck`, `pytest` 272, `npm run build`
      65400 bytes.

## 9. Release 1.2.0-beta1

- [x] 9.1 Bump `custom_components/vtherm_auto_fan_extended/manifest.json` to
      `1.2.0-beta1` and `ui/package.json` to the same version. Verify with
      `python -c "import json;print(json.load(open('custom_components/vtherm_auto_fan_extended/manifest.json'))['version'])"`.
      Note: `manifest.json`, `ui/package.json` and the two root version fields
      of `ui/package-lock.json` all read `1.2.0-beta1`. `tests/test_ui_plugin.py`
      pinned the served URL to `1.1.0`, so it now asserts the new version; the
      two-version test keeps arbitrary literals because it only needs them to
      differ. `documentation/tech-docs/auto-fan-dashboard.md` quoted the served
      URL, so its example follows. Full suite: 272 passed.
- [x] 9.2 Add the `1.2.0-beta1` section to `CHANGELOG.md` in the file's existing
      voice, covering the setting, the fallback, the routed write, the new
      attributes and the new dashboard field, and stating the release is
      backward-compatible for entries without a select. Verify the section's
      version matches the manifest.
      Note: dated 2026-12-09, matching the two releases already in the file
      and the system date. `[Unreleased]` now compares
      `v1.2.0-beta1...HEAD` and a new `[1.2.0-beta1]` line compares
      `v1.1.0...v1.2.0-beta1`. Section: five `### Added` bullets (setting,
      live re-read and fallback, routed write, the two new keys, the
      dashboard field), one `### Changed` bullet on eligibility, and a
      `**Backward compatibility.**` paragraph. Prose wraps to <= 81 columns;
      the only lines over 88 are the two unbreakable link-reference URLs,
      which is the file's existing convention. Heading version equals the
      manifest's.
- [x] 9.3 Run the full suites - `pytest tests/ -q` and `cd ui && npm run typecheck && npm test` -
      and confirm they pass with no skipped new test.
      Note: `pytest tests/ -q` -> 272 passed, none skipped. UI `npm run
      typecheck` exit 0 and `npm test` -> 76 passed, 5 files. A rebuild
      was run as well and the bundle is still 64889 bytes, so the version
      bump and the changelog entry changed no shipped code.
- [x] 9.4 Run `openspec validate "add-fan-mode-select-entity" --strict` (the
      change name is positional; `--change` is rejected) and fix anything it
      reports. Verify it exits clean.
      Note: exits 0 with `Change 'add-fan-mode-select-entity' is valid`
      and prints no `[INFO]` line, so no delta is being silently parsed
      as a modification of a requirement it does not replace.

## Workflow follow-up

- Archive the change once the release is reviewed and the suites are green.
- Verify the archived result under `openspec/changes/archive/`.

Both done: the change is archived as
`openspec/changes/archive/2026-12-09-add-fan-mode-select-entity/`, its spec
deltas are applied to the main specs (`openspec validate --all --strict` passes
all 8 items), and the tasks, `Note:` blocks and spec scenarios travelled with it.
