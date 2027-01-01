# Spec Delta

## MODIFIED Requirements

### Requirement: Threshold-based fan_mode selection

At each cycle, when the auto fan is enabled, the plugin SHALL compute the
temperature gap as the VTherm target temperature minus the current room
temperature, and SHALL select the `fan_mode` whose threshold is the greatest
threshold that is strictly positive and lower than or equal to the absolute gap.
The regulated target temperature sent to the underlying climate SHALL NOT be
used to compute this gap.

#### Scenario: Highest eligible threshold wins

- **WHEN** the absolute gap is `3.0`
- **AND** thresholds are `on_low 1.0` and `on_high 2.5`
- **THEN** `on_high` is selected

#### Scenario: Only reached thresholds are eligible

- **WHEN** the absolute gap is `1.8`
- **AND** thresholds are `on_low 1.0` and `on_high 2.5`
- **THEN** `on_low` is selected

#### Scenario: Zero thresholds are ignored

- **WHEN** a `fan_mode` has a threshold of `0`
- **THEN** it is never selected, even when the gap is very large

#### Scenario: Underlying regulation differs from the VTherm target

- **WHEN** the VTherm target temperature is `21.5`
- **AND** the regulated target temperature sent to the underlying climate is
  `22.5`
- **AND** the smoothed room temperature is `20.5`
- **THEN** the gap used for selection is `1.0`
- **AND** the selection SHALL be based on that `1.0` gap

#### Scenario: VTherm target is unavailable

- **WHEN** the VTherm target temperature is unknown
- **THEN** no fan mode SHALL be sent
