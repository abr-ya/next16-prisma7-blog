# saved-items Specification

## Purpose

Gives a signed-in owner one private place to keep links they want to come back to — a title, a URL, and an optional note — with per-owner duplicate detection and no publication surface.

## Requirements

### Requirement: Owners capture and manage saved items

A signed-in owner SHALL be able to capture a saved item with a required title, a required URL, and an optional note, see their own items on `/my/saved` newest first, edit an item's title, URL, and note, and delete an item. Every read and write SHALL be scoped to the signed-in owner.

#### Scenario: Owner captures an item

- **WHEN** a signed-in owner submits a title, a URL, and a note
- **THEN** the system stores the item as owned by that owner
- **AND** the item appears in that owner's saved list with its title, URL, note, and capture date

#### Scenario: Owner lists saved items newest first

- **WHEN** a signed-in owner opens `/my/saved` with several saved items
- **THEN** the system lists only that owner's items
- **AND** it lists them from the most recently captured to the oldest

#### Scenario: Owner edits an item

- **WHEN** a signed-in owner changes the title, the URL, or the note of one of their items
- **THEN** the system stores the new values on that item
- **AND** the item keeps its owner and its capture date

#### Scenario: Owner deletes an item

- **WHEN** a signed-in owner confirms the deletion of one of their items
- **THEN** the system removes that item
- **AND** every other item, of that owner and of every other owner, stays unchanged

#### Scenario: Another owner's item is out of reach

- **WHEN** a signed-in owner tries to edit or delete an item owned by somebody else
- **THEN** the system refuses the operation
- **AND** it leaves that item unchanged

#### Scenario: Anonymous visitor requests the saved list

- **WHEN** an unauthenticated visitor requests `/my/saved`
- **THEN** the system requires authentication instead of rendering the list
- **AND** it returns no saved item

### Requirement: Capture validates its fields

The system SHALL require a title of 1 to 200 characters after trimming, a URL of at most 2048 characters that parses as an absolute `http` or `https` URL, and a note of at most 2000 characters when a note is supplied. A capture that fails any of these rules SHALL store nothing.

#### Scenario: Empty title is refused

- **WHEN** a signed-in owner submits a capture whose title is empty or only whitespace
- **THEN** the system refuses the capture
- **AND** it creates no saved item

#### Scenario: A non-http URL is refused

- **WHEN** a signed-in owner submits a capture whose URL does not parse or whose scheme is not `http` or `https`
- **THEN** the system refuses the capture
- **AND** it creates no saved item

#### Scenario: An over-long field is refused

- **WHEN** a signed-in owner submits a title longer than 200 characters, a URL longer than 2048 characters, or a note longer than 2000 characters
- **THEN** the system refuses the capture
- **AND** it creates no saved item

### Requirement: Duplicate captures collapse on a per-owner normalized key

Each saved item SHALL store a normalized key in one namespaced form: `youtube:<videoId>` for a supported YouTube link and `url:<normalized>` otherwise. When a capture's key already belongs to the same owner, the system SHALL create no second row, SHALL leave the existing item's title and note untouched, and SHALL report the existing item to the owner.

#### Scenario: URL variants collapse into one item

- **WHEN** an owner saves `https://example.com/article?utm_source=feed` and then captures `http://www.example.com/article/#top`
- **THEN** the second capture creates no second row
- **AND** it reports the item saved by the first capture

#### Scenario: YouTube link forms collapse into one item

- **WHEN** an owner saves `https://www.youtube.com/watch?v=dQw4w9WgXcQ` and then captures `https://youtu.be/dQw4w9WgXcQ`
- **THEN** the second capture creates no second row
- **AND** it reports the item saved by the first capture

#### Scenario: Different owners may save the same URL

- **WHEN** two different owners capture the same URL
- **THEN** the system stores one item for each owner
- **AND** neither owner's item is reported as a duplicate

#### Scenario: A duplicate does not overwrite the owner's edits

- **WHEN** an owner captured a URL and then changed that item's title
- **AND** the owner captures the same URL again
- **THEN** the existing item keeps the changed title
- **AND** the system reports the existing item instead of creating another

### Requirement: A URL edit that collides is refused

Editing an item's URL SHALL recompute its normalized key. When the recomputed key already belongs to another item of the same owner, the system SHALL refuse the edit, SHALL keep the item's previous URL and key, and SHALL name the conflicting item. It SHALL NOT merge the two items or overwrite either one.

#### Scenario: Colliding edit is refused

- **WHEN** an owner changes one item's URL to a URL that another of their items already holds
- **THEN** the system refuses the edit
- **AND** the edited item keeps its previous URL and key
- **AND** the other item stays unchanged

#### Scenario: Non-colliding edit succeeds

- **WHEN** an owner changes an item's URL to a URL no other item of theirs holds
- **THEN** the system stores the new URL and its recomputed key
- **AND** the item stays at its position in the list

### Requirement: A saved item records a type derived from its URL

At capture the system SHALL record the item as `VIDEO` when the URL is a supported YouTube link and as `GENERIC` otherwise. This capability SHALL NOT expose a control for choosing the type.

#### Scenario: YouTube link is recorded as a video

- **WHEN** an owner captures a supported YouTube URL
- **THEN** the stored item records the video type

#### Scenario: Any other URL is recorded as generic

- **WHEN** an owner captures a URL that is not a supported YouTube link
- **THEN** the stored item records the generic type

### Requirement: Saved items are private

A saved item SHALL have no publication state, no public route, and no public payload. It SHALL NOT be listed for another owner or for an administrator, and no public page SHALL render its title, URL, note, or count.

#### Scenario: No public surface exposes a saved item

- **WHEN** a visitor requests any public page
- **THEN** no saved item's title, URL, note, or count appears
- **AND** no public address opens a saved item

#### Scenario: The administrative area shows no saved items

- **WHEN** an administrator opens any `/admin` page
- **THEN** no saved item is listed there

#### Scenario: Another owner's list is never readable

- **WHEN** a signed-in owner opens `/my/saved`
- **THEN** the list contains only items owned by that owner
