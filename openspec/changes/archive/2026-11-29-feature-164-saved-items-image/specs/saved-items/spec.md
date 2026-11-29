# Spec Delta

## ADDED Requirements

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
