# Design

## Context

The settings row of the card is a grid of `.field` cells with
`align-items: start`. Every cell begins at the same top edge, and each cell holds
one `<ha-selector>` and, for one of them, a notice. The three boxes therefore
align only if the three cells have the same number of leading lines.

They do not. The control each field is served as decides where Home Assistant puts
its label, and the plugin serves two different kinds on that row:

- The fan-mode source entity is an `entity` selector. `ha-selector-entity` renders
  `ha-entity-picker`, which renders `ha-generic-picker`, and `ha-entity-picker`
  sets `use-top-label` unconditionally. `ha-generic-picker` then draws a real
  `<label>` above the picker (`label { display: block; margin: 0 0 8px }`) and the
  picker's own value is drawn without a label.
- The hysteresis and the minimum delay are `number` selectors, and `fields.ts`
  always serves a number with `mode: "box"`. `ha-selector-number` computes
  `isBox = selector.number?.mode === "box" || min === undefined || max ===
  undefined` and, when `isBox` is true, draws no label above the control: it
  forwards `.label` to the `ha-input` inside the box, where it renders as a
  notched label inside the field, and the input keeps its 56 px height.

So the entity cell has a leading line the two number cells do not have, and the
two boxes start one label height (`8px` margin plus the label's own line box)
lower than the picker. The row reads as broken even though every value, bound,
order and label is correct.

`ha-selector` itself has no `aria-label` property — only `label`, which it
forwards — and `ha-form` never draws a label element of its own. Rendering a
title in the card is therefore a deliberate deviation from Home Assistant's
"label inside the control" convention, taken because a row that mixes a picker
with box-mode numbers cannot be aligned any other way.

## Goals / Non-Goals

**Goals**

- The three inputs of the settings row start at the same vertical offset.
- The titles read as the name of one control each, not as a section of the card.
- The controls keep the labels they already carry, so the accessible name of
  every input and the existing card tests keep working.
- Nothing served by the integration changes.

**Non-Goals**

- Changing the selector kind or the mode of any field. In particular, dropping
  `mode: "box"` from the two numbers so that Home Assistant draws its own top
  label is out of scope: it would also switch the control to a slider plus a
  40 px numeric box and change the selector payloads the tests assert.
- Removing the in-box label of the two numbers. The title is added beside it, not
  instead of it.
- Changing the section headings of the card, the order of the fields, the bounds,
  or the pattern row.

## Decisions

### Decision 1 — the card draws the title, not Home Assistant

**Chosen.** The card renders a `<span class="field-title">` inside `.field`,
before the `<ha-selector>`.

**Why.** It is the only place the choice exists. `ha-selector` forwards `.label`
to the control and exposes no separate accessible label, so a title drawn from
outside cannot be pushed into the control; and the control's own rendering is
fixed by the selector kind. Rendering the title in the card also keeps it in the
file that already owns the layout.

**Alternative rejected.** Pass a different `.label`, or drop `mode: "box"`. The
first changes nothing — a number still draws its label inside the box. The second
changes the control and breaks the served selector payloads.

### Decision 2 — the titles are decided beside the group headings

**Chosen.** `ui/src/keys.ts` gains a `FIELD_TITLES` map keyed by field key and
typed `Readonly<Record<string, MessageKey>>`, exactly like the `GROUP_TITLES` map
next to it, and the card reads it through a small helper.

**Why.** `keys.ts` already owns what is drawn above a field: its module docblock
says it "only says how to group the keys it receives and which heading to draw
above them", and it already holds `GROUP_TITLES`. Deciding in the card, by key or
by kind, would put half of that knowledge in the transport-adjacent module and
half in the view.

**Alternative rejected.** Derive the title from `field.kind`. Two `number` fields
of the thresholds group are drawn in their own group with their own labels, so a
kind rule would have to be scoped to the settings row anyway — which is the same
information, expressed less clearly.

### Decision 3 — the titles reuse the field labels, they do not add text

**Chosen.** `FIELD_TITLES` maps to the `config.field.*` keys the catalogues
already hold: `config.field.fan_mode_select_entity`, `config.field.hysteresis`,
`config.field.min_delay`.

**Why.** The title and the label name the same setting, so a second wording would
be a second thing to translate and a second thing that can drift. It also means
`translations.ts` needs no new entry and the completeness test keeps passing
untouched.

**Consequence.** On the two number fields the title duplicates the in-box label.
That is accepted: the duplicate is only visible until the user types, the in-box
label then moves into the notch, and the alternative — dropping `.label` for those
two fields — would remove the accessible name of the inputs and break the tests
that find a control by its label.

### Decision 4 — a title, not a heading

**Chosen.** A `<span>` carrying its own class, styled with the `h3` typography
but with no top margin, so it sits flush on its control.

**Why.** `headingsOf` in the tests collects every `h3` of the card and is asserted
to be exactly `["Control", "Thresholds", "Settings"]`, and the specification says
the settings row carries no heading of its own. An `h3` per field would both break
that assertion and tell a screen reader that the card has three extra sections of
one field each.

**Metrics.** The style mirrors `ha-generic-picker`'s own label —
`display: block; margin: 0 0 8px` — so the entity cell's existing label line and
the two new title lines are the same height and the three boxes land on the same
offset.

### Decision 5 — the pattern row is left alone

**Chosen.** No title is added to the exclusion pattern blocks.

**Why.** Every block of that row is the same control kind, so they already share
one structure and one offset; there is nothing to align. The row's heading was
deliberately omitted for the same reason the titles exist — a heading over a
single setting reads as a section of its own — and the per-block labels already
name each block by index.

## Risks / Trade-offs

- **A duplicated label on the two numbers.** Accepted and bounded: the title is
  the name of the field, the in-box label is the same text, and both are removed
  from view as soon as the field holds a value. Nothing in the batch, the
  validation or the accessibility tree changes name.
- **A layout that no longer matches Home Assistant's convention.** Home Assistant
  draws labels inside its controls. A top title is a local deviation; it is
  confined to the settings row of this card, and the thresholds group and the
  pattern row keep Home Assistant's own placement.
- **Brittleness against a frontend change.** The alignment depends on the entity
  picker keeping its top label and the number box keeping its 56 px box. A
  frontend that drew the picker's label inside the picker would make the titles
  redundant rather than wrong: the row would still align, since all three cells
  would then start with the same title.
- **Two places to keep in step.** The title and the control label are two
  entries; they are drawn from the same catalogue key, so they cannot drift in
  wording, only in existence — a field with a label but no title would be
  misaligned. The card test asserts the titles of all three row fields, which
  catches that.

## Migration Plan

- The card is a bundled plugin: rebuild
  `custom_components/vtherm_auto_fan_extended/www/vtherm-auto-fan-extended.js`
  and ship it with the update. No configuration, migration or reload is needed;
  a browser cache clear or a hard refresh picks the new bundle up, as for any
  resource change.
- Nothing served changes, so no Python file, config entry, stored value or
  WebSocket payload is affected, and a downgrade needs no action either.

## Open Questions

None.
