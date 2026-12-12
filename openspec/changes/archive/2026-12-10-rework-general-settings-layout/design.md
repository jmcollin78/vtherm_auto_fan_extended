# Design

## Context

The configuration card draws the fields the plugin serves, bucketting them into
groups and placing each group's fields in one CSS grid of three columns. The
group that holds the general settings therefore draws the fan-mode source entity,
the exclusion patterns, the hysteresis and the minimum delay side by side.

Two of those fields are one-line settings and one is a control that grows with its
content: the exclusion patterns were served as a multi-line selector, which fills
its whole column and leaves the row uneven. The plugin's served order also makes
the row read as `[source entity | exclusion patterns | hysteresis]`, with the
minimum delay wrapping to a second line, which is the opposite of the grouping the
user reads the settings with.

Separately, the fan modes the card offers — one threshold per mode, plus the
rest-mode choices — come from the saved configuration: the plugin builds them from
the entries it has reconciled, which it derives from the live source entity. A
draft change of the fan-mode source entity therefore cannot refresh them, and
nothing today tells the user that the list they see still belongs to the previous
entity.

## Goals / Non-Goals

Goals:

- Make the general settings read as two rows: the one-line settings on one row,
  the exclusion patterns on their own row below.
- Let a pattern be added, changed and removed one block at a time, three blocks
  per line on a wide card.
- Tell the user, before they save, that changing the fan-mode source entity needs
  a save before the offered fan modes follow it, and let them check what the new
  entity offers without saving it.

Non-Goals:

- Changing the plugin's served field order, its websocket payload, or anything the
  Python side stores or validates.
- Making the thresholds follow a draft source entity. That would require the
  plugin to resolve an entity the entry does not hold, and to accept a threshold
  for an entry it has not reconciled.
- Adding a new selector or field kind to the shared dashboard SDK.

## Decisions

### 1. The exclusion patterns get a group of their own

`keys.ts` gains a fourth group, and `groupOf()` returns it for the exclusion
patterns key. `_renderGroups()` appends an unseen group after the ones it orders
explicitly, so the new group lands last, below the settings row, with no change to
the ordering code.

The group is left out of `GROUP_TITLES` so that `_renderGroup()` draws no heading
for it: the field label already names the control, and a heading above a single
row would read as a section of its own for one setting.

The alternative — special-casing the field inside `_renderGroup()` — would have
kept one group but put layout knowledge into the generic renderer. A group is the
card's existing unit of "these fields are drawn together", so using it keeps the
renderer generic.

Because the plugin serves the fan-mode source entity before the exclusion
patterns, the settings row is drawn above the patterns row, and the requirement
that the card not reverse the served order still holds.

### 2. The patterns are drawn as one block per pattern, card-side

Each pattern becomes its own text selector, in a container laid out with a
three-column grid, with a delete action on the block and an add action under the
row. Deleting the last block leaves an empty list, which the plugin already
accepts: the field is a list of strings and an empty list clears it.

The card falls back to a lower column count through the grid's
`repeat(auto-fit, minmax(...))` behaviour rather than through JavaScript, so a
narrow card narrows the blocks instead of overflowing.

The blocks write the draft's pattern list by index. The list is re-coerced through
the existing `coerce()` helper and compared through the existing `sameValue()`
helper, so `_dirty`, `_changes`, the save path and the discard path keep working
without being touched.

Blank blocks are dropped when the list is built for saving rather than when a
block is edited, so a user can empty a block, type another one and come back
without the block disappearing under their cursor.

### 3. The stale-list warning is a message plus a read-only indication

The card does not try to refresh the thresholds for the draft entity — see the
non-goals. Instead, while the draft fan-mode source entity differs from the saved
one, it draws a message under that field stating that a save is required, and an
indicative list of the options the draft entity currently offers.

The message reuses the card's notice mechanism, which today knows a success and an
error variant; a neutral `info` variant is added for it, since the situation is
neither an outcome nor a failure.

The indication is not a field: it has no key in the payload, it is never sent,
and it is never turned into a threshold. A mode the saved configuration does not
hold is therefore only reported, never offered for editing, and the plugin's own
validation keeps rejecting a threshold it does not know.

### 4. The indicated options mirror the plugin's selection rule

The indication reads the draft entity's `options` attribute from the state the
card already holds, and falls back to the underlying climate's `fan_modes`
attribute when the draft entity is empty, unavailable, unknown, or holds no
option. That is the same rule the plugin applies when it picks a source entity, so
the indication does not promise a list the integration would not use.

Reading the state client-side needs no protocol or payload change: the card already
receives the whole state object for its thermostat.

## Risks / Trade-offs

- **The indication can lag the entity.** It reports what the card's state object
  holds, so an entity whose options changed since the last state update is
  reported as it was. Acceptable: the list is labelled as indicative, and the
  saved configuration remains authoritative.
- **A save is still needed, and now says so twice.** The message and the
  indication both point at the same action. Accepted as the user's choice, and it
  is what makes the behaviour discoverable without reading the docs.
- **Three blocks per line assume a wide card.** On a narrow card the count drops
  through the grid, so the requirement is written as "three when there is room"
  rather than "always three".
- **Dropping blank blocks changes nothing on the wire.** A trailing empty block is
  not sent, so a user who adds a block and saves sees the stored list unchanged;
  the add action is therefore not part of the dirty state until text is typed.

## Migration Plan

No data migration. The stored key, its type and the payload shape are unchanged;
only the card's rendering and its client-side hints change. An existing entry keeps
its stored patterns and source entity, and an entry with no patterns draws one
empty block.

The rebuilt bundle ships in the same release; a browser cache clear is required to
pick it up, as with every card change.

## Open Questions

None.
