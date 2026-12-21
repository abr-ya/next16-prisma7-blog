# Spec Delta

## REMOVED Requirements

### Requirement: Dedicated outdoor photo upload route

**Reason**: The route was reduced from one-to-three images to one image for any authenticated user in `refactor-004`, and this slice makes its upload completion record image dimensions; keeping the old wording would leave the requirement contradicting the shipped behavior.

**Migration**: Replaced by the ADDED requirement "Outdoor photo upload route accepts one image and records dimensions"; no code or data migration is needed.

## ADDED Requirements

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
