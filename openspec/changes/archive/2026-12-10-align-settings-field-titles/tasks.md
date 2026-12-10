# Tasks

## 1. Decide the titles

- [x] 1.1 Add a `FIELD_TITLES` map to `ui/src/keys.ts`, typed
  `Readonly<Record<string, MessageKey>>` like the `GROUP_TITLES` map beside it,
  holding one entry per single-line setting: `fan_mode_select_entity` →
  `config.field.fan_mode_select_entity`, `hysteresis` → `config.field.hysteresis`,
  `min_delay` → `config.field.min_delay`. Document why it exists next to the group
  headings, and why the titles reuse the field labels instead of new keys. Verify
  with `npx tsc --noEmit` in `ui/`.

- [x] 1.2 Export a `titleOf(key: string): MessageKey | undefined` helper from the
  same module, so the card never indexes the map directly, and keep the module
  docblock truthful — it already says the module draws "which heading to draw
  above them". Verify with `npx tsc --noEmit` in `ui/`.

## 2. Draw the titles

- [x] 2.1 Add a `.field-title` rule to the style block of `ui/src/config-card.ts`,
  beside the `h3` and `.field` rules: `display: block`, `margin: 0 0 8px`, and the
  `h3` typography — `0.875rem`, weight 500, `letter-spacing: 0.04em`,
  `text-transform: uppercase`, `color: var(--secondary-text-color)` — with no top
  margin. The `margin: 0 0 8px` mirrors `ha-generic-picker`'s own `label` rule, so
  the entity cell's existing label line and the two new title lines are the same
  height. Verify the file still builds with `npm run build` in `ui/`.

- [x] 2.2 Render the title in `_renderField()` inside `.field`, before the
  `<ha-selector>`, from `titleOf(field.key)`: a `<span class="field-title">` when
  the key has a title and `nothing` otherwise. Keep `.label=${labelOf(field)}`
  bound as it is today, so the accessible name of every control is unchanged.
  Never use `h3`, which `headingsOf` collects. Verify with `npm run build` in `ui/`.

- [x] 2.3 Confirm the thresholds group, the control group and the pattern row are
  unchanged: `FIELD_TITLES` must hold no `threshold.*` key, and
  `_renderPattern()` must keep drawing its own `config.pattern.label` with no
  title. Verify by reading the diff of `ui/src/config-card.ts`.

## 3. Test the titles

- [x] 3.1 Add a test to `ui/test/config-card.test.ts` asserting that each of the
  three settings-row fields is drawn with a title above its control, that the
  titles are the labels of those fields in the served order, and that the title
  element is not an `h3`. Add a `titlesOf(card)` helper beside `headingsOf` and
  `headingOfField`, and reuse `fieldOf`. Verify with `npm test` in `ui/`.

- [x] 3.2 Mutation-verify the new test: remove the title from `_renderField` and
  confirm it fails, then remove one entry from `FIELD_TITLES` and confirm it
  fails, then restore. Verify with `npm test` in `ui/`.

- [x] 3.3 Keep the existing assertions green untouched: `headingsOf(card)` must
  still be exactly `["Control", "Thresholds", "Settings"]`, `headingOfField` must
  still find the group heading, `selectorOf(card, "Hysteresis")` and
  `selectorOf(card, "Minimum delay…")` must still resolve, and `keeps exactly the
  one-line settings on the settings row` must still see the same three labels.
  Verify with `npm test` in `ui/`.

## 4. Rebuild and document

- [x] 4.1 Rebuild the bundle with `npm run build` in `ui/` and commit
  `custom_components/vtherm_auto_fan_extended/www/vtherm-auto-fan-extended.js`
  with the change. Verify the file grew by roughly the new rule and the new map.

- [x] 4.2 Update `documentation/tech-docs/auto-fan-dashboard.md` §5.4 to say that
  the three settings are each drawn with a title above their control, with the
  reason (the entity picker draws its label above the picker while a box-mode
  number draws it inside the box, so a mixed row cannot align without one), the
  `.field-title` declaration, and the note that the titles reuse the field labels
  and are not headings. Verify the markdown renders and the table stays correct.

- [x] 4.3 Add a `### Changed` bullet under `1.2.0-beta1` in `CHANGELOG.md` saying
  the settings of the configuration card are drawn with a title above each
  control and now align. Verify the section reads consistently.

## 5. Validate

- [x] 5.1 Run `openspec validate align-settings-field-titles --strict` and confirm
  it passes.

- [x] 5.2 Run the full suites: `pytest` (283 tests) at the repository root,
  `npm test` in `ui/` (100 + the new tests), and the plugin tests (9). Confirm all
  green.

## 6. Workflow follow-up

- [x] 6.1 Archive the change once every task is complete, then commit and push the
  branch.
