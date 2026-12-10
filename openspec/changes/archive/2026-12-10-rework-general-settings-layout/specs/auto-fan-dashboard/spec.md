# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: The single-line settings share one row

The card SHALL draw the fan-mode source entity, the hysteresis and the minimum
delay on one row, in the order the plugin serves them, and SHALL NOT draw any
other field on that row.

#### Scenario: The single-line settings share one row

- **WHEN** the card draws the configuration of a thermostat
- **THEN** the fan-mode source entity, the hysteresis and the minimum delay are
  drawn in that order on one row
- **AND** no other field is drawn on that row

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
