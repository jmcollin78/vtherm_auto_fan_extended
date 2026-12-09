# Spec Delta

## MODIFIED Requirements

### Requirement: Auto fan attributes under a single section

The plugin SHALL expose its diagnostic values as custom attributes of the
VTherm, grouped under a single top-level `auto_fan` section, so the recorder can
filter them with a single key.

The section SHALL report: whether the feature is enabled, the current gap, the
selected `fan_mode`, the last sent `fan_mode`, the effective rest mode, the
current thresholds, the effective hysteresis, the effective minimum delay, and
the room temperature the gap was computed from.

#### Scenario: Attributes reflect the evaluation

- **WHEN** the manager evaluates the selection
- **THEN** the `auto_fan` section reports the gap, the selected `fan_mode` and
  the last sent `fan_mode`
- **AND** it reports the effective rest mode and the current thresholds
- **AND** it reports the effective hysteresis and the effective minimum delay

#### Scenario: Attributes are recorder-filterable

- **WHEN** the recorder is configured to exclude the `auto_fan` attribute
- **THEN** excluding that single key removes all auto fan attributes

#### Scenario: The temperature behind the gap is reported

- **WHEN** the gap was computed from the smoothed temperature
- **THEN** the section reports that smoothed temperature
- **AND** when no smoothed temperature was usable, it reports the raw one

### Requirement: Debug logging of each evaluation

The plugin SHALL log, at debug level, the inputs and the result of each
evaluation: the temperature gap, the room temperature used, the thresholds, the
rest mode, the HVAC mode, the hysteresis, the minimum delay and the selected
`fan_mode`.

When a change is withheld because of the minimum delay, the debug entry SHALL
name the withheld `fan_mode` and the remaining wait, so a log reader can tell a
held change from a selection that never happened.

#### Scenario: Debug trace available

- **WHEN** debug logging is enabled for the plugin
- **THEN** each evaluation logs the gap, the room temperature used, thresholds,
  rest mode, HVAC mode, hysteresis, minimum delay and selection

#### Scenario: A held change is visible in the log

- **WHEN** a change is withheld by the minimum delay
- **THEN** the debug entry names the withheld `fan_mode`

## ADDED Requirements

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
