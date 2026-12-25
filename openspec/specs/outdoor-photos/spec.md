## Purpose

Defines outdoor photo capability: storing first-party image-backed photos, admin management with EXIF/GPS metadata extraction, and keeping public gallery, hike association, album, and map-marker behavior for later slices.

## Requirements

### Requirement: Photo records store core image-backed information

The system SHALL store outdoor photos with title, optional description, publication status, one to three associated image file assets, owner, creation timestamp, and update timestamp.

#### Scenario: Photo has required fields

- **WHEN** an authenticated admin creates a photo with valid title, status, and one to three eligible image file assets
- **THEN** the system stores the photo with those values
- **AND** it records the creating user and timestamps

#### Scenario: Photo requires at least one image

- **WHEN** an authenticated admin submits a photo without an image file asset
- **THEN** the system rejects the save with a validation error
- **AND** it does not create or update the photo

#### Scenario: Photo rejects too many images

- **WHEN** an authenticated admin submits a photo with more than three image file assets
- **THEN** the system rejects the save with a validation error
- **AND** it does not bind the extra image files to the photo

#### Scenario: Photo rejects ineligible file asset

- **WHEN** an authenticated admin submits a photo that references a missing, non-active, non-photo-purpose, or already-bound image file asset
- **THEN** the system rejects the save with a validation error
- **AND** it does not bind the ineligible file to the photo

### Requirement: Admin can manage photos

The system SHALL provide an authenticated admin page for listing, creating, editing, and deleting photo records.

#### Scenario: Admin opens photos page

- **WHEN** an authenticated admin opens `/admin/photos`
- **THEN** the page displays stored photos with title, image count, status, and updated timestamp

#### Scenario: Admin creates photo with image upload

- **WHEN** an authenticated admin uploads one to three valid image files and submits valid new photo fields from the admin UI
- **THEN** the photo appears in the admin photos list
- **AND** the photo references the uploaded image file assets

#### Scenario: Admin edits photo metadata

- **WHEN** an authenticated admin updates editable metadata fields for an existing photo
- **THEN** the system persists the changes
- **AND** it preserves the photo identity and associated image file assets unless the admin changes the image selection

#### Scenario: Admin replaces photo images

- **WHEN** an authenticated admin saves an existing photo with a different eligible image file asset selection
- **THEN** the photo references the new ordered image selection
- **AND** previously referenced file assets are not deleted automatically by this slice

#### Scenario: Admin deletes photo

- **WHEN** an authenticated admin deletes a photo
- **THEN** the photo is removed from the admin photos list
- **AND** linked image file assets remain stored unless removed through existing or future file-management workflows

### Requirement: Photos are discoverable in admin navigation

The system SHALL expose the photo admin page through the admin navigation for authenticated admins.

#### Scenario: Admin sees photos navigation item

- **WHEN** an authenticated admin opens the admin area
- **THEN** the admin navigation includes a Photos link that points to `/admin/photos`

### Requirement: Photo publication status is stored without standalone public gallery exposure

The system SHALL store whether a photo is draft or published while exposing published photos publicly only through accepted hike-linked surfaces and published albums until a standalone public photo gallery is explicitly added. Guest image exposure SHALL be limited to true technical thumbnails, and full-size photo image access SHALL require an authenticated site user.

#### Scenario: Admin marks photo as published

- **WHEN** an authenticated admin saves a photo with `PUBLISHED` status
- **THEN** the system stores the status for future public exposure
- **AND** the photo becomes eligible for public rendering only when associated with a published hike or placed in a published album

#### Scenario: Published photo is associated with a published hike

- **WHEN** a published photo is associated with a published hike
- **THEN** the photo becomes eligible to appear on that hike's public detail page
- **AND** anonymous visitors may receive only thumbnail-sized image responses for that photo
- **AND** authenticated site users may access the large-photo viewing experience for that photo
- **AND** it does not create a standalone public photo detail route or global public photo listing

#### Scenario: Published photo belongs to a published album

- **WHEN** a published photo belongs to a published album
- **THEN** anonymous visitors may receive only thumbnail-sized image responses for that photo
- **AND** authenticated site users may access the large-photo viewing experience for that photo
- **AND** it does not create a standalone public photo detail route or global public photo listing

#### Scenario: Draft album does not make a photo guest-servable

