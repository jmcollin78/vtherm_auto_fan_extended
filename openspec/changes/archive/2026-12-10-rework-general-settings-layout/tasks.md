# Tasks

## 1. Group the exclusion patterns apart from the settings row

- [x] 1.1 Add a fourth group to `ui/src/keys.ts` for the exclusion patterns, return it from `groupOf()`, and leave it out of `GROUP_TITLES` so the group is drawn without a heading. Verify with `npm test` in `ui/` that the group mapping tests still pass and that a new test asserts the patterns key maps to its own group.
- [x] 1.2 Confirm in `ui/src/config-card.ts` that an unlisted group is appended after the ordered ones, and add a test asserting the settings row holds exactly the fan-mode source entity, the hysteresis and the minimum delay, with the patterns drawn below them. Verify with `npm test` in `ui/`.

## 2. Draw one block per exclusion pattern

- [x] 2.1 Add the pattern-block container style to `ui/src/config-card.ts`, three blocks per line and narrower on a narrow card, and a variant of the notice style for a neutral message. Verify with `npm test` in `ui/` that the card still renders.
- [x] 2.2 Draw the exclusion patterns as one text block per pattern with a per-block delete action and a row-level add action, writing the draft's pattern list by index. Verify with a test that adding, editing and deleting a block updates the draft.
- [x] 2.3 Drop blank blocks when the list is saved while preserving the order of the others, and re-coerce through the existing helpers so the dirty and changes bookkeeping is untouched. Verify with a test that a saved list holds no empty entry and keeps the block order.
- [x] 2.4 Cover deleting every block. Verify with a test that the saved list is empty rather than the field being absent.

## 3. Flag a changed fan-mode source entity

- [x] 3.1 Add the message drawn under the fan-mode source entity while the draft differs from the saved value, and remove it when they match again. Verify with tests for the changed, discarded and saved cases.
- [x] 3.2 Add the read-only indication of the options the draft entity offers, reading the entity's options and falling back to the climate's fan modes when the entity is empty, unavailable, unknown, or holds no option. Verify with tests for each fallback.
- [x] 3.3 Confirm the indication never yields an editable field or a threshold for a mode the saved configuration does not hold. Verify with a test that the offered thresholds still follow the saved configuration after a draft change.

## 4. Texts and bundle

- [x] 4.1 Add the new message keys to both catalogues in `ui/src/translations.ts`, English and French, for the add action, the delete action, the save-required message and the indication. Verify with `npm test` in `ui/` that the completeness check passes.
- [x] 4.2 Rebuild the bundle and confirm the new strings are present in it and the replaced ones are gone. Verify by grepping the built file for the new message text.

## 5. Documentation

- [x] 5.1 Rewrite the layout paragraph of `documentation/tech-docs/auto-fan-dashboard.md` so it describes the two rows, the one block per pattern, and the message and indication drawn while the source entity differs from the saved value.
- [x] 5.2 Record the change under the unreleased `1.2.0-beta1` heading of `CHANGELOG.md`.

## 6. Validation

- [x] 6.1 Run the full Python suite, the UI suite and the plugin tests. Verify all three are green and that the plugin version is still the one the tests pin.
- [x] 6.2 Mutation-check the new UI assertions by breaking the behaviour under test and confirming the matching test fails, then restore.

## Workflow follow-up

- [x] 7.1 Archive the change once every task is complete, then commit and push the branch.
