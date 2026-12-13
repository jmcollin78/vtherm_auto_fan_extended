# auto-fan-dashboard Specification

## Purpose

Define how the plugin presents and edits itself from `vtherm_dashboard`: the
optional registration, the compatibility it declares, the read-only widget that
synthesises the current decision, the configuration card that owns its draft and
save cycle, and the WebSocket contract that carries reads and writes with their
validation, authorization and reload consequences.

## Requirements

### Requirement: Dashboard integration is optional

The plugin SHALL register itself as a UI plugin of `vtherm_dashboard` only when
that integration is loaded, and its Home Assistant behaviour SHALL be identical
when the dashboard is absent, unloaded or incompatible.

The plugin SHALL NOT log an error for the sole absence of the dashboard.

#### Scenario: Dashboard not installed

- **WHEN** the plugin sets up on an installation without `vtherm_dashboard`
- **THEN** the plugin loads and controls the thermostat normally
- **AND** no error is logged for the missing dashboard

#### Scenario: Dashboard installed while the plugin is loaded

- **WHEN** `vtherm_dashboard` finishes setting up while the plugin is already
  loaded
- **THEN** the plugin's contributions become available without restarting Home
  Assistant

### Requirement: Registration is idempotent and per domain

The plugin SHALL register its UI plugin at most once whatever the number of
config entries, using the same identifier in Python and in the dashboard.

The plugin SHALL unregister its contribution only when the last active config
entry is removed or disabled, and SHALL keep it registered across a reload of
the sole config entry.

#### Scenario: Several entries, one registration

- **WHEN** the user configures the feature for three thermostats
- **THEN** the UI plugin is registered once
- **AND** the card offers each of the three as a target

#### Scenario: Last entry removed

- **WHEN** the user deletes the last config entry
- **THEN** the UI plugin is unregistered
- **AND** the dashboard keeps working as if the plugin had never been installed

### Requirement: The bundle is served with a versioned URL

The plugin SHALL serve its dashboard module from its own component as an ES
module, under a URL carrying the integration version, so that an upgrade
invalidates the browser cache without a manual hard refresh.

#### Scenario: Upgrade invalidates the cache

- **WHEN** the plugin is upgraded from one version to another
- **THEN** the module URL changes because its version token changes
- **AND** the browser loads the new module without a manual cache clear

### Requirement: Dashboard compatibility is declared

The plugin SHALL declare the range of `vtherm_dashboard` versions it supports
and SHALL let the dashboard negotiate compatibility, rather than registering
itself against an unknown version.

#### Scenario: Compatible dashboard

- **WHEN** the dashboard version is inside the declared range
- **THEN** the contributions are registered and offered to the user

#### Scenario: Incompatible dashboard

- **WHEN** the dashboard version falls outside the declared range
- **THEN** the contributions are reported as incompatible
- **AND** the plugin and the thermostat keep working normally

### Requirement: Feature presence is discoverable without translation keys

The plugin SHALL NOT require a `translation_key` on its existing entities to be
discoverable by the dashboard. Presence SHALL be determined from data the plugin
already publishes on the thermostat, with the entity registry as a fallback.

The predicate SHALL be synchronous, SHALL NOT issue a WebSocket call, and SHALL
tolerate absent registries.

#### Scenario: Thermostat with the feature

- **WHEN** the dashboard evaluates a thermostat that has an auto fan manager
- **THEN** the widget and the configuration card are offered for it

#### Scenario: Thermostat without the feature

- **WHEN** the dashboard evaluates a thermostat that has no auto fan manager
- **THEN** no auto fan contribution is offered for it

#### Scenario: Predicate never matches by name

- **WHEN** a thermostat's display name or entity id happens to contain `auto`
- **THEN** it is not selected on that basis alone

#### Scenario: Freshly added thermostat

- **WHEN** a config entry is created and the manager exists but no evaluation has
  run yet
- **THEN** the feature is already discoverable

### Requirement: The widget reports the current decision

The read-only widget SHALL report the temperature gap, the selected `fan_mode`,
the last sent `fan_mode`, the effective rest mode and the current thresholds,
taken from what the thermostat already publishes.

It SHALL also report the effective hysteresis and the effective minimum delay,
and SHALL indicate when a change is withheld, so that a `fan_mode` that does not
follow the gap is explained rather than looking broken.

It SHALL NOT recompute the selection.

#### Scenario: Feature enabled and driving a mode

- **WHEN** the manager selects `on_high` for a gap of `2.6`
- **THEN** the widget shows the gap, `on_high` as selected, `on_high` as sent,
  the rest mode and the thresholds that produced the decision