- **WHEN** a published photo belongs only to a draft album and to no published trip
- **THEN** an anonymous visitor's thumbnail request for its file asset is refused
- **AND** the file asset's visibility remains unchanged

#### Scenario: Visitor cannot browse photos through standalone photo routes

- **WHEN** a visitor uses existing public navigation or known outdoor routes
- **THEN** the system does not expose a standalone public `/photos` or `/photos/[slug]` experience from this slice
- **AND** public photo exposure remains hike-linked or album-linked rather than a global photo gallery

### Requirement: Photos store extracted EXIF metadata

The system SHALL store versioned extraction metadata for outdoor photos so admin and future public workflows can read capture details without reparsing image files during normal page rendering.

#### Scenario: Admin extracts metadata from a photo with EXIF

- **WHEN** an authenticated admin extracts metadata for a photo whose current image files contain readable EXIF data
- **THEN** the system stores extraction status, parser version, extracted timestamp, source image file identity, capture date when available, image dimensions when available, orientation when available, camera or lens details when available, and exposure details (shutter speed, aperture, focal length) when available
- **AND** normal admin photo rendering reads those stored values instead of reparsing the image files

#### Scenario: Photo image has no EXIF

- **WHEN** an authenticated admin extracts metadata for a photo whose current image files contain no readable EXIF data
- **THEN** the system stores a completed extraction state with empty unavailable EXIF fields
- **AND** it keeps the photo editable and visible in admin workflows

#### Scenario: Metadata extraction fails safely

- **WHEN** metadata extraction fails because an image cannot be fetched, decoded, or parsed
- **THEN** the system stores a failed extraction state with a safe error message
- **AND** it does not expose private provider URLs in the error message
- **AND** it does not delete or otherwise corrupt the photo record or image file assets

### Requirement: Photos store best-effort GPS coordinates from image metadata

The system SHALL attempt to extract GPS coordinates from outdoor photo image metadata and store normalized latitude and longitude when valid coordinates are available.

#### Scenario: Photo image has GPS coordinates

- **WHEN** an authenticated admin extracts metadata for a photo whose current image files contain valid GPS latitude and longitude data
- **THEN** the system stores normalized decimal latitude and longitude values associated with the extracted photo metadata
- **AND** it records which image file supplied the coordinates

#### Scenario: Photo image has no GPS coordinates

- **WHEN** an authenticated admin extracts metadata for a photo whose current image files have no valid GPS latitude and longitude data
- **THEN** the system completes extraction without GPS coordinates
- **AND** it does not treat missing GPS data as an error

#### Scenario: Multiple photo images contain GPS coordinates

- **WHEN** an authenticated admin extracts metadata for a photo with multiple image files that contain valid GPS coordinates
- **THEN** the system stores a primary normalized coordinate from the first eligible image in photo image order
- **AND** it keeps per-image source details sufficient to understand which image supplied the primary coordinate

### Requirement: Admin can view and refresh photo metadata extraction

The system SHALL expose photo metadata extraction state and refresh controls to authenticated admins without adding public photo metadata pages.

#### Scenario: Admin sees extracted photo metadata

- **WHEN** an authenticated admin opens `/admin/photos`
- **THEN** the page shows each photo's metadata extraction state
- **AND** it displays useful extracted summary values such as capture date, dimensions, camera label, exposure details, and GPS presence when available

#### Scenario: Admin refreshes photo metadata

- **WHEN** an authenticated admin refreshes metadata for an existing photo
- **THEN** the system attempts extraction from the photo's current ordered image files
- **AND** it replaces the previous extraction metadata with the latest success or failure result

#### Scenario: Photo image selection changes

- **WHEN** an authenticated admin replaces the image selection for an existing photo
- **THEN** the system SHALL prevent metadata extracted from the previous image selection from being treated as current
- **AND** admin UI SHALL make the photo's metadata state indicate that refresh is needed or pending

#### Scenario: Visitor cannot access photo EXIF or GPS data

- **WHEN** a visitor uses existing public navigation or known outdoor routes
- **THEN** the system SHALL NOT expose new public photo EXIF or GPS metadata from this slice

### Requirement: Photo map coordinates record source and public readiness

The system SHALL distinguish photo coordinates by source so direct EXIF GPS, inferred track-time coordinates, and manually corrected coordinates can be handled differently before public map display. Stored direct EXIF GPS from a successful extraction remains an accepted public hike map-marker source when the photo is published and linked to a published hike. Approved inferred or manually corrected coordinates SHALL also be accepted public marker sources when direct EXIF GPS is absent.

