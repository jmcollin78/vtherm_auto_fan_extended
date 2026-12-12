# auto-fan-observability Specification

## Purpose

Define what the plugin exposes for debugging and for user-facing feedback: the
custom attributes attached to the VTherm state, the event logs emitted on
`fan_mode` changes, and the debug logging of each evaluation.

## Requirements

### Requirement: The auto fan section is the dashboard read model

The plugin SHALL publish the `auto_fan` section as soon as the manager exists,
before any evaluation has run, and SHALL declare every documented key whatever
the current state, so a consumer can tell an unknown value from a missing key.

This section SHALL remain the single source the dashboard contributions read.

#### Scenario: Section available before the first evaluation

- **WHEN** the manager has just been created and has not evaluated yet
- **THEN** the `auto_fan` section is already present on the thermostat
- **AND** its keys report unknown values rather than missing keys

#### Scenario: Section reports a disabled feature

- **WHEN** the feature is disabled by its switch
- **THEN** the section reports the feature as disabled
- **AND** it still reports the configured thresholds and the rest mode

#### Scenario: No parallel representation

- **WHEN** the dashboard needs a value the section carries
- **THEN** it reads it from the section
- **AND** the plugin exposes no duplicate attribute carrying the same value

### Requirement: Auto fan attributes under a single section

The plugin SHALL expose its diagnostic values as custom attributes of the
VTherm, grouped under a single top-level `auto_fan` section, so the recorder can
filter them with a single key.

The section SHALL report the feature state, the gap and the temperature behind
it, the selected and last sent `fan_mode`, the entity the `fan_mode` was sent
to, the entity the fan modes came from, the effective rest mode, the current
thresholds, the effective hysteresis and the effective minimum delay.

#### Scenario: Attributes reflect the evaluation

- **WHEN** the manager evaluates the selection
- **THEN** the `auto_fan` section reports the gap, the selected `fan_mode` and
  the last sent `fan_mode`
- **AND** it reports the effective rest mode and the current thresholds
- **AND** it reports the effective hysteresis and the effective minimum delay

#### Scenario: Attributes name the fan-mode source

- **WHEN** a declared fan-mode select entity supplies the effective list
- **THEN** the section reports that entity as the fan-mode source
- **AND** it reports the same entity as the destination

#### Scenario: Attributes name the climate as the source

- **WHEN** the effective list comes from the underlying climate, either because
  no select entity is declared or because the declared one is unusable
- **THEN** the section reports the underlying climate as the fan-mode source
- **AND** it reports the same climate as the destination

#### Scenario: Attributes are recorder-filterable

- **WHEN** the recorder is configured to exclude the `auto_fan` attribute
- **THEN** excluding that single key removes all auto fan attributes

#### Scenario: The temperature behind the gap is reported

- **WHEN** the gap was computed from the smoothed temperature
- **THEN** the section reports that smoothed temperature
- **AND** when no smoothed temperature was usable, it reports the raw one

### Requirement: Event log on fan_mode change

The plugin SHALL write a VTherm event log entry each time it changes the
`fan_mode` of the entity it drives, and that entry SHALL state the new
`fan_mode`, the entity it was sent to and the temperature gap that motivated the
decision.

#### Scenario: Changing to an activation mode

- **WHEN** the manager sends `on_high` because the gap reached `2.6`
- **THEN** an event log entry names `on_high` and the gap value

#### Scenario: Changing the mode of the select entity

- **WHEN** the manager applies `medium` on the declared fan-mode select entity
- **THEN** an event log entry names `medium` and that select entity

#### Scenario: Returning to the rest mode

- **WHEN** the manager sends the rest mode because the gap dropped
- **THEN** an event log entry names the rest mode and the gap value

#### Scenario: No change, no log

- **WHEN** the computed `fan_mode` equals the last sent one
- **THEN** no change event log is written

### Requirement: Debug logging of each evaluation

The plugin SHALL log, at debug level, the inputs and the result of each
evaluation: the gap, the room temperature used, the thresholds, the rest mode,
the HVAC mode, the hysteresis, the minimum delay, the fan-mode source, the
destination entity and the selected `fan_mode`.

When a change is withheld because of the minimum delay, the debug entry SHALL
name the withheld `fan_mode` and the remaining wait, so a log reader can tell a
held change from a selection that never happened.

#### Scenario: Debug trace available

- **WHEN** debug logging is enabled for the plugin
- **THEN** each evaluation logs the gap, the room temperature used, thresholds,
  rest mode, HVAC mode, hysteresis, minimum delay, fan-mode source, destination
  and selection

#### Scenario: A held change is visible in the log

- **WHEN** a change is withheld by the minimum delay
- **THEN** the debug entry names the withheld `fan_mode`

#### Scenario: An unusable select is visible in the log

- **WHEN** the declared select entity is unusable and the climate is used
  instead
- **THEN** the debug entry names the climate as the fan-mode source

### Requirement: Public state helpers

The plugin SHALL expose whether it is configured (enabled and with usable fan
modes) and whether it is currently detected (enabled and driving a non-rest
`fan_mode`), so status consumers do not need to recompute those conditions.

#### Scenario: Detected only off rest

- **WHEN** the auto fan is enabled and the last sent `fan_mode` differs from the
  rest mode
- **THEN** the feature reports itself as detected

#### Scenario: Not configured without fan modes

- **WHEN** the underlying exposes no `fan_mode`
- **THEN** the feature reports itself as not configured

### Requirement: A withheld change is distinguishable from an applied one

Because the minimum delay and the hysteresis can make the computed `fan_mode`
differ from the one applied to the underlying climate, the plugin SHALL keep
those two values distinct everywhere it publishes them.

When a change is being withheld, the section SHALL report it as withheld rather
than reporting the applied `fan_mode` as if it were the new decision.

#### Scenario: Withheld change is reported as such

- **WHEN** the computed `fan_mode` differs from the applied one because the
  minimum delay has not elapsed
- **THEN** the section reports both values
- **AND** it reports the change as withheld

#### Scenario: No withheld change

- **WHEN** the computed `fan_mode` equals the applied one, or was sent
- **THEN** the section reports no withheld change

### Requirement: Known limitation of the hysteresis and delay combination

The plugin SHALL document, in its user-facing documentation, that combining a
non-zero hysteresis with a non-zero minimum delay can leave the `fan_mode`
stale: a rise blocked by the delay may afterwards be prevented by the
hysteresis, which keeps the lower `fan_mode` instead of retrying the rise.

The documentation SHALL state the simple mitigation, which is to keep one of the
two values at `0` when this behaviour is undesirable.

#### Scenario: Limitation is documented

- **WHEN** a user reads the documentation of the two new settings
- **THEN** the interaction and its mitigation are stated
