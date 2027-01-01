# fan-mode-selection Specification

## Purpose

Define the pure, framework-independent decision logic that turns a temperature
gap plus the user thresholds into the `fan_mode` to send to the underlying
climate, including the heating/cooling coherence guards.

## Requirements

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

### Requirement: The gap uses the smoothed temperature when available

The room temperature entering the gap SHALL be the smoothed temperature
published by the underlying VTherm when it exposes a usable number, so that a
momentary sensor spike does not move the selection for a single cycle. It SHALL
fall back to the raw current temperature otherwise.

#### Scenario: Gap computed from the smoothed temperature

- **WHEN** the target temperature is `20.0`
- **AND** the smoothed temperature is `19.0`
- **AND** the raw current temperature is `18.4`
- **THEN** the gap used for the selection is `1.0`

#### Scenario: Fallback to the raw temperature

- **WHEN** the underlying exposes no usable smoothed temperature
- **THEN** the gap is computed from the raw current temperature

### Requirement: The coherence guard is applied immediately

A selection made by the coherence guard SHALL be applied without hysteresis and
without waiting for the minimum delay, because it expresses a coherence
requirement rather than a comfort preference.

#### Scenario: Guard overrides an active hysteresis retention

- **WHEN** a `fan_mode` is retained by the hysteresis
- **AND** the gap becomes incoherent with the HVAC mode
- **THEN** the rest mode is applied immediately

#### Scenario: Guard overrides a pending minimum delay

- **WHEN** the minimum delay between two changes has not elapsed
- **AND** the guard requires the rest mode
- **THEN** the rest mode is sent anyway

### Requirement: Hysteresis retains the applied fan_mode on release

The plugin SHALL support a hysteresis, configured once per VTherm, that delays
the release of the `fan_mode` currently applied: that mode SHALL be kept while
the absolute gap stays greater than or equal to its own threshold minus the
hysteresis, and released below that band.

#### Scenario: Retained just below its threshold

- **WHEN** the hysteresis is `0.2`
- **AND** `on_high` has a threshold of `2.5` and is the applied `fan_mode`
- **AND** the absolute gap drops to `2.4`
- **THEN** `on_high` is retained

#### Scenario: Released below the hysteresis band

- **WHEN** the hysteresis is `0.2`
- **AND** `on_high` has a threshold of `2.5` and is the applied `fan_mode`
- **AND** the absolute gap drops to `2.2`
- **THEN** the rule runs normally and `on_high` is no longer selected

### Requirement: Hysteresis only delays a release

The retention SHALL be measured against the `fan_mode` actually applied, not
against the one the current evaluation computes, and SHALL NOT keep a mode whose
threshold is lower than the one the plain rule selects. A rise SHALL happen
exactly at the threshold, as before.

#### Scenario: Rising is unaffected

- **WHEN** the hysteresis is `0.2`
- **AND** `on_high` has a threshold of `2.5`
- **AND** the absolute gap rises from below `2.5` to exactly `2.5`
- **THEN** `on_high` is selected at `2.5`, as without hysteresis

#### Scenario: Retention cannot lower the selection

- **WHEN** the applied `fan_mode` has a lower threshold than a mode the gap now
  reaches
- **THEN** the higher mode is selected

#### Scenario: Anchored on the applied mode

- **WHEN** a change is withheld by the minimum delay
- **AND** that change would have lowered the threshold in use
- **THEN** the band is measured against the threshold of the applied `fan_mode`,
  not against the withheld one

### Requirement: Zero hysteresis changes nothing

A hysteresis of `0` SHALL leave the selection unchanged in every case, so that
the behaviour without the setting is exactly preserved.

#### Scenario: Zero hysteresis changes nothing

- **WHEN** the hysteresis is `0`
- **THEN** the selected `fan_mode` is the one the plain threshold rule gives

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

### Requirement: A held change leaves no trace

While the delay has not elapsed, the plugin SHALL send nothing, write no event
log entry and keep no pending change, so a selection returning to the applied
`fan_mode` during the wait cancels the held change with no cleanup.

#### Scenario: Reversal during the wait cancels it

- **WHEN** a change is being held by the delay
- **AND** the selection returns to the applied `fan_mode` before the delay
  elapses
- **THEN** nothing is sent when the delay elapses

#### Scenario: A held change writes no event log

- **WHEN** a change is withheld by the delay
- **THEN** no event log entry is written

### Requirement: A zero delay makes every change immediate

A minimum delay of `0` SHALL leave every change immediate, so that the behaviour
without the setting is exactly preserved.

#### Scenario: Zero delay

- **WHEN** the minimum delay is `0`
- **AND** a new `fan_mode` is computed
- **THEN** it is sent without waiting

### Requirement: A configuration change stays subject to the delay

The delay SHALL NOT be reset by a configuration change, so a threshold,
hysteresis or rest-mode edit remains subject to it like any other change.

#### Scenario: Configuration change stays subject to the delay

- **WHEN** the user changes a threshold while the delay has not elapsed
- **THEN** the resulting change is held like any other

### Requirement: The delay is not persisted across restarts

The instant of the last sent change SHALL NOT be persisted, so a restart leaves
the delay empty and the next change is sent immediately.

#### Scenario: Restart clears the delay

- **WHEN** Home Assistant restarts
- **THEN** no previous change instant is remembered
- **AND** the next change is sent immediately
