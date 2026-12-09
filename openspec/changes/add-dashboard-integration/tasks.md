# Tasks

## 1. Dashboard registration surface

- [x] 1.1 Add the dashboard constants to `const.py`: dashboard domain, supported version range, static URL, `www` directory and bundle name. Verify with `rtk proxy .venv/bin/python -c "from custom_components.vtherm_auto_fan_extended import const; print(const.DASHBOARD_VERSION)"`.
- [x] 1.2 Declare `http` and `vtherm_dashboard` in `after_dependencies` of `manifest.json` without removing the existing `versatile_thermostat` entry, and verify the JSON parses with `rtk proxy .venv/bin/python -m json.tool custom_components/vtherm_auto_fan_extended/manifest.json`.
- [x] 1.3 Register the static path and call `register_ui_plugin` from `__init__.py`, guarded by `"vtherm_dashboard" in hass.config.components`, memoised per Home Assistant instance, with a silent return when the dashboard is absent. Verify `tests/test_ui_plugin.py` passes with and without the dashboard in `hass.config.components`.
- [x] 1.4 Unregister the UI plugin on last-entry unload and reload the affected thermostats as the existing unload path already does; verify `tests/test_ui_plugin.py` covers the three-entry case and the last-unload case.
- [x] 1.5 Add the manifest version bump to `0.2.0` and confirm the served URL carries it; verify the registered URL differs between two version values in `tests/test_ui_plugin.py`.

## 2. Read model published by the manager

- [x] 2.1 Publish the `auto_fan` section from `post_init` in addition to `on_config_changed`, keeping `ATTR_AUTO_FAN_SECTION` as the single top-level key. Verify `tests/test_auto_fan_mode.py` asserts the section is present right after manager creation.
- [x] 2.2 Declare every documented key of the section even before the first evaluation, with an explicit unknown value instead of a missing key. Verify the same test asserts each key exists and that an unknown gap is not `0`.

## 3. Configuration WebSocket API

- [x] 3.1 Extract the pattern validation currently in `config_flow.py` into a shared helper reused by the config flow and the WebSocket handler. Verify `tests/test_config_store.py` shows the native form and the handler rejecting the same list.
- [x] 3.2 Implement `config/get`: resolve the target entry, return current values plus bounds, step, unit and available rest modes. Verify `tests/test_websocket_api.py` compares the payload against the entities actually present for the thermostat.
- [x] 3.3 Implement `config/save` with whole-batch validation, per-field error codes, a `saved: false` refusal result that is not a transport error, and the effective values returned on success. Verify `tests/test_config_store.py` asserts nothing is written when one field is invalid.
- [x] 3.4 Apply the validated batch by writing the entities and the entry: merge the patterns into `entry.data` via `async_update_entry` without dropping the target, and let the existing update listener reload the entry last. Verify `tests/test_config_store.py` asserts one reload and an unchanged target after a save that changes patterns.
- [x] 3.5 Refuse a threshold naming a `fan_mode` the submitted patterns exclude. Verify `tests/test_config_store.py` covers that combination and asserts no write.
- [x] 3.6 Guard both commands with `@require_admin` and verify `tests/test_websocket_api.py` asserts a non-administrator is refused for the read and for the save.
- [x] 3.7 Register and unregister the commands idempotently so repeated setup does not duplicate them. Verify `tests/test_websocket_api.py` calls setup twice and asserts a single handler.

## 4. UI project and discovery

- [x] 4.1 Create `ui/` with its `package.json`, `vite` config, `tsconfig` and `vitest` setup embedding the SDK, following the repository conventions; verify `rtk proxy npm --prefix ui ci` then `rtk proxy npm --prefix ui run typecheck` succeed.
- [x] 4.2 Implement the presence predicate from the published section with the registry `platform` fallback, pure and synchronous, never matching on display name or entity id. Verify `ui/test/entities.test.ts` covers a feature-bearing thermostat, a thermostat without it, a name containing `auto`, and a manager with no evaluation yet.
- [x] 4.3 Register the widget and the configuration card under the same identifier as in Python, with the card declaring its own save actions. Verify `ui/test/plugin.test.ts` asserts the identifier matches and that no dashboard save footer is expected.
- [x] 4.4 Implement the FR/EN translation module with a defined fallback. Verify `ui/test/plugin.test.ts` asserts a switched language and an unsupported language.

## 5. Read-only widget

- [x] 5.1 Render gap, selected mode, sent mode, rest mode, thresholds and the enabled state from the published section without recomputing the selection. Verify `ui/test/widgets.test.ts` covers an enabled decision, a disabled feature and a section whose keys are unknown.
- [x] 5.2 Distinguish absent from `0` and from `false`, rendering a threshold of `0` as inactive. Verify `ui/test/widgets.test.ts` asserts those three renderings differ.

## 6. Configuration card

- [x] 6.1 Implement the read/edit/discard/save cycle over a local draft, with the save action disabled while the draft equals the loaded values and no write before an explicit save. Verify `ui/test/config-card.test.ts` covers an edit followed by navigation, a discard, and an unchanged draft.
- [x] 6.2 Render the action row right-aligned with the save action last. Verify `ui/test/config-card.test.ts` asserts the action order and the alignment style.
- [x] 6.3 Display per-field refusals next to their control and keep the typed values after a refusal. Verify `ui/test/config-card.test.ts` covers an out-of-range threshold saved together with a valid rest mode change.
- [x] 6.4 Stop offering a threshold whose `fan_mode` a save excluded, without showing it as `0`. Verify `ui/test/config-card.test.ts` covers a patterns save that removes a participant.

