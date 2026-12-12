# Spec Delta

## ADDED Requirements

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

The card SHALL draw the field where it is served, and SHALL NOT have to reorder
the served list to obtain that placement.

#### Scenario: The served order places the setting first

- **WHEN** the card reads the configuration
- **THEN** the fan-mode select entity field appears before the exclusion patterns
  field

#### Scenario: The card keeps the served order

- **WHEN** the card draws the settings of the general group
- **THEN** the fan-mode select entity is drawn above the exclusion patterns
- **AND** the card applies no reordering of its own

#### Scenario: Both surfaces agree on the position

- **WHEN** a user compares the native reconfigure form with the card
- **THEN** the fan-mode select entity comes before the exclusion patterns on both


## MODIFIED Requirements

### Requirement: The configuration card edits the configured values

The configuration card SHALL let the user edit the per-`fan_mode` thresholds,
the hysteresis, the minimum delay, the rest mode, the enable switch, the
exclusion patterns and the optional fan-mode select entity, and SHALL NOT offer
any other setting.

The fan-mode select entity SHALL be offered before the exclusion patterns, in the
order the plugin serves the fields.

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
  the `select` domain
- **AND** the card does not have to know that restriction

