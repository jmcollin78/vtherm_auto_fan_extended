# fan-mode-classification Specification

## Purpose

Define how the plugin decides which `fan_modes` of an arbitrary climate are
activation speeds and which one is the rest mode, since Home Assistant does not
normalize the `fan_modes` list and its ordering is not guaranteed.

## Requirements

### Requirement: Exclusion patterns based classification

The plugin SHALL classify each `fan_mode` using an ordered list of
regular-expression exclusion patterns read from the configuration entry.

A `fan_mode` SHALL be a non-participant when at least one pattern matches it
entirely, using a full match that is case-insensitive. Otherwise it SHALL be a
participant, and participants SHALL keep the order of the `fan_modes` list.

#### Scenario: Exact string pattern matches only itself

- **WHEN** the exclusion patterns contain `off`
- **THEN** the `fan_mode` `off` is a non-participant
- **AND** the `fan_modes` `on_low` and `on_high` remain participants

#### Scenario: Wildcard pattern matches a family

- **WHEN** the exclusion patterns contain `.*auto.*`
- **THEN** `auto`, `auto_low`, `auto_high` and `3d_auto` are non-participants

#### Scenario: Matching is case-insensitive

- **WHEN** a `fan_mode` is `AUTO_HIGH` and the patterns contain `.*auto.*`
- **THEN** `AUTO_HIGH` is a non-participant

#### Scenario: Partial match is not an exclusion

- **WHEN** the exclusion patterns contain `off`
- **AND** a `fan_mode` is `off_grid`
- **THEN** `off_grid` remains a participant

### Requirement: Default exclusion patterns

When the user provides no patterns, the plugin SHALL use a documented default
list covering rest modes and special modes: automatic modes, `off`, `none`,
`on`, night modes, `focus`, `diffuse`, air-circulation modes and schedule
modes.

#### Scenario: Default patterns applied

- **WHEN** a configuration entry has no exclusion patterns stored
- **THEN** the default list is used for classification

### Requirement: Default rest mode selection

The plugin SHALL pick the default rest mode by scanning the underlying
`fan_modes` against a priority order: `sleep`, `quiet`, `silent`, `auto`, `min`,
`minimum`, `off`.

When none of those modes exists, the plugin SHALL use the first available
`fan_mode`. When no `fan_mode` is available at all, there is no rest mode.

#### Scenario: Priority order honored

- **WHEN** `fan_modes = [auto, quiet, low, medium, high]`
- **THEN** the default rest mode is `quiet`

#### Scenario: First mode as last resort

- **WHEN** `fan_modes = [low, medium, high]`
- **THEN** the default rest mode is `low`

#### Scenario: No fan modes available

- **WHEN** the underlying exposes no `fan_mode`
- **THEN** there is no default rest mode

### Requirement: Classification is framework independent

The classification, the default threshold computation and the selection SHALL
be implemented as pure functions free of any Home Assistant dependency, so they
can be unit tested in isolation.

#### Scenario: Unit testing without Home Assistant

- **WHEN** the classification or selection logic is unit tested
- **THEN** no Home Assistant runtime is required