#### Scenario: Photo has direct EXIF GPS coordinates

- **WHEN** a photo metadata extraction stores valid GPS latitude and longitude from image metadata
- **THEN** the photo has a direct coordinate source suitable for a public hike map marker when the photo and hike association are otherwise public
- **AND** the source remains distinguishable from inferred or manually corrected coordinates

#### Scenario: Public hike map uses only direct GPS in this slice

- **WHEN** a published hike map renders photo markers and a linked published photo has valid stored direct EXIF GPS
- **THEN** that photo marker uses the direct EXIF GPS coordinate
- **AND** inferred or manually corrected coordinates do not replace the direct EXIF source for public display

#### Scenario: Photo has inferred coordinates

- **WHEN** an admin-approved inference process derives coordinates from the photo capture time and linked track timelines
- **THEN** the candidate coordinates are recorded as inferred rather than direct EXIF GPS
- **AND** they are not treated as public-ready until accepted by the approved review behavior

#### Scenario: Photo coordinate is manually corrected

- **WHEN** an authorized admin manually corrects or confirms a photo coordinate
- **THEN** the corrected coordinate can be recorded as manually corrected or admin-approved
- **AND** future public map behavior can prefer the accepted corrected coordinate over an unapproved inferred candidate when direct EXIF GPS is absent

### Requirement: Inferred photo coordinates require confidence and review

The system SHALL require timestamp-inferred photo coordinates to carry enough provenance and confidence information for admin review before public hike map display. Admins MAY approve, reject, or manually correct proposed coordinates through the track-time matching review flow; rejected or unapproved candidates SHALL NOT appear on public hike maps.

#### Scenario: Spike proposes a track-time candidate

- **WHEN** an authenticated admin opens the track-time matching review for a hike-linked photo that lacks direct EXIF GPS but has a usable capture timestamp
- **THEN** the system may show zero or more candidate explanations based on linked track recording windows, between-track gaps, and available timed track timelines
- **AND** persistable candidates include enough provenance to reconstruct why a coordinate would be stored

#### Scenario: Admin accepts a spike candidate

- **WHEN** an authenticated admin accepts/approves one track-time candidate with a resolvable latitude and longitude
- **THEN** the system persists the coordinate, source track identity, matched timestamp context, confidence or match quality, and approved review status on the photo metadata
- **AND** the public hike map MAY show a marker for that photo when the hike and photo are otherwise public-eligible and direct EXIF GPS is absent

#### Scenario: Inference creates a candidate coordinate

- **WHEN** an inference process matches a photo capture timestamp to a linked track timeline or between-track placement rule
- **THEN** the candidate stores the coordinate, source track identity, matched timestamp context, confidence or match quality, and inference status
- **AND** the public hike map does not display the candidate until it is approved or manually corrected according to the accepted workflow

#### Scenario: Inference cannot produce a confident candidate

- **WHEN** a photo lacks usable capture time, linked tracks lack usable timestamps or timed points needed for a resolvable coordinate, or no candidate can be formed
- **THEN** the system records no public-ready inferred coordinate for that photo
- **AND** the photo may remain visible in the hike photo gallery or section without a map marker

#### Scenario: Inferred coordinate is rejected

- **WHEN** an authorized admin rejects an inferred photo coordinate
- **THEN** the rejected coordinate is not displayed on public hike maps
- **AND** the rejection does not delete the photo, its image assets, or its direct EXIF metadata if present

### Requirement: Photo day assignment is based on accepted temporal metadata

The system SHALL plan photo day filtering around accepted temporal metadata rather than file upload time or arbitrary association order.

#### Scenario: Photo has accepted capture date

- **WHEN** a linked published photo has a stored capture timestamp whose date can be interpreted for the hike day model
- **THEN** a future day-filtered hike map can include that photo marker on the matching day when the photo also has an accepted public coordinate

#### Scenario: Photo date is unavailable or ambiguous

- **WHEN** a linked published photo lacks a capture timestamp or has unresolved timezone ambiguity
- **THEN** the photo is not shown as confidently belonging to a single day in future day-filtered map views
- **AND** the photo may still appear in all-days views when it otherwise has an accepted public coordinate

