# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
