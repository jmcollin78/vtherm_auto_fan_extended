# Spec Delta

## MODIFIED Requirements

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
