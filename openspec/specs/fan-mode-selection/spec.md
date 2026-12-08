# fan-mode-selection Specification

## Purpose

Define the pure, framework-independent decision logic that turns a temperature
gap plus the user thresholds into the `fan_mode` to send to the underlying
climate, including the heating/cooling coherence guards.

## Requirements

### Requirement: Threshold-based fan_mode selection

At each cycle, when the auto fan is enabled, the plugin SHALL compute the
temperature gap as the regulated target temperature minus the current room
temperature (falling back to the plain target temperature when no regulated
target is available), and SHALL select the `fan_mode` whose threshold is the
greatest threshold that is strictly positive and lower than or equal to the
absolute gap.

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

### Requirement: Rest mode when no threshold is reached

When no active threshold is lower than or equal to the absolute gap, the plugin
SHALL apply the configured rest mode from the rest-mode `select` entity.

#### Scenario: Small gap applies the rest mode

- **WHEN** the absolute gap is `0.5`
- **AND** thresholds are `on_low 1.0` and `on_high 2.5`
- **THEN** the rest mode is applied

### Requirement: Heating and cooling coherence guard

The auto fan SHALL NOT stir air against the current need. The selection SHALL
apply the rest mode, without considering any threshold, in the following cases:

- the VTherm HVAC mode is `off`;
- the HVAC mode is `heat` and the gap is negative, meaning the room is already
  warmer than the target;
- the HVAC mode is not `heat` (for example `cool`, `dry` or `fan_only`) and the
  gap is positive.

#### Scenario: Heating with room above target

- **WHEN** the HVAC mode is `heat` and the gap is `-1.2`
- **THEN** the rest mode is applied

#### Scenario: Cooling with room below target

- **WHEN** the HVAC mode is `cool` and the gap is `+1.2`
- **THEN** the rest mode is applied

#### Scenario: HVAC mode off

- **WHEN** the HVAC mode is `off`
- **THEN** the rest mode is applied regardless of the gap

#### Scenario: Heating with room below target

- **WHEN** the HVAC mode is `heat` and the gap is `+2.0`
- **THEN** the normal threshold selection applies

### Requirement: No redundant fan_mode command

The plugin SHALL send a `fan_mode` to the underlying climate only when it
differs from the last `fan_mode` it sent, to avoid repeatedly issuing identical
commands.

#### Scenario: Selection unchanged between cycles

- **WHEN** the computed `fan_mode` equals the last sent `fan_mode`
- **THEN** no command is sent to the underlying climate

#### Scenario: Selection changed

- **WHEN** the computed `fan_mode` differs from the last sent `fan_mode`
- **THEN** the new `fan_mode` is sent to the underlying climate

### Requirement: Graceful fallback for a vanished fan_mode

When the selected `fan_mode` or the configured rest mode is no longer exposed by
the underlying climate, the plugin SHALL fall back to a valid mode rather than
sending an unsupported value: the rest mode when it is still available,
otherwise the first available `fan_mode`.

A warning SHALL be logged when this fallback occurs.

#### Scenario: Selected fan_mode disappeared

- **WHEN** the selected `fan_mode` is no longer in the underlying `fan_modes`
- **THEN** a warning is logged
- **AND** the rest mode is applied if it is still available
- **AND** otherwise the first available `fan_mode` is applied

### Requirement: Selection is skipped without usable inputs

The plugin SHALL skip the selection, without sending any command, when the auto
fan is disabled, when no `fan_mode` is available, or when the target
temperature or the current temperature is unknown.

#### Scenario: Auto fan disabled

- **WHEN** the enable switch is off
- **THEN** the plugin does not drive the underlying `fan_mode`

#### Scenario: Missing temperatures

- **WHEN** the target or current temperature is unknown
- **THEN** no `fan_mode` is sent