#### Scenario: Feature disabled

- **WHEN** the enable switch is off
- **THEN** the widget states that the feature is disabled
- **AND** it does not present a stale decision as current

#### Scenario: Change withheld

- **WHEN** the section reports a change withheld by the minimum delay
- **THEN** the widget shows the withheld `fan_mode` alongside the applied one

#### Scenario: New settings are visible

- **WHEN** the widget renders
- **THEN** it shows the effective hysteresis and the effective minimum delay

### Requirement: Missing values are distinguishable

The contributions SHALL distinguish an absent value from the number zero and
from the boolean `false`. A threshold of `0` means "inactive" and SHALL NOT be
rendered as an unknown value.

#### Scenario: Threshold inactive

- **WHEN** a `fan_mode` has a threshold of `0`
- **THEN** it is shown as inactive, not as missing

#### Scenario: Value not yet published

- **WHEN** the `auto_fan` section is absent from the thermostat attributes
- **THEN** the widget shows an explicit unknown state rather than `0` or `false`

### Requirement: The configuration card edits the configured values

The configuration card SHALL let the user edit the per-`fan_mode` thresholds,
the hysteresis, the minimum delay, the rest mode, the enable switch, the
exclusion patterns and the optional fan-mode source entity, and SHALL NOT offer
any other setting.

The fan-mode source entity SHALL be offered before the exclusion patterns, in the
order the plugin serves the fields. It SHALL accept a `select` or an
`input_select`, since the list may live in either.

#### Scenario: Editing a threshold

- **WHEN** the user changes the threshold of an activating `fan_mode`
- **THEN** the new value is what a save writes for that `fan_mode`

#### Scenario: Editing the rest mode

- **WHEN** the user picks another rest mode among the available ones
- **THEN** a save makes it the effective rest mode

#### Scenario: Editing the enable switch

- **WHEN** the user turns the feature off in the card and saves
- **THEN** the feature is disabled afterwards

#### Scenario: Editing the exclusion patterns

- **WHEN** the user adds or removes a pattern
- **THEN** a save replaces the stored pattern list

#### Scenario: Editing the hysteresis

- **WHEN** the user changes the hysteresis and saves
- **THEN** the hysteresis number entity holds the new value

#### Scenario: Editing the minimum delay

- **WHEN** the user changes the minimum delay and saves
- **THEN** the minimum delay number entity holds the new value

#### Scenario: Choosing the fan-mode select entity

- **WHEN** the user picks a select entity in the card and saves
- **THEN** the stored fan-mode select entity is that entity

#### Scenario: Choosing an input_select entity

- **WHEN** the user picks an `input_select` entity in the card and saves
- **THEN** the stored fan-mode select entity is that entity

#### Scenario: The select entity is optional in the card

- **WHEN** no fan-mode select entity is stored
- **THEN** the card offers the field empty
- **AND** a save that leaves it empty is accepted

#### Scenario: No field is drawn as required

- **WHEN** the card draws its fields
- **THEN** none of them is marked as required
- **AND** the card never relies on the default of the underlying control, whose
  required marker is on unless it is bound

#### Scenario: A stored select entity is removable

- **WHEN** a fan-mode select entity is stored
- **THEN** the card offers a way to clear it, which a required control withholds
- **AND** clearing it and saving stores no select entity

### Requirement: The card owns its draft and save cycle

The card SHALL read, hold edits locally, discard them on demand and write only
on an explicit save action, so that no entity is written while the user is still
editing.

The card SHALL render its own save actions, and its save action SHALL be
available only when the draft differs from the loaded values.

#### Scenario: Leaving without saving

- **WHEN** the user edits a value and leaves the card without saving
- **THEN** nothing has been written

#### Scenario: Discarding

- **WHEN** the user discards their edits
- **THEN** the displayed values return to the last loaded ones
- **AND** nothing has been written

#### Scenario: Nothing to save

- **WHEN** the draft equals the loaded values
- **THEN** the save action is not available

### Requirement: A refused save writes nothing and keeps the input

The save SHALL validate the entire submitted batch before writing anything. When
any value is invalid, no value SHALL be written, the stored configuration SHALL
be unchanged, and the card SHALL keep what the user typed.

#### Scenario: One invalid value among valid ones

- **WHEN** the user saves a threshold above the maximum together with a valid
  rest mode change
- **THEN** neither the threshold nor the rest mode is written
- **AND** the card keeps both edits
- **AND** the refusal names the faulty field