### Requirement: Owner-or-admin can refresh linked photo EXIF metadata

The system SHALL allow only the owner of a photo linked to a published trip or an administrator to request initial or repeat EXIF metadata extraction from that trip's photo card. The server SHALL revalidate the session, published trip/photo linkage, and actor authority before invoking the existing extraction and persistence workflow. It SHALL preserve the existing metadata and extraction formats and SHALL refresh the authorized detail projection after completion.

#### Scenario: Owner refreshes missing metadata

- **WHEN** the owner of a linked published photo requests EXIF extraction from its trip card
- **THEN** the system invokes the existing extraction workflow for that photo
- **AND** the resulting capture summary and any valid direct GPS data become available only through the existing authorized detail boundary

#### Scenario: Unauthorized actor requests EXIF extraction

- **WHEN** a trip creator who does not own the photo, accepted participant, anonymous visitor, or unrelated signed-in user directly requests linked-photo EXIF extraction
- **THEN** the system rejects the request
- **AND** it does not alter the photo metadata

### Requirement: Owner-or-admin can review a trip photo coordinate

The system SHALL allow only the photo owner or an administrator to review the existing track-time coordinate candidates for a photo linked to that trip from the `GPX coordinates` card modal. The system SHALL retain the current requirement that only a reviewed approved or manually corrected inferred coordinate becomes public-map eligible, and SHALL reject direct attempts by any other actor.

#### Scenario: Photo owner approves a candidate

- **WHEN** the owner of a photo linked to a trip approves a resolvable track-time candidate from that photo's details view
- **THEN** the system applies the existing approval rules and persists the candidate provenance, confidence, and accepted coordinate
- **AND** the result becomes eligible for the trip map only when the photo and trip are otherwise public-eligible

#### Scenario: Photo owner manually corrects a candidate

- **WHEN** the owner of the linked photo supplies a valid manual latitude and longitude while approving a candidate
- **THEN** the system records the coordinate as a reviewed manual correction under the existing coordinate-source model
- **AND** it preserves the original photo and extracted EXIF metadata

#### Scenario: Unauthorized actor attempts coordinate review

- **WHEN** an anonymous visitor, unrelated signed-in user, trip creator who does not own the photo, or accepted participant attempts to approve, reject, or manually correct a candidate
- **THEN** the system rejects the request
- **AND** it does not alter the photo coordinate or review state

### Requirement: Photo detail metadata distinguishes accepted coordinate state

The system SHALL expose an authorized photo-detail view with the current metadata state without treating a failed extraction, unreviewed inference, missing capture time, or unavailable track timeline as a coordinate. The detail view SHALL display a preserved camera-local wall-clock value as primary when available and any authoritative UTC instant as separate comparable context. Coordinate review controls SHALL explain why a candidate cannot be automatically resolved and SHALL preserve the existing manual-correction path for authorized reviewers.

#### Scenario: Candidate cannot resolve automatically

- **WHEN** an authorized reviewer opens a photo with a capture time but no usable timed track timeline
- **THEN** the details view identifies that no automatic coordinate is available
- **AND** it allows an authorized reviewer to use the existing valid manual latitude/longitude correction path

#### Scenario: Metadata extraction failed or is absent

- **WHEN** an authorized viewer opens details for a photo with missing or failed metadata extraction
- **THEN** the view shows an unavailable metadata state without exposing internal extraction errors to ordinary viewers
- **AND** it does not offer a fabricated coordinate or candidate result

### Requirement: Trip contribution creates standard image-backed photos

The system SHALL create photos submitted through an authorized trip detail workflow using the same one-to-three eligible image file asset constraints, ownership, publication status, and metadata-extraction compatibility as other outdoor photo records. The public trip contribution dialog SHALL begin in a single-image mode and SHALL make two- or three-image submissions available only after the contributor explicitly enables multi-image upload. Each successful submission SHALL create one published photo record and one ordered association to the submitted trip.

#### Scenario: Contributor uses the default single-image mode

- **WHEN** an authorized user opens the public trip photo contribution dialog
- **THEN** the dialog permits one image for the new photo by default
- **AND** it does not present a second or third image as available until the user explicitly enables multi-image upload

#### Scenario: Contribution preserves the existing multi-image photo model

