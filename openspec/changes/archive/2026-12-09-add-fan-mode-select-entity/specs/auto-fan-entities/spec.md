# Spec Delta

## MODIFIED Requirements

### Requirement: Rest mode select entity

The plugin SHALL create a single `select` entity holding the `fan_mode` applied
when no threshold is reached.

Its options SHALL be exactly the fan modes currently available to the auto fan,
whatever source supplies them, and it SHALL be a restorable config entity bound
to the VTherm device. A restored option SHALL be kept only when it is still an
available `fan_mode`.

#### Scenario: Options follow the underlying fan modes

- **WHEN** no fan-mode select entity is declared
- **AND** the underlying exposes `fan_modes = [on_low, on_high, auto_low, auto_high, off]`
- **THEN** the rest-mode select offers exactly those five options

#### Scenario: Options follow the declared select entity

- **WHEN** a fan-mode select entity supplies the list and offers
  `[low, medium, high]`
- **THEN** the rest-mode select offers exactly those three options

#### Scenario: Options follow a fallback to the climate

- **WHEN** the declared select entity becomes unusable and the underlying climate
  exposes `[on_low, on_high]`
- **THEN** the rest-mode select offers exactly those two options

#### Scenario: Rest mode restored across restarts

- **WHEN** the user selects `off` as rest mode
- **AND** Home Assistant restarts with `off` still available
- **THEN** the rest mode is restored to `off`

#### Scenario: Restored option no longer available

- **WHEN** the restored option is not in the available fan modes
- **THEN** the entity ignores it and uses the computed default rest mode

### Requirement: Current fan_mode sensor

The plugin SHALL create a single `sensor` entity exposing the `fan_mode` last
actually sent to the entity driven by the auto fan, whichever entity that is.

The sensor SHALL:
- have no entity category, so it appears in the "Sensors" section of the VTherm
  device;
- be restorable, keeping the last sent value across restarts;
- be enabled by default;
- keep its last sent value when the auto fan is disabled, rather than being
  reset.

#### Scenario: Sensor reflects the sent fan_mode

- **WHEN** the manager sends `on_high` to the underlying climate
- **THEN** the current-`fan_mode` sensor state becomes `on_high`

#### Scenario: Sensor reflects a mode sent to the select

- **WHEN** the manager applies `medium` on the declared fan-mode select entity
- **THEN** the current-`fan_mode` sensor state becomes `medium`

#### Scenario: Value preserved when disabled

- **WHEN** the auto fan is disabled
- **THEN** the sensor keeps its last sent value

#### Scenario: Value restored after restart

- **WHEN** the last sent `fan_mode` was `on_low` before a restart
- **THEN** the sensor is restored to `on_low` after the restart

### Requirement: Entity creation self-heals

The plugin SHALL attempt entity creation at each cycle, so entities appear as
soon as their prerequisites are met.

The switch, the sensor, the hysteresis number and the minimum delay number do
not depend on the fan modes and SHALL be created as soon as their platform
callbacks are registered. The threshold numbers and the rest-mode select
additionally require at least one available fan mode, from either source.

#### Scenario: Underlying publishes fan modes late

- **WHEN** the underlying climate publishes its `fan_modes` after several cycles
- **THEN** the threshold numbers and the rest-mode select are created at that
  moment
- **AND** the switch, the sensor and the two new numbers were already created

#### Scenario: Declared select publishes options late

- **WHEN** the declared fan-mode select entity publishes its options after
  several cycles
- **THEN** the threshold numbers and the rest-mode select are created at that
  moment

#### Scenario: Fan modes disappear

- **WHEN** no fan mode is available any more
- **THEN** no new threshold number or rest-mode select is created
- **AND** the switch, the sensor and the two numbers keep working

#### Scenario: Entities are created only once

- **WHEN** entity creation runs again on a later cycle
- **THEN** the already created entities are not duplicated
