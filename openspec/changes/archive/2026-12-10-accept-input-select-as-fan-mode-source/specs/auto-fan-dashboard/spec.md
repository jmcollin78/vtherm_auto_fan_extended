# Spec Delta

## MODIFIED Requirements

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
