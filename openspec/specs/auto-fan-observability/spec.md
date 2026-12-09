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

The section SHALL report: whether the feature is enabled, the current gap, the
selected `fan_mode`, the last sent `fan_mode`, the effective rest mode and the
current thresholds.

#### Scenario: Attributes reflect the evaluation

- **WHEN** the manager evaluates the selection
- **THEN** the `auto_fan` section reports the gap, the selected `fan_mode` and
  the last sent `fan_mode`
- **AND** it reports the effective rest mode and the current thresholds

#### Scenario: Attributes are recorder-filterable

- **WHEN** the recorder is configured to exclude the `auto_fan` attribute
- **THEN** excluding that single key removes all auto fan attributes
### Requirement: Event log on fan_mode change

The plugin SHALL write a VTherm event log entry each time it changes the
underlying `fan_mode`, and that entry SHALL state the new `fan_mode` and the
temperature gap that motivated the decision.

#### Scenario: Changing to an activation mode

- **WHEN** the manager sends `on_high` because the gap reached `2.6`
- **THEN** an event log entry names `on_high` and the gap value

#### Scenario: Returning to the rest mode

- **WHEN** the manager sends the rest mode because the gap dropped
- **THEN** an event log entry names the rest mode and the gap value

#### Scenario: No change, no log

- **WHEN** the computed `fan_mode` equals the last sent one
- **THEN** no change event log is written

### Requirement: Debug logging of each evaluation

The plugin SHALL log, at debug level, the inputs and the result of each
evaluation: the temperature gap, the thresholds, the rest mode, the HVAC mode
and the selected `fan_mode`.

#### Scenario: Debug trace available

- **WHEN** debug logging is enabled for the plugin
- **THEN** each evaluation logs the gap, thresholds, rest mode, HVAC mode and
  selection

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