#### Scenario: Invalid pattern in the batch

- **WHEN** the user saves a pattern that does not compile as a regular expression
- **THEN** nothing is written
- **AND** the refusal names the exclusion patterns field

### Requirement: Save errors are per field

A refused save SHALL report which field was refused and with which reason, so
that the message can be displayed next to the control it concerns.

#### Scenario: Out of range

- **WHEN** a threshold is submitted above the allowed maximum
- **THEN** the answer identifies that threshold with an out-of-range reason

#### Scenario: Unknown target

- **WHEN** the save names a field that is not editable for the target
- **THEN** the answer identifies that field and refuses it

### Requirement: A value that was not applied is not reported as saved

The save SHALL write each value it can and SHALL report, per field, the ones it
could not apply. When a field has no entity to receive it — for instance a
setting whose control has not been created for that thermostat yet — the answer
SHALL name that field with a not-applied reason and SHALL NOT state that the
save succeeded. The value is stored nowhere, so answering a success would let
the card announce a save that reverts on the next read.

#### Scenario: A field with no entity

- **WHEN** the user saves a setting whose control does not exist for the
  thermostat
- **THEN** the answer names that field with a not-applied reason
- **AND** the card does not announce that the configuration was saved
- **AND** the card keeps what the user typed

#### Scenario: Only the missing fields are named

- **WHEN** a batch holds one field that is applied and one that is not
- **THEN** the applied field is written
- **AND** only the missing field is reported

### Requirement: The written values are the ones reported back

A successful save SHALL answer with the effective stored values, and those values
SHALL be what the card displays afterwards.

#### Scenario: Successful save

- **WHEN** the user saves a valid batch
- **THEN** the answer states that the save succeeded
- **AND** it carries the values now in effect

### Requirement: Boundaries are served by the plugin

The minimum, the maximum, the step, the unit, the available options and the
entity filter SHALL be provided by the plugin together with the current values,
so that the card never restates a bound.

This SHALL cover the hysteresis and the minimum delay as it covers the
thresholds, including the Celsius and Fahrenheit variants of the hysteresis.

#### Scenario: Bounds travel with the values

- **WHEN** the card loads the configuration of a thermostat
- **THEN** it receives the current values and the boundaries for each editable
  field

#### Scenario: Rest mode choices

- **WHEN** the card loads the configuration
- **THEN** the rest mode choices are the fan modes actually available for that
  thermostat, whichever source supplies them

#### Scenario: Boundaries of the new settings

- **WHEN** the card loads the configuration
- **THEN** it receives the bounds of the hysteresis and of the minimum delay

#### Scenario: The select entity field is an entity picker

- **WHEN** the card loads the configuration
- **THEN** the fan-mode select entity is served as an entity field restricted to
  the domains that can supply a fan-mode list, `select` and `input_select`
- **AND** the card does not have to know that restriction

### Requirement: Configuration access requires administrator rights

Reading and writing the feature configuration SHALL both require an
administrator.

#### Scenario: Non administrator reads

- **WHEN** a non-administrator requests the configuration
- **THEN** the request is refused

#### Scenario: Non administrator writes

- **WHEN** a non-administrator attempts a save
- **THEN** the request is refused
- **AND** nothing is written

### Requirement: Writing exclusion patterns reloads the integration

Changing the exclusion patterns SHALL persist them where the native
configuration writes them, and SHALL trigger the reload that reconciles the
threshold entities against the new patterns.

The write SHALL preserve the target thermostat of the entry.

#### Scenario: Patterns changed

- **WHEN** the user saves a changed pattern list
- **THEN** the stored patterns are replaced
- **AND** the entry is reloaded
- **AND** the threshold entities match the new patterns
- **AND** the entry still targets the same thermostat

#### Scenario: Patterns and values in one save

- **WHEN** the user saves changed patterns together with changed thresholds
- **THEN** the reload happens once, after the values are applied

#### Scenario: Threshold for a mode the new patterns exclude

- **WHEN** the user submits a threshold for a `fan_mode` that the new patterns
  exclude
- **THEN** the save is refused
- **AND** nothing is written

### Requirement: Threshold entities may disappear under an open card

The card SHALL tolerate a threshold entity disappearing because its `fan_mode`
became excluded, and SHALL NOT read an absent threshold as zero.

#### Scenario: A mode becomes excluded after a save

- **WHEN** a save changes the patterns so that a configured `fan_mode` is no
  longer a participant
- **THEN** the card stops offering that threshold
- **AND** it does not display it as `0`

