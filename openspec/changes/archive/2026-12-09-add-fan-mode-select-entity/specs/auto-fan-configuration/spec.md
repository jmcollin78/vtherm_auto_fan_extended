# Spec Delta

## ADDED Requirements

### Requirement: The fan-mode select entity is an optional stored setting

The plugin SHALL accept an optional fan-mode `select` entity as part of a
configuration entry, declared when the user creates the entry and changeable
later. It SHALL be stored in the same single place as the other settings of the
entry, so that the native form and the dashboard card read and write the same
value.

An entry SHALL stay valid without it, and the setting SHALL be removable, so a
user can return to the underlying climate's list.

#### Scenario: Declared while creating the entry

- **WHEN** the user picks a `select` entity in the creation form
- **THEN** the entry is created with that entity reference
- **AND** the fan modes of the auto fan come from that entity

#### Scenario: Creation without a select entity

- **WHEN** the user creates an entry and picks no `select` entity
- **THEN** the entry is created
- **AND** the fan modes of the auto fan come from the underlying climate

#### Scenario: Setting removed later

- **WHEN** the declared select entity is cleared on an existing entry
- **THEN** the entry is updated without it
- **AND** the fan modes of the auto fan come from the underlying climate again

#### Scenario: Written from the card, read by the native form

- **WHEN** the select entity was last written from the dashboard card
- **THEN** the native reconfigure form shows it

### Requirement: The select entity selector is restricted to the select domain

The creation and reconfigure forms SHALL offer an entity selector restricted to
the `select` domain, so a climate or a sensor cannot be declared in place of the
fan-mode select.

The same restriction SHALL apply to every path that writes the setting, so the
native form and the dashboard card cannot accept different entity domains.

#### Scenario: A climate is refused from the card

- **WHEN** a `climate` entity is submitted as the fan-mode select from the
  dashboard card
- **THEN** the submission is refused
- **AND** no value is written

#### Scenario: A select is accepted

- **WHEN** a `select` entity is submitted
- **THEN** it is accepted

### Requirement: The select entity is offered before the exclusion patterns

The creation form and the reconfigure form SHALL both offer the fan-mode select
entity, and SHALL place it before the exclusion patterns field, so that the two
steps read in the same order and the new setting is reached before the field a
user is most likely to edit last.

A form SHALL NOT offer the setting on one step and omit it on the other.

#### Scenario: Creation form order

- **WHEN** the creation form is built
- **THEN** it holds the target VTherm, the fan-mode select entity and the
  exclusion patterns
- **AND** the fan-mode select entity comes before the exclusion patterns

#### Scenario: Reconfigure form order

- **WHEN** the reconfigure form of an existing entry is built
- **THEN** the fan-mode select entity is offered before the exclusion patterns

#### Scenario: The setting is offered on both steps

- **WHEN** an entry is created and later reconfigured
- **THEN** the fan-mode select entity field appears on both forms

## MODIFIED Requirements

### Requirement: One configuration entry per target VTherm

The plugin SHALL be configured through a config entry, one per target
`over_climate` VTherm, selected via an entity selector restricted to the
`climate` domain.

The entry unique id SHALL derive from the plugin domain and the target VTherm
unique id, so that a second entry for the same VTherm is rejected.

The entry data SHALL keep the target VTherm identifier, the exclusion patterns
and the optional fan-mode select entity; a partial write of one of them SHALL NOT
be possible.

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
- **AND** the fan-mode select entity is preserved

#### Scenario: Select entity written from the card

- **WHEN** the select entity is written from the dashboard card
- **THEN** the entry still targets the same VTherm
- **AND** the exclusion patterns are preserved

### Requirement: Exclusion patterns are editable via reconfigure

The plugin SHALL allow editing the exclusion patterns and the fan-mode select
entity of an existing entry through a reconfigure step, while keeping the target
VTherm fixed.

On validation, the entry SHALL be updated and reloaded so the threshold entities
are reconciled against the new patterns, and so the fan modes follow the newly
declared source.

#### Scenario: Reconfigure updates and reloads

- **WHEN** the user edits the exclusion patterns and validates
- **THEN** the entry data is updated
- **AND** the entry is reloaded
- **AND** threshold entities are reconciled with the new patterns

#### Scenario: Reconfigure changes the fan-mode select

- **WHEN** the user sets or clears the fan-mode select entity and validates
- **THEN** the entry data is updated
- **AND** the entry is reloaded
- **AND** threshold entities are reconciled with the new fan modes

#### Scenario: Reconfigure rejects an invalid regex

- **WHEN** the user submits an invalid pattern during reconfigure
- **THEN** the entry is not updated
- **AND** the reconfigure form is shown again with an invalid regex error

### Requirement: Feature manager registration

The plugin SHALL register its feature manager factory in the shared VTherm API
under the `auto_fan` identifier, and SHALL only create a manager for
`over_climate` thermostats, which are the only ones whose fan speeds the plugin
can drive.

The factory registration SHALL be idempotent, and the last unloaded config entry
SHALL trigger the factory unregister and a reload of the affected VTherms.

#### Scenario: Only over_climate is eligible

- **WHEN** VTherm asks the factory whether it supports a thermostat
- **THEN** it supports it only when the thermostat type is `over_climate`

#### Scenario: Over_climate with a fan-mode select

- **WHEN** the thermostat is `over_climate` and its underlying climate exposes no
  `fan_modes` but a fan-mode select entity is declared
- **THEN** the factory supports it

#### Scenario: Registration is idempotent

- **WHEN** the factory is registered while it is already registered
- **THEN** no duplicate registration occurs

#### Scenario: Last entry unloaded

- **WHEN** the last configuration entry of the plugin is unloaded
- **THEN** the feature manager factory is unregistered
- **AND** the affected VTherm entries are reloaded
