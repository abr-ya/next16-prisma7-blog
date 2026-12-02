# outdoor-track-source-aliases Specification

## Purpose

Defines an owner-scoped store for personal names that replace raw GPX source strings, the page where the owner manages those names, and their application to the owner's track badge and map legend.

## Requirements

### Requirement: Source aliases are stored per owner and source kind

The system SHALL store source aliases in a table owned by one user, with a kind (`APP` or `DEVICE`), the trimmed raw value, a normalized lookup key, and a display label. One owner SHALL have at most one alias per kind and normalized key. The raw value SHALL be capped at 120 characters and the label at 60. The migration SHALL be additive and SHALL NOT change existing rows.

#### Scenario: An alias belongs to one owner and one kind

- **WHEN** an alias row is stored
- **THEN** it names its owner, its kind, its raw value, its normalized key, and its label
- **AND** another owner's identical source is a separate row

#### Scenario: Case and whitespace do not duplicate an alias

- **WHEN** the same owner stores an alias for `Garmin Connect` and later for `garmin  connect` of the same kind
- **THEN** the normalized key makes them the same alias
- **AND** the second write cannot create a duplicate row

#### Scenario: The limits are enforced

- **WHEN** a raw value is longer than 120 characters or a label is longer than 60
- **THEN** the write is refused

### Requirement: The owner manages their source names

The system SHALL let a signed-in owner create, edit, and delete source aliases on `/my/source-aliases`, with an app or device kind, a trimmed raw value, and a display label. It SHALL group the list by kind and show an empty state when none exist. Every write SHALL be scoped to the signed-in owner. It SHALL refuse a raw value longer than 120 characters or a label longer than 60. It SHALL normalize the raw value (trimmed, lowercased, internal whitespace collapsed) for lookup, so case and spacing variants resolve to one alias, and a second write for the same owner, kind, and normalized value SHALL update that alias's label instead of creating another row.

#### Scenario: The owner adds an alias

- **WHEN** a signed-in owner submits a kind, a raw value, and a label
- **THEN** the system stores the alias for that owner
- **AND** it appears under that kind on the page

#### Scenario: The owner edits a label

- **WHEN** an owner changes the label of one of their aliases
- **THEN** the system stores the new label
- **AND** the raw value and the kind stay unchanged

#### Scenario: The owner deletes an alias

- **WHEN** an owner deletes one of their aliases
- **THEN** the system removes that alias
- **AND** every other alias stays unchanged

#### Scenario: Case and spacing variants update one alias

- **WHEN** an owner stores `Garmin Connect` and later stores `garmin  connect` of the same kind
- **THEN** the second write updates the existing alias's label
- **AND** no second row is created

#### Scenario: The limits are enforced

- **WHEN** a raw value is longer than 120 characters or a label is longer than 60
- **THEN** the write is refused
- **AND** nothing is stored

#### Scenario: Another owner's alias is out of reach

- **WHEN** a signed-in owner tries to edit or delete an alias owned by somebody else
- **THEN** the system refuses the operation
- **AND** that alias stays unchanged

#### Scenario: Authentication is required

- **WHEN** an anonymous visitor requests `/my/source-aliases`
- **THEN** the page requires sign-in
- **AND** no alias data is returned

#### Scenario: The page starts with an empty state

- **WHEN** a signed-in owner with no aliases opens `/my/source-aliases`
- **THEN** the page shows the explanation and the empty state
- **AND** it offers the add action

### Requirement: An alias replaces the raw source for its owner

When the owner of a track views that track, the source badge, the map legend, and the Extra files row SHALL show the owner's alias label for that source instead of the raw value. Every other viewer, including an administrator and an anonymous visitor, SHALL see the raw value. When no alias matches, the raw value SHALL appear. The kind SHALL follow the value that is shown: a device name uses the device alias, an app name uses the app alias.

#### Scenario: The owner sees the alias in the badge and the legend

- **WHEN** the track owner, who stored an alias for the track's source, opens the track page
- **THEN** the source badge shows the alias label
- **AND** the map legend shows the alias label on the primary line and on each secondary line that carries the same source

#### Scenario: Another viewer sees the raw value

- **WHEN** a different signed-in user opens the same track page
- **THEN** the badge and the legend show the raw source value
- **AND** the other user's own aliases are not applied

#### Scenario: An anonymous visitor sees the raw value

- **WHEN** an unauthenticated visitor opens a public track page
- **THEN** the badge and the legend show the raw source value

#### Scenario: An administrator does not see the owner's alias

- **WHEN** an administrator opens a track owned by somebody else
- **THEN** the badge and the legend show the raw source value
- **AND** the owner's alias is not exposed

#### Scenario: No alias falls back to the raw value

- **WHEN** the owner opens a track whose source has no matching alias
- **THEN** the badge and the legend show the raw source value

#### Scenario: The device alias and the app alias stay separate

- **WHEN** the owner stored an app alias and a device alias with the same text
- **THEN** a track showing the device uses the device alias
- **AND** a track showing the app uses the app alias

#### Scenario: The owner sees the alias in an extra file row

- **WHEN** the track owner opens a track whose extra file source has a stored alias
- **THEN** the Extra files row shows the alias label
- **AND** another viewer's row shows the raw source value

### Requirement: The owner can rename a source from the track badge

On a track the viewer owns, the source badge SHALL offer a rename action that opens a form prefilled with the raw source value and the current label. Saving SHALL create or update the owner's alias for that kind and raw value, and the page SHALL then show the new label. The action SHALL NOT appear to any other viewer, and SHALL NOT appear on a track with no source.

#### Scenario: The owner renames a source from the badge

- **WHEN** the owner opens the rename action on their track's source badge and saves a label
- **THEN** the system stores or updates the alias for that source
- **AND** the badge and the legend show the new label after the refresh

#### Scenario: A non-owner sees no rename action

- **WHEN** another user or an anonymous visitor opens the track page
- **THEN** the source badge offers no rename action

#### Scenario: A track without a source offers no rename action

- **WHEN** the owner opens a manual or route-based track that has no parsed source
- **THEN** no source badge is shown
- **AND** no rename action is available
