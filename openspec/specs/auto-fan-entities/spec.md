# auto-fan-entities Specification

## Purpose

Define the entities the plugin creates on the target VTherm device: the
per-`fan_mode` thresholds, the rest-mode selector, the enable switch and the
current-`fan_mode` sensor, together with their state restoration and their
wiring to the feature manager.

## Requirements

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

### Requirement: Auto fan enable switch

The plugin SHALL create a single `switch` entity that enables or disables the
auto fan without discarding the threshold configuration, and that restores its
state across restarts.

When the switch is off, the manager SHALL stop driving the `fan_mode` of the
underlying climate.

#### Scenario: Disabling keeps the configuration

- **WHEN** the user turns the enable switch off
- **THEN** the manager no longer sends `fan_mode` commands
- **AND** the threshold values and the rest mode are preserved

#### Scenario: Enable state restored

- **WHEN** the auto fan was disabled before a restart
- **THEN** the switch is restored to off after the restart

#### Scenario: Default enabled on first creation

- **WHEN** the switch is created for the first time
- **THEN** it is on by default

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

### Requirement: Entities attached to the VTherm device

All plugin entities SHALL be attached to the device of the target VTherm without
copying its identifiers, so Home Assistant keeps a single config-entry owner per
device.

Entity linking SHALL self-heal: when the VTherm device cannot be resolved yet,
the plugin SHALL retry on a later cycle instead of failing.

#### Scenario: Entities appear on the VTherm device

- **WHEN** the plugin entities are created
- **THEN** they are attached to the existing VTherm device
- **AND** the plugin config entry does not become a second owner of that device

#### Scenario: Device not resolvable yet

- **WHEN** the VTherm device is not registered yet when entities are created
- **THEN** the plugin retries the link on a later cycle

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
