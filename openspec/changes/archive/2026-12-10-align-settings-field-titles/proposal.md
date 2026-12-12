# Proposal

## Why

The Settings row of the configuration card draws three controls side by side: the
fan-mode source entity, the hysteresis and the minimum delay. Their boxes do not
line up.

The cause is the control each field is served as. The fan-mode source entity is an
`entity` selector, and Home Assistant's entity picker always draws its label as a
real `<label>` **above** the picker. The hysteresis and the minimum delay are
numbers, and every number the plugin serves is a box-mode number: in box mode Home
Assistant does not draw a label above the control, it forwards the label to the
text input inside the box, where it floats inside the field. The three grid cells
share one row and start at the same top edge, so the two boxes begin one label
height higher than the third and the row reads as broken.

Nothing about the settings themselves is wrong: the values, the bounds, the order
and the labels are correct. Only the vertical placement of the three controls is.

## What Changes

- Draw a title above every control of the Settings row, so the three inputs start
  at the same vertical offset and their boxes align.
- Draw those titles with the card's own typography and spacing, matching the label
  Home Assistant's picker draws above the entity field, rather than as section
  headings: they name one control each, not a group of fields.

No **BREAKING** change: the served field list, the field keys, the value shapes,
the selector payloads and the WebSocket commands are untouched. The controls keep
the labels they already carry, so the accessible name of every input is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `auto-fan-dashboard`: the single-line settings of the configuration card are
  drawn with a title above each control, so the three inputs share one vertical
  offset and align with each other.

## Impact

- `ui/src/keys.ts`: the titles drawn above the single-line settings, beside the
  group headings it already decides, reusing the field labels the catalogues
  already hold so no new text is introduced.
- `ui/src/config-card.ts`: the title element drawn inside a field, before its
  control, and the style that spaces it like the label Home Assistant's picker
  draws.
- `custom_components/vtherm_auto_fan_extended/www/vtherm-auto-fan-extended.js`:
  the rebuilt bundle.
- `ui/test/config-card.test.ts`: the titles, their order and their typography, and
  the fact that they do not become section headings.
- Documentation: the French technical docs that describe the card's settings row,
  and `CHANGELOG.md` under the unreleased `1.2.0-beta1`.
- No Python change: nothing served changes, so the existing Python suites are
  unaffected.
