# Spec Delta

## MODIFIED Requirements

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

### Requirement: The configuration card edits the configured values

The configuration card SHALL let the user edit the per-`fan_mode` thresholds,
the hysteresis, the minimum delay, the rest mode, the enable switch and the
exclusion patterns, and SHALL NOT offer any other setting.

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

### Requirement: Boundaries are served by the plugin

The minimum, the maximum, the step, the unit and the available options SHALL be
provided by the plugin together with the current values, so that the card never
restates a bound.

This SHALL cover the hysteresis and the minimum delay as it covers the
thresholds, including the Celsius and Fahrenheit variants of the hysteresis.

#### Scenario: Bounds travel with the values

- **WHEN** the card loads the configuration of a thermostat
- **THEN** it receives the current values and the boundaries for each editable
  field

#### Scenario: Rest mode choices

- **WHEN** the card loads the configuration
- **THEN** the rest mode choices are the `fan_mode`s actually available for that
  thermostat

#### Scenario: Boundaries of the new settings

- **WHEN** the card loads the configuration
- **THEN** it receives the bounds of the hysteresis and of the minimum delay
