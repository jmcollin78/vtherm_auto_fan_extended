# fan-mode-source Specification

## Purpose

Define which entity supplies the list of fan speeds the auto fan works from, and
therefore which entity receives the fan-speed command, when a climate keeps its
fan speeds in a separate `select` entity instead of exposing `fan_modes`.

## Requirements

### Requirement: One fan-mode list source at a time

The plugin SHALL derive every `fan_mode` it knows about from a single source: the
declared fan-mode `select` entity when it is usable, otherwise the underlying
climate. The two sources SHALL NOT be merged, so a mode offered by both is listed
once and the source that wins is unambiguous.

#### Scenario: Select declared and usable

- **WHEN** a fan-mode select entity is declared and exposes usable options
- **THEN** those options are the fan modes of the auto fan
- **AND** the underlying climate's `fan_modes`, if any, are ignored

#### Scenario: No select declared

- **WHEN** no fan-mode select entity is declared
- **THEN** the underlying climate's `fan_modes` are the fan modes of the auto fan

#### Scenario: Same mode in both sources

- **WHEN** a mode is present both in the select options and in the underlying
  `fan_modes`
- **THEN** it appears exactly once in the fan modes of the auto fan

### Requirement: A usable fan-mode select exposes its options

A declared fan-mode select SHALL be considered usable only when its state is
neither `unavailable` nor `unknown` and it publishes a non-empty option list. Its
options SHALL be read from the entity on each cycle, so that a list that appears,
changes or empties is followed without a reload.

#### Scenario: Options are followed live

- **WHEN** the declared select publishes a new option list
- **THEN** the next cycle works from the new list
- **AND** no configuration change or reload is needed

#### Scenario: Select temporarily unavailable

- **WHEN** the declared select reports `unavailable`
- **THEN** the cycle does not use its options

#### Scenario: Select publishes an empty list

- **WHEN** the declared select publishes an empty option list
- **THEN** the cycle does not use its options

### Requirement: An unusable select falls back to the underlying climate

When a fan-mode select is declared but not usable, the plugin SHALL fall back to
the underlying climate's `fan_modes`, and SHALL therefore send the command to the
climate. This fallback SHALL be reported, so a reader can tell a deliberate
fallback from a configuration that never declared a select.

#### Scenario: Select unusable and climate has fan modes

- **WHEN** the declared select is not usable and the underlying climate exposes
  `fan_modes`
- **THEN** the cycle works from the climate's `fan_modes`
- **AND** the command is sent to the climate
- **AND** the fallback is visible in the reported fan-mode source

#### Scenario: Neither source usable

- **WHEN** the declared select is not usable and the underlying climate exposes
  no `fan_modes`
- **THEN** no fan mode is selected
- **AND** the auto fan reports itself as not configured

### Requirement: The command goes to the entity that supplied the list

The plugin SHALL send the selected `fan_mode` to the source that supplied the
effective list: `set_fan_mode` on the underlying climate when the list came from
the climate, or `select_option` on the declared select when the list came from
that select. The plugin SHALL NOT send a `fan_mode` command to a climate that
exposes no `fan_modes`.

#### Scenario: List from the climate

- **WHEN** the effective list came from the underlying climate
- **THEN** the selected mode is applied with the climate's fan-mode command
- **AND** the declared select, if any, is not written

#### Scenario: List from the select

- **WHEN** the effective list came from the declared select
- **THEN** the selected mode is applied as an option of that select
- **AND** no fan-mode command is sent to the climate

#### Scenario: Climate without fan modes and no select

- **WHEN** the underlying climate exposes no `fan_modes` and no select supplies
  the list
- **THEN** no fan-speed command is sent to the climate

### Requirement: The destination is reported with the source

The plugin SHALL report which entity provided the effective fan modes together
with the last applied mode, so that a reader can tell what the plugin is driving
without inspecting the configuration.

#### Scenario: Reported source after a change

- **WHEN** the plugin changes the fan mode
- **THEN** the reported fan-mode source names the entity that received the
  command

#### Scenario: Reported source with no select declared

- **WHEN** no fan-mode select entity is declared
- **THEN** the reported fan-mode source is the underlying climate
