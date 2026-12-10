# Proposal

## Why

The Settings group of the configuration card puts four fields in one grid: the
fan-mode source entity, the exclusion patterns, the hysteresis and the minimum
delay. The grid fills three columns, so the served order decides the row and
today it reads `[source entity | exclusion patterns | hysteresis]`, with the
minimum delay wrapping alone onto a second line. Nothing about that row is
meaningful.

The exclusion patterns are the reason it looks wrong. Their control is a single
`text_list` widget that grows with the number of patterns: it is intrinsically
tall, it swallows the column it sits in, and the two neighbouring fields are
pushed apart by something they have no relation to. A list of patterns is not a
single-line setting and cannot be laid out as if it were.

Separately, the fan modes offered by the card — the thresholds and the rest
mode — are derived from the **saved** configuration. Picking another source
entity in the card changes nothing until the save is written and the card is
reloaded, so the fan modes the user still sees belong to the entity they just
replaced. The card says nothing about it: the user reads a list that does not
match the entity on screen and has no way to know why.

## What Changes

- Split the Settings group into two rows. The first row holds the three
  single-line settings — fan-mode source entity, hysteresis, minimum delay — in
  that order. The second row holds the exclusion patterns on their own, across
  the full width.
- Draw the exclusion patterns as a row of individual text inputs, three per
  line, with an add button and a per-block delete button, instead of one
  multi-line control. The value sent to the integration is unchanged: the same
  array of strings, with blank blocks dropped.
- Tell the user that the fan modes follow the saved configuration: a hint under
  the source entity field, shown only while the draft differs from the saved
  value, saying that a save is needed to refresh the list.
- Show, next to that hint, an indicative preview of the fan modes the draft
  source entity currently offers, so the user can check the entity they are
  about to save without leaving the card. The preview is read-only and only
  reports modes: the thresholds keep following the saved configuration.

No **BREAKING** change: the served field list, the field keys, the value shapes
and the WebSocket commands are untouched. Only the card's layout and its
wording change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `auto-fan-dashboard`: the configuration card groups its fields into rows, the
  exclusion patterns are drawn as one input per pattern three per line with
  their own add and delete actions, and a change of the fan-mode source entity
  is flagged as needing a save with an indicative preview of the modes found.

## Impact

- `ui/src/keys.ts`: a dedicated group for the exclusion patterns, so the
  Settings row holds exactly the three single-line fields and the patterns get
  their own full-width row. The group has no heading, so the card draws no
  fourth section title.
- `ui/src/config-card.ts`: the patterns renderer, the add and delete actions,
  the save-to-apply hint, the live preview, and an informational notice variant.
- `ui/src/translations.ts`: English and French texts for the add and delete
  actions, the hint and the preview.
- `custom_components/vtherm_auto_fan_extended/www/vtherm-auto-fan-extended.js`:
  the rebuilt bundle.
- `ui/test/config-card.test.ts`: the layout, the add and delete behaviour, the
  hint and the preview.
- Documentation: the French technical docs that describe the card's grid and
  the exclusion patterns, and `CHANGELOG.md` under the unreleased
  `1.2.0-beta1`.
- No Python change: the field list, its order and every served value stay as
  they are, so the existing Python suites are unaffected.
