## Purpose

Provide the minimal first-party file foundation for admin uploads, UploadThing file tracking, file usage visibility, and future file-sharing features.
## Requirements
### Requirement: First-party file asset structure

The system SHALL store first-party uploaded files as file assets with stable identity, storage provider metadata, owner information, purpose, visibility, lifecycle state, and timestamps.

#### Scenario: Uploaded file has provider identity

- **WHEN** the system stores an uploaded file controlled by the application
- **THEN** the file asset structure SHALL include enough provider metadata to identify the stored object for future deletion, replacement, or signed access

#### Scenario: Uploaded file has ownership and purpose

- **WHEN** the system stores an uploaded file controlled by the application
- **THEN** the file asset structure SHALL record the owning user when known
- **AND** it SHALL record the file purpose separately from the raw URL

#### Scenario: Uploaded file has visibility

- **WHEN** the system stores an uploaded file controlled by the application
- **THEN** the file asset structure SHALL represent whether the file is private, unlisted, or public

### Requirement: Dedicated general file upload route

The system SHALL provide a dedicated UploadThing route for general file uploads separate from image-specific upload routes.

#### Scenario: Admin uploads one general file

- **WHEN** an authenticated admin uploads a file through the general file route
- **THEN** the route SHALL accept one file for the upload attempt
- **AND** it SHALL apply an explicit per-file size limit
- **AND** it SHALL create a first-party file asset record after UploadThing reports a completed upload

#### Scenario: Upload requires authenticated user

- **WHEN** an unauthenticated request attempts to upload through the general file route
- **THEN** the upload SHALL be rejected before a file asset record is created

#### Scenario: File route remains separate from image uploader

- **WHEN** the system supports both image-specific uploads and general file uploads
- **THEN** the general file route SHALL NOT reuse the image uploader route slug

### Requirement: Dedicated GPX track upload route

The system SHALL provide a dedicated authenticated UploadThing route for GPX track uploads separate from the general file route and image upload routes.

#### Scenario: Admin uploads one valid GPX track file

- **WHEN** an authenticated admin uploads a valid GPX file through the dedicated track GPX route
- **THEN** the route SHALL accept one file for the upload attempt
- **AND** it SHALL apply an explicit per-file size limit
- **AND** it SHALL create a first-party file asset record with purpose `TRACK_GPX` after UploadThing reports a completed upload

#### Scenario: Track GPX upload requires authenticated user

- **WHEN** an unauthenticated request attempts to upload through the dedicated track GPX route
- **THEN** the upload SHALL be rejected before a file asset record is created

#### Scenario: Invalid GPX upload is rejected

- **WHEN** an authenticated admin uploads a file that fails GPX filename, MIME, or lightweight GPX content validation
- **THEN** the upload SHALL be rejected before a `TRACK_GPX` file asset record is created

#### Scenario: Track GPX upload respects user quota

- **WHEN** an authenticated admin starts a track GPX upload and the upload would exceed the user's active stored-file quota
- **THEN** the upload SHALL be rejected before a new file asset record is created

#### Scenario: Track GPX route remains separate from general file route

- **WHEN** the system supports both general file uploads and track GPX uploads
- **THEN** the dedicated track GPX route SHALL NOT reuse the general file uploader route slug

### Requirement: Per-user file quota boundary

The system SHALL enforce the first general-file quota at the application backend boundary using stored file asset sizes for the current user.

#### Scenario: User is within file quota

- **WHEN** an authenticated user starts a general file upload and their active stored file total is below the configured limit
- **THEN** the upload MAY proceed if the selected file also satisfies the route's per-file limit

#### Scenario: User exceeds file quota

- **WHEN** an authenticated user starts a general file upload and their active stored file total is already at or above the configured limit
- **THEN** the upload SHALL be rejected before a new file asset record is created

#### Scenario: Quota uses first-party active files

- **WHEN** the system calculates a user's general file quota usage
- **THEN** it SHALL use active first-party file asset sizes owned by that user
- **AND** it SHALL NOT count external URL references that the application does not control

### Requirement: Minimal admin files page

