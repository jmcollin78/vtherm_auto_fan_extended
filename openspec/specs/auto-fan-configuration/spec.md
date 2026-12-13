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

### Requirement: Target VTherm reload on configuration change

When a configuration entry is set up while Home Assistant is already running,
the plugin SHALL reload the targeted `over_climate` VTherm entry so it picks up
the newly registered feature manager.

The plugin SHALL resolve the entry to reload from the target `unique_id` through
the entity registry: a VTherm derives its `unique_id` from its own config entry
id, but that entry does not keep the `unique_id` back, so the registered climate
entity is the only join between the two. Saving or reconfiguring one thermostat
SHALL therefore reload that thermostat alone.

During initial Home Assistant startup, the plugin SHALL NOT reload the VTherm
entries, since VTherm restores its own entries independently.

#### Scenario: Reload after adding a configuration

- **WHEN** a config entry is added while Home Assistant is running
- **THEN** the targeted VTherm entry is reloaded

#### Scenario: Saving a configuration

- **WHEN** the values of a thermostat are saved from the dashboard card
- **THEN** the VTherm entry of that thermostat is reloaded
- **AND** the other VTherm entries are not

#### Scenario: Target without a climate yet

- **WHEN** the target `unique_id` has no climate entity in the entity registry
- **THEN** no VTherm entry is reloaded

#### Scenario: No reload during startup

- **WHEN** Home Assistant is starting up
- **THEN** the targeted VTherm entry is not reloaded by the plugin

### Requirement: Feature manager registration

The plugin SHALL register its feature manager factory in the shared VTherm API
under the `auto_fan` identifier, and SHALL only create a manager for
`over_climate` thermostats, which are the only ones whose fan speeds the plugin
can drive.

The factory registration SHALL be idempotent. Reloading the sole config entry
SHALL keep the factory registered and SHALL NOT reload unrelated `over_climate`
VTherms. Removing or disabling the last active config entry SHALL trigger the
factory unregister and a reload of the affected `over_climate` VTherms.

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

#### Scenario: Sole entry reloaded

- **WHEN** the sole configuration entry of the plugin is reloaded
- **THEN** the feature manager factory stays registered across the unload
- **AND** only the targeted VTherm entry is reloaded

#### Scenario: Last active entry removed or disabled

- **WHEN** the last active configuration entry of the plugin is removed or
  disabled
- **THEN** the feature manager factory is unregistered
- **AND** the affected `over_climate` VTherm entries are reloaded

### Requirement: An unload makes the manager forget its entities

The feature manager is owned by the VTherm, not by the plugin config entry, so
it outlives a reload of that entry while the platforms and their entities are
destroyed. On unload the plugin SHALL therefore clear the manager's created
flags and empty its entity bucket in place, and SHALL drop the `async_add_entities`
callbacks the unloaded platforms registered.

Without this reset the next cycle would consider the entities still created,
skip their creation, and leave the VTherm with no control for a later save to
write into.

#### Scenario: Reloading a plugin entry

- **WHEN** a configuration entry is unloaded and loaded again
- **THEN** the manager recreates the switch, the sensor, the selection and the
  threshold numbers
- **AND** a configuration saved afterwards reaches those entities

#### Scenario: A callback of an unloaded platform

- **WHEN** a platform has been unloaded
- **THEN** its `async_add_entities` callback is no longer used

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

### Requirement: The fan-mode select entity is an optional stored setting

The plugin SHALL accept an optional fan-mode source entity as part of a
configuration entry, declared when the entry is created and changeable later. The
accepted entity SHALL be a `select` or an `input_select`, stored and read
identically. It SHALL live in the same single place as the other settings, so the
native form and the dashboard card read and write the same value. An entry SHALL
stay valid without it, and the setting SHALL be removable.

#### Scenario: Declared while creating the entry

- **WHEN** the user picks a `select` entity in the creation form
- **THEN** the entry is created with that entity reference
- **AND** the fan modes of the auto fan come from that entity

#### Scenario: An input_select declared while creating the entry

- **WHEN** the user picks an `input_select` entity in the creation form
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

### Requirement: The select entity selector accepts the fan-mode source domains

The creation and reconfigure forms SHALL offer an entity selector restricted to
the domains that can publish a fan-mode list, namely `select` and `input_select`,
so a climate or a sensor cannot be declared in place of the fan-mode select.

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

#### Scenario: An input_select is accepted

- **WHEN** an `input_select` entity is submitted
- **THEN** it is accepted
- **AND** it is stored like a `select` entity

#### Scenario: A sensor is refused

- **WHEN** a `sensor` entity is submitted as the fan-mode select
- **THEN** the submission is refused
- **AND** no value is written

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
