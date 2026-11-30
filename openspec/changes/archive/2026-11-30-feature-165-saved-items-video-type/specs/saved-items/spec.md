# Spec Delta

## MODIFIED Requirements

### Requirement: A saved item records a type derived from its URL

At capture the system SHALL suggest the type from the URL — `VIDEO` for a supported YouTube link and `GENERIC` otherwise — and SHALL store the type the owner submits, which may be either value. The type SHALL be editable afterwards without changing the persisted normalized key. A URL edit SHALL NOT silently rewrite an already stored type.

#### Scenario: YouTube link is recorded as a video

- **WHEN** an owner captures a supported YouTube URL without changing the type
- **THEN** the stored item records the video type

#### Scenario: Any other URL is recorded as generic

- **WHEN** an owner captures a URL that is not a supported YouTube link without changing the type
- **THEN** the stored item records the generic type

#### Scenario: The owner overrides the suggestion

- **WHEN** an owner captures a supported YouTube URL and selects the generic type before saving
- **THEN** the stored item records the generic type
- **AND** the stored URL is unchanged

#### Scenario: A generic link is marked as a video

- **WHEN** an owner captures a URL that is not a supported YouTube link and selects the video type before saving
- **THEN** the stored item records the video type

#### Scenario: A URL edit keeps the stored type

- **WHEN** an owner changes the URL of an item whose type was chosen explicitly
- **THEN** the item keeps its stored type
- **AND** the system does not replace it with the type the new URL suggests

#### Scenario: The type does not change the duplicate key

- **WHEN** two captures hold the same URL but different types
- **THEN** the second capture is reported as a duplicate
- **AND** no second row is created

## ADDED Requirements

### Requirement: A video saved item keeps optional channel metadata

The system SHALL store type metadata only in the shape of the item's type: none for `GENERIC`, and an optional `channel` of at most 120 characters for `VIDEO`. It SHALL reject a metadata payload that does not match the item's type and SHALL clear metadata that does not belong to the type when the type changes.

#### Scenario: The owner records a channel

- **WHEN** an owner saves a `VIDEO` item with a channel name
- **THEN** the item stores that channel in its type metadata
- **AND** the other fields are unchanged

#### Scenario: The owner clears the channel

- **WHEN** an owner removes the channel from a `VIDEO` item
- **THEN** the item stores no channel
- **AND** the item stays a `VIDEO`

#### Scenario: A type change clears the old metadata

- **WHEN** an owner changes a `VIDEO` item with a channel to `GENERIC`
- **THEN** the item stores no type metadata
- **AND** changing it back to `VIDEO` does not restore the old channel

#### Scenario: A mismatched payload is refused

- **WHEN** a write supplies metadata that does not match the item's type
- **THEN** the system refuses the write
- **AND** the item keeps its previous type and metadata

### Requirement: A live YouTube link is recognized as a video

The system SHALL recognize a `https://www.youtube.com/live/<id>` link as a supported YouTube link, SHALL record it as a `VIDEO` item, and SHALL treat it as the same item as the `https://www.youtube.com/watch?v=<id>` form of that id.

#### Scenario: A live link is stored as a video

- **WHEN** an owner captures a supported `/live/<id>` YouTube URL
- **THEN** the stored item records the video type
- **AND** its normalized key uses the video id

#### Scenario: A live link duplicates its watch form

- **WHEN** an owner already saved the `watch?v=<id>` form and then captures the `/live/<id>` form of the same video
- **THEN** the second capture is reported as a duplicate
- **AND** no second row is created
