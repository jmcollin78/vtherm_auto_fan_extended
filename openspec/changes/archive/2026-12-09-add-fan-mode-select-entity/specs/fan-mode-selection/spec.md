# Spec Delta

## MODIFIED Requirements

### Requirement: No redundant fan_mode command

The plugin SHALL send a `fan_mode` to the entity it drives only when it differs
from the last `fan_mode` it sent, to avoid repeatedly issuing identical commands.

#### Scenario: Selection unchanged between cycles

- **WHEN** the computed `fan_mode` equals the last sent `fan_mode`
- **THEN** no command is sent to the driven entity

#### Scenario: Selection changed

- **WHEN** the computed `fan_mode` differs from the last sent `fan_mode`
- **THEN** the new `fan_mode` is sent to the driven entity

#### Scenario: Source switches between cycles

- **WHEN** the effective fan modes come from a different entity than on the
  previous cycle
- **THEN** the selected mode is sent to the new entity, even when it equals the
  last sent mode

### Requirement: Graceful fallback for a vanished fan_mode

When the selected `fan_mode` or the configured rest mode is no longer among the
fan modes available to the auto fan, the plugin SHALL fall back to a valid mode
rather than sending an unsupported value: the rest mode when it is still
available, otherwise the first available `fan_mode`.

A warning SHALL be logged when this fallback occurs.

#### Scenario: Selected fan_mode disappeared

- **WHEN** the selected `fan_mode` is no longer among the available fan modes
- **THEN** a warning is logged
- **AND** the rest mode is applied if it is still available
- **AND** otherwise the first available `fan_mode` is applied

#### Scenario: Selected fan_mode vanished from the select

- **WHEN** the declared fan-mode select entity stops offering the selected
  `fan_mode` and the effective list still comes from it
- **THEN** a warning is logged
- **AND** only a mode from the select's own options is applied

### Requirement: Selection is skipped without usable inputs

The plugin SHALL skip the selection, without sending any command, when the auto
fan is disabled, when no `fan_mode` is available from any source, or when the
target temperature or the current temperature is unknown.

#### Scenario: Auto fan disabled

- **WHEN** the enable switch is off
- **THEN** the plugin does not drive the fan speed of any entity

#### Scenario: Missing temperatures

- **WHEN** the target or current temperature is unknown
- **THEN** no `fan_mode` is sent

#### Scenario: No fan mode from any source

- **WHEN** neither the declared select entity nor the underlying climate offers
  a `fan_mode`
- **THEN** no `fan_mode` is sent

### Requirement: Minimum delay between fan_mode changes

The plugin SHALL support a minimum delay, configured once per VTherm and
expressed in minutes, applied to every change of the `fan_mode` sent to the
entity it drives.

#### Scenario: Change held inside the delay

- **WHEN** a change was sent `30` seconds ago
- **AND** the minimum delay is `1` minute
- **AND** a new `fan_mode` is now computed
- **THEN** no command is sent
- **AND** the applied `fan_mode` is unchanged

#### Scenario: Change sent once the delay elapsed

- **WHEN** the minimum delay has elapsed since the last sent change
- **AND** a new `fan_mode` is computed
- **THEN** the new `fan_mode` is sent

#### Scenario: A fallback to the climate is held too

- **WHEN** the effective source switches to the underlying climate inside the
  delay
- **THEN** the resulting change is held like any other