The system SHALL provide a minimal admin files dashboard for the first file foundation.

#### Scenario: Admin sees own file count

- **WHEN** an authenticated admin opens `/admin/files`
- **THEN** the page SHALL display the current user's stored file count

#### Scenario: Admin sees tracked uploaded files

- **WHEN** an authenticated admin opens `/admin/files`
- **THEN** the page SHALL display a simple list of first-party file assets recorded by the new general file route

#### Scenario: Admin sees UploadThing usage points

- **WHEN** an authenticated admin opens `/admin/files`
- **THEN** the page SHALL display the known UploadThing usage points in the current project
- **AND** it SHALL distinguish tracked general file assets from legacy image/upload URL surfaces that are not migrated in this slice

#### Scenario: Admin can upload from files page

- **WHEN** an authenticated admin opens `/admin/files`
- **THEN** the page SHALL provide a simple form or upload control for uploading one general file

#### Scenario: Rich file management is deferred

- **WHEN** the minimal admin files page is implemented
- **THEN** it SHALL NOT be required to provide search, filters, bulk actions, deletion, previews, role-aware controls, or global storage settings

### Requirement: External file references remain distinct

The system SHALL distinguish externally referenced URLs from first-party uploaded files controlled by the application.

#### Scenario: External media URL is not treated as deletable storage

- **WHEN** content references an external image, thumbnail, video URL, or download URL that was not uploaded through the application storage provider
- **THEN** the file-sharing structure SHALL NOT require provider file keys or deletion behavior for that reference

#### Scenario: Imported external media becomes first-party

- **WHEN** a future implementation intentionally imports an external media URL into application-controlled storage
- **THEN** the imported stored object SHALL be represented as a first-party file asset
- **AND** the original external source URL MAY be retained as provenance

### Requirement: Content file attachments

The system SHALL define how files attach to content such as blog posts, markdown docs, videos, archives, and standalone shared files.

#### Scenario: File is attached to content with a purpose

- **WHEN** a future implementation attaches a file asset to content
- **THEN** the attachment SHALL identify the related content and the attachment purpose

#### Scenario: Content can have primary media

- **WHEN** a future implementation needs one file to act as primary media for a content item
- **THEN** the attachment structure SHALL support marking that file as the primary attachment for that purpose

#### Scenario: Ordered attachments are supported

- **WHEN** a future implementation renders multiple files for one content item in a stable order
- **THEN** the attachment structure SHALL support explicit ordering

### Requirement: Public download boundaries

The system SHALL define public download behavior separately from upload storage behavior.

#### Scenario: Public file can be rendered directly

- **WHEN** a file is intentionally public and does not require app-level access checks, audit, or URL stability
- **THEN** a future implementation MAY render its public provider URL directly

#### Scenario: File policy requires an app-owned route

- **WHEN** a file requires access checks, download audit, signed access, or a stable application URL
- **THEN** a future implementation SHALL serve the download through an app-owned route

#### Scenario: Private file is not publicly exposed

- **WHEN** a file is private or admin-only
- **THEN** public pages SHALL NOT expose a direct download URL for that file

### Requirement: File lifecycle and cleanup

The system SHALL define lifecycle states that prevent accidental data loss when files are replaced, detached, or deleted.

#### Scenario: Replaced file is detached before provider deletion

- **WHEN** a future implementation replaces a first-party file attached to content
- **THEN** the old file SHALL become detached or pending deletion before any provider delete operation occurs

#### Scenario: Referenced file is protected from cleanup

- **WHEN** a first-party file is still referenced by content, rich text, or metadata
- **THEN** cleanup behavior SHALL NOT delete the provider object

#### Scenario: Deleted content preserves safe cleanup path

- **WHEN** content with attached first-party files is deleted
- **THEN** the file lifecycle SHALL define whether each file is deleted, detached, or preserved for reuse

### Requirement: Administrators can retrieve compact outdoor-photo thumbnails for administration