### Requirement: Language of the contributions

Titles, field labels, units, statuses and error messages SHALL be available in
French and English, following the dashboard language with a defined fallback.

#### Scenario: Language switch

- **WHEN** the user switches the dashboard language
- **THEN** the widget and the card are rendered in the new language

#### Scenario: Unsupported language

- **WHEN** the dashboard language has no translation
- **THEN** a defined fallback language is used instead of raw keys

### Requirement: Writing the fan-mode select entity reloads the integration

Changing the declared fan-mode select entity through the card SHALL persist it
where the native configuration stores it, and SHALL trigger the reload that
reconciles the threshold entities and the rest-mode select against the newly
effective fan modes.

Clearing it SHALL fall the auto fan back to the underlying climate's `fan_modes`
and SHALL reconcile the entities the same way.

The write SHALL preserve the target thermostat and the exclusion patterns of the
entry.

#### Scenario: A select entity is declared

- **WHEN** the user saves a select entity where none was declared
- **THEN** the entry stores that entity
- **AND** the entry is reloaded
- **AND** the threshold entities match the options of that select
- **AND** the entry still targets the same thermostat and keeps its patterns

#### Scenario: The select entity is removed

- **WHEN** the user clears the select entity and saves
- **THEN** the entry no longer stores one
- **AND** the threshold entities match the underlying climate's `fan_modes`

#### Scenario: Select entity and values in one save

- **WHEN** the user saves a changed select entity together with changed
  thresholds
- **THEN** the reload happens once, after the values are applied

### Requirement: The select entity field is served before the exclusion patterns

The plugin SHALL serve the fan-mode select entity field ahead of the exclusion
patterns field, in the same relative order as the native forms, so that the card
and the native configuration present the setting at the same place.

The card SHALL place the two settings in the order it is served, and SHALL NOT
reverse them. It MAY draw the exclusion patterns in a row of their own, since
that row is offered after the settings the plugin serves them with.

#### Scenario: The served order places the setting first

- **WHEN** the card reads the configuration
- **THEN** the fan-mode select entity field appears before the exclusion patterns
  field

#### Scenario: The card keeps the served order

- **WHEN** the card draws the settings of the general group
- **THEN** the fan-mode select entity is drawn above the exclusion patterns
- **AND** the card does not reverse the two

#### Scenario: Both surfaces agree on the position

- **WHEN** a user compares the native reconfigure form with the card
- **THEN** the fan-mode select entity comes before the exclusion patterns on both

### Requirement: The single-line settings share one row

The card SHALL draw the fan-mode source entity, the hysteresis and the minimum
delay on one row, in the order the plugin serves them, and SHALL NOT draw any
other field on that row.

Each of those fields SHALL be drawn with a title above its control, so that the
three controls of the row start at the same vertical offset and their inputs
align. The title SHALL name the setting it sits above and SHALL be drawn as the
name of one control, not as the heading of a group of fields.

#### Scenario: The single-line settings share one row

- **WHEN** the card draws the configuration of a thermostat
- **THEN** the fan-mode source entity, the hysteresis and the minimum delay are
  drawn in that order on one row
- **AND** no other field is drawn on that row

#### Scenario: The three inputs align

- **WHEN** the card draws the configuration of a thermostat
- **THEN** the fan-mode source entity, the hysteresis and the minimum delay are
  each drawn with a title above its control
- **AND** the three controls of the row start at the same vertical offset

#### Scenario: A title names one control

- **WHEN** the card draws the settings row
- **THEN** each title names the setting drawn below it
- **AND** the titles are drawn at the place of a field's name rather than as the
  heading of a group of fields

#### Scenario: The list of patterns does not move its neighbours

- **WHEN** the stored configuration holds many exclusion patterns
- **THEN** the row of single-line settings keeps its layout
- **AND** the growing list neither stretches nor shifts it

### Requirement: The exclusion patterns have a row of their own

The card SHALL draw the exclusion patterns below the single-line settings, across
the full width of the card, without a section heading, and SHALL NOT draw any
other field on their row.

#### Scenario: The exclusion patterns have their own row

- **WHEN** the card draws the configuration of a thermostat
- **THEN** the exclusion patterns are drawn below the single-line settings
- **AND** they occupy the full width of the card
- **AND** no other field shares their row

#### Scenario: The patterns keep their relative position

- **WHEN** the card draws the configuration of a thermostat
- **THEN** the fan-mode source entity is drawn above the exclusion patterns

### Requirement: Each exclusion pattern is edited in its own block

