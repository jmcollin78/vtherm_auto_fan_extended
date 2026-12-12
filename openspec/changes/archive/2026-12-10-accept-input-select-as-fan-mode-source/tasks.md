# Tasks

## 1. Shared accepted-domain constant

- [x] 1.1 Add `INPUT_SELECT_DOMAIN = "input_select"` and
  `FAN_MODE_SOURCE_DOMAINS = (SELECT_DOMAIN, INPUT_SELECT_DOMAIN)` to `const.py`,
  and reword the `SELECT_DOMAIN` comment so it names the fan-mode source role
  without claiming exclusivity. Verify with
  `python -c "from custom_components.vtherm_auto_fan_extended.const import FAN_MODE_SOURCE_DOMAINS as d; assert d == ('select', 'input_select'), d"`.

## 2. Native form accepts both domains

- [x] 2.1 Pass `domain=FAN_MODE_SOURCE_DOMAINS` in `_select_selector()`
  (`config_flow.py`) and update its docstring plus the module docstring to name
  both accepted domains while keeping the rejection rationale. Verify with
  `tests/test_config_store.py` and a form test asserting the selector's domain is
  the two-entry list.

## 3. Served descriptor carries both domains

- [x] 3.1 Serve `"domains": list(FAN_MODE_SOURCE_DOMAINS)` from
  `_select_entity_field()` (`websocket_api.py`) and update the docstring. Verify
  with `tests/test_websocket_api.py`: the served `domains` of the fan-mode select
  field equals `list(FAN_MODE_SOURCE_DOMAINS)` (update the existing equality
  against `[SELECT_DOMAIN]`).
- [x] 3.2 Assert in `ui/test/config-card.test.ts` that the served domain list
  reaches `ha-selector` unchanged, using the `ha-selector` test double that is
  defined before the SDK mocks. Verify with `cd ui && npm test`.

## 4. Write path accepts an input_select

- [x] 4.1 Make `_check_select_entity()` (`config_store.py`) accept any entity id
  whose domain is in `FAN_MODE_SOURCE_DOMAINS`, keeping `None` valid and every
  other value `ERR_INVALID_TYPE`; update its docstring. Verify with
  `tests/test_config_store.py`: `input_select.` accepted, `climate.` and
  `sensor.` still refused, `None` still accepted.
- [x] 4.2 Drive the destination's own domain in the write branch of `manager.py`
  (`destination.split(".", 1)[0]`) instead of `SELECT_DOMAIN`, and update the
  module docstring. Verify with `tests/test_auto_fan_mode.py`: a write to an
  `input_select` destination calls `input_select.select_option`, a write to a
  `select` destination still calls `select.select_option`; mutation-check by
  restoring `SELECT_DOMAIN` and confirming the `input_select` test fails.

## 5. Read model and selection

- [x] 5.1 Confirm the read model needs no change and pin it: add a
  `tests/test_selection.py` case where an `input_select`-shaped state (current
  option in `state`, list in `attributes["options"]`) resolves as the source, and
  one where an unusable `input_select` falls back to the climate. Verify with
  `python -m pytest tests/test_selection.py`.

## 6. Wording

- [x] 6.1 Reword the label and `data_description` of the fan-mode select field in
  `strings.json` and in `translations/en.json` / `translations/fr.json`, naming
  both accepted domains, for the `user` and `reconfigure` steps (four occurrences
  per table). Verify by reading the four entries back in each of the three files
  and confirming `strings.json` still parses (`python -m json.tool`), since no
  translation test exists.
- [x] 6.2 Reword `config.field.fan_mode_select_entity` in
  `ui/src/translations.ts` for English and French, then rebuild the bundle
  (`cd ui && npm run build`) and commit the regenerated
  `www/vtherm-auto-fan-extended.js`. Verify with `cd ui && npm test` and by
  checking the bundle size changed.

## 7. Documentation

- [x] 7.1 Update the French technical docs (`documentation/tech-docs/`) where the
  fan-mode source entity is described as a `select` only, so both domains are
  named. Verify by reading the changed sections.
- [x] 7.2 Add an `### Added` or `### Changed` bullet under `[1.2.0-beta1]` in
  `CHANGELOG.md` stating that the fan-mode source entity may be a `select` or an
  `input_select`. Verify by reading the entry.

## 8. Integration checks

- [x] 8.1 Run the four suites green: `python -m pytest`,
  `cd ui && npm test`, `python -m pytest tests/test_ui_plugin.py` and
  `openspec validate --all --strict`. Verify each reports zero failures.

## Workflow follow-up

- Archive the change so `openspec/specs/` reflects the widened requirement.
- Commit on `feat/add-fan-mode-select-entity` with the personal identity and the
  Copilot trailer, then push (no PR, no tag).