- **WHEN** an authorized user enables the dialog's multi-image option and submits two or three eligible image files as one trip photo contribution
- **THEN** the dialog permits up to three eligible image files for the one contributed photo
- **AND** the system stores their image assets in submission order and counts the result as one contributed photo toward that user's trip quota

#### Scenario: Contribution includes an ineligible image asset

- **WHEN** a trip photo submission references a missing, inactive, wrong-purpose, already-bound, or another user's image file asset
- **THEN** the system rejects the submission
- **AND** it creates no photo record or trip-photo association

#### Scenario: Contribution cannot complete atomically

- **WHEN** creating the photo record, binding its image assets, or attaching it to the trip cannot all complete successfully
- **THEN** the system does not leave a new partially created photo or trip-photo association
- **AND** existing file assets remain governed by the file-management lifecycle

### Requirement: Trip photo contribution is presented in the Photos section header

The system SHALL show the existing authorized `Add photo` action in the Photos section header of a published trip detail page, alongside the Photos heading. It SHALL not render a separate trip photo-contribution panel at the bottom of that page. The Photos section header SHALL remain visible when the trip has no linked photos if the current user is eligible to contribute.

#### Scenario: Eligible contributor views a trip with photos

- **WHEN** a trip creator, accepted participant, or administrator who remains below any applicable contribution quota opens a published trip with linked photos
- **THEN** the Photos heading presents an enabled `Add photo` action
- **AND** no duplicate page-bottom contribution panel is shown

#### Scenario: Eligible contributor views a trip without photos

- **WHEN** a current user eligible to contribute opens a published trip with no linked photos
- **THEN** the page renders the Photos section header with the `Add photo` action
- **AND** selecting it uses the existing trip photo upload workflow

#### Scenario: Contributor has reached the photo quota

- **WHEN** a non-administrator contributor who has reached the trip photo quota opens the published trip
- **THEN** the Photos section header presents the existing disabled contribution state and quota feedback
- **AND** the page does not show a separate page-bottom contribution panel

#### Scenario: User is not eligible to contribute

- **WHEN** an anonymous user or a signed-in user without contribution authority opens a published trip
- **THEN** the page does not expose the `Add photo` action
- **AND** existing photo-gallery visibility behavior remains unchanged

### Requirement: Timezone-less camera capture time remains a wall-clock value

The system SHALL preserve a photo capture time lacking EXIF UTC or offset evidence as an unconfirmed camera-local wall-clock value and SHALL NOT label it as stored UTC or use it as an absolute instant.

#### Scenario: Camera omits an EXIF timezone

- **WHEN** an uploaded photo has `DateTimeOriginal` or equivalent camera time without an offset or GPS UTC time
- **THEN** the system displays the captured wall-clock value as timezone unconfirmed
- **AND** it preserves that original value and its missing-timezone provenance
- **AND** it does not invent an absolute UTC instant

### Requirement: Authorized user can confirm a photo capture timezone

The system SHALL let the photo owner or an administrator confirm or change an IANA timezone for an unconfirmed camera-local capture time, while preserving the original EXIF wall-clock evidence and recording the assumption provenance.

#### Scenario: Owner confirms an IANA timezone

- **WHEN** the photo owner selects a valid IANA timezone for an unconfirmed camera-local capture time
- **THEN** the system derives the corresponding UTC instant using that timezone's rules at the capture date
- **AND** it records that the instant comes from an owner-confirmed timezone assumption
- **AND** it preserves the original camera-local EXIF value

#### Scenario: Unrelated user attempts timezone confirmation

- **WHEN** a user who is neither the photo owner nor an administrator attempts to confirm a photo timezone
- **THEN** the system rejects the request
- **AND** the photo capture-time data remains unchanged

### Requirement: Offset-backed EXIF preserves source camera time

The system SHALL preserve the source camera-local date and time whenever an image supplies an EXIF camera timestamp, and SHALL preserve the numeric EXIF offset when one is supplied, alongside the derived UTC instant. When GPS UTC and a camera timestamp coexist, the system SHALL retain the GPS-derived UTC instant as comparable context without discarding the camera-local value. It SHALL identify whether capture time came from GPS UTC, offset-backed EXIF, or timezone-less EXIF, and SHALL not infer an IANA timezone from a numeric offset alone.

#### Scenario: EXIF contains camera time and offset

