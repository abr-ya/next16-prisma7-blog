# Spec Delta

## ADDED Requirements

### Requirement: Owners manage their own photo library

The system SHALL provide an authenticated owner page at `/my/photos` where a signed-in owner can upload a photo into their own library, list, edit, publish or unpublish, delete, and refresh EXIF metadata for only their own photos. It SHALL show no other owner's photo or album.

#### Scenario: Owner uploads a photo into their library

- **WHEN** a signed-in owner submits a title, an optional description, a status, and one uploaded outdoor photo asset they own
- **THEN** the system stores a photo owned by that owner with the submitted fields
- **AND** the photo appears in that owner's library
- **AND** the uploaded asset keeps its `PRIVATE` visibility

#### Scenario: Owner lists only their own photos

- **WHEN** a signed-in owner opens `/my/photos`
- **THEN** the page lists only photos owned by that owner
- **AND** it shows no photo owned by another user

#### Scenario: Owner edits one of their photos

- **WHEN** a signed-in owner changes the title, description, status, or image of one of their photos
- **THEN** the system stores the new values on that photo
- **AND** the photo keeps its owner and creation date

#### Scenario: Owner deletes one of their photos

- **WHEN** a signed-in owner confirms the deletion of one of their photos
- **THEN** the system removes that photo from the owner's library and from any album membership
- **AND** other photos and albums stay unchanged

#### Scenario: Owner refreshes EXIF metadata on one of their photos

- **WHEN** a signed-in owner requests EXIF metadata extraction for one of their own photos
- **THEN** the system parses the photo's image and stores the resulting metadata on that photo

#### Scenario: Another owner's photo is out of reach

- **WHEN** a signed-in owner tries to edit, delete, or refresh EXIF metadata for a photo owned by somebody else
- **THEN** the system refuses the operation
- **AND** it leaves that photo unchanged

#### Scenario: Upload with an ineligible asset is refused

- **WHEN** a signed-in owner submits a photo with an asset they do not own, an asset already bound to another photo, or an asset that is not an active outdoor photo image
- **THEN** the system refuses the save
- **AND** it creates no photo

#### Scenario: Anonymous visitor requests the photo library

- **WHEN** an unauthenticated visitor requests `/my/photos`
- **THEN** the system requires authentication instead of rendering the library
- **AND** it returns no photo or album

### Requirement: Owners manage their albums on /my/photos

On `/my/photos` a signed-in owner SHALL be able to create and delete albums, rename them, edit their description, publish or unpublish them, and add, remove, and reorder photos they own in each album. Album operations SHALL leave photo records and file asset visibility unchanged and SHALL expose no other owner's album.

#### Scenario: Owner creates an album from the page

- **WHEN** a signed-in owner creates an album with a title and an optional description on `/my/photos`
- **THEN** the album appears in that owner's album list as a draft with zero photos

#### Scenario: Owner renames and describes an album

- **WHEN** a signed-in owner changes the title or description of one of their albums
- **THEN** the album list shows the updated title and description

#### Scenario: Owner publishes and unpublishes an album from the page

- **WHEN** a signed-in owner switches one of their albums between draft and published
- **THEN** the album list shows the new status
- **AND** no photo status and no file asset visibility value is modified

#### Scenario: Owner manages album membership

- **WHEN** a signed-in owner adds one of their own photos to an album, removes a photo, or moves a photo up or down in the album
- **THEN** the album shows the resulting order
- **AND** the photo stays in the owner's library

#### Scenario: Owner deletes an album

- **WHEN** a signed-in owner deletes one of their albums from the page
- **THEN** the album disappears from the album list
- **AND** its photos remain in the owner's library

#### Scenario: Another owner's album never appears

- **WHEN** another signed-in user opens `/my/photos`
- **THEN** that user sees neither that album nor its membership

#### Scenario: Empty library and empty album states

- **WHEN** an owner has no photos or no albums yet, or opens an album with no photos
- **THEN** the page shows an empty state naming the next action instead of a blank list