The app-owned thumbnail delivery path SHALL allow an authenticated administrator to retrieve a compact thumbnail for any active image file asset used as an outdoor-photo image in an authorized administrator workflow. This administrator path SHALL not make that asset available to guests and SHALL not provide a direct original provider URL.

#### Scenario: Administrator requests a draft outdoor-photo thumbnail

- **WHEN** an authenticated administrator requests the thumbnail for an active outdoor-photo image that is draft or not linked to a published trip
- **THEN** the application returns a compact image response through its thumbnail route
- **AND** it does not disclose the storage provider URL

#### Scenario: Guest requests a non-public outdoor-photo thumbnail

- **WHEN** an anonymous visitor requests the thumbnail for an active outdoor-photo image that is draft or not linked to a published trip
- **THEN** the application denies the request
- **AND** it does not return image bytes or the storage provider URL

#### Scenario: Administrator requests an ineligible file thumbnail

- **WHEN** an authenticated administrator requests the thumbnail for a missing, inactive, non-image, or non-outdoor-photo file asset
- **THEN** the application denies the request using the existing unavailable-file behavior
- **AND** it does not disclose the storage provider URL

### Requirement: A file asset carries its own display name

The system SHALL store a display name on every first-party file asset, kept separate from the identity of the stored object. The stored name SHALL be the name the application serves the file under, including the name a download is offered with. Renaming a file asset SHALL change the stored name only: the stored object, its provider key, and its URL SHALL stay unchanged, and an application-owned download URL built from the file asset's identity SHALL stay valid.

#### Scenario: The stored name is the download name

- **WHEN** a file asset is downloaded through the application-owned download route
- **THEN** the download is offered under the file asset's stored name
- **AND** the name is not taken from the provider object

#### Scenario: Renaming leaves the provider identity alone

- **WHEN** a file asset is renamed
- **THEN** only the stored name changes
- **AND** the stored object, its provider key, and its URL stay unchanged
- **AND** no provider operation is performed

#### Scenario: The download URL survives a rename

- **WHEN** a file asset is renamed after its download URL was built
- **THEN** that URL still resolves to the same file
- **AND** it offers the file under the new name

#### Scenario: The stored name is what the admin list shows

- **WHEN** an administrator lists file assets
- **THEN** the list shows the stored name
- **AND** the name is the one the owner chose, not the name the file was uploaded under

### Requirement: Outdoor photo upload route accepts one image and records dimensions

The system SHALL provide a dedicated authenticated UploadThing route for outdoor photo image uploads separate from general files, track GPX uploads, and legacy image uploads. A completed upload SHALL record a first-party file asset with an outdoor photo image purpose and SHALL store the image's pixel width and height when readable, leaving an unreadable dimension null.

#### Scenario: An authenticated user uploads one valid outdoor photo image

- **WHEN** an authenticated user uploads one valid image file through the dedicated outdoor photo route
- **THEN** the route SHALL accept the upload attempt when the file satisfies the route's image type and size limits
- **AND** it SHALL create a first-party file asset record with an outdoor photo image purpose after UploadThing reports the completed upload
- **AND** it SHALL store the image's pixel width and height when readable, or null for a dimension that cannot be read

#### Scenario: Outdoor photo upload requires authenticated user

- **WHEN** an unauthenticated request attempts to upload through the dedicated outdoor photo route
- **THEN** the upload SHALL be rejected before a file asset record is created

#### Scenario: Invalid outdoor photo upload is rejected

- **WHEN** an authenticated user uploads a non-image file or an image that exceeds the route limits through the dedicated outdoor photo route
- **THEN** the upload SHALL be rejected before an outdoor photo file asset record is created

#### Scenario: Outdoor photo upload respects user quota

- **WHEN** an authenticated user starts an outdoor photo upload and the upload would exceed the user's active stored-file quota
- **THEN** the upload SHALL be rejected before new file asset records are created

#### Scenario: Outdoor photo route remains separate from other upload routes

- **WHEN** the system supports general files, track GPX uploads, legacy images, and outdoor photo uploads
- **THEN** the dedicated outdoor photo route SHALL NOT reuse the general file, track GPX, or legacy image uploader route slug