- **WHEN** EXIF provides `DateTimeOriginal` or an equivalent camera timestamp with a valid `OffsetTime*` value
- **THEN** the stored extraction metadata retains the original camera-local value, the supplied numeric offset, and the derived UTC instant
- **AND** normal rendering can read those stored values without reparsing the image

#### Scenario: EXIF contains camera time without offset

- **WHEN** EXIF provides a camera timestamp without an offset or GPS UTC timestamp
- **THEN** the system retains that value as an unconfirmed camera-local wall-clock time under the existing timezone-confirmation model
- **AND** it does not invent a numeric offset, IANA timezone, or UTC instant

#### Scenario: EXIF provides GPS UTC capture time and camera-local time

- **WHEN** EXIF provides an authoritative GPS date and time and `DateTimeOriginal` or an equivalent camera timestamp
- **THEN** the system retains the camera-local value for primary presentation and the GPS-derived UTC instant as separate comparable context
- **AND** it does not infer an EXIF offset when none was supplied

#### Scenario: EXIF provides only GPS UTC capture time

- **WHEN** EXIF provides an authoritative GPS date and time without a camera timestamp
- **THEN** the system retains the GPS-derived UTC instant and its GPS provenance
- **AND** it does not misrepresent that UTC source as an EXIF camera-local time with an offset

### Requirement: Authorized photo details prioritize source camera time

The authorized trip-photo details SHALL present an available source camera-local capture time with its EXIF offset as the primary capture value when that evidence exists, and SHALL present the stored UTC instant as supporting comparable context. When the source time has no offset, the details SHALL label it as unconfirmed, display an unambiguous linked-track IANA timezone as a proposed assumption when one exists, and let only the photo owner or an administrator use the existing confirmation workflow to accept or replace that assumption. The details SHALL preserve existing safe read-only access for other authorized trip viewers and SHALL not expose raw EXIF diagnostics to anonymous or unrelated users.

#### Scenario: Authorized viewer opens an offset-backed photo

- **WHEN** an authorized viewer opens details for a photo whose EXIF supplied camera-local time and an offset
- **THEN** the primary capture value shows that camera-local time and offset
- **AND** the details also show the stored UTC instant as a separate comparable value

#### Scenario: Owner sees an unambiguous linked-track timezone proposal

- **WHEN** the photo has timezone-less camera-local time and its trip has exactly one confirmed linked-track IANA timezone
- **THEN** the owner or administrator sees that timezone identified as a proposal rather than confirmed EXIF evidence
- **AND** they can confirm it or replace it through the existing authorized timezone-confirmation flow

#### Scenario: Timezone context is ambiguous

- **WHEN** a timezone-less camera-local photo has zero or multiple linked-track IANA timezones and no owner/admin confirmation
- **THEN** the details identify the camera time as timezone unconfirmed
- **AND** they do not select a track timezone or derive an absolute UTC instant automatically

#### Scenario: Legacy metadata lacks camera-local source values

- **WHEN** an owner or administrator opens a photo whose existing metadata has a UTC instant but lacks preserved camera-local time while the original file may provide it
- **THEN** the details present a direct EXIF-refresh action to restore source camera-time presentation
- **AND** the recommendation does not alter the stored UTC instant, metadata, or coordinate state until an authorized refresh is requested

#### Scenario: Read-only viewer sees safe capture context

- **WHEN** a trip creator who does not own the photo or an accepted participant opens a photo detail view
- **THEN** the viewer may see the same safe stored camera-time and UTC context already allowed by the detail view
- **AND** they do not receive refresh recommendations, timezone-confirmation controls, or raw EXIF diagnostics

### Requirement: Public trip photo projection derives a capture instant from the linked track when EXIF timezone is missing

The system SHALL compute the photo's public capture instant using, in order: a persisted user/admin normalization, the camera's stored UTC instant (EXIF offset or GPS UTC), the EXIF stored value when the timezone evidence is `UTC_OR_OFFSET`, and a view-time `TRACK_DEFAULT` derivation when the EXIF timezone evidence is `MISSING`, a camera-local wall time is present, and exactly one linked track has a known IANA timezone. The derivation MUST NOT be persisted to the photo's stored metadata.

#### Scenario: Single-track photo with missing EXIF timezone is auto-dated