The card SHALL draw the exclusion patterns as one input block per pattern, rather
than as one multi-line control, so that a pattern can be added, changed or
removed without touching the others.

Each block SHALL offer its own delete action, and the row SHALL offer an action
that appends an empty block. Deleting the last block SHALL leave an empty list,
not a missing setting.

#### Scenario: Adding a pattern

- **WHEN** the user appends a block and types a pattern in it
- **THEN** a save sends that pattern appended to the stored list

#### Scenario: Removing one pattern

- **WHEN** the user deletes the third of four blocks and saves
- **THEN** the saved list holds the other three patterns in their original order

#### Scenario: Every block is removable

- **WHEN** the user deletes every block and saves
- **THEN** the saved list is empty

### Requirement: A saved pattern list holds only the filled blocks

A save SHALL send the pattern list the integration already accepts: the text of
each block in the order the blocks are drawn, with the blocks left blank left out
of the list and the order of the others preserved.

#### Scenario: A blank block is not stored

- **WHEN** the user appends a block, leaves it empty and saves
- **THEN** the saved list holds no empty entry

#### Scenario: The block order is the saved order

- **WHEN** the user fills the first, second and third block and saves
- **THEN** the saved list holds those three patterns in that order

### Requirement: The pattern blocks follow the card width

The card SHALL draw three pattern blocks on one line when it is wide enough for
them, and SHALL reduce that count rather than squeeze a block below a usable
width when it is not.

#### Scenario: A wide card holds three blocks per line

- **WHEN** the card draws several exclusion patterns on a wide card
- **THEN** three blocks are drawn on one line

#### Scenario: A narrow card holds fewer blocks per line

- **WHEN** the card is too narrow for three blocks
- **THEN** fewer blocks are drawn on one line
- **AND** no block is drawn below a usable width

### Requirement: The offered fan modes follow the saved configuration

The thresholds and the rest-mode choices the card offers SHALL remain derived
from the saved configuration, because they describe the entries the integration
has reconciled.

Changing the fan-mode source entity while the card holds a draft SHALL NOT be
presented as having already refreshed them.

#### Scenario: The source entity is changed and not yet saved

- **WHEN** the user picks another fan-mode source entity in the card
- **THEN** the offered thresholds and rest-mode choices still describe the saved
  configuration

#### Scenario: Nothing is written while the draft differs

- **WHEN** the user changes the fan-mode source entity and leaves the card
  without saving
- **THEN** nothing has been written
- **AND** the offered fan modes still describe the saved configuration

### Requirement: A changed source entity is flagged as needing a save

While the draft fan-mode source entity differs from the saved one, the card SHALL
say that a save is required before the offered fan modes match that entity. The
message SHALL be drawn with the field whose change causes it appear, and SHALL
disappear when the draft matches the saved value again.

#### Scenario: The source entity is changed and not yet saved

- **WHEN** the user picks another fan-mode source entity in the card
- **THEN** the card states that a save is required to refresh the fan modes
- **AND** the values already stored are left untouched

#### Scenario: The change is discarded

- **WHEN** the user restores the fan-mode source entity to its saved value
- **THEN** the message is no longer drawn

#### Scenario: The change is saved

- **WHEN** the user saves the new fan-mode source entity
- **THEN** the card offers the fan modes of the saved entity
- **AND** the message is no longer drawn

### Requirement: The card indicates the modes the draft source entity offers

While the draft fan-mode source entity differs from the saved one, the card SHALL
show which fan modes that entity currently offers.

The indication SHALL be read-only, SHALL NOT be an editable field, and SHALL NOT
let a threshold be set for a mode the saved configuration does not hold.

#### Scenario: The draft entity offers options

- **WHEN** the user picks a fan-mode source entity whose options are known
- **THEN** the card lists those options
- **AND** the list is read-only

#### Scenario: The indication offers no threshold

- **WHEN** the indication reports a mode the saved configuration does not hold
- **THEN** the card offers no threshold for that mode
- **AND** the offered thresholds remain those of the saved configuration

### Requirement: An unusable draft source entity falls back to the climate

When the draft fan-mode source entity is empty, or its state is unavailable or
unknown, or it holds no option, the card SHALL indicate the underlying climate's
fan modes rather than an empty list, matching the selection the integration makes
in the same situation.

#### Scenario: The draft entity offers nothing usable

- **WHEN** the draft entity is empty, unavailable, unknown, or holds no option
- **THEN** the card indicates the fan modes of the underlying climate
- **AND** it does not indicate an empty list as the fan modes in effect
