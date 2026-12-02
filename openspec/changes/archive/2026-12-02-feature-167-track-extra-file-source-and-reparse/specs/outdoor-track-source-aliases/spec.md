# Spec Delta

## MODIFIED Requirements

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