- **WHEN** a published trip page is rendered for a published trip that has a published photo whose EXIF capture-time evidence is `MISSING` with a camera-local wall time
- **AND** the trip has exactly one linked track with a known IANA timezone
- **THEN** the photo's grid position uses a derived capture instant built from the camera-local wall time and that track's timezone
- **AND** the photo does not display the "Capture date unavailable" badge
- **AND** no new value is written to the photo's stored metadata

#### Scenario: Multi-track photo keeps the badge

- **WHEN** a published trip page is rendered for a published trip that has a published photo whose EXIF capture-time evidence is `MISSING` with a camera-local wall time
- **AND** the trip has zero, or more than one, linked tracks with known IANA timezones
- **THEN** the photo's `captureInstant` is null
- **AND** the photo displays the "Capture date unavailable" badge
- **AND** a timezone confirmation control is available to authorized reviewers

#### Scenario: UTC or offset photo does not need a timezone fallback

- **WHEN** a published trip page is rendered for a published trip that has a published photo whose EXIF capture-time evidence is `UTC_OR_OFFSET` or whose source is `GPS_UTC`
- **THEN** the photo's grid position uses the stored UTC capture time
- **AND** the photo does not display the "Capture date unavailable" badge

### Requirement: Authorized reviewers can confirm and clear a photo's timezone normalization

The system SHALL let an authorized reviewer (trip creator, accepted participant, or administrator) confirm a missing EXIF timezone for a photo by submitting a valid IANA timezone, and SHALL let the same reviewer clear a previously confirmed normalization. The confirm action SHALL require the photo to have `MISSING` EXIF timezone evidence with a camera-local wall time. The clear action SHALL require a normalization to already be present. When the photo has an `INFERRED_TRACK_TIME` map coordinate, either action SHALL reset that coordinate to `PENDING_REVIEW`.

#### Scenario: Reviewer confirms a missing timezone

- **WHEN** an authorized reviewer submits a valid IANA timezone for a photo whose EXIF timezone evidence is `MISSING` with a camera-local wall time
- **THEN** the system stores a `USER_CONFIRMED` normalization with the derived UTC instant
- **AND** it sets any `INFERRED_TRACK_TIME` map coordinate to `PENDING_REVIEW`
- **AND** it revalidates the trip's photo association paths

#### Scenario: Reviewer clears a previously confirmed timezone

- **WHEN** an authorized reviewer clears a photo that has a stored normalization
- **THEN** the system removes the normalization from the photo's stored metadata
- **AND** it sets any `INFERRED_TRACK_TIME` map coordinate to `PENDING_REVIEW`
- **AND** it revalidates the trip's photo association paths

#### Scenario: Clear is a no-op when no normalization is present

- **WHEN** an authorized reviewer attempts to clear a photo that has no stored normalization
- **THEN** the system rejects the action with a safe error
- **AND** it does not modify the photo's stored metadata

#### Scenario: Confirm is rejected when the EXIF already carries a timezone

- **WHEN** an authorized reviewer attempts to confirm a photo whose EXIF timezone evidence is not `MISSING` or which has no camera-local wall time
- **THEN** the system rejects the action with a safe error
- **AND** it does not modify the photo's stored metadata

### Requirement: Trip photo card exposes a dedicated timezone control when a timezone decision is open

The system SHALL render a dedicated timezone control on each public trip photo card whose data layer reports a missing-or-assumed timezone (i.e. `captureTimeAssumption` or `timezoneConfirmationRequired` is set) for authorized reviewers. The control SHALL open a focused dialog with a read-only summary, an `IANA timezone` input, a confirm action, and a clear action whose availability reflects whether a normalization is currently present.

#### Scenario: Card shows the timezone control when fallback is single-track

- **WHEN** a published trip page is rendered for a published trip that has a published photo with `captureTimeAssumption` set
- **AND** the current viewer is the trip creator, an accepted participant, or an administrator
- **THEN** the photo card shows a dedicated timezone control beside the existing EXIF and GPX coordinate controls

#### Scenario: Card hides the timezone control when the timezone is settled

- **WHEN** a published trip page is rendered for a published trip that has a published photo whose EXIF timezone evidence is `UTC_OR_OFFSET`, whose source is `GPS_UTC`, or which has a stored `USER_CONFIRMED` normalization
- **THEN** the photo card does not show the dedicated timezone control
- **AND** the photo does not display the "Capture date unavailable" badge

#### Scenario: Card hides the timezone control for unauthorized viewers