## 7. Bundle and distribution

- [x] 7.1 Build the bundle into `custom_components/vtherm_auto_fan_extended/www/` and confirm the SDK is embedded and `emptyOutDir` does not wipe neighbouring assets. Verify `rtk proxy npm --prefix ui run build` then `rtk proxy npx --prefix ui tsc --noEmit` and inspect the emitted imports.
- [x] 7.2 Commit the built bundle alongside its sources, since no workflow installs Node. Verify `rtk git diff --exit-code -- custom_components/vtherm_auto_fan_extended/www/` is clean after a rebuild and that `hacs.json` still ships the component.
- [x] 7.3 Confirm the emitted bundle is reproducible by rebuilding and diffing. Verify the same `rtk git diff --exit-code` command twice.

## 8. Documentation

- [x] 8.1 Document the dashboard integration in the technical docs: registration, version range, widget, card scope, permission required and the reload consequence of a patterns change. Verify every command and value quoted in the page matches the code.
- [x] 8.2 Document the two commands, their payloads and their per-field error codes, and cross-check them against `tests/test_websocket_api.py`. Verify the documented payload keys match the handler.
- [x] 8.3 Update the changelog under an `Unreleased` header consistent with the manifest version. Verify the header and the version agree.

## 9. Integration checks

- [x] 9.1 Run the full Python suite and confirm no regression. Verify with `rtk proxy .venv/bin/python -m pytest tests/`.
- [x] 9.2 Run the UI suite and the typecheck. Verify with `rtk proxy npm --prefix ui test` and `rtk proxy npm --prefix ui run typecheck`.
- [x] 9.3 Run `rtk openspec validate --strict add-dashboard-integration` and confirm no warning remains.
- [ ] 9.4 Record the manual acceptance observations on a test instance: widget values on an enabled and a disabled thermostat, a refused save, a successful save with an unchanged target, and a patterns change that reconciles the thresholds. Verify by quoting what was observed, not by ticking the boxes.

  **Attempted, not satisfied.** A live Home Assistant instance was reachable and is recorded
  here for whoever resumes this task, but it does not run this change, so none of the five
  observations could be made. It was left unticked deliberately: the task requires quoting what
  was observed, and nothing of the new behaviour was observable.

  What the instance actually reported:

  - Entry point: Home Assistant `2026.12.1`, `vtherm_dashboard` loaded at `v0.3.1`.
  - Deployed build: the manifest served by the integration reads `"version": "0.1.2"` — the
    release published before this change, not the `0.2.0` this branch prepares.
  - The new WebSocket surface is absent: `vtherm_auto_fan_extended/config/get` answers
    `Unknown command`.
  - The `auto_fan` attribute section exists, but only in its pre-change shape:
    `{"enabled": true, "current_gap": null, "selected_fan_mode": null, "sent_fan_mode": null,
    "rest_mode": null, "thresholds": {}}` on `climate.thermostat_chambre`, whose switch
    `switch.thermostat_chambre_auto_fan` reads `on`.
  - No threshold entity carries a value, so no `fan_mode` is available to observe:
    all seven `number.thermostat_chambre_fan_mode_threshold_*` entities read `unavailable`
    (with `restored: true`).

  The five required observations remain outstanding: widget values on an enabled and on a
  disabled thermostat, a refused save, a successful save with an unchanged target, and a
  patterns change that reconciles the thresholds. They need `0.2.0` installed on a test
  instance, which was not done here because deploying to a live installation is the owner's
  decision.

  **The one anomaly observed there is explained, and is not a defect.** The empty
  `thresholds` map and the seven `unavailable` numbers were followed up on the same instance:
  `climate.thermostat_chambre` had `state: off` and `fan_modes: []`, because the VTherm
  publishes no fan mode while the climate itself is off (its own
  `specific_states.hvac_off_reason` reads `hvac_off_auto_start_stop`). `_current_thresholds()`
  iterates `underlying_fan_modes`, so an empty list necessarily yields `{}`, and
  `ensure_entities()` returns before `_reconcile_threshold_numbers` for the same reason. Both
  are the specified behaviour, not a regression. The numbers read `restored: true` because the
  `0.1.2` build created them and then stopped recreating them; their `unique_id` scheme
  (`{vtherm_unique_id}_{ENTITY_THRESHOLD_PREFIX}_{slugify(fan_mode)}`) is byte-identical to the
  one on this branch, so `0.2.0` adopts those very registry entries and reconciles them as soon
  as the thermostat publishes its fan modes again. Nothing needs cleaning by hand.

  **One defect was found and fixed while preparing this acceptance**, so that the manual test
  below does not have to rediscover it. Clearing a number box in the configuration card produced
  `undefined`; JSON drops such a key, so the integration received an empty batch, had nothing to
  refuse, wrote nothing, and answered `saved: true` while the card reported success. Fixed in
  commit `475cca6` by sending `null` for an emptied control and refusing `undefined` at the batch
  boundary, with a UI test and a Python test. The fix lives in the UI bundle only, so the
  rebuilt `www/vtherm-auto-fan-extended.js` must be the one deployed for the observation to be
  meaningful.

  Two prerequisites for whichever instance is used next: the bundle in `www/` must ship (it is
  included by `release.yaml`), and Home Assistant must be **restarted** after the upgrade —
  without a restart the manifest keeps reading the previous version and neither WebSocket
  command exists.

## Workflow follow-up

- Archive the change once the review requirements are satisfied, then verify the archived result.
