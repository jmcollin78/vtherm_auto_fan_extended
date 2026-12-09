# auto-fan-configuration Specification

## Purpose

Define how a user attaches the auto fan to a target VTherm, how the exclusion
patterns are validated and edited, and how configuration changes are applied to
the running thermostats.

## Requirements

### Requirement: Exclusion patterns have a single storage location

The plugin SHALL store the exclusion patterns in exactly one place, shared by the
native configuration step and the dashboard card, so that reading the effective
patterns never depends on which path wrote them last.

#### Scenario: Written from the card, read by the native form

- **WHEN** the patterns were last written from the dashboard card
- **THEN** the native reconfigure form shows them

#### Scenario: Written from the native form, read by the card

- **WHEN** the patterns were last written from the reconfigure step
- **THEN** the dashboard card shows them

### Requirement: One configuration entry per target VTherm

The plugin SHALL be configured through a config entry, one per target
`over_climate` VTherm, selected via an entity selector restricted to the
`climate` domain.

The entry unique id SHALL derive from the plugin domain and the target VTherm
unique id, so that a second entry for the same VTherm is rejected.

The entry data SHALL keep the target VTherm identifier and the exclusion
patterns; a partial write of one of them SHALL NOT be possible.

#### Scenario: Creating an entry

- **WHEN** the user selects a `climate` entity as target
- **THEN** a config entry is created whose data holds the target VTherm unique
  id
- **AND** the entry title is the target entity name

#### Scenario: Duplicate entry rejected

- **WHEN** an entry already targets the same VTherm unique id
- **THEN** creating a second entry for it is rejected

#### Scenario: Unregistered entity rejected

- **WHEN** the selected entity has no registry entry or no unique id
- **THEN** the form is shown again with an invalid entity error

#### Scenario: Patterns written from the card

- **WHEN** the patterns are written from the dashboard card
- **THEN** the entry still targets the same VTherm
### Requirement: Exclusion patterns are validated

The plugin SHALL accept a list of exclusion patterns, defaulted to the
documented default list, and SHALL reject any entry containing a pattern that
does not compile as a regular expression.

When a pattern is invalid, the entry SHALL NOT be saved and the form SHALL be
shown again with an invalid regex error.

The same validation SHALL apply to every path that writes the patterns, so that
the native configuration step and the dashboard card cannot accept different
lists.

#### Scenario: Invalid regex rejected

- **WHEN** the user submits a pattern such as `[unclosed`
- **THEN** the configuration is not saved
- **AND** the form is shown again with an invalid regex error

#### Scenario: Default patterns prefilled

- **WHEN** the creation form is displayed
- **THEN** the exclusion patterns are prefilled with the default list

#### Scenario: Both writers share the validation

- **WHEN** a pattern list that the native form would reject is submitted from
  the dashboard card
- **THEN** it is rejected too
### Requirement: Exclusion patterns are editable via reconfigure

The plugin SHALL allow editing the exclusion patterns of an existing entry
through a reconfigure step, while keeping the target VTherm fixed.

On validation, the entry SHALL be updated and reloaded so the threshold
entities are reconciled against the new patterns.

#### Scenario: Reconfigure updates and reloads

- **WHEN** the user edits the exclusion patterns and validates
- **THEN** the entry data is updated
- **AND** the entry is reloaded
- **AND** threshold entities are reconciled with the new patterns

#### Scenario: Reconfigure rejects an invalid regex

- **WHEN** the user submits an invalid pattern during reconfigure
- **THEN** the entry is not updated
- **AND** the reconfigure form is shown again with an invalid regex error
### Requirement: Target VTherm reload on configuration change

When a configuration entry is set up while Home Assistant is already running,
the plugin SHALL reload the targeted `over_climate` VTherm entry so it picks up
the newly registered feature manager.

During initial Home Assistant startup, the plugin SHALL NOT reload the VTherm
entries, since VTherm restores its own entries independently.

#### Scenario: Reload after adding a configuration

- **WHEN** a config entry is added while Home Assistant is running
- **THEN** the targeted VTherm entry is reloaded

#### Scenario: No reload during startup

- **WHEN** Home Assistant is starting up
- **THEN** the targeted VTherm entry is not reloaded by the plugin

### Requirement: Feature manager registration

The plugin SHALL register its feature manager factory in the shared VTherm API
under the `auto_fan` identifier, and SHALL only create a manager for
`over_climate` thermostats, which are the only ones exposing underlying
`fan_modes`.

The factory registration SHALL be idempotent, and the last unloaded config entry
SHALL trigger the factory unregister and a reload of the affected VTherms.

#### Scenario: Only over_climate is eligible

- **WHEN** VTherm asks the factory whether it supports a thermostat
- **THEN** it supports it only when the thermostat type is `over_climate`

#### Scenario: Registration is idempotent

- **WHEN** the factory is registered while it is already registered
- **THEN** no duplicate registration occurs

#### Scenario: Last entry unloaded

- **WHEN** the last configuration entry of the plugin is unloaded
- **THEN** the feature manager factory is unregistered
- **AND** the affected VTherm entries are reloaded

### Requirement: Legacy helper device cleanup

The plugin SHALL detach any historical device it wrongly co-owned or forked on
older releases, relinking its entities to the VTherm source device, so the VTherm
device keeps a single config-entry owner.

The cleanup SHALL work on both the newer helper-integration API and the older
per-source API, and SHALL be a no-op when the target VTherm cannot be resolved.

#### Scenario: Legacy devices removed at setup

- **WHEN** a configuration entry is set up after an upgrade from a legacy version
- **THEN** any device owned by the plugin entry and absent from the VTherm
  source device set is removed
- **AND** the plugin entities point to the VTherm source device

#### Scenario: Unknown target

- **WHEN** the target VTherm unique id is missing from the entry data
- **THEN** the cleanup does nothing
