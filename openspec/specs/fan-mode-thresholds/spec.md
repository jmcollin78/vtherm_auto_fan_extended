# fan-mode-thresholds Specification

## Purpose

Define the user-driven, threshold-based model that replaces the fixed
`none/low/medium/high/turbo` mapping: every participating `fan_mode` of an
`over_climate` VTherm gets its own temperature-gap threshold, so the auto fan
works on hardware whose `fan_modes` follow no known naming convention.

## Requirements

### Requirement: One threshold entity per participating fan_mode

The plugin SHALL create exactly one `number` entity for each `fan_mode` exposed
by the underlying climate that is classified as a participant, and SHALL NOT
create any threshold entity for a non-participating `fan_mode`.

The threshold represents the absolute temperature gap between the regulated
target and the room temperature from which that `fan_mode` becomes a candidate
activation speed.

#### Scenario: Participant fan modes get a threshold

- **WHEN** the underlying exposes `fan_modes = [on_low, on_high, auto_low, auto_high, off]`
- **AND** the exclusion patterns match `auto_low`, `auto_high` and `off`
- **THEN** threshold numbers are created for `on_low` and `on_high` only
- **AND** no threshold number is created for `auto_low`, `auto_high` or `off`

#### Scenario: No fan modes published yet

- **WHEN** the underlying has not published its `fan_modes` yet
- **THEN** no threshold number is created
- **AND** the plugin retries at the next cycle until the list becomes available

### Requirement: Threshold entity characteristics

Each threshold `number` SHALL be a restorable config entity bound to the VTherm
device, with a range of `0` to `10`, a step of `0.1`, and the temperature unit
of the Home Assistant configuration (`°C` or `°F`).

Its unique identifier SHALL derive from the VTherm unique id, the
`fan_mode_threshold` prefix and the slugified `fan_mode`, so that the entity id
is stable across restarts and independent of the display name.

#### Scenario: Temperature unit follows Home Assistant configuration

- **WHEN** Home Assistant is configured in Fahrenheit
- **THEN** threshold numbers report `°F` as their unit of measurement
- **WHEN** Home Assistant is configured in Celsius
- **THEN** threshold numbers report `°C` as their unit of measurement

#### Scenario: Threshold value survives a restart

- **WHEN** the user sets the threshold of `on_high` to `2.5`
- **AND** Home Assistant restarts
- **THEN** the threshold of `on_high` is restored to `2.5`
- **AND** the default repartition is not applied again

### Requirement: A zero threshold makes a fan_mode inactive

A threshold of `0` SHALL mean only one thing: that `fan_mode` is not an
activation level. It SHALL never be selected by the selection algorithm, and it
SHALL NOT be interpreted as a rest mode.

The rest mode is a separate concept carried by the rest-mode `select` entity and
MUST NOT be encoded in a threshold value.

#### Scenario: Threshold reset to zero

- **WHEN** the user sets the threshold of `on_high` to `0`
- **THEN** `on_high` is never selected as an activation speed
- **AND** the threshold entity still exists and keeps its configuration role

#### Scenario: All thresholds at zero

- **WHEN** every threshold number is `0`
- **THEN** the auto fan applies the rest mode at every cycle

### Requirement: Best-effort default threshold repartition

On first creation of a threshold entity, and only before any restoration takes
place, the plugin SHALL compute a default value so the feature is immediately
usable without manual configuration.

Participant `fan_modes` SHALL be spread linearly between a start bound and an
end bound, following the order of the `fan_modes` list.

#### Scenario: Defaults are best-effort

- **WHEN** the default thresholds are computed
- **THEN** they follow the order of the `fan_modes` list
- **AND** the actual speed order of the hardware is not assumed to be verified

### Requirement: Linear threshold formula and bounds

The default threshold of participant `i` among `N` participants SHALL be
`start + (end - start) * i / (N - 1)`, rounded to `0.1`. When `N = 1`, the
threshold SHALL be `start`.

The bounds SHALL be `1.0` to `3.0` in Celsius and `2.0` to `6.0` in Fahrenheit.

#### Scenario: Celsius repartition over seven participants

- **WHEN** `fan_modes = [auto, quiet, low, medlow, medium, medhigh, high, turbo]`
- **AND** `auto` is excluded
- **THEN** the default thresholds are `quiet 1.0`, `low 1.3`, `medlow 1.7`,
  `medium 2.0`, `medhigh 2.3`, `high 2.7`, `turbo 3.0`

#### Scenario: Single participant

- **WHEN** only one `fan_mode` participates in Celsius
- **THEN** its default threshold is `1.0`

#### Scenario: Fahrenheit repartition

- **WHEN** Home Assistant is configured in Fahrenheit
- **THEN** the default thresholds are spread between `2.0` and `6.0`

#### Scenario: Defaults are idempotent

- **WHEN** a threshold entity already exists with a user-edited value
- **THEN** the default computation does not overwrite it

### Requirement: Threshold reconciliation with the available fan_modes

At each cycle and after a configuration reload, the plugin SHALL reconcile the
existing threshold entities with the current `fan_modes` and the current
exclusion patterns.

- A `fan_mode` that became excluded, or that disappeared from the underlying,
  SHALL have its threshold entity removed, and its value is lost.
- A `fan_mode` that became a participant SHALL get a threshold entity created
  with its computed default value.
- A `fan_mode` that is still a participant SHALL keep its entity and value.

#### Scenario: fan_mode removed from the underlying

- **WHEN** a `fan_mode` that had a threshold is no longer exposed by the
  underlying climate
- **THEN** its threshold entity is removed

#### Scenario: fan_mode becomes excluded after reconfigure

- **WHEN** the user adds an exclusion pattern matching `on_high`
- **AND** the configuration entry is reloaded
- **THEN** the `on_high` threshold entity is removed
- **AND** its previous value is lost

#### Scenario: fan_mode becomes a participant after reconfigure

- **WHEN** the user removes the exclusion pattern matching `auto_low`
- **AND** the configuration entry is reloaded
- **THEN** an `auto_low` threshold entity is created with its default value
