# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