- **WHEN** a published trip page is rendered for a published trip that has a published photo with `captureTimeAssumption` set
- **AND** the current viewer is not the trip creator, an accepted participant, or an administrator
- **THEN** the photo card does not show the dedicated timezone control
- **AND** the photo does not display the "Capture date unavailable" badge (because the single-track fallback is still applied to the public capture instant)

### Requirement: The trip photo timezone dialog title names the photo

The system SHALL render the trip photo timezone dialog's title with the photo's title in place of the placeholder, in the interface language of the trip page.

#### Scenario: The dialog title names the photo

- **WHEN** an authorized reviewer opens the timezone dialog for a trip photo
- **THEN** the dialog title renders the photo's title in place of the placeholder
- **AND** it does not render the placeholder as literal text

#### Scenario: The named title is rendered as given

- **WHEN** the photo's title contains punctuation such as an apostrophe or an ampersand
- **THEN** the dialog title renders that title unchanged
- **AND** no character of the title is replaced by an escape sequence

### Requirement: Admin photo list previews use compact app-owned thumbnails

The system SHALL render the first linked image of every row in the `/admin/photos` list through the application's compact thumbnail delivery path rather than a direct original provider URL. The system SHALL fall back to the list's existing non-image placeholder when the first linked image cannot be served as a thumbnail, and SHALL NOT change full-size image delivery, photo records, or public photo visibility.

#### Scenario: Admin opens the photos list

- **WHEN** an authenticated administrator opens `/admin/photos`
- **THEN** each row whose first linked image is an active outdoor-photo image renders a compact app-owned thumbnail
- **AND** the row does not load that image from its direct provider URL
- **AND** the row's title, image count, status, and updated timestamp are unchanged

#### Scenario: Row's first image cannot be served as a thumbnail

- **WHEN** a photo's first linked image is missing, not active, not an image, or not an outdoor-photo image
- **THEN** the row renders the list's existing non-image placeholder
- **AND** the row does not request that image from its provider

#### Scenario: Photo edit dialog still shows full-size images

- **WHEN** an authenticated administrator opens a photo's edit dialog
- **THEN** the dialog's image selection renders the original uploads as it does today
- **AND** the compact list preview does not replace full-size image delivery

### Requirement: Owners manage albums of their photos

The system SHALL let a signed-in owner create, rename, describe, publish, unpublish, and delete their own albums and order the photos in them. Every album and membership operation SHALL be scoped to the signed-in owner, and an owner SHALL only add photos they own.

#### Scenario: Owner creates an album

- **WHEN** a signed-in owner creates an album with a title and an optional description
- **THEN** the system stores it as a draft album owned by that owner
- **AND** it appears in that owner's album list

#### Scenario: Owner updates an album's title or description

- **WHEN** a signed-in owner changes the title or description of one of their albums
- **THEN** the album keeps its owner, status, memberships, and creation date

#### Scenario: Owner publishes and unpublishes an album

- **WHEN** a signed-in owner switches one of their albums between draft and published
- **THEN** the album's status changes
- **AND** no photo row and no file asset visibility value is modified

#### Scenario: Owner adds an owned photo to an album

- **WHEN** a signed-in owner adds one of their own photos to an album
- **THEN** the photo is appended at the end of the album's order
- **AND** adding the same photo again leaves one membership in its existing position

#### Scenario: Owner removes a photo from an album

- **WHEN** a signed-in owner removes a photo from one of their albums
- **THEN** the photo no longer belongs to that album
- **AND** every remaining photo keeps its relative order with dense positions

#### Scenario: Owner reorders an album's photos

- **WHEN** a signed-in owner submits a reordered list of the album's current photos
- **THEN** the album stores that order
- **AND** a list that does not match the album's current membership is refused

#### Scenario: Another owner's album or photo is out of reach

- **WHEN** a signed-in owner tries to read, edit, delete, or change the membership of another owner's album, or add a photo they do not own
- **THEN** the system refuses the operation
- **AND** it leaves the album and the photo unchanged

#### Scenario: Owner deletes an album

- **WHEN** a signed-in owner deletes one of their albums
- **THEN** the album and its memberships are removed
- **AND** the photos themselves stay unchanged

#### Scenario: Anonymous caller uses an album action

- **WHEN** an unauthenticated caller invokes any album action
- **THEN** the system refuses the operation and changes nothing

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
