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

### Requirement: A saved item may hold one owner image

The system SHALL let an owner attach at most one image to one of their saved items by referencing one of their own `FileAsset` records whose purpose is `PREVIEW_IMAGE` and whose status is `ACTIVE`. It SHALL store the asset reference rather than a copied URL, SHALL let the owner replace or remove the image, and SHALL refuse an asset owned by somebody else, of another purpose, or not active.

#### Scenario: Owner attaches an image

- **WHEN** a signed-in owner selects one of their active `PREVIEW_IMAGE` assets for one of their saved items
- **THEN** the item stores that asset reference
- **AND** the item's other fields and its place in the list stay unchanged

#### Scenario: Owner replaces the image

- **WHEN** an owner selects a different eligible asset for an item that already has an image
- **THEN** the item references the new asset
- **AND** the previous asset is no longer referenced by that item

#### Scenario: Owner removes the image

- **WHEN** an owner clears the image of an item that has one
- **THEN** the item stores no image reference
- **AND** the item itself stays saved

#### Scenario: A foreign or ineligible asset is refused

- **WHEN** a write names an asset owned by another user, of a purpose other than `PREVIEW_IMAGE`, or not `ACTIVE`
- **THEN** the system refuses the write
- **AND** the item keeps its previous image reference

#### Scenario: An item without an image is valid

- **WHEN** an owner saves an item and never attaches an image
- **THEN** the item is stored and listed normally
- **AND** no image asset is created

### Requirement: Image uploads are bounded and recorded

The system SHALL accept a saved-item image only through an authenticated upload route, SHALL accept one image of at most 4 MB per upload, SHALL enforce the existing per-user storage quota, and SHALL record the uploaded image as a `FileAsset` with purpose `PREVIEW_IMAGE` and visibility `PRIVATE`, owned by the session user. An upload that fails a limit SHALL record nothing.

#### Scenario: An over-sized or non-image file is refused

- **WHEN** a signed-in owner uploads a file larger than 4 MB or a file that is not an image
- **THEN** the route refuses the upload
- **AND** no `FileAsset` is recorded

#### Scenario: The storage quota is enforced

- **WHEN** a signed-in owner uploads an image that would exceed their storage limit
- **THEN** the route refuses the upload
- **AND** the existing storage-limit message is shown

#### Scenario: The recorded asset is private and typed

- **WHEN** an upload succeeds
- **THEN** the recorded `FileAsset` is owned by the session user, has purpose `PREVIEW_IMAGE`, and has visibility `PRIVATE`

### Requirement: The saved list shows a thumbnail

For a saved item with an owner image the list SHALL show that image through the app-owned file thumbnail route. For a `VIDEO` item without an owner image it SHALL show the derived YouTube thumbnail. For any other item without an image it SHALL show a placeholder rather than a network request.

#### Scenario: The owner image wins

- **WHEN** an item has an owner image
- **THEN** its row shows that image
- **AND** the derived video thumbnail, if any, is not shown

#### Scenario: A video item without an owner image shows the derived thumbnail

- **WHEN** a `VIDEO` item has no owner image and its URL is a supported YouTube link
- **THEN** its row shows the derived YouTube thumbnail

#### Scenario: A generic item without an image shows a placeholder

- **WHEN** a `GENERIC` item has no owner image
- **THEN** its row shows a placeholder
- **AND** no third-party image is requested

### Requirement: Saved-item images stay owner-private

A saved-item image asset SHALL be `PRIVATE`, the app-owned thumbnail route SHALL serve it only to the asset's owner or an administrator, an owner-only response SHALL NOT be publicly cacheable, and no public page SHALL render the image or its URL.

#### Scenario: Anonymous visitor is denied

- **WHEN** an unauthenticated visitor requests the thumbnail of a saved-item image
- **THEN** the route denies the request
- **AND** it returns no image bytes

#### Scenario: Another owner is denied

- **WHEN** a signed-in user who does not own the asset requests its thumbnail
- **THEN** the route denies the request

#### Scenario: The owner receives a privately cached response

- **WHEN** the owner requests the thumbnail of their saved-item image
- **THEN** the route serves the image
- **AND** the response is not marked publicly cacheable

#### Scenario: No public surface exposes the image

- **WHEN** a visitor requests any public page
- **THEN** no saved-item image or its URL appears
- **AND** no public address opens the image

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
