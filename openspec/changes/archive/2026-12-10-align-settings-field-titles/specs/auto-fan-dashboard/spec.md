# Spec Delta

## MODIFIED Requirements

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
