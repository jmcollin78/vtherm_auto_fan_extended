# Spec Delta

## RENAMED Requirements

- FROM: ### Requirement: The select entity selector is restricted to the select domain
- TO: ### Requirement: The select entity selector accepts the fan-mode source domains

## MODIFIED Requirements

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
