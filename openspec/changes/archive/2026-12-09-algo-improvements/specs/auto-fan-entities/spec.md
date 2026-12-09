# Spec Delta

## ADDED Requirements

### Requirement: Hysteresis number entity

The plugin SHALL create a single `number` entity holding the hysteresis applied
to the release of the current `fan_mode`, shared by every `fan_mode` of the
VTherm. Setting it to `0` SHALL disable the hysteresis entirely.

#### Scenario: Zero disables the hysteresis

- **WHEN** the user sets the hysteresis to `0`
- **THEN** the selection behaves as if no hysteresis existed

#### Scenario: Value restored across restarts

- **WHEN** the user sets the hysteresis to `0.5`
- **AND** Home Assistant restarts
- **THEN** the hysteresis is restored to `0.5`

#### Scenario: Change triggers a new evaluation

- **WHEN** the user changes the hysteresis
- **THEN** the auto fan re-evaluates the selection without waiting for the next
  cycle

### Requirement: The hysteresis entity carries its own bounds

The hysteresis number SHALL range from `0` to `2` degrees with a step of `0.1`
and a default of `0.2`, so a fresh installation is protected against flapping
without any user action. The unit SHALL follow the unit system in use, the
bounds and the default being adjusted for Fahrenheit exactly as the threshold
defaults already are.

#### Scenario: Default protects a fresh installation

- **WHEN** the entity is created for the first time
- **THEN** its value is `0.2` in Celsius, or the equivalent in Fahrenheit

#### Scenario: Out of range values are refused

- **WHEN** a value above the maximum or below the minimum is requested
- **THEN** the entity refuses it and keeps its previous value

### Requirement: Minimum delay number entity

The plugin SHALL create a single `number` entity holding the minimum delay
between two `fan_mode` changes, expressed in minutes whatever the unit system.
Setting it to `0` SHALL make every change immediate.

#### Scenario: Zero makes changes immediate

- **WHEN** the user sets the delay to `0`
- **THEN** every computed change is sent without waiting

#### Scenario: Value restored across restarts

- **WHEN** the user sets the delay to `5` minutes
- **AND** Home Assistant restarts
- **THEN** the delay is restored to `5` minutes

#### Scenario: Change triggers a new evaluation

- **WHEN** the user changes the delay
- **THEN** the auto fan re-evaluates the selection without waiting for the next
  cycle

### Requirement: The delay entity carries its own bounds

The minimum delay number SHALL range from `0` to `60` minutes with a step of `1`
and a default of `1` minute.

#### Scenario: Default is one minute

- **WHEN** the entity is created for the first time
- **THEN** its value is `1` minute

#### Scenario: Out of range values are refused

- **WHEN** a value above `60` or below `0` is requested
- **THEN** the entity refuses it and keeps its previous value

### Requirement: The two new numbers are config entities on the VTherm device

Both numbers SHALL be restorable config entities bound to the VTherm device, and
SHALL trigger a new evaluation when their value changes.

#### Scenario: Attached to the VTherm device

- **WHEN** the two numbers are created
- **THEN** they appear in the configuration section of the VTherm device

#### Scenario: Restored after a restart

- **WHEN** Home Assistant restarts
- **THEN** both numbers are restored to their previous values

## MODIFIED Requirements

### Requirement: Entity creation self-heals

The plugin SHALL attempt entity creation at each cycle, so entities appear as
soon as their prerequisites are met.

The switch, the sensor, the hysteresis number and the minimum delay number do
not depend on the `fan_modes` and SHALL be created as soon as their platform
callbacks are registered. The threshold numbers and the rest-mode select
additionally require the underlying `fan_modes`.

#### Scenario: Underlying publishes fan modes late

- **WHEN** the underlying climate publishes its `fan_modes` after several cycles
- **THEN** the threshold numbers and the rest-mode select are created at that
  moment
- **AND** the switch, the sensor and the two new numbers were already created

#### Scenario: Entities are created only once

- **WHEN** entity creation runs again on a later cycle
- **THEN** the already created entities are not duplicated
