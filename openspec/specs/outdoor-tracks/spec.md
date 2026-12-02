## Purpose

Defines the track content capability: storing GPX-backed tracks, managing them from admin, exposing published track pages publicly, storing parsed GPX summaries with simplified map-ready geometry, and rendering public maps for published tracks when current map-ready geometry exists.

## Requirements

### Requirement: Track records store core GPX-backed information

The system SHALL store tracks with title, unique slug, optional description, publication status, exactly one geometry source (its own GPX file asset reference or one linked route), nullable metadata shell, optional activity-type classification, owner, creation timestamp, and update timestamp.

#### Scenario: Track has required fields

- **WHEN** an authenticated admin creates a track with valid title, slug, status, and an eligible GPX file asset reference
- **THEN** the system stores the track with those values
- **AND** it records the creating user and timestamps

#### Scenario: Track slug conflicts

- **WHEN** an authenticated admin submits a track slug that is already used by another track
- **THEN** the system rejects the save with a validation error
- **AND** it preserves the existing track using that slug

#### Scenario: Track requires a geometry source

- **WHEN** an authenticated admin submits a track without its own GPX file asset reference and without a linked route
- **THEN** the system rejects the save with a validation error
- **AND** it does not create or update the track

#### Scenario: Track rejects ineligible file asset

- **WHEN** an authenticated admin submits a track that references a missing, non-active, non-GPX-purpose, or already-bound file asset
- **THEN** the system rejects the save with a validation error
- **AND** it does not bind the ineligible file to the track

#### Scenario: Track can start without parsed metadata

- **WHEN** an authenticated admin creates or updates a track before GPX parsing succeeds
- **THEN** the system allows the track metadata shell to remain empty or unparsed
- **AND** later parse actions can populate parsed GPX summary fields

#### Scenario: Published track is eligible for public track pages

- **WHEN** a track has `PUBLISHED` status
- **THEN** the system MAY expose its visibility-safe metadata on public track pages
- **AND** public pages SHALL NOT expose private GPX provider URLs

### Requirement: Admin can manage tracks

The system SHALL provide an authenticated admin page for listing, creating, editing, and deleting track records.

#### Scenario: Admin opens tracks page

- **WHEN** an authenticated admin opens `/admin/tracks`
- **THEN** the page displays stored tracks with title, linked GPX file name, status, kind, and updated timestamp

#### Scenario: Admin creates track with GPX upload

- **WHEN** an authenticated admin uploads a valid GPX file and submits valid new track fields from the admin UI
- **THEN** the track appears in the admin tracks list
- **AND** the track references the uploaded GPX file asset

#### Scenario: Admin edits track metadata

- **WHEN** an authenticated admin updates editable metadata fields for an existing track
- **THEN** the system persists the changes
- **AND** it preserves the track identity

#### Scenario: Admin replaces track GPX file

- **WHEN** an authenticated admin uploads a new valid GPX file for an existing track and saves the change
- **THEN** the track references the new GPX file asset
- **AND** the previous file asset is not deleted automatically by this slice

#### Scenario: Admin deletes track

- **WHEN** an authenticated admin deletes a track, or an owner deletes a track they own
- **THEN** the track is removed from the track list
- **AND** when the track owns its GPX file, that file asset is retired as `PENDING_DELETE` in the same transaction
- **AND** the retired file's direct download URL stops serving it
- **AND** a route-based track leaves the route's GPX file untouched

#### Scenario: Admin sees the kind of a track

- **WHEN** an authenticated admin views the admin tracks list
- **THEN** each listed track shows whether it is a route or a workout

### Requirement: Tracks are discoverable in admin navigation

The system SHALL expose the track admin page through the admin navigation for authenticated admins.

#### Scenario: Admin sees tracks navigation item

- **WHEN** an authenticated admin opens the admin area
- **THEN** the admin navigation includes a Tracks link that points to `/admin/tracks`

### Requirement: Public can browse published tracks

The system SHALL provide public track listing and detail pages that expose only published tracks with `READY` geometry.

#### Scenario: Visitor opens public track listing

- **WHEN** a visitor opens `/tracks`
- **THEN** the page lists published tracks with `READY` geometry
- **AND** it does not list draft or pending tracks

#### Scenario: Visitor opens public track detail

- **WHEN** a visitor opens `/tracks/[slug]` for a published track with `READY` geometry
- **THEN** the page displays the track title, description when present, linked GPX filename, file size, and updated timestamp
- **AND** it renders an interactive map only when current successful map-ready geometry is available

#### Scenario: Visitor opens missing or draft track detail

- **WHEN** a visitor opens `/tracks/[slug]` for a missing or draft track
- **THEN** the system responds as not found

#### Scenario: Visitor opens a published track without ready geometry

- **WHEN** a visitor opens `/tracks/[slug]` for a track whose status is `PUBLISHED` but whose geometry state is `PENDING`
- **THEN** the system responds as not found
- **AND** the public listing does not include that track

### Requirement: Public track GPX downloads respect file visibility

The system SHALL expose GPX download links on public track pages only when the linked GPX file asset is active and either public-download eligible or owned by the current viewer. Every link SHALL go through an app-owned file route and SHALL NOT expose the provider URL.

#### Scenario: Published track has public GPX file

- **WHEN** a published track references an active GPX file asset with `PUBLIC` or `UNLISTED` visibility
- **THEN** the public track detail page shows a GPX download link through an app-owned file route
- **AND** it does not link directly to the provider URL

#### Scenario: Owner views a private GPX file

- **WHEN** the track owner opens a published track whose active GPX file asset has `PRIVATE` visibility
- **THEN** the page shows a GPX download link through the app-owned file route
- **AND** the server still authorizes the request as the file owner

#### Scenario: Published track has private GPX file

- **WHEN** an anonymous visitor or a non-owner user opens a published track whose active GPX file asset has `PRIVATE` visibility
- **THEN** the page shows that the GPX download is unavailable
- **AND** it does not expose a download link or provider URL

#### Scenario: Published track has inactive GPX file

- **WHEN** a published track references a GPX file asset that is not active
- **THEN** the public track detail page shows that the GPX download is unavailable
- **AND** it does not expose a download link or provider URL

### Requirement: Tracks store parsed GPX summary metadata

The system SHALL parse eligible GPX-backed tracks into stored summary metadata that can be read without reparsing the uploaded GPX file during normal admin or public page rendering.

#### Scenario: Admin parses a valid GPX track

- **WHEN** an authenticated admin parses a track whose linked active `TRACK_GPX` file contains valid GPX track geometry
- **THEN** the system stores parsed metadata for the track
- **AND** the metadata includes parse status, parser version, parsed timestamp, source file identity, distance, bounds, elevation range when elevation exists, time range when timestamps exist, and point counts

#### Scenario: GPX has no elevation or timestamps

- **WHEN** an authenticated admin parses a valid GPX file that has coordinates but omits elevation or timestamp values
- **THEN** the system stores available geometry, distance, bounds, and point counts
- **AND** it leaves unavailable elevation or time summary fields empty instead of failing the parse

#### Scenario: Track uses stored parsed metadata

- **WHEN** an admin or visitor opens a track page after that track has parsed metadata
- **THEN** the system reads the stored summary metadata
- **AND** it does not parse the raw GPX file as part of the page request

### Requirement: Tracks store simplified map-ready geometry

The system SHALL store simplified map-ready geometry for parsed GPX tracks so public map components can render a lightweight polyline without reading the raw GPX file.

#### Scenario: Valid GPX creates map geometry

- **WHEN** an authenticated admin parses a track with valid GPX coordinate geometry
- **THEN** the system stores simplified map geometry for that track
- **AND** the geometry preserves route order, start point, end point, and track bounds
- **AND** the geometry contains fewer or equal coordinate points than the parsed source geometry

#### Scenario: Small GPX still creates usable geometry

- **WHEN** an authenticated admin parses a GPX file whose coordinate count is already small enough for public rendering
- **THEN** the system may store geometry with the original coordinate count
- **AND** it still records both source point count and rendered geometry point count

#### Scenario: Public map reads no raw file URLs

- **WHEN** public track data includes map-ready geometry
- **THEN** the public data SHALL NOT expose private provider URLs or raw GPX file URLs
- **AND** it SHALL expose only the stored geometry and visibility-safe track metadata needed for rendering

### Requirement: Track parse lifecycle is visible and retryable in admin

The system SHALL make GPX parse state visible to administrators and allow failed or stale parses to be retried without changing the track identity.

#### Scenario: Admin sees parsed track state

- **WHEN** an authenticated admin views `/admin/tracks` or a track edit surface for a parsed track
- **THEN** the UI displays that parsing succeeded
- **AND** it shows useful summary values such as distance, point count, and parsed timestamp when available

#### Scenario: Admin sees failed parse state

- **WHEN** a track parse fails because the linked file cannot be fetched, is not valid GPX XML, or contains no usable coordinates
- **THEN** the system records a failed parse state with a safe error message
- **AND** the admin UI displays the failure without exposing private provider details

#### Scenario: Admin retries parse

- **WHEN** an authenticated admin retries parsing for a track with failed or stale parsed metadata
- **THEN** the system attempts to parse the track's current linked GPX file
- **AND** it replaces the previous parse state with the latest success or failure result

#### Scenario: Replacing GPX marks metadata stale

- **WHEN** an authenticated admin replaces the GPX file linked to an existing track
- **THEN** the system SHALL prevent the old parsed metadata from being treated as current for the new file
- **AND** the admin UI SHALL make the track's parse state indicate that parsing is needed or pending

### Requirement: Public track pages show parsed summaries

The system SHALL show parsed GPX summary information on public track pages for published tracks when parsed metadata is available.

#### Scenario: Visitor sees parsed summary

- **WHEN** a visitor opens `/tracks/[slug]` for a published track with successful parsed metadata
- **THEN** the lower GPX summary displays visibility-safe values such as distance, elevation range when available, recording duration when available, timezone evidence, and point counts
- **AND** the recording start and finish are displayed in the page header rather than repeated in the lower summary
- **AND** it may render an interactive map when the parsed metadata includes current map-ready geometry

#### Scenario: Visitor sees unparsed fallback

- **WHEN** a visitor opens `/tracks/[slug]` for a published track without successful parsed metadata
- **THEN** the page still displays the existing track metadata and GPX download availability
- **AND** it does not fail because parsed metadata is missing

#### Scenario: Draft tracks remain private

- **WHEN** a visitor requests a draft track that has parsed metadata
- **THEN** the system responds as not found
- **AND** it does not expose the parsed summary or map-ready geometry

### Requirement: Public track detail renders a stored geometry map

The system SHALL render an interactive map on published track detail pages when at least one stored geometry is parseable. It SHALL render the primary geometry and every parsed secondary recording geometry as separate lines, and SHALL fit the viewport to all rendered lines.

#### Scenario: Visitor opens parsed track detail

- **WHEN** a visitor opens `/tracks/[slug]` for a published track with successful parsed map-ready geometry
- **THEN** the page displays an interactive map for that track
- **AND** the map renders the stored primary geometry as an ordered polyline
- **AND** the map viewport frames the rendered geometry

#### Scenario: Route-primary track shows the recorded trace

- **WHEN** a published track's primary geometry is a route and it has a parsed secondary recording
- **THEN** the map draws the route as the primary solid line and the recording as a dashed secondary line
- **AND** a legend names both lines
- **AND** the viewport frames both lines

#### Scenario: Map identifies route endpoints

- **WHEN** the primary geometry contains at least two coordinate points
- **THEN** the map visually distinguishes the primary route start and end points
- **AND** the start and end points use the stored geometry order
- **AND** a secondary recording line has no start or end markers in this slice

#### Scenario: Public map uses stored metadata

- **WHEN** a visitor opens a track detail page with a rendered map
- **THEN** the system uses stored parsed metadata and map-ready geometry for every rendered line
- **AND** it does not parse or fetch a raw GPX file as part of rendering the map

#### Scenario: Secondary recording has no parsed geometry

- **WHEN** a track has a secondary file without successful map-ready geometry
- **THEN** the map renders only the primary geometry
- **AND** the page remains usable

### Requirement: Public track detail handles missing map geometry gracefully

The system SHALL preserve the published track detail page when map-ready geometry is unavailable.

#### Scenario: Visitor opens unparsed track detail

- **WHEN** a visitor opens `/tracks/[slug]` for a published track without successful map-ready geometry
- **THEN** the page displays the existing track metadata, GPX summary when available, and GPX download availability
- **AND** it shows a non-failing fallback instead of an interactive map

#### Scenario: Visitor opens stale or failed parsed track detail

- **WHEN** a visitor opens `/tracks/[slug]` for a published track whose parsed metadata is stale or failed
- **THEN** the page remains usable
- **AND** it does not expose stale or failed map geometry as a current route map

### Requirement: Public track map preserves visibility boundaries

The system SHALL render public track maps only through published track detail pages and visibility-safe stored metadata. The shape of a secondary recording SHALL be public with the track, while downloading its GPX file SHALL continue to follow the file's visibility.

#### Scenario: Draft track has map geometry

- **WHEN** a visitor requests a draft track that has parsed map-ready geometry
- **THEN** the system responds as not found
- **AND** it does not expose the route map or geometry

#### Scenario: Map rendering avoids private file URLs

- **WHEN** the public track map renders for a published track
- **THEN** the page SHALL NOT expose UploadThing provider URLs or raw GPX file URLs for map rendering
- **AND** GPX download links continue to follow existing file visibility rules

#### Scenario: Recorded trace is public, file is not

- **WHEN** a published route-primary track has a secondary recording with parsed geometry
- **THEN** every viewer can see its stored shape on the map
- **AND** the GPX download link still follows the file's visibility and ownership rules

### Requirement: Track timeline data supports future photo matching

The system SHALL plan for parsed track metadata to retain enough timestamped route context for future photo-to-track coordinate inference without reparsing raw GPX files during normal public page rendering.

#### Scenario: Parsed track has timestamped route points

- **WHEN** a GPX-backed track contains usable timestamps associated with route coordinates
- **THEN** future parsed metadata can expose a stored timeline representation suitable for matching photo capture times to positions along the track
- **AND** normal public hike map rendering still avoids fetching or parsing the raw GPX file

#### Scenario: Parsed track has no timestamped route points

- **WHEN** a GPX-backed track has coordinate geometry but no usable timestamps
- **THEN** the track can remain map-renderable as route geometry
- **AND** it is not treated as usable for timestamp-based photo coordinate inference

### Requirement: Parsed tracks may retain a compact timed timeline

The system SHALL allow successfully parsed GPX tracks to store a compact timestamped trackpoint timeline in track metadata when enough source points include usable times, so later photo-to-track coordinate inference can interpolate along the route without reparsing GPX during normal page rendering.

#### Scenario: GPX trackpoints include usable timestamps

- **WHEN** an authenticated admin parses or refreshes a GPX track whose trackpoints include usable timestamp values
- **THEN** the stored track metadata MAY include a downsampled timeline of time, latitude, and longitude points sufficient for along-route interpolation
- **AND** the existing simplified map geometry used for drawing remains available

#### Scenario: GPX track lacks usable timed points

- **WHEN** an authenticated admin parses or refreshes a GPX track that has no usable per-point timestamps
- **THEN** the stored track metadata omits a timed timeline or stores an empty/unavailable timeline state
- **AND** track summary start/end times may still exist when only range-level timestamps are available
- **AND** readers treat along-route interpolation as unavailable for that track

#### Scenario: Existing tracks without timeline remain readable

- **WHEN** an older successful track metadata payload has summary and map geometry but no timeline field
- **THEN** track admin and public surfaces continue to read the existing summary and geometry
- **AND** photo inference treats along-route interpolation as unavailable until the track is reparsed into a timeline-capable payload

#### Scenario: Timeline storage stays bounded

- **WHEN** a long GPX file contains a large number of timed trackpoints
- **THEN** the stored timeline SHALL be downsampled or otherwise capped so metadata remains suitable for JSON storage and normal page reads
- **AND** the system does not require public hike pages to re-fetch or reparse the original GPX file to place approved inferred photo markers

### Requirement: Track time summaries support matching spikes before full timelines exist

The system SHALL allow an admin track-time matching spike to use stored track recording time ranges when available, while recognizing that simplified map geometry without per-point timestamps is insufficient for precise along-track interpolation.

#### Scenario: Track has a usable recording time range

- **WHEN** a linked track has successful parse metadata with `time.start` and `time.end`
- **THEN** an admin matching spike may use that range to classify whether a photo capture time falls inside the track window
- **AND** the spike SHALL NOT claim precise along-track interpolation unless timestamped route points are available

#### Scenario: Track has geometry but no usable timestamps

- **WHEN** a linked track has map-ready geometry but no usable recording time summary
- **THEN** the track can remain map-renderable
- **AND** it is not treated as usable for timestamp-based photo matching candidates in the spike

#### Scenario: Compact timed timeline enables along-route inference

- **WHEN** a linked track retains a compact timed timeline from parse/refresh
- **THEN** admin photo coordinate review MAY interpolate along that timeline for inside-window candidates
- **AND** public hike pages still MUST NOT reparse raw GPX during normal rendering

### Requirement: Track day filtering is based on accepted temporal track data

The system SHALL plan track day filtering around accepted track timestamp data and the hike date model.

#### Scenario: Track geometry can be assigned to a hike day

- **WHEN** a linked published track has stored timestamp data that can be interpreted for one day in the hike date range
- **THEN** a future day-filtered hike map can include the matching track geometry or segment for that selected day

#### Scenario: Track spans multiple hike days

- **WHEN** a linked published track has stored timestamp data spanning more than one hike day
- **THEN** a future day-filtered hike map can show only the segment or portion accepted for the selected day
- **AND** the all-days view can still show the full visible track geometry

#### Scenario: Track date is unavailable or ambiguous

- **WHEN** a linked published track lacks usable timestamps or has unresolved timezone ambiguity
- **THEN** the track is not shown as confidently belonging to a single day in future day-filtered map views
- **AND** the track may remain visible in all-days views when it otherwise has map-ready geometry

### Requirement: Track form modal protects unsaved edits and uploads

The system SHALL prevent accidental dismissal of the admin track create/edit modal when the modal contains unsaved form edits or an unsaved uploaded GPX file.

#### Scenario: Pristine track modal closes normally

- **WHEN** an authenticated admin opens the track create or edit modal and makes no changes
- **THEN** closing the modal through the close button, escape key, or outside interaction closes it without an extra confirmation

#### Scenario: Dirty track modal asks before discard

- **WHEN** an authenticated admin changes any editable track field and then attempts to close the modal without saving
- **THEN** the system SHALL keep the track modal open
- **AND** it SHALL ask the admin to confirm discarding the unsaved changes before closing

#### Scenario: Uploaded GPX file is called out before discard

- **WHEN** an authenticated admin uploads a GPX file in the track modal and then attempts to close the modal before saving the track
- **THEN** the discard confirmation SHALL state that an uploaded GPX file exists and will be removed if the admin discards the modal
- **AND** cancelling the confirmation SHALL keep the modal open with the uploaded file still selected

#### Scenario: Confirmed discard closes modal

- **WHEN** an authenticated admin confirms discarding a dirty track modal
- **THEN** the system SHALL close the modal
- **AND** it SHALL reset unsaved form state so reopening the modal does not show the discarded values

#### Scenario: Successful save bypasses discard guard

- **WHEN** an authenticated admin successfully creates or updates a track from the modal
- **THEN** the modal SHALL close without showing the discard confirmation
- **AND** the saved GPX file SHALL remain attached to the track

### Requirement: Track summaries display recording start and finish times

The system SHALL display parsed GPX recording start and finish date-times on admin and public track summary surfaces when stored parsed time metadata is available. On the public track detail page the values SHALL render as a compact line in the page header, to the right of the existing badges, in the track's recording timezone.

#### Scenario: Admin track list shows recording times

- **WHEN** an authenticated admin views `/admin/tracks` and a track has successful parsed GPX time metadata
- **THEN** the track row SHALL show recording start and finish date-times
- **AND** it SHALL omit those values without failing when parsed time metadata is unavailable

#### Scenario: Public track list shows recording times

- **WHEN** a visitor views `/tracks` and a published track has successful parsed GPX time metadata
- **THEN** the track card SHALL show recording start and finish date-times
- **AND** draft tracks remain hidden according to existing visibility rules

#### Scenario: Public track detail shows recording times

- **WHEN** a visitor views `/tracks/[slug]` for a published track with successful parsed GPX time metadata
- **THEN** the page header SHALL show the recording start and finish as a compact line to the right of the existing badges
- **AND** the values SHALL use the track's recording timezone
- **AND** the lower GPX summary SHALL NOT repeat the recording start or finish

#### Scenario: Hike linked track cards show recording times

- **WHEN** a visitor views `/hikes/[slug]` and linked published tracks have successful parsed GPX time metadata
- **THEN** each linked-track summary card SHALL show recording start and finish date-times when available

### Requirement: Track time summaries expose timezone evidence

The system SHALL make track timestamp timezone evidence visible enough for admins and readers to notice whether recording times came from UTC/offset-bearing GPX timestamps or from ambiguous timezone-free timestamps.

#### Scenario: GPX timestamps include UTC or offset evidence

- **WHEN** a parsed GPX track has timestamp strings that include `Z` or an explicit numeric UTC offset
- **THEN** the stored parsed metadata SHALL record that timezone evidence was present
- **AND** admin and public track summary displays SHALL identify the recording time as having UTC/offset evidence

#### Scenario: GPX timestamps omit timezone evidence

- **WHEN** a parsed GPX track has timestamp strings that parse as dates but do not include `Z` or an explicit numeric UTC offset
- **THEN** the stored parsed metadata SHALL record that timezone evidence is missing or ambiguous
- **AND** admin and public track summary displays SHALL identify the recording time as timezone ambiguous

#### Scenario: GPX has no usable timestamps

- **WHEN** a parsed GPX track has coordinates but no usable timestamp values
- **THEN** the system SHALL keep the track map-renderable when geometry exists
- **AND** recording start/finish and timezone evidence displays SHALL be omitted or shown as unavailable without failing the page

#### Scenario: Timezone evidence does not infer photo coordinates

- **WHEN** timezone evidence is displayed for a track
- **THEN** the system SHALL NOT automatically persist inferred photo coordinates from that evidence alone
- **AND** photo matching workflows still require their own accepted confidence and approval rules

### Requirement: Tracks retain a confirmed recording timezone

The system SHALL retain a validated recording timezone for a track's recording-time presentation independently of the timezone of the administrator who later views it. The administration list SHALL show each track's confirmed timezone or clearly identify an unconfirmed legacy value, and SHALL provide an authenticated administrator with a focused action to set or correct the value. The browser's timezone SHALL be offered as an explicit suggestion the administrator may apply; the system SHALL NOT pre-fill the field with it, and SHALL NOT treat it as persisted data without server-side validation.

The focused action SHALL reject an empty, malformed, or unsupported value. The track edit dialog SHALL accept a cleared field as "no confirmed timezone" and SHALL store the track without one.

#### Scenario: Administrator confirms browser-proposed timezone

- **WHEN** an administrator opens the recording-timezone action in a browser that reports a supported IANA timezone
- **THEN** the action offers that timezone as a suggestion the administrator can apply
- **AND** the field starts empty when the track carries no timezone of its own
- **AND** the administrator can explicitly save it for the track

#### Scenario: Administrator selects a different recording timezone

- **WHEN** an administrator sets the timezone for a track whose recording location uses a timezone other than the browser-proposed value
- **THEN** the administrator can select a different supported recording timezone
- **AND** the system persists that selected timezone with the track

#### Scenario: Server rejects an invalid timezone

- **WHEN** a recording-timezone update request contains a malformed or unsupported value
- **THEN** the system rejects the request with a validation error
- **AND** it does not change the track's timezone setting

#### Scenario: Owner clears the recording timezone

- **WHEN** an owner clears the recording-timezone field in the track edit dialog and saves
- **THEN** the system stores no confirmed recording timezone for that track
- **AND** the surfaces fall back to the explicit UTC rendering with the unconfirmed marker

#### Scenario: Existing track lacks a confirmed timezone

- **WHEN** an administrator opens an existing track created before recording-timezone selection was available
- **THEN** the system preserves its GPX metadata and absolute timestamps
- **AND** the administration UI provides the focused timezone action without requiring the administrator to edit GPX or other track fields

### Requirement: Track recording-time display is timezone-stable

The system SHALL render a parsed track's recording start, finish, and range in its persisted recording timezone on administration, public track, and published trip surfaces. The rendered local time SHALL not change when the same track is viewed from a browser or server in another timezone; surfaces SHALL identify the applied timezone or UTC fallback clearly enough to avoid ambiguity.

#### Scenario: Sofia UTC GPX timestamp uses selected timezone

- **WHEN** a track has recording timezone `Europe/Sofia` and parsed GPX time `2016-11-10T10:35:42Z`
- **THEN** the system renders the recording time as 12:35 on 10 November 2016
- **AND** it does so regardless of the viewer's browser timezone

#### Scenario: Viewer in another timezone opens a published track

- **WHEN** viewers in different browser timezones open the same published track with a confirmed recording timezone
- **THEN** they see the same recording start, finish, and range values for that track
- **AND** the track's selected timezone remains visible with those values

#### Scenario: Legacy track is displayed before confirmation

- **WHEN** a parsed legacy track has no persisted recording timezone
- **THEN** the system renders its recording timestamps in explicit UTC rather than a viewer-local timezone
- **AND** it does not represent UTC as a confirmed local recording timezone

### Requirement: Recording timezone never changes GPX instants or coordinate matching

The system SHALL treat the recording-timezone setting as presentation metadata only. Changing it SHALL NOT rewrite parsed GPX timestamps, durations, timeline ordering, map geometry, or photo-to-track coordinate matching inputs and results.

#### Scenario: Administrator corrects a track timezone

- **WHEN** an administrator changes a parsed track from one valid recording timezone to another
- **THEN** the displayed local clock values update to the selected timezone
- **AND** the stored GPX start/end instants and timed-point instants remain unchanged
- **AND** the parsed duration, route geometry, and coordinate-match outcome remain unchanged

### Requirement: Users can manage their own independent tracks from the public site

The system SHALL provide an authenticated `/my/tracks` page where a signed-in user can view and manage only tracks they own. The page SHALL list each owned track with its title, GPX filename, publication status, updated time, parse state when available, its kind, and any current trip association. It SHALL clearly identify tracks that are not attached to a trip.

#### Scenario: Owner opens My tracks

- **WHEN** a signed-in user opens `/my/tracks`
- **THEN** the system displays only that user's tracks, including both draft and published records
- **AND** it does not disclose another user's draft track, private file information, or management controls

#### Scenario: User has no tracks

- **WHEN** a signed-in user with no owned tracks opens `/my/tracks`
- **THEN** the system presents an empty state and an action to upload their first GPX track

#### Scenario: Anonymous visitor requests My tracks

- **WHEN** an anonymous visitor requests `/my/tracks`
- **THEN** the system requires authentication
- **AND** it does not render personal track records or upload controls

#### Scenario: Owner sees the kind of each track

- **WHEN** a signed-in user views `/my/tracks`
- **THEN** each listed track shows whether it is a route or a workout
- **AND** a track whose kind was never changed reads as a route

### Requirement: Users can upload an independent GPX track

The My tracks page SHALL let an authenticated user upload one valid GPX file and create a track they own without attaching it to a trip. The created track SHALL use the existing GPX file validation and ownership rules, default to draft visibility unless the user explicitly chooses an allowed publication status, and preserve the existing parsing lifecycle.

#### Scenario: User creates an unlinked track

- **WHEN** a signed-in user uploads an eligible GPX file and submits valid track details from `/my/tracks`
- **THEN** the system creates a track owned by that user
- **AND** the new track has no trip association
- **AND** the track appears in that user's My tracks list

#### Scenario: Upload is invalid or ineligible

- **WHEN** a user submits a missing, invalid, inactive, non-GPX-purpose, or already-bound file asset
- **THEN** the system rejects the creation
- **AND** it does not create a track or bind the file asset to one

### Requirement: Users can perform existing owner-scoped track actions from My tracks

The My tracks page SHALL expose the existing permitted owner actions for an owned track: edit its metadata and activity type, replace its GPX file, select its recording timezone, parse or reparse the GPX file, and delete the track with confirmation. Each action SHALL enforce ownership server-side and SHALL preserve existing public visibility, file-lifecycle, and parse-state behavior.

#### Scenario: Owner manages own track

- **WHEN** a signed-in user performs a permitted track action on a track they own from `/my/tracks`
- **THEN** the system applies the action according to the existing track validation rules
- **AND** it refreshes the personal list and any affected existing public or trip views

#### Scenario: User targets another user's track

- **WHEN** a signed-in user attempts a My tracks mutation for a track owned by another user
- **THEN** the system denies the request
- **AND** the other user's track and linked file asset remain unchanged

#### Scenario: GPX parse runs after timezone selection

- **WHEN** an administrator parses or reparses a track with a confirmed recording timezone
- **THEN** the parser stores GPX timestamps as their original absolute instants
- **AND** subsequent presentation uses the track's confirmed timezone without applying a browser-derived offset

### Requirement: Photo capture-time provenance remains explicit

The system SHALL retain a versioned capture-time provenance record identifying `GPS_UTC`, `EXIF_OFFSET`, or `EXIF_WALL_CLOCK`, its source file, UTC instant when authoritative, local wall-clock value when applicable, and timezone evidence. Photo cards SHALL NOT use the viewer browser timezone as the primary capture-time display. They SHALL show the source local time with a confirmed linked-track timezone when available, or clearly identify an unconfirmed camera-local value.

#### Scenario: GPS time is shown in linked track timezone

- **WHEN** a photo has `GPS_UTC` provenance and is linked to a track with recording timezone `Europe/Sofia`
- **THEN** its primary capture display renders the GPS instant in `Europe/Sofia`
- **AND** the card retains the GPS UTC instant and provenance for authorized inspection

#### Scenario: Camera local time has no confirmed timezone

- **WHEN** a photo has `EXIF_WALL_CLOCK` provenance without a linked confirmed track timezone
- **THEN** its primary capture display identifies the value as unconfirmed camera-local time
- **AND** it does not derive a UTC instant from browser or server timezone

### Requirement: Trip creator can attach an existing owned unlinked track from the public trip detail page

The system SHALL expose, on the public trip detail page, an `Add track` affordance that lets the trip creator attach one of their own unlinked tracks to the trip in a single submission. The system SHALL list, as candidates, only tracks that the trip creator owns (`Track.userId === viewer.id`) and that are not currently linked to any other trip (no `HikesToTracks` row exists for the track). Each candidate row SHALL expose a focused `Attach` action that calls the existing track-to-trip attach mutation and produces the same `HikesToTracks` row the admin attach flow already creates. The system SHALL refresh the linked tracks list on success and SHALL surface a localized error when the mutation fails.

#### Scenario: Creator attaches a track they own

- **WHEN** the trip creator opens the `Add track` affordance on `/trips/[slug]`, picks a track they own from the attach-existing list, and submits
- **THEN** the system creates one new `HikesToTracks` row linking that track to the trip
- **AND** the linked tracks list on the trip page refreshes to show the newly attached track
- **AND** no new `Track` or `FileAsset` row is created

#### Scenario: Creator has no unlinked tracks

- **WHEN** the trip creator opens the `Add track` affordance and owns no tracks that are not currently linked to a trip
- **THEN** the attach-existing list shows an empty state that directs the creator to the upload section
- **AND** the dialog stays open with the upload section usable

#### Scenario: Attach mutation fails

- **WHEN** the trip creator submits the attach action and the server rejects it (e.g. trust, quota, slug conflict, race with another attach)
- **THEN** the dialog stays open
- **AND** the system surfaces a localized error message
- **AND** no `HikesToTracks` row is created
- **AND** the linked tracks list on the trip page is unchanged

#### Scenario: Track owned by another user is not listed

- **WHEN** the trip creator opens the `Add track` affordance
- **THEN** the system lists only tracks the creator themselves owns
- **AND** the system does not list tracks owned by other users, even if those tracks are unlinked

#### Scenario: Track already attached to another trip is not listed

- **WHEN** the trip creator owns a track that already has a `HikesToTracks` row pointing at a different trip
- **THEN** the system does not list that track in the attach-existing candidates
- **AND** the creator cannot attach the same track to two different trips

### Requirement: Trip creator can upload a new GPX track from the public trip detail page and attach it to the same trip

The system SHALL let the trip creator upload a valid GPX file from the public trip detail page and create a new track they own in one workflow, with that new track attached to the same trip on success. The system SHALL validate the GPX file through the existing track-upload validation, enforce the existing trust and quota gates, write a new `FileAsset` (`purpose = TRACK_GPX`) and `Track` row, and create the `HikesToTracks` join in the same submission. When the trip is published, the created track SHALL also be published; when the trip is draft, the created track SHALL default to draft. The system SHALL refresh both the linked tracks list and any existing GPX parse summary on success.

#### Scenario: Creator uploads and attaches a new GPX in one submission

- **WHEN** the trip creator submits a valid GPX file and the required new-track fields from the upload section of the trip-side dialog
- **THEN** the system creates one new `Track` owned by the creator
- **AND** the system creates one new `FileAsset` (`purpose = TRACK_GPX`) bound to that track
- **AND** the system creates one new `HikesToTracks` row linking that track to the current trip
- **AND** all three writes succeed or all three fail atomically

#### Scenario: New track publication status follows the trip status

- **WHEN** the trip creator submits a successful upload against a published trip
- **THEN** the resulting `Track` is published at creation time and immediately visible on the trip page
- **WHEN** the trip creator submits a successful upload against a draft trip
- **THEN** the resulting `Track` defaults to draft status

#### Scenario: Upload is ineligible

- **WHEN** the trip creator submits a missing, invalid, inactive, non-GPX-purpose, or already-bound file asset
- **THEN** the system rejects the submission
- **AND** no `Track`, `FileAsset`, or `HikesToTracks` row is created

#### Scenario: Slug conflict

- **WHEN** the trip creator submits a slug that is already used by another track they own or by any other track
- **THEN** the system rejects the submission with a slug conflict error
- **AND** no `Track`, `FileAsset`, or `HikesToTracks` row is created
- **AND** the existing track using that slug is unchanged

### Requirement: Trip-side Add track affordance is gated by trust, ownership, and quota with localized feedback

The system SHALL expose the `Add track` affordance only to viewers who can act as the trip creator (the user who owns the trip record, plus an administrator acting on their behalf). The system SHALL apply the existing `track-upload` trust gate to the underlying server actions. The system SHALL render an enabled affordance for an eligible creator who still has remaining live-track quota, a disabled affordance with localized feedback for an eligible creator who has reached the quota, a hidden affordance for accepted trip participants and other authenticated non-owner viewers, and a hidden affordance for anonymous viewers with an inline sign-in guidance pattern. Disabled and hidden affordances SHALL NOT expose the existing `attachTrackToHike` or the new `createTrackAndAttachToHike` server actions to the viewer.

#### Scenario: Eligible creator with quota remaining

- **WHEN** a verified or trusted trip creator (or an administrator) views `/trips/[slug]` and has remaining live-track quota
- **THEN** the system renders an enabled `Add track` affordance
- **AND** opening it shows both the attach-existing list and the upload section

#### Scenario: Eligible creator has reached quota

- **WHEN** a verified or trusted trip creator (or an administrator) views `/trips/[slug]` and has no remaining live-track quota
- **THEN** the system renders a disabled `Add track` affordance with a localized quota-reached message
- **AND** clicking the affordance does not open the dialog

#### Scenario: Trip participant or non-owner viewer

- **WHEN** an authenticated viewer who is not the trip creator (for example, an accepted trip participant or any other user) views `/trips/[slug]`
- **THEN** the system does not render the `Add track` affordance
- **AND** neither the attach-existing nor the upload server actions are reachable from this page for that viewer

#### Scenario: Anonymous viewer

- **WHEN** an anonymous viewer requests `/trips/[slug]`
- **THEN** the system does not render the `Add track` affordance
- **AND** any direct call to the underlying server action is rejected with a sign-in error

#### Scenario: Trust gate denies ineligible creator

- **WHEN** an authenticated `NEW` or `RESTRICTED` trip creator (who is otherwise the owner of the trip) opens the trip-side dialog and submits
- **THEN** the system rejects the submission with the existing `track-upload` denial reason
- **AND** no `Track`, `FileAsset`, or `HikesToTracks` row is created

### Requirement: Trip-side Add track dialog reuses the shared GPX upload piece

The system SHALL use the same GPX upload component for the trip-side upload section as for the existing `/admin/tracks` and `/my/tracks` create flows. The shared component SHALL render the GPX dropzone, the file validation messaging, the parse-GPX affordance, and the cached uploaded-file affordance exactly once and SHALL be parameterized only by the consuming context (owner workspace vs trip contribution). The existing dirty-close guard, UploadThing buffer handling, and parse lifecycle SHALL remain identical for both consumers, and no duplication of those behaviors SHALL be introduced.

#### Scenario: Both consumers render the same upload UX

- **WHEN** the owner opens the existing `Add track` dialog on `/my/tracks` and the creator opens the trip-side `Add track` dialog on `/trips/[slug]`
- **THEN** both dialogs render the same GPX dropzone, validation messaging, and parse-GPX affordance
- **AND** the same UploadThing route, file size limit, and `purpose = TRACK_GPX` validation apply to both

#### Scenario: Dirty-close guard is not duplicated

- **WHEN** a viewer with unsaved uploaded GPX files closes either dialog
- **THEN** the dialog asks for confirmation through the existing dirty-close flow
- **AND** unsaved files are handled by the existing `markDiscardedTrackGpxFileAssetsPendingDelete` helper
- **AND** no parallel discard helper or guard state is introduced for the trip-side dialog

### Requirement: Owner can create a track by placing points on a map from the existing track workspace

The system SHALL expose, on both `/admin/tracks` (administrator) and `/my/tracks` (owner), a track creation path that does not require uploading a GPX file. The path SHALL render inside the existing track create/edit modal as an additional tab parallel to the existing GPX-upload section, SHALL let a verified, trusted, or administrator viewer place at least two ordered points on a Leaflet map by clicking, SHALL show the resulting route as an ordered polyline with a running total distance preview derived from the placed points, SHALL let the viewer reorder and remove individual points before saving, and SHALL submit the placed points together with the track's required text fields (title; optional description; optional status defaulting to DRAFT) to the existing track create flow.

#### Scenario: Owner opens the Place on map tab on My tracks

- **WHEN** a verified, trusted, or administrator viewer opens the track create modal from `/my/tracks`
- **THEN** the modal renders a `Place on map` tab alongside the existing `Upload GPX` tab
- **AND** selecting the tab shows an empty Leaflet map and a point list panel
- **AND** no GPX file is required to use the tab

#### Scenario: Viewer clicks on the map to add a point

- **WHEN** the viewer clicks an empty area of the map in the `Place on map` tab
- **THEN** the system appends a new ordered point at the clicked coordinate
- **AND** the point list panel shows the new point with its latitude and longitude and an ordinal index
- **AND** the polyline preview updates to include the new point
- **AND** the running total distance preview updates to reflect the added segment

#### Scenario: Viewer removes a point

- **WHEN** the viewer selects a point in the point list panel and confirms removal
- **THEN** the system removes that point from the ordered list
- **AND** the polyline preview and distance preview update accordingly

#### Scenario: Viewer reorders a point

- **WHEN** the viewer moves a point up or down within the point list panel
- **THEN** the system updates the ordered list
- **AND** the polyline preview and distance preview update to reflect the new order

#### Scenario: Viewer submits fewer than two points

- **WHEN** the viewer attempts to submit the `Place on map` tab with fewer than two placed points
- **THEN** the system rejects the submission with a localized validation message
- **AND** it does not call the create-track server action

#### Scenario: Eligible owner saves a track from a map

- **WHEN** a verified, trusted, or administrator viewer submits the `Place on map` tab with two or more points and valid required text fields
- **THEN** the system creates one new `Track` row owned by the viewer
- **AND** the track appears in the viewer's My tracks list and the admin tracks list
- **AND** the modal closes without showing the discard confirmation

#### Scenario: Ineligible trust cannot save

- **WHEN** a `NEW` or `RESTRICTED` viewer attempts to submit the `Place on map` tab
- **THEN** the system rejects the submission with the existing `track-upload` denial reason
- **AND** no `Track` or `FileAsset` row is created

#### Scenario: Verified viewer has reached the track quota

- **WHEN** a verified viewer (without trusted or administrator status) whose live-track count has reached the verified quota attempts to submit the `Place on map` tab
- **THEN** the system rejects the submission with the existing quota-reached message
- **AND** no `Track` or `FileAsset` row is created

#### Scenario: Slug conflict

- **WHEN** a viewer submits a slug that is already used by another track
- **THEN** the system rejects the submission with a localized slug conflict message
- **AND** no `Track` or `FileAsset` row is created
- **AND** the existing track using that slug is unchanged

### Requirement: Place on map submission produces a regular Track populated through the existing GPX parsing pipeline

The system SHALL create the new `Track` row from a `Place on map` submission through the same storage shape and parsing pipeline used by uploaded GPX tracks. The system SHALL build a GPX byte string server-side from the placed points, SHALL persist that byte string as a new `FileAsset` with `purpose = TRACK_GPX`, `ownerUserId = creator.id`, `visibility = PRIVATE`, and `status = ACTIVE`, SHALL bind the new `FileAsset` to the new `Track` via `Track.fileAssetId`, and SHALL run the same parse pipeline used for uploaded GPX tracks so that `Track.metadata` is populated with the same `TrackGpxMetadata` shape (parse status, parser version, parsed timestamp, source file identity, distance, bounds, point counts, and map-ready geometry). The same `createTrack` validation path that rejects missing or ineligible file assets SHALL treat the synthetic file asset as eligible because it carries the required `TRACK_GPX` purpose, `ACTIVE` status, and correct ownership.

#### Scenario: Synthetic GPX file asset is written

- **WHEN** a viewer successfully submits the `Place on map` tab with N placed points
- **THEN** the server creates exactly one new `FileAsset` with `purpose = TRACK_GPX`, `ownerUserId = creator.id`, `visibility = PRIVATE`, and `status = ACTIVE`
- **AND** the synthetic GPX contains exactly N `<trkpt>` elements in the placed order
- **AND** the synthetic GPX is uploaded via the existing `UTApi.uploadFiles` server-side helper so its storage location matches uploaded GPX files

#### Scenario: Track metadata is populated by the existing pipeline

- **WHEN** the synthetic GPX file asset has been written and bound to the new `Track`
- **THEN** the server runs the same parse pipeline used for uploaded GPX tracks against the synthetic GPX bytes
- **AND** the resulting `Track.metadata` carries the standard `TrackGpxMetadata` shape including successful parse status, summary distance equal to the sum of Haversine distances between consecutive placed points, bounds derived from the placed points, simplified map-ready geometry, and a recorded source-file reference pointing at the new synthetic `FileAsset`

#### Scenario: No schema or enum migration is required

- **WHEN** the slice is implemented
- **THEN** the `Track.fileAssetId` column remains required and unique
- **AND** the `FileAssetPurpose` enum is unchanged
- **AND** the `Track.metadata` JSON shape is unchanged
- **AND** no Prisma migration is required beyond what GPX uploads already use

#### Scenario: Manual track renders like a GPX track downstream

- **WHEN** a manual track has populated `Track.metadata`
- **THEN** the public trip linked-track cards, public track listing, public track detail page, admin track list, admin track edit modal, and combined trip map all render the manual track through the same `TrackMapViewModel` consumers used by GPX tracks
- **AND** no manual-track-specific rendering branch is added to those consumers

### Requirement: Manual tracks do not expose a public GPX download

The system SHALL mark every synthetic GPX file asset backing a manual track with `FileAsset.visibility = PRIVATE`. As a result, the existing public track detail page download affordance SHALL NOT render a download link for a manual track because the existing visibility rule only shows the link for `PUBLIC` or `UNLISTED` file assets.

#### Scenario: Public track detail hides the download link for a manual track

- **WHEN** a visitor opens `/tracks/[slug]` for a published manual track
- **THEN** the page renders the track title, description when present, parsed summary, and interactive map from the stored geometry
- **AND** it does not render a GPX download link
- **AND** it does not expose a GPX provider URL or raw GPX bytes
- **AND** it indicates that the GPX download is unavailable for this track

#### Scenario: Owner can still manage the manual track from My tracks

- **WHEN** the track owner opens `/my/tracks` and selects a manual track they own
- **THEN** the edit modal opens with the existing owner-scoped actions available for that track
- **AND** the existing `Parse` action against the synthetic GPX file succeeds because the file is active and of the required `TRACK_GPX` purpose

### Requirement: Place on map editor exposes a reusable shell for future track editing slices

The system SHALL structure the new `Place on map` flow so its map editor, ordered point list, distance preview, and form-fields slot are implemented inside a single reusable editor component. The system SHALL keep the existing track modal dirty-close guard pattern intact for the new tab and SHALL NOT introduce a parallel dirty-close guard. The shell SHALL be designed so a future slice that edits an existing track to remove bad points or segments can reuse it without duplicating the map, point list, or guard plumbing.

#### Scenario: Editor shell is self-contained

- **WHEN** a future slice reuses the editor shell component on a different surface (for example, editing an existing track)
- **THEN** the shell exposes the same map, point-list editor, distance preview, and form-fields slot
- **AND** the consuming surface supplies only the points, the form values, and the save callback
- **AND** the map and point-list behavior do not need to be reimplemented

#### Scenario: Dirty-close guard is shared with the existing modal

- **WHEN** a viewer changes a field or places a point in the `Place on map` tab and then attempts to close the modal without saving
- **THEN** the system keeps the modal open
- **AND** it asks the viewer to confirm discarding the unsaved changes before closing
- **AND** the existing track-modal discard helper handles any uploaded files (none in this slice, but the helper remains available without duplication)
- **AND** no second dirty-close guard or parallel discard helper is introduced

### Requirement: Place on map tab lets the viewer move and remove individual points on the map

The system SHALL let a viewer move an already-placed point to a new coordinate by dragging it on the map, and SHALL let a viewer remove a placed point by clicking it to select it and then pressing `Delete` or `Backspace`. The system SHALL render every placed point as a draggable map marker (round dot, teal by default) using `react-leaflet`'s built-in `Marker` drag. On `dragend`, the system SHALL update the point's `lat` and `lng` to the new coordinate and SHALL leave the point's index in the `points` array unchanged (drag is a position correction, not a reorder). The system SHALL select a point when the viewer clicks it; only one point is selected at a time, and the selected point renders in a contrasting color (orange) and slightly larger size. The system SHALL remove the selected point and clear the selection when the viewer presses `Delete` or `Backspace` while the event target is not an `<input>`, `<textarea>`, or `[contenteditable]`. The system SHALL stop event propagation in the marker click handler so the existing `ClickToAdd` does not also fire (and shall not add a duplicate point at the same coordinate).

#### Scenario: Dragging a point updates its coordinate but not its order

- **WHEN** a viewer presses a placed point on the map, drags it to a new coordinate, and releases
- **THEN** the system updates the point's `lat` and `lng` to the new coordinate
- **AND** the point's index in the `points` array is unchanged
- **AND** the dashed polyline through all points redraws through the new coordinate
- **AND** the side-list row for that point still shows the same numeric index

#### Scenario: Clicking a point selects it and changes its visual

- **WHEN** a viewer clicks a placed point on the map
- **THEN** the system marks the point as selected (visual: orange color, slightly larger size, `aria-label` of the form "Selected point N. Press Delete to remove.")
- **AND** any previously selected point is deselected
- **AND** no duplicate point is added at the same coordinate (the `ClickToAdd` handler does not fire)

#### Scenario: Delete removes the selected point

- **WHEN** a viewer has a point selected and presses `Delete`
- **THEN** the system removes the point from the `points` array
- **AND** the system clears the selection
- **AND** the dashed polyline redraws through the remaining points
- **AND** the side list renumbers the remaining rows

#### Scenario: Backspace removes the selected point

- **WHEN** a viewer has a point selected and presses `Backspace`
- **THEN** the system removes the point and clears the selection (same behavior as `Delete`)

#### Scenario: Typing in any form input does not delete a selected point

- **WHEN** a viewer has a point selected and types any character (including the letters `d`, `e`, `l`, `t`) into a form input on the dialog (title, slug, description, activity type, recording start, recording timezone, duration, status)
- **THEN** the system does not delete the selected point
- **AND** the selection persists until the viewer explicitly clicks empty map or another point, or presses `Delete`/`Backspace` while focus is outside a form input

#### Scenario: Clicking empty map clears the selection and adds a new point

- **WHEN** a viewer has a point selected and clicks an empty area of the map (not on a placed point)
- **THEN** the system clears the selection
- **AND** the system appends a new point at the clicked coordinate (existing `ClickToAdd` behavior, unchanged)

#### Scenario: Side-list remove and reorder still work

- **WHEN** a viewer uses the existing side-list `Trash2` button or the up/down reorder buttons
- **THEN** the system removes or reorders the point (existing behavior, unchanged)
- **AND** if a removed point was the selected point, the system clears the selection

### Requirement: Marker render switches from `CircleMarker` to `Marker` with a `divIcon`

The system SHALL render every placed point on the `Place on map` editor map as a `react-leaflet` `<Marker>` (not `<CircleMarker>`) with a `L.divIcon` round-dot icon that visually matches the previous `CircleMarker` (same approximate size, same teal `#0f766e` color for the unselected state, orange `#ea580c` and slightly larger for the selected state). The system SHALL mirror the in-repo `createEndpointIcon` pattern from `components/track-pages/track-map-leaflet.tsx:20-31` for the `divIcon` HTML so the editor and the public track map share the same visual building block.

#### Scenario: Unselected and selected markers are visually distinct

- **WHEN** a viewer looks at the editor map with no point selected
- **THEN** every placed point renders as a teal round dot of the default size
- **WHEN** a viewer clicks a point
- **THEN** that point renders as an orange round dot, visibly larger than the unselected dots, and the other points stay teal
- **WHEN** the viewer clicks another point or empty map
- **THEN** the highlight moves or clears, and no point stays in the selected color after the click resolves

### Requirement: No schema, server-action, or display-surface change in this slice

The system SHALL NOT add new schema columns, new enums, or migrate existing data. The system SHALL NOT change the signature of `CreateManualTrackInput`, `createManualTrack`, `createTrack`, or `parseTrackGpx`. The system SHALL NOT change the public track map, public track list, public track detail, admin track list, or hike linked-track card render path. The new affordances are scoped to the editor map widget inside `TrackFormDialog` and are session-local mutations of the existing `points` state that already participates in the dirty-close guard and the existing `placedPoints` submit payload.

#### Scenario: Editor affordances leave public and admin surfaces unchanged

- **WHEN** a viewer drags or click-selects-and-deletes points in the `Place on map` editor
- **THEN** no `prisma migrate` step is required for the new affordances
- **AND** the signature of `createManualTrack`, `createTrack`, and `parseTrackGpx` is unchanged
- **AND** the public track detail page, public track list card, admin track list row, and hike linked-track card render the manual track through the same path they used before
- **AND** the dirty-close guard still fires when a placed point is dragged, removed via keyboard, or removed via the side-list `Trash2` button

### Requirement: Place on map does not introduce a public entry-point in this slice

The system SHALL expose the `Place on map` creation path only inside the existing track workspace surfaces (`/admin/tracks` and `/my/tracks`) and SHALL NOT add a public-facing `Add track` entry-point on `/tracks`, on `/trips/[slug]`, or anywhere else outside the owner/admin workspace. Any future public entry-point (for example, an `Add track` affordance on `/trips/[slug]` for verified/trusted creators that places points and attaches the new track to the current trip in one submission) is a separate slice.

#### Scenario: Public trip detail does not render a Place on map control

- **WHEN** a visitor (including the trip creator) opens `/trips/[slug]`
- **THEN** the page does not render a `Place on map` control
- **AND** the existing `Add track` affordance from feature-110 (attach existing or upload GPX) remains the only trip-side track-creation affordance
- **AND** no new server action for placing points on the trip detail page is exposed

### Requirement: Track records may store optional manual time metadata

The system SHALL let a `Track` row additionally store an optional `recordingStartAt` (DateTime?), an optional `recordingDurationSeconds` (Int? stored as whole seconds), and a `timeSource` enum value drawn from `{ GPX, MANUAL, NONE }`. The system SHALL set `timeSource = GPX` for any track whose file asset was created by an uploaded GPX — including the initial upload and any future re-parse through the existing `parseTrackGpx` pipeline. The system SHALL set `timeSource = MANUAL` when the row was created from the `Place on map` tab and the creator supplied at least one of `recordingStartAt` or `recordingDurationSeconds`. The system SHALL set `timeSource = NONE` when the row was created from the `Place on map` tab and the creator supplied neither.

#### Scenario: GPX-backed track gets timeSource GPX on parse

- **WHEN** an administrator parses or re-parses a track whose `Track.fileAssetId` was created through the `Upload GPX` tab
- **THEN** the system stores `timeSource = GPX` on the track row alongside the existing parsed metadata
- **AND** the resulting public and admin summary surfaces identify the row as `GPX`-sourced

#### Scenario: GPX-backed track with no timestamps still gets timeSource GPX

- **WHEN** a GPX-backed track has coordinates but no `<time>` elements
- **THEN** `timeSource` is still `GPX`
- **AND** the existing recording-time "unavailable" fallback remains in place for the start/finish display

#### Scenario: Manual track with start and duration gets timeSource MANUAL

- **WHEN** a verified, trusted, or administrator viewer submits the `Place on map` tab with both `recordingStartAt` and `recordingDurationSeconds` filled
- **THEN** the system stores both values on the new track row
- **AND** it sets `timeSource = MANUAL`
- **AND** the resulting summary surfaces identify the row as `MANUAL`-sourced

#### Scenario: Manual track with only recording start gets timeSource MANUAL

- **WHEN** a viewer submits the `Place on map` tab with `recordingStartAt` filled and `recordingDurationSeconds` empty
- **THEN** the system stores the start value
- **AND** it stores null for `recordingDurationSeconds`
- **AND** it sets `timeSource = MANUAL`

#### Scenario: Manual track with neither start nor duration gets timeSource NONE

- **WHEN** a viewer submits the `Place on map` tab with both fields empty
- **THEN** the system stores null for both columns
- **AND** it sets `timeSource = NONE`
- **AND** the resulting summary surfaces identify the row as `NONE`-sourced

#### Scenario: Existing activityTypeId and recordingTimezone columns remain independent

- **WHEN** a viewer fills activity type only on the `Place on map` tab
- **THEN** the system stores the activity type and leaves `recordingStartAt` and `recordingDurationSeconds` null
- **AND** it sets `timeSource = NONE` because no timeline source was supplied

### Requirement: Place on map tab accepts four optional metadata fields

The system SHALL let the viewer fill four optional metadata fields on the `Place on map` tab inside `TrackFormDialog`: an activity-type select, a recording-start datetime input paired with an IANA recording-timezone select, a recording-duration input with a default `HH:MM` precision and an explicit "include seconds" toggle that switches the input to `HH:MM:SS` precision, and a read-only display of the derived `timeSource`. The system SHALL reuse the existing `getActiveTrackActivityTypes` helper for the activity-type select, the existing `lib/track-recording-timezone` helpers for the timezone select, and the existing `formatTrackDuration` helper for any display formatting. The system SHALL store `recordingDurationSeconds` as a whole-second `Int` regardless of the visible precision. The four fields SHALL render inside the existing `TrackEditor` `renderFormFields` slot, alongside the existing title/slug/description/status fields, on both `/admin/tracks` and `/my/tracks`.

#### Scenario: Activity-type select lists only active types with an Unclassified option

- **WHEN** a viewer opens the activity-type select on the `Place on map` tab
- **THEN** the dropdown shows every `TrackActivityType` row with `isActive = true`
- **AND** it shows an explicit "Unclassified" option at the top of the list
- **AND** selecting a type stores its `id` on `Track.activityTypeId`
- **AND** selecting "Unclassified" stores `null` on `Track.activityTypeId`
- **AND** the localized label uses the existing `nameEn` / `nameRu` resolution from feature-101

#### Scenario: Recording-start input accepts a datetime and IANA timezone

- **WHEN** a viewer enters a wall-clock datetime and an IANA timezone in the recording-start fields
- **THEN** the system converts the wall-clock value to a UTC instant using the selected timezone
- **AND** it stores the UTC instant on `Track.recordingStartAt`
- **AND** it stores the validated timezone on the existing `Track.recordingTimezone` column through `normalizeTrackRecordingTimezone`

#### Scenario: Recording-start with unsupported timezone is rejected

- **WHEN** a viewer submits a recording-start pair with a timezone the `normalizeTrackRecordingTimezone` helper rejects
- **THEN** the system rejects the submission with a localized validation message
- **AND** no `Track` or `FileAsset` row is created

#### Scenario: Duration default precision is HH:MM

- **WHEN** the viewer opens the duration input for the first time on a fresh `Place on map` tab
- **THEN** the input renders two numeric fields (hours and minutes) and stores `recordingDurationSeconds` as `(hours * 3600) + (minutes * 60)` on submit

#### Scenario: Duration with "include seconds" toggled on becomes HH:MM:SS

- **WHEN** the viewer toggles the "include seconds" switch on
- **THEN** the input renders three numeric fields (hours, minutes, seconds)
- **AND** on submit the system stores `recordingDurationSeconds` as `(hours * 3600) + (minutes * 60) + seconds`

#### Scenario: Duration left empty stores null

- **WHEN** the viewer leaves the duration fields empty
- **THEN** the system stores `recordingDurationSeconds = null`
- **AND** the `timeSource` display shows `NONE` until the viewer also supplies a recording start

#### Scenario: timeSource is shown read-only on the tab

- **WHEN** the viewer changes any of activity type, recording start, recording timezone, or duration
- **THEN** the displayed `timeSource` updates to `NONE`, `MANUAL`, or `GPX` accordingly
- **AND** the display is a read-only badge (no separate selector)

#### Scenario: Existing Upload GPX tab is not extended in this slice

- **WHEN** a viewer opens the existing `Upload GPX` tab on `TrackFormDialog`
- **THEN** the four new fields are not rendered there
- **AND** the existing GPX upload form keeps its current shape

### Requirement: Display surfaces are deferred to feature-113

The system SHALL NOT render `timeSource`, `recordingStartAt`, or `recordingDurationSeconds` on the public track detail page, public track list card, admin track list row, or hike linked-track card in this slice (feature-112). The system SHALL continue to render the pre-feature-112 output for these fields (the existing recording-time-unavailable fallback and any pre-existing summary lines) on those four surfaces. The display requirements for `timeSource` (as a localized badge) and the optional `recordingStartAt` / `recordingDurationSeconds` lines on the four surfaces are owned by the feature-113 (`feature-113-outdoor-track-time-source-display`) OpenSpec change and SHALL be added there.

#### Scenario: No display change on the four surfaces in feature-112

- **WHEN** a viewer opens the public track detail page, public track list card, admin track list row, or hike linked-track card after feature-112 ships
- **THEN** the rendered output for `timeSource`, `recordingStartAt`, and `recordingDurationSeconds` is identical to the pre-feature-112 output (these fields are persisted on `Track` but not yet displayed)
- **AND** the feature-113 OpenSpec change owns the display requirements for these fields on these four surfaces

### Requirement: Existing tracks are backfilled to timeSource GPX on migration

The system SHALL set `timeSource = GPX` for every `Track` row that exists at the time the schema migration is applied. The system SHALL leave `recordingStartAt` and `recordingDurationSeconds` null for those rows. The system SHALL continue to set `timeSource = GPX` on every subsequent parse or re-parse of any GPX-backed track.

#### Scenario: Pre-migration tracks become timeSource GPX after backfill

- **WHEN** the schema migration runs
- **THEN** every pre-existing `Track` row has `timeSource = GPX`
- **AND** `recordingStartAt` and `recordingDurationSeconds` remain null unless the row already had non-null values before the migration

#### Scenario: A re-parse keeps timeSource GPX

- **WHEN** an administrator re-parses an existing GPX-backed track after the migration
- **THEN** the system writes `timeSource = GPX` again
- **AND** the row's existing parsed metadata is replaced with the new parse result

### Requirement: Place on map submission persists the new fields through the existing create flow

The system SHALL persist the four optional fields through the existing `createManualTrack` server action without introducing a second server action. The system SHALL validate the input through the existing `getTrackData` / `ensureSlugAvailable` helpers, SHALL persist the four fields alongside the synthetic GPX file asset and the new `Track` row inside the same `prisma.$transaction` that already creates those rows, and SHALL derive `timeSource` server-side as specified in the previous requirements.

#### Scenario: Eligible viewer saves a manual track with all four fields

- **WHEN** a verified, trusted, or administrator viewer submits the `Place on map` tab with at least two placed points, a unique slug, and a non-null value in any of the four new fields
- **THEN** the system creates the new `Track` row with all four fields stored on the row
- **AND** the new row's `timeSource` reflects the supplied combination

#### Scenario: Quota, trust, slug, and validation failures stay distinct

- **WHEN** the new server-action input fails any existing `TRUST | QUOTA | SLUG | VALIDATION | INTERNAL` check
- **THEN** the system surfaces the same `code` vocabulary feature-111 established
- **AND** no `Track` or `FileAsset` row is created
- **AND** the rejection mapping for the new fields uses `VALIDATION` for malformed inputs (unparsable datetime, out-of-range duration, unsupported timezone) and inherits the other codes from the existing gates

### Requirement: Track surfaces render timeSource badge

The system SHALL render a localized `timeSource` badge on the public track detail page, public track list card, `/admin/tracks` row, and published-trip linked-track card whenever a track has a non-null `Track.timeSource`. The badge SHALL render the localized label for `GPX`, `MANUAL`, or `NONE` from the `TrackTimeSource` enum and SHALL appear on the same surface as the existing recording-time summaries.

#### Scenario: Public track detail renders GPX timeSource badge

- **WHEN** a visitor opens `/tracks/[slug]` for a published track whose `Track.timeSource` is `GPX`
- **THEN** the page renders a `timeSource` badge labeled with the localized `GPX` label
- **AND** the page header shows the parsed recording start and finish as the source of truth for that track
- **AND** the lower GPX summary keeps duration, recording timezone, and timezone evidence and does not repeat the start or finish

#### Scenario: Public track detail renders MANUAL timeSource badge with both optional lines

- **WHEN** a visitor opens `/tracks/[slug]` for a published track whose `Track.timeSource` is `MANUAL`, `Track.recordingStartAt` is non-null, and `Track.recordingDurationSeconds` is non-null
- **THEN** the page renders a `timeSource` badge labeled with the localized `MANUAL` label
- **AND** the page header renders a recording line whose start value is `formatTrackRecordingDateTime(recordingStartAt, recordingTimezone)` and whose duration value is `formatTrackDuration(recordingDurationSeconds)`
- **AND** the page does not render a separate `Recording details` block

#### Scenario: Manual duration uses the shared human-readable format

- **WHEN** a visitor opens `/tracks/[slug]` for a `MANUAL` track with a recording duration
- **THEN** the header renders the duration in the same human-readable form used by the GPX summary and the full track tables
- **AND** the page does not apply its own rounding or unit rules

#### Scenario: Public track detail renders MANUAL timeSource badge with start only

- **WHEN** a visitor opens `/tracks/[slug]` for a published track whose `Track.timeSource` is `MANUAL`, `Track.recordingStartAt` is non-null, and `Track.recordingDurationSeconds` is null
- **THEN** the page renders the `timeSource` badge
- **AND** the header shows the recording start and an explicit unknown for the duration
- **AND** the page does not derive a finish

#### Scenario: Public track detail renders MANUAL timeSource badge with duration only

- **WHEN** a visitor opens `/tracks/[slug]` for a published track whose `Track.timeSource` is `MANUAL`, `Track.recordingStartAt` is null, and `Track.recordingDurationSeconds` is non-null
- **THEN** the page renders the `timeSource` badge
- **AND** the header shows an explicit unknown for the start and shows the recording duration
- **AND** the page does not derive a finish

#### Scenario: Public track detail renders NONE timeSource badge with no extra lines

- **WHEN** a visitor opens `/tracks/[slug]` for a published track whose `Track.timeSource` is `NONE`
- **THEN** the page renders a `timeSource` badge labeled with the localized `NONE` label
- **AND** the header states that no recording time is recorded
- **AND** no recording start or duration value is shown

#### Scenario: Public track detail without parsed times states the recording time is unknown

- **WHEN** a visitor opens `/tracks/[slug]` for a published track whose parsed summary has no usable recording time
- **THEN** the header states that the recording time is unknown or not recorded
- **AND** the page does not fail because the recording time is missing

#### Scenario: Public track list card renders the same badge and conditional lines

- **WHEN** a visitor opens `/tracks` and a listed published track has any `Track.timeSource`
- **THEN** the card for that track renders the `timeSource` badge
- **AND** the card renders the `Start` line only when `timeSource` is `MANUAL` and `recordingStartAt` is non-null
- **AND** the card renders the `Duration` line only when `timeSource` is `MANUAL` and `recordingDurationSeconds` is non-null

#### Scenario: Admin track list row renders the same badge and conditional lines

- **WHEN** an authenticated administrator opens `/admin/tracks`
- **THEN** every track row renders the `timeSource` badge whenever `Track.timeSource` is non-null
- **AND** the row renders the `Recording start` line only when `timeSource` is `MANUAL` and `recordingStartAt` is non-null
- **AND** the row renders the `Recording duration` line only when `timeSource` is `MANUAL` and `recordingDurationSeconds` is non-null

#### Scenario: Trip linked-track card renders the same badge and conditional lines

- **WHEN** a visitor opens `/trips/[slug]` and a linked track has any `Track.timeSource`
- **THEN** the linked-track card for that track renders the `timeSource` badge alongside the existing recording-time summaries
- **AND** the card renders the `Start` line only when `timeSource` is `MANUAL` and `recordingStartAt` is non-null
- **AND** the card renders the `Duration` line only when `timeSource` is `MANUAL` and `recordingDurationSeconds` is non-null

#### Scenario: Track surfaces do not duplicate GPX times through the MANUAL lines

- **WHEN** any of the four surfaces renders a track whose `Track.timeSource` is `GPX`
- **THEN** the surface does not render the `Recording start` line or the `Recording duration` line for that track
- **AND** the existing parsed time remains the single source of truth for that track's GPX-derived recording times

### Requirement: Track read projections expose timeSource and optional MANUAL metadata

The system SHALL include `recordingStartAt`, `recordingDurationSeconds`, and `timeSource` in the read-side projections returned to the public track detail page, the public track list, the admin track list, and the public trip linked-track card surfaces. The projections SHALL continue to expose `recordingTimezone` so the existing `formatTrackRecordingDateTime` formatter can render the localized wall-clock value for a MANUAL `Recording start` line without an additional query.

#### Scenario: Public track detail projection includes the new fields

- **WHEN** the public track detail data layer selects a published track for `/tracks/[slug]`
- **THEN** the resulting projection contains `recordingStartAt: Date | null`, `recordingDurationSeconds: number | null`, and `timeSource: TrackTimeSource | null` alongside the existing `recordingTimezone`

#### Scenario: Public track list projection includes the new fields

- **WHEN** the public track list data layer selects published tracks for `/tracks`
- **THEN** each row projection contains `recordingStartAt`, `recordingDurationSeconds`, and `timeSource` alongside the existing `recordingTimezone`

#### Scenario: Admin track list projection includes the new fields

- **WHEN** the admin track list data layer selects tracks for `/admin/tracks`
- **THEN** each row projection contains `recordingStartAt`, `recordingDurationSeconds`, and `timeSource` alongside the existing `recordingTimezone`

#### Scenario: Trip linked-track card projection includes the new fields

- **WHEN** the public trip linked-track card data layer selects linked tracks for `/trips/[slug]`
- **THEN** each linked-track projection contains `recordingStartAt`, `recordingDurationSeconds`, and `timeSource` alongside the existing `recordingTimezone`

### Requirement: GPX tracks keep parsed times as the source of truth and mirror them into the new columns

The system SHALL persist `Track.recordingStartAt` and `Track.recordingDurationSeconds` for a track whose `Track.timeSource` is `GPX` whenever the parsed GPX has a usable `summary.time`. The system SHALL set `Track.recordingStartAt` to the absolute instant of `metadata.summary.time.start` and `Track.recordingDurationSeconds` to the integer `metadata.summary.time.durationSeconds` as part of the same `parseTrackGpx` write that already stores `Track.metadata`. When the parsed GPX has no usable `summary.time` (no `<time>` elements), the system SHALL set both columns to `null`. The system SHALL continue to populate `Track.metadata.summary.time` through the existing `parseTrackGpx` pipeline as the authoritative GPX source; the column values are a column-level mirror of that summary so the public and admin surfaces can read a single field.

`parseTrackGpx` SHALL preserve the existing `Track.timeSource` value on every write. The only transition handled by `parseTrackGpx` is `null → "GPX"` (so a fresh row that has never been classified becomes GPX-sourced on first parse); a row whose `Track.timeSource` is already `"MANUAL"` or `"NONE"` keeps that classification through every subsequent (re-)parse, and a misclassified legacy row does not get auto-corrected by `parseTrackGpx`. The only path that reclassifies a row from `"GPX"` to `"MANUAL"` is the explicit owner-driven `markTrackAsManual` server action.

#### Scenario: GPX upload populates the new columns from the parsed summary

- **WHEN** an administrator uploads or re-parses a GPX-backed track whose parsed `metadata.summary.time` is non-null with `start` and `durationSeconds`
- **THEN** the resulting `Track.recordingStartAt` is the absolute instant of `metadata.summary.time.start`
- **AND** `Track.recordingDurationSeconds` equals `metadata.summary.time.durationSeconds`
- **AND** `Track.metadata.summary.time` continues to carry the parsed start, finish, duration, and timezone evidence for that track

#### Scenario: GPX track with no usable parse times leaves the new columns null

- **WHEN** a track has `Track.timeSource = GPX` and the parsed `metadata.summary.time` was `null` (no `<time>` elements)
- **THEN** `Track.recordingStartAt` and `Track.recordingDurationSeconds` are `null`
- **AND** `Track.timeSource` remains `GPX`
- **AND** the public track detail page, public track list card, admin track list row, and trip linked-track card show the existing recording-time "unavailable" fallback for that track
- **AND** they do not render the `Recording start` or `Recording duration` lines for that track

#### Scenario: Re-parse of a MANUAL track keeps timeSource = MANUAL

- **WHEN** an owner or administrator triggers a `parseTrackGpx` re-parse for a track whose `Track.timeSource` is `MANUAL` (for example a legacy `Place on map` track whose synthetic GPX was re-parsed after this slice)
- **THEN** `Track.recordingStartAt` and `Track.recordingDurationSeconds` are overwritten with the freshly parsed values
- **AND** `Track.timeSource` remains `MANUAL`
- **AND** the next read of the four display surfaces keeps the `Source: Manual` badge

#### Scenario: First parse of a never-classified row sets timeSource = GPX

- **WHEN** `parseTrackGpx` runs for a row whose `Track.timeSource` is `null` (a fresh row that has never been classified)
- **THEN** the write sets `Track.timeSource` to `"GPX"` in the same update that stores `Track.metadata`

### Requirement: Owner or admin can edit recordingStartAt and recordingDurationSeconds on a MANUAL track

The system SHALL accept updates to `Track.recordingStartAt`, `Track.recordingDurationSeconds`, and the existing `Track.recordingTimezone` for a track whose `Track.timeSource === "MANUAL"` through a dedicated server action that enforces the same ownership and trust gate the other track mutations already enforce. The system SHALL require a non-empty IANA `recordingTimezone` whenever `recordingStartAt` is supplied and SHALL convert the supplied wall-clock value to a UTC instant through the existing `parseManualTrackStartAt` helper before persisting. The system SHALL accept `recordingDurationSeconds` as a non-negative whole number of seconds and SHALL reject any negative or non-integer value. The system SHALL keep `Track.timeSource` unchanged by this action; the row remains `MANUAL` after the edit. After the write, the system SHALL revalidate the track detail path and the trip detail path for every `HikesToTracks` association, matching the existing `updateTrackRecordingTimezone` action.

#### Scenario: MANUAL edit with both fields writes the columns

- **WHEN** an authenticated owner or administrator submits a valid `recordingStartAt` wall-clock + IANA timezone pair and a valid `recordingDurationSeconds` value for a `MANUAL` track they own through the edit dialog
- **THEN** the system stores the converted `recordingStartAt` UTC instant on the row
- **AND** it stores `recordingDurationSeconds` on the row
- **AND** the row's `timeSource` remains `MANUAL`
- **AND** subsequent reads of the row from the four display surfaces show the new start and duration

#### Scenario: MANUAL edit with start only clears duration

- **WHEN** the owner submits `recordingStartAt` and a timezone, and leaves `recordingDurationSeconds` empty, for a `MANUAL` track they own
- **THEN** the system stores the new `recordingStartAt`
- **AND** it stores `null` for `recordingDurationSeconds`
- **AND** the row's `timeSource` remains `MANUAL`

#### Scenario: MANUAL edit with duration only clears start

- **WHEN** the owner submits `recordingDurationSeconds` and leaves `recordingStartAt` empty, for a `MANUAL` track they own
- **THEN** the system stores the new `recordingDurationSeconds`
- **AND** it stores `null` for `recordingStartAt`
- **AND** the row's `timeSource` remains `MANUAL`

#### Scenario: MANUAL edit rejects unsupported timezone

- **WHEN** the owner submits a `recordingStartAt` wall-clock with a timezone the existing `parseManualTrackStartAt` / `normalizeTrackRecordingTimezone` helpers reject
- **THEN** the system rejects the submission with a localized validation error
- **AND** the row's `recordingStartAt`, `recordingDurationSeconds`, and `recordingTimezone` are unchanged

#### Scenario: MANUAL edit rejects negative or non-integer duration

- **WHEN** the owner submits a `recordingDurationSeconds` value that is negative, non-integer, or otherwise out of the accepted range
- **THEN** the system rejects the submission with a localized validation error
- **AND** no write to the row occurs

#### Scenario: Edit denied for a track the caller does not own

- **WHEN** an authenticated caller who is not the owner of a `MANUAL` track and is not an administrator attempts to call the new server action
- **THEN** the system rejects the request
- **AND** the row is unchanged

#### Scenario: Edit denied for a GPX or NONE track

- **WHEN** an owner or administrator attempts to call the new server action for a track whose `Track.timeSource` is `GPX` or `NONE`
- **THEN** the system rejects the request
- **AND** the row is unchanged
- **AND** the caller is expected to use the existing parse / create / replace-GPX paths for those rows

### Requirement: Track edit dialog reflects and accepts the saved MANUAL or GPX recording metadata

The system SHALL pre-fill the track edit dialog's `Recording start`, `Recording timezone`, and `Recording duration` inputs from the saved `Track` row when an owner or administrator opens the dialog. For a row whose `Track.timeSource === "MANUAL"`, the four inputs SHALL be editable and the submit handler SHALL dispatch the `updateTrackRecordingMetadata` server action so the values the owner types persist. For a row whose `Track.timeSource === "GPX"`, the recording start and the recording duration SHALL render read-only with a localized "from file" hint, while the `Recording timezone` input SHALL stay editable: a GPX file names a UTC offset rather than a zone, so the timezone is the one recording field the owner owns. For that row the submit handler SHALL NOT call `updateTrackRecordingMetadata` and SHALL call `updateTrackRecordingTimezone` with the timezone the owner typed. The system SHALL pre-fill from the saved values for any row regardless of `timeSource` so re-opening a previously edited `MANUAL` row shows the values the owner typed the last time.

#### Scenario: Edit dialog loads saved MANUAL values

- **WHEN** an owner or administrator opens the track edit dialog for a `MANUAL` track that already has `recordingStartAt`, `recordingTimezone`, and `recordingDurationSeconds` set
- **THEN** the `Recording start` input shows the saved wall-clock value in the saved timezone
- **AND** the `Recording timezone` input shows the saved timezone
- **AND** the `Recording duration` inputs show the saved hours, minutes, and (when applicable) seconds
- **AND** the four inputs are editable

#### Scenario: Edit dialog loads saved GPX values as read-only

- **WHEN** an owner or administrator opens the track edit dialog for a `GPX` track that already has `recordingStartAt`, `recordingTimezone`, and `recordingDurationSeconds` set from a previous parse
- **THEN** the recording start and the recording duration inputs show the parsed values read-only with a localized "from file" hint
- **AND** the `Recording timezone` input shows the saved timezone and stays editable
- **AND** submitting the dialog does not call the `updateTrackRecordingMetadata` action

#### Scenario: Submitting a MANUAL edit persists the typed values

- **WHEN** an owner or administrator types new values into the four editable inputs on a `MANUAL` track and submits the dialog
- **THEN** the system calls the existing `updateTrack` action for the base fields
- **AND** it calls the `updateTrackRecordingMetadata` action for the four recording-metadata fields
- **AND** re-opening the dialog on the same row shows the newly typed values

#### Scenario: Submitting a GPX edit persists the typed timezone

- **WHEN** an owner or administrator types a different recording timezone into a `GPX` track's edit dialog and submits the dialog
- **THEN** the system calls the `updateTrackRecordingTimezone` action with that timezone
- **AND** the recording start and the recording duration stay unchanged
- **AND** the surfaces show the recording time in the newly saved timezone

#### Scenario: Re-opening a MANUAL track after save no longer resets the fields

- **WHEN** an owner or administrator closes the edit dialog after a successful `MANUAL` save and re-opens it on the same row
- **THEN** the four inputs show the values that were just saved
- **AND** none of the four fields appear empty or zeroed

#### Scenario: GPX row with no usable parse times shows the unavailable fallback

- **WHEN** an owner or administrator opens the track edit dialog for a `GPX` track whose `recordingStartAt` and `recordingDurationSeconds` are both `null` because the parsed GPX had no `<time>` elements
- **THEN** the recording start and the recording duration are read-only
- **AND** the `Recording start` and `Recording duration` rows show the existing recording-time "unavailable" fallback instead of empty inputs

### Requirement: Owner or admin can reclassify a misclassified GPX track to MANUAL

The system SHALL expose a dedicated `markTrackAsManual` server action that an owner or administrator can call for a track whose `Track.timeSource` is currently `"GPX"`. The action SHALL set `Track.timeSource` to `"MANUAL"` and SHALL revalidate the track detail path and the trip detail path for every `HikesToTracks` association, matching the existing `updateTrackRecordingMetadata` revalidation. The action SHALL reject the call with a localized error when the row is already `MANUAL` and SHALL return `NOT_FOUND` for a row the caller does not own. The action SHALL be the only path that transitions a row from `GPX` to `MANUAL`; `parseTrackGpx` never does this automatically. The action SHALL accept the call regardless of whether `recordingStartAt`, `recordingDurationSeconds`, or `recordingTimezone` is populated — the absence of any timed timeline is itself evidence that the row was misclassified as `GPX`, and the owner can supply the missing columns through the edit form after the reclassification.

#### Scenario: Reclassify a legacy misclassified GPX track with metadata to MANUAL

- **WHEN** an owner or administrator calls `markTrackAsManual` for a track whose `Track.timeSource` is `"GPX"` and whose `recordingStartAt` is non-null
- **THEN** the system sets `Track.timeSource` to `"MANUAL"`
- **AND** the row's `recordingStartAt`, `recordingDurationSeconds`, and `recordingTimezone` columns are unchanged
- **AND** the next read of the four display surfaces shows the `Source: Manual` badge
- **AND** the `Recording start` and `Recording duration` lines render for that track

#### Scenario: Reclassify a no-timeline GPX track to MANUAL

- **WHEN** an owner or administrator calls `markTrackAsManual` for a track whose `Track.timeSource` is `"GPX"` and whose `recordingStartAt`, `recordingDurationSeconds`, and `recordingTimezone` are all `null` or empty (the "no timed timeline" case the system already surfaces through the `No timed timeline` badge)
- **THEN** the system sets `Track.timeSource` to `"MANUAL"`
- **AND** the row's `recordingStartAt`, `recordingDurationSeconds`, and `recordingTimezone` remain `null`
- **AND** the next read of the four display surfaces shows the `Source: Manual` badge and the recording-metadata inputs become editable
- **AND** the owner is expected to supply `recordingStartAt` / `recordingTimezone` / `recordingDurationSeconds` through the edit form afterwards

#### Scenario: Reclassify is a no-op when the track is already MANUAL

- **WHEN** an owner or administrator calls `markTrackAsManual` for a track whose `Track.timeSource` is already `"MANUAL"`
- **THEN** the system rejects the call with a localized error
- **AND** no write to the row occurs

#### Scenario: Reclassify denied for a track the caller does not own

- **WHEN** an authenticated caller who is not the owner of the `GPX` track and is not an administrator attempts to call `markTrackAsManual`
- **THEN** the system rejects the request
- **AND** the row is unchanged

### Requirement: Track edit dialog and table row surface a Mark as manual control for misclassified GPX rows

The system SHALL render a `Mark as manual` control in two places for a `GPX` row, gated on complementary predicates that cover the two distinct misclassification cases the system recognizes:

1. Inside the track edit dialog, as a button rendered below the read-only recording-metadata inputs. The button SHALL be visible when `Track.timeSource === "GPX"` AND at least one of `recordingStartAt`, `recordingDurationSeconds`, or `recordingTimezone` is non-null — the "owner supplied timing, but Source is wrong" case (legacy misclassification). The button is hidden for `GPX` rows whose three recording columns are all `null` and for `MANUAL` rows.
2. In the admin tracks table row, as a clickable variant of the existing `Source: …` badge. The badge SHALL be visible as the clickable, warning-styled variant when `Track.timeSource === "GPX"` AND `recordingStartAt`, `recordingDurationSeconds`, and `recordingTimezone` are all `null` or empty — the "no timed timeline" case, where the system already renders the `No timed timeline` fallback. The badge SHALL be the static `secondary` variant for `GPX` rows that have at least one recording column populated (so the table does not double up with the in-dialog button) and for `MANUAL` rows.

Clicking either control SHALL open a `ConfirmDialog` (the same shared dialog component the delete and timezone dialogs already use) with a localized title, description, and confirm button. On confirm, the system SHALL call the `markTrackAsManual` server action described in the previous requirement. On `{ ok: true }` the dialog SHALL close and the track list SHALL refresh with the `Source: Manual` badge. On `{ ok: false }` a localized error toast SHALL surface and the dialog SHALL stay open. The in-dialog button keeps its existing inline-error rendering; the row-level badge keeps its existing `markingAsManualId` pending indicator.

#### Scenario: In-dialog Mark as manual button appears for a misclassified GPX row with metadata

- **WHEN** an owner or administrator opens the track edit dialog for a `GPX` track that has at least one recording-metadata column populated
- **THEN** the `Mark as manual` button is visible below the read-only inputs
- **AND** the four inputs above it stay read-only with the localized "from file" hint

#### Scenario: In-dialog Mark as manual button is hidden for a true GPX row with no metadata

- **WHEN** an owner or administrator opens the track edit dialog for a `GPX` track whose `recordingStartAt`, `recordingDurationSeconds`, and `recordingTimezone` are all `null` or empty
- **THEN** the `Mark as manual` button is not rendered
- **AND** the owner is expected to use the row-level `Source: GPX` badge to reclassify the row, or to supply metadata through the form

#### Scenario: Clicking the in-dialog Mark as manual refreshes the row to MANUAL

- **WHEN** an owner or administrator clicks the in-dialog `Mark as manual` button on a misclassified `GPX` track that has at least one recording column populated
- **THEN** the system calls `markTrackAsManual` for that row
- **AND** on `{ ok: true }` the dialog closes and the track list refreshes with the `Source: Manual` badge
- **AND** on `{ ok: false }` the dialog stays open and a localized error message is rendered next to the button

#### Scenario: Row-level Source: GPX badge is clickable and visually distinct for a no-timeline row

- **WHEN** the admin tracks table renders a `GPX` row whose `recordingStartAt`, `recordingDurationSeconds`, and `recordingTimezone` are all `null` or empty
- **THEN** the `Source: GPX` badge in that row is rendered with the warning-style outline variant (visually distinct from the static `Source: …` badge)
- **AND** the badge is a focusable, keyboard-activatable button with a localized `aria-label`
- **AND** clicking or pressing Enter on the badge opens a `ConfirmDialog` with a localized title, description, and confirm button

#### Scenario: Row-level Source: GPX badge is not clickable for a true GPX row with metadata

- **WHEN** the admin tracks table renders a `GPX` row that has at least one recording-metadata column populated
- **THEN** the `Source: GPX` badge is rendered as the static `secondary` variant
- **AND** the badge has no click handler, no focus ring, and no warning style
- **AND** the owner is expected to reclassify the row through the in-dialog `Mark as manual` button instead

#### Scenario: Row-level Source: GPX badge is not clickable for a MANUAL row

- **WHEN** the admin tracks table renders a `MANUAL` row
- **THEN** the `Source: Manual` badge is rendered as the static `secondary` variant
- **AND** the badge has no click handler, no focus ring, and no warning style

#### Scenario: Confirming the row-level dialog reclassifies the row

- **WHEN** an owner or administrator confirms the `ConfirmDialog` opened by the row-level `Source: GPX` badge
- **THEN** the system calls `markTrackAsManual` for that row
- **AND** on `{ ok: true }` the dialog closes, a localized success toast surfaces, and the track list refreshes with the `Source: Manual` badge
- **AND** on `{ ok: false }` the dialog stays open and a localized error toast surfaces

### Requirement: Owner marks a track as a personal workout

The system SHALL store a kind on every track, either a route or a workout. A track's kind SHALL default to a route, SHALL be settable by the track's owner from the shared track form, and SHALL remain editable afterwards. Both track creation paths — GPX upload and Place on map — SHALL store the kind the owner selected. The kind SHALL be a private classification: it SHALL be visible to the owner and to administrators in the track lists and the track form, and SHALL NOT be rendered on public track pages, public track lists, or trip cards. The kind SHALL NOT by itself restrict which tracks may be attached to a trip.

#### Scenario: Owner marks a track as a workout

- **WHEN** a signed-in user selects the workout kind for a track they own and saves
- **THEN** the system stores the workout kind on that track
- **AND** the track's list row shows it as a workout

#### Scenario: New track defaults to a route

- **WHEN** a track is created without an explicitly selected kind
- **THEN** the system stores the route kind on it

#### Scenario: Both creation paths store the selected kind

- **WHEN** a signed-in user creates a track with the workout kind selected through the GPX upload path or through the Place on map path
- **THEN** the created track carries the workout kind in both cases

#### Scenario: The kind stays private

- **WHEN** a track marked as a workout is published
- **THEN** the public track page and the public track list show no kind badge and no kind wording
- **AND** a trip card that links the track shows no kind wording

#### Scenario: The kind does not restrict trip attachment

- **WHEN** a track marked as a workout is attached to a trip by its owner
- **THEN** the system attaches it under the existing trip track rules
- **AND** it does not reject the attachment because of the kind

### Requirement: My workouts lists only the owner's workouts

The system SHALL provide an authenticated `/my/workouts` page where a signed-in user can view and manage only the tracks they own whose kind is a workout. The page SHALL use the same track management surface as `/my/tracks` and SHALL exclude the owner's routes from the list. The page SHALL render a short owner-side table rather than the full admin column set: each listed workout SHALL show its badges, title, start date, the recording timezone, distance, the recording duration, and its activity type, and the row SHALL keep the edit and delete actions. A value the track does not carry SHALL read as empty rather than as a zero. A track created from `/my/workouts` SHALL default to the workout kind, and the owner SHALL be able to change it before saving. The page SHALL be reachable from the user menu.

#### Scenario: Owner opens My workouts

- **WHEN** a signed-in user opens `/my/workouts`
- **THEN** the system displays only that user's tracks whose kind is a workout
- **AND** it does not display that user's routes

#### Scenario: Owner reads the workout list

- **WHEN** a signed-in user views the workouts list
- **THEN** each listed workout shows its badges, title, start date, the recording timezone, distance, the recording duration, and its activity type
- **AND** the row offers the edit and delete actions
- **AND** a workout without a recorded start or without a parsed distance shows an empty value in that column

#### Scenario: Owner reads the recording timezone of a workout

- **WHEN** a signed-in user views the workouts list
- **THEN** each listed workout shows the timezone its recording was made in
- **AND** the start date in the same row is rendered in that timezone
- **AND** a workout without a confirmed timezone shows the explicit UTC fallback with the unconfirmed marker

#### Scenario: Owner reads the recording duration of a workout

- **WHEN** a signed-in user views the workouts list
- **THEN** each listed workout shows how long its recording lasted
- **AND** a workout without a recorded duration shows an empty value in that column

#### Scenario: Owner creates a track from My workouts

- **WHEN** a signed-in user creates a track from `/my/workouts` without changing the kind
- **THEN** the system stores the workout kind on the new track
- **AND** the new track appears in the owner's workouts list and in the owner's full track list

#### Scenario: Owner has no workouts

- **WHEN** a signed-in user whose tracks are all routes opens `/my/workouts`
- **THEN** the system presents the empty list state
- **AND** the add-track control remains available for creating a workout

#### Scenario: Anonymous visitor requests My workouts

- **WHEN** an anonymous visitor requests `/my/workouts`
- **THEN** the system requires authentication
- **AND** it does not render personal track records

### Requirement: An owner can assign one owned gear record to a track

The system SHALL let a signed-in owner attach at most one of their own gear records to a track they own, SHALL let the owner clear that attachment, and SHALL refuse an attachment whose gear does not belong to that owner or whose gear activity types contradict the track's activity type.

#### Scenario: Owner attaches their own gear to a track

- **WHEN** a signed-in owner selects one of their own gear records in the track form and saves
- **THEN** the system stores the attachment on that track
- **AND** the track keeps exactly one gear record attached

#### Scenario: Owner clears the attachment

- **WHEN** a signed-in owner saves the track form with no gear selected
- **THEN** the system removes the gear attachment from that track
- **AND** it leaves the track itself unchanged

#### Scenario: A track is saved without a gear selection

- **WHEN** a signed-in owner saves a track that carries no gear
- **THEN** the system stores the track with no gear attached
- **AND** it does not create a placeholder gear record

#### Scenario: Owner submits gear belonging to another owner

- **WHEN** a signed-in owner submits a gear record that belongs to a different owner for attachment
- **THEN** the system refuses the save
- **AND** it leaves the track's existing attachment unchanged

#### Scenario: Owner submits gear that does not fit the track's activity type

- **WHEN** a signed-in owner submits a gear record whose activity types do not include the track's activity type
- **THEN** the system refuses the save
- **AND** it leaves the track's existing attachment unchanged

#### Scenario: Owner attaches unclassified gear

- **WHEN** a signed-in owner submits a gear record that carries no activity type for attachment
- **THEN** the system stores the attachment on that track
- **AND** it accepts the pair regardless of the track's activity type

#### Scenario: Owner attaches gear to a track that has no activity type

- **WHEN** a signed-in owner submits one of their own gear records for a track that carries no activity type
- **THEN** the system stores the attachment on that track

#### Scenario: Owner changes the track's activity type to one the attached gear does not fit

- **WHEN** a signed-in owner changes the activity type of a track that already carries a gear record, to a type the gear does not support
- **THEN** the system refuses the save
- **AND** it keeps the track's activity type and its gear attachment unchanged

#### Scenario: The administrative track surface carries no gear

- **WHEN** an administrator opens the administrative track workspace
- **THEN** the system offers no gear control there
- **AND** it delivers no gear record to that surface

### Requirement: A parsed GPX file's own UTC offset becomes the track's recording timezone

The system SHALL read the UTC offset that a parsed GPX file's own timestamps carry and SHALL store it as the track's recording timezone when the track has no confirmed timezone of its own. The offset is the recording's own wall-clock — a file written in Moscow carries `+03:00` in every `<time>` — and the normalized GPX instants keep no offset, so the file is the only place it survives. The system SHALL NOT overwrite a timezone the owner has already confirmed, and SHALL NOT give a manually-sourced track a timezone it never had.

#### Scenario: Parsing a Moscow recording stores the offset

- **WHEN** the system parses a GPX file whose `<time>` values carry `+03:00` for a track that has no confirmed recording timezone
- **THEN** the track's recording timezone becomes `+03:00`
- **AND** the surfaces render the recording start in that offset

#### Scenario: A confirmed timezone survives a re-parse

- **WHEN** the system re-parses the file of a track whose recording timezone the owner has already confirmed
- **THEN** the confirmed timezone stays as it is
- **AND** the file's offset does not replace it

#### Scenario: A file with no offset leaves the timezone unset

- **WHEN** the system re-parses a GPX file from the track form whose `<time>` values name no offset
- **THEN** the track keeps no confirmed recording timezone
- **AND** the surfaces show the explicit UTC fallback with the unconfirmed marker

#### Scenario: A manual track is not given a timezone by a parse

- **WHEN** the system parses the file of a track whose `timeSource` is `MANUAL`
- **THEN** the track's recording timezone is not changed by that parse

### Requirement: A fixed UTC offset is a valid recording timezone

The system SHALL accept a fixed UTC offset as a recording timezone. The canonical form SHALL be `+HH:MM` or `-HH:MM`, and the system SHALL accept the equivalent `UTC+HH:MM` and `+HHMM` spellings and canonicalise them to that form. A track whose recording timezone is a fixed offset SHALL render its recording times in that offset and SHALL identify the offset in the surfaces that show the timezone. The system SHALL continue to accept every IANA timezone name it accepted before, and SHALL keep the explicit UTC fallback for a track with no confirmed timezone.

#### Scenario: Fixed offset is accepted and canonicalised

- **WHEN** a recording-timezone update carries `UTC+03:00`
- **THEN** the system accepts the value
- **AND** it stores the canonical form `+03:00`

#### Scenario: Fixed offset renders the recording's own time

- **WHEN** a track has recording timezone `+03:00` and a recording start instant of `2026-10-26T05:30:00Z`
- **THEN** the surfaces render the recording start as 08:30 on 26 October 2026
- **AND** the timezone is shown as `UTC+03:00`
- **AND** the rendered value does not change when the track is viewed from a browser or server in another timezone

#### Scenario: An IANA timezone keeps working

- **WHEN** a recording-timezone update carries `Europe/Sofia`
- **THEN** the system stores `Europe/Sofia`
- **AND** the surfaces render the recording time in that zone

#### Scenario: An unsupported value is rejected

- **WHEN** a recording-timezone update carries `Not/A-Timezone`
- **THEN** the system rejects the request with a validation error
- **AND** it does not change the track's timezone setting

### Requirement: A discarded uploaded GPX is confirmed to the trip creator

The system SHALL confirm the removal of an uploaded GPX file to the trip creator when the trip-side `Add track` dialog is discarded and the discard removes that file. The confirmation SHALL use the same wording in the trip-side `Add track` dialog and in the admin track create/edit dialog. The confirmation SHALL NOT appear when a discard removes no uploaded file.

#### Scenario: Trip-side discard of an uploaded GPX is confirmed

- **WHEN** a trip creator uploads a GPX file in the trip-side `Add track` dialog and confirms the discard confirmation
- **THEN** the system SHALL mark the uploaded file for deletion
- **AND** it SHALL confirm to the trip creator that the uploaded GPX file was discarded

#### Scenario: Discard without an uploaded GPX shows no file confirmation

- **WHEN** a trip creator discards the trip-side `Add track` dialog without an uploaded GPX file
- **THEN** the system SHALL close the dialog
- **AND** it SHALL NOT show an uploaded-file discard confirmation

#### Scenario: Both track dialogs use the same confirmation

- **WHEN** an authenticated admin discards the admin track create/edit dialog with an uploaded GPX file
- **THEN** the system SHALL confirm the discard with the same wording the trip-side dialog uses
- **AND** a discard that removes no uploaded file SHALL show no confirmation in either dialog

### Requirement: The track discard guard renders its copy in the interface language

The system SHALL render the shared track discard guard's title, description, confirm label, and outcome toasts in the interface language of the surface that shows the guard, for the admin track create/edit modal and the trip-side `Add track` dialog. The guard's behavior SHALL NOT change as a result: a discard that removes an uploaded GPX file SHALL still confirm the removal, and a discard that removes no uploaded file SHALL still show no file confirmation. When the server rejects the discard of an uploaded GPX file, the system SHALL render the failure message in the interface language rather than in the server's own text.

#### Scenario: Admin track modal discard guard is rendered in the interface language

- **WHEN** an authenticated admin opens the discard confirmation for a dirty admin track create/edit modal
- **THEN** the system SHALL render the guard's title, description, and confirm label in the interface language
- **AND** the confirmation SHALL still state that an uploaded GPX file will be removed when one is present

#### Scenario: Trip-side Add track dialog discard guard is rendered in the interface language

- **WHEN** a trip creator opens the discard confirmation for a dirty trip-side `Add track` dialog
- **THEN** the system SHALL render the guard's title, description, and confirm label in the interface language
- **AND** the trip-side dialog SHALL NOT render any part of the guard's copy in a different language

#### Scenario: Discard outcome toasts are rendered in the interface language

- **WHEN** a confirmed discard removes an uploaded GPX file from the admin track modal or the trip-side `Add track` dialog
- **THEN** the system SHALL confirm the removal in the interface language
- **AND** a discard that removes no uploaded file SHALL still show no file confirmation

#### Scenario: Discard failure toast is rendered in the interface language

- **WHEN** the server rejects the discard of an uploaded GPX file
- **THEN** the system SHALL render the failure message in the interface language
- **AND** the dialog SHALL stay open with the uploaded file still selected

### Requirement: Localized track interface copy renders the value it names

The system SHALL render the localized track interface copy with the value it names in place of the placeholder. A localized string that names a distance, a point number, or a source label SHALL render that value, and SHALL NOT render the placeholder itself as literal text.

#### Scenario: The place-on-map distance line names the measured distance

- **WHEN** an administrator or an owner opens the place-on-map tab of the track dialog with points placed on the map
- **THEN** the distance line renders the localized distance label with the measured distance in place of the placeholder
- **AND** it does not render the placeholder as literal text

#### Scenario: The selected map point names its number

- **WHEN** a viewer selects a placed point on the map in the place-on-map editor
- **THEN** the selected point's title renders the localized label with the point's one-based number in place of the placeholder
- **AND** it does not render the placeholder as literal text

#### Scenario: The public trip linked-track badge names the source

- **WHEN** a visitor opens the public trip page `/trips/[slug]` and a linked track carries a `Track.timeSource`
- **THEN** the linked-track card renders the localized source badge with the localized source label in place of the placeholder
- **AND** it does not render the placeholder as literal text

#### Scenario: The named value is rendered as given

- **WHEN** a localized track string names a value
- **THEN** the rendered text contains that value unchanged
- **AND** no character of the value is replaced by an escape sequence

### Requirement: A track's geometry has exactly one source

The system SHALL keep at most one primary geometry source per track. A `READY` track SHALL have exactly one primary source: its own GPX file and parsed metadata, or one linked route. A `PENDING` draft SHALL have no file, no route, and no metadata. A `READY` track SHALL NOT hold its own primary file and a linked route at the same time. A `READY` track MAY additionally hold track-owned secondary GPX files with their own parsed metadata; secondary files are never primary and do not satisfy the primary-source rule. The system SHALL enforce the primary rule in the database as well as in the creation actions.

#### Scenario: Uploaded track owns its geometry

- **WHEN** a signed-in owner uploads a GPX file through the main track path
- **THEN** the stored track carries its own file and its own parsed metadata
- **AND** the track has no linked route
- **AND** its behavior is unchanged from before this change

#### Scenario: Manual track borrows geometry from a route

- **WHEN** a track is created from a route
- **THEN** the track stores no file and no metadata of its own
- **AND** it stores the linked route
- **AND** its recording data is entered by the owner, not parsed from a file

#### Scenario: The database rejects a track with no geometry source

- **WHEN** a write would leave a `READY` track with neither its own file nor a linked route
- **THEN** the database rejects the write

#### Scenario: The database rejects two geometry sources on one track

- **WHEN** a write would give a track both its own file and a linked route
- **THEN** the database rejects the write

#### Scenario: Draft track has no geometry source

- **WHEN** a `PENDING` draft is stored
- **THEN** it has no file, no route, and no metadata
- **AND** the database accepts the row

#### Scenario: Draft becomes ready when geometry is attached

- **WHEN** a `PENDING` draft receives a file or a route
- **THEN** its geometry state becomes `READY`
- **AND** it then satisfies the exactly-one-primary-source rule

#### Scenario: Track keeps its file as secondary when a route becomes primary

- **WHEN** a file-based `READY` track attaches a route
- **THEN** the route is its only primary source
- **AND** its former file and metadata are stored as a secondary file
- **AND** the database accepts the row

### Requirement: Manual track creation starts from a route

The system SHALL create a `READY` track without an uploaded file only from a route, either newly placed or already in the owner's library, and SHALL require the recording start and the duration before the track can be saved. A `PENDING` draft is the exception: it may be created without a route or file.

#### Scenario: Owner creates a track from an existing route

- **WHEN** a signed-in owner chooses an existing route and submits a recording start and a duration
- **THEN** the system stores a track linked to that route
- **AND** the track appears in the owner's tracks with the route's geometry

#### Scenario: Owner creates a track from a new route

- **WHEN** a signed-in owner places points for a new route and submits a recording start and a duration
- **THEN** the system stores the route and a track linked to it
- **AND** the route appears in the owner's route library with one linked track

#### Scenario: Recording data is incomplete

- **WHEN** a signed-in owner submits manual track creation without a recording start or without a duration
- **THEN** the system refuses the save with a validation message
- **AND** no track is stored

#### Scenario: One route backs several tracks

- **WHEN** a signed-in owner creates a second track from a route that already has a linked track
- **THEN** both tracks stay linked to the same route
- **AND** the route reports two linked tracks

#### Scenario: Draft creation does not require a route

- **WHEN** a signed-in owner creates a `PENDING` draft
- **THEN** the system stores no route and no file
- **AND** the draft is accepted with its recording values and private note

### Requirement: Owner can filter workouts by ISO week

The owner's workout list SHALL support narrowing to a single ISO 8601 week: Monday start, week 1 containing the first Thursday, and 52 or 53 weeks per ISO week-year. The list SHALL open on `All time`, SHALL show the selected week number with its date range, and SHALL keep the existing sorting and short column set.

#### Scenario: Page opens on all time

- **WHEN** an owner opens `/my/workouts`
- **THEN** every workout is listed
- **AND** the filter control reads `All time`
- **AND** the default `started desc` order is unchanged

#### Scenario: Owner selects an ISO week

- **WHEN** an owner selects week 45 of 2026
- **THEN** only workouts whose effective recording start falls in 2–8 November 2026 are listed
- **AND** the control reads `Week 45 · 2–8 Nov 2026`
- **AND** the week picker closes

#### Scenario: Owner moves to the previous or next week

- **WHEN** the owner uses the week arrows
- **THEN** the selection moves by exactly one ISO week
- **AND** crossing a year boundary follows the ISO week-year, including moving from the last week of a 53-week year to week 1 of the next

#### Scenario: Owner returns to this week

- **WHEN** the owner chooses **This week**
- **THEN** the selection becomes the current ISO week
- **AND** the list shows only workouts from that week

#### Scenario: Workouts without a recording start

- **WHEN** a week is selected
- **THEN** workouts without an effective recording start are not listed
- **AND** choosing `All time` lists them again

#### Scenario: Week filter composes with sorting

- **WHEN** the owner sorts a column while a week is selected
- **THEN** the rows stay limited to that week
- **AND** the chosen sort applies to that filtered set

#### Scenario: A 53-week ISO year is reachable

- **WHEN** the owner picks an ISO week-year that has 53 weeks
- **THEN** the week selector offers week 53 with its date range
- **AND** a 52-week year does not offer week 53

### Requirement: Week filtering controls the pagination scope

The workout list SHALL paginate `All time`, a selected month, a selected year, and a custom date range. A selected ISO week SHALL render in full without pagination. Switching between any two periods SHALL return the view to its first page without resetting the selected column sort.

#### Scenario: All time is paginated

- **WHEN** the owner views `/my/workouts` on `All time`
- **THEN** the list uses the existing page size and pagination controls
- **AND** the rows can be paged

#### Scenario: A selected week is not paginated

- **WHEN** the owner selects a week
- **THEN** every workout in that week is rendered
- **AND** no pagination controls are shown

#### Scenario: A selected month or year is paginated

- **WHEN** the owner selects a calendar month or year
- **THEN** the list uses the existing page size and pagination controls
- **AND** every workout in that period is reachable by paging

#### Scenario: A custom range is paginated

- **WHEN** the owner applies a custom from/to range
- **THEN** the list uses the existing page size and pagination controls
- **AND** every workout in the range is reachable by paging

#### Scenario: Returning to All time starts on the first page

- **WHEN** the owner leaves a selected week and returns to `All time`
- **THEN** the paginated list starts on its first page
- **AND** the column sort the owner chose is still applied

#### Scenario: Switching periods starts on the first page

- **WHEN** the owner moves from one month, year, or custom range to another
- **THEN** the paginated list starts on its first page
- **AND** the column sort the owner chose is still applied

### Requirement: Owner sees a summary of the selected ISO week

The owner's workout list SHALL show, next to the week filter and only while a single ISO week is selected, the number of workouts in that week and the total distance of the workouts that carry a parsed distance. The summary SHALL be a button that opens a dialog repeating the selected week, the count, and the total distance. Both values SHALL be derived from the full filtered week set, not from a single page, and the summary SHALL be hidden on `All time`.

#### Scenario: A selected week shows its summary

- **WHEN** an owner selects an ISO week on `/my/workouts`
- **THEN** a summary next to the week filter shows how many workouts the week contains
- **AND** it shows the summed distance of the workouts that carry a parsed distance

#### Scenario: All time has no summary

- **WHEN** the owner views `All time`
- **THEN** no week summary is rendered
- **AND** the existing list and pagination are unchanged

#### Scenario: Opening the week summary

- **WHEN** the owner activates the week summary
- **THEN** a dialog opens with the selected week label, the workout count, and the total distance
- **AND** the dialog is read-only

#### Scenario: Workouts without a parsed distance

- **WHEN** a selected week contains workouts without a parsed distance
- **THEN** every workout counts toward the workout count
- **AND** only workouts with a finite distance count toward the total
- **AND** the dialog states how many workouts were counted for distance

#### Scenario: A week with no distance at all

- **WHEN** no workout in the selected week has a parsed distance
- **THEN** the summary reports that no distance is recorded instead of `0 m`

#### Scenario: The summary covers the whole week

- **WHEN** the owner changes the sort or scrolls the list
- **THEN** the count and the total distance stay the same, because both describe every workout in the selected week

### Requirement: Owner sees per-day charts and per-activity totals for the selected ISO week

While a single ISO week is selected on `/my/workouts`, the Week summary dialog SHALL show two grouped bar charts covering Monday through Sunday: the number of walks and runs per day, and the summed distance of walks and runs per day, with one bar per activity type per day. The dialog SHALL also show a compact per-activity breakdown listing walks and runs, each with its workout count and summed distance for the week. The charts and the breakdown SHALL both be derived from the complete filtered week set and the same effective-distance helper the workout table uses. The existing week totals SHALL remain visible above the breakdown and the charts.

#### Scenario: A week with walks and runs

- **WHEN** the owner opens the Week summary for an ISO week containing walks and runs
- **THEN** the first chart shows, for each of the seven days, one bar for walks and one for runs with the number of workouts of that type on that day
- **AND** the second chart shows, for each of the seven days, one bar for walk distance and one for run distance
- **AND** days without workouts render as zero so the axis always covers the whole week

#### Scenario: Per-activity totals break down the week totals

- **WHEN** the owner opens the Week summary for a selected week
- **THEN** a small table shows one row per covered activity type with its workout count and its summed distance for the week
- **AND** the walk and run counts, together with the reported other-type workouts, add up to the dialog's workout total
- **AND** each row's distance uses the same formatting as the Distance column and the chart legend names the same activity types

#### Scenario: Per-activity totals without a distance

- **WHEN** a covered activity type has workouts in the week but none of them carry a parsed distance
- **THEN** its distance cell reports that no distance is recorded instead of showing `0`
- **AND** an activity type with no workouts that week still renders a row with a zero count and no distance value

#### Scenario: Counts match the table

- **WHEN** the charts are open for a selected week
- **THEN** the sum of the walk and run bars per day equals the number of walk and run rows the week table shows for that day
- **AND** each per-activity row equals the sum of that activity type's bars across the week

#### Scenario: Distances match the Distance column

- **WHEN** a walk or run has a parsed distance
- **THEN** its distance contributes to that day's bar for its activity type, in the same `m` / `km` units the table uses
- **AND** the totals in the dialog still equal the sum of the table's Distance column

#### Scenario: Workouts without a parsed distance

- **WHEN** a plotted workout has no parsed distance
- **THEN** it still counts toward the count chart for its day
- **AND** it is not drawn as a zero-distance bar
- **AND** the dialog states how many workouts were counted for distance

#### Scenario: No walk or run in the week

- **WHEN** the selected week contains neither a walk nor a run
- **THEN** the dialog shows an explanatory line instead of the charts

#### Scenario: No distance in either series

- **WHEN** neither the walks nor the runs in the selected week have a parsed distance
- **THEN** the dialog reports that no distance is recorded instead of drawing empty or zero-distance bars

#### Scenario: Other activity types are excluded and reported

- **WHEN** the selected week contains workouts whose activity type is not walking or running
- **THEN** those workouts appear in neither chart nor the per-activity breakdown
- **AND** the dialog states how many workouts were left out of the charts

#### Scenario: Day attribution follows the recording timezone

- **WHEN** a workout's effective start falls on a different calendar day in its `recordingTimezone` than in the browser's timezone
- **THEN** the workout is charted on the day its own timezone assigns, matching the day the week filter counted it in

#### Scenario: The charts are readable by assistive technology

- **WHEN** the dialog is read by a screen reader
- **THEN** each chart exposes a text alternative naming its series and per-day values
- **AND** the legend labels are real text

#### Scenario: All time stays unchanged

- **WHEN** the owner views `All time`
- **THEN** no summary or chart is rendered
- **AND** the existing list and pagination are unchanged

### Requirement: Owner can remove bad points from a saved track

The public track detail page SHALL offer an owner-only **Clean up points** action when the track owns its GPX file and the viewer is the track owner. The action SHALL open a modal showing the track on a map and, when the GPX carries timestamps, a speed chart. The owner SHALL be able to select a single point by clicking it and a contiguous range by clicking two points or by entering the first and last point number, see which points are selected and how many, and save the cleanup. Saving SHALL rewrite the stored GPX without dropping elevation, timestamps, or unrelated GPX content, keep the original file name plus a single edit date, replace the track's file asset, retire the previous asset as `PENDING_DELETE`, and re-parse the metadata so distance, point count, map line, and timeline match the new file.

#### Scenario: Owner opens the cleanup action

- **WHEN** the track owner views a published or draft track that owns its GPX file
- **THEN** the page shows the Clean up points action
- **AND** activating it opens the cleanup modal with the track line and, when timestamps exist, the speed chart

#### Scenario: Track without timestamps

- **WHEN** the owner opens cleanup for a track whose GPX has no timestamps
- **THEN** the modal shows the map and selectable points
- **AND** it explains that the speed chart is unavailable instead of drawing an empty or zero chart

#### Scenario: Select and save a single point

- **WHEN** the owner clicks one point and saves
- **THEN** that point and the hidden GPX points within the radius and time window are removed
- **AND** the modal reports how many points were selected before saving

#### Scenario: Select and save a range

- **WHEN** the owner clicks one point and then a second point
- **THEN** every point whose index falls between the two clicked points is selected
- **AND** the From and To fields show those point numbers
- **AND** saving removes exactly that range and keeps the remaining points in order

#### Scenario: Type a range

- **WHEN** the owner enters a first and last point number and applies the range
- **THEN** the same contiguous range is selected and highlighted on the map, chart, and fields
- **AND** the range is rejected when either number is outside the track's point count
- **AND** the speed chart labels points with their full GPX point numbers

#### Scenario: A lone outlier is always selectable

- **WHEN** a track has a GPS spike between the points that the sampled view would normally skip
- **THEN** the spike is included in the modal's map and speed chart
- **AND** the owner can select it and remove it like any other point

#### Scenario: Distance preview

- **WHEN** the owner selects one or more points or a range
- **THEN** the modal shows the current track distance and an approximate distance after cleanup
- **AND** the estimate updates with the selection
- **AND** the saved track replaces the estimate with the exact re-parsed distance

#### Scenario: Rewrite preserves the rest of the GPX

- **WHEN** a cleanup removes points
- **THEN** the remaining points keep their elevation, timestamps, and any vendor extension content
- **AND** the rewritten file still passes GPX validation

#### Scenario: Metadata reflects the cleanup

- **WHEN** the rewritten file is saved successfully
- **THEN** the track's distance, point count, map geometry, and timeline are re-parsed from the new file
- **AND** the previous file asset is retired and no longer served as the track's GPX

#### Scenario: File name keeps its base and one edit timestamp

- **WHEN** a cleanup saves a rewritten GPX
- **THEN** the new file name starts from the track's original GPX file name
- **AND** it ends with one `(YYYY-MM-DD_HHmmss)` edit timestamp in the track's recording timezone
- **AND** a name that already ends with an edit timestamp has that suffix replaced, not chained, so repeated cleanups keep exactly one timestamp

#### Scenario: Cleanup would leave too few points

- **WHEN** the selection would leave fewer than two usable points
- **THEN** the save is rejected with an explanatory message
- **AND** the track keeps its existing GPX unchanged

#### Scenario: Route-based and foreign tracks are protected

- **WHEN** a track's geometry belongs to a route, or the viewer is not its owner
- **THEN** the cleanup action is not offered
- **AND** a direct save request for that track is rejected without changing any file

#### Scenario: The file changed while the modal was open

- **WHEN** the track's file asset differs from the one the modal loaded
- **THEN** the save is rejected with a reload message
- **AND** neither file nor metadata is changed

#### Scenario: Save failure keeps the track intact

- **WHEN** the rewritten GPX cannot be uploaded or the database swap fails
- **THEN** the track keeps its previous file and metadata
- **AND** the owner sees an error instead of a success state

#### Scenario: Cleanup is readable by assistive technology

- **WHEN** the modal is read by a screen reader
- **THEN** the speed chart exposes the same per-point values through a text alternative
- **AND** the selection summary names how many points are marked

### Requirement: Owner can filter workouts by calendar month, year, or custom range

The owner's workout list SHALL offer, next to `All time` and the existing ISO week, a calendar **month**, a calendar **year**, and an inclusive **custom from/to range**. A period boundary SHALL be resolved through the workout's calendar date in its `recordingTimezone`, not the browser timezone. A workout without an effective start SHALL be excluded while any period other than `All time` is selected. The short workout column set and sorting SHALL remain unchanged, and the Week summary dialog SHALL remain week-only.

#### Scenario: Calendar month boundaries follow the recording timezone

- **WHEN** the owner selects March 2026 and a workout starts at 23:40 on 31 March in its `recordingTimezone`
- **THEN** the workout is included in March
- **AND** a workout recorded just after midnight on 1 April in that timezone is excluded

#### Scenario: Calendar year boundaries

- **WHEN** the owner selects 2025
- **THEN** every workout whose recording-timezone calendar date falls in 2025 is listed
- **AND** workouts from 2024 and 2026 are excluded

#### Scenario: Custom range is inclusive

- **WHEN** the owner enters `2026-03-01` as the start and `2026-03-31` as the end
- **THEN** workouts on both boundary dates are included
- **AND** workouts outside the range are excluded

#### Scenario: Custom range rejects a reversed interval

- **WHEN** the owner enters a start date after the end date
- **THEN** the range is not applied
- **AND** the control explains that the start must not be after the end

#### Scenario: Opening the picker from All time preselects Week

- **WHEN** the owner opens the period picker while `All time` is active
- **THEN** the picker shows Week with the current week's controls
- **AND** the table still shows `All time` until the owner chooses a week

#### Scenario: Month and year navigation

- **WHEN** the owner uses the previous or next arrow while a month or year is selected
- **THEN** the period moves by exactly one calendar month or year
- **AND** the table updates to that period

#### Scenario: Period filter composes with sorting

- **WHEN** the owner sorts a column while a month, year, or custom range is selected
- **THEN** the rows stay limited to that period

#### Scenario: Week summary stays week-only

- **WHEN** the owner selects a month, year, or custom range
- **THEN** no Week summary button or daily charts are rendered
- **AND** the table shows the filtered workouts

#### Scenario: The filter is workout-only

- **WHEN** the owner views `/my/tracks` or `/admin/tracks`
- **THEN** no month, year, or custom period control is rendered

### Requirement: Full track tables group each column by one kind of information

The full track tables on `/my/tracks` and `/admin/tracks` SHALL present each kind of information in exactly one column. A single **Classification** column SHALL combine the track kind badge (`Route` / `Workout`) with the activity-type badge. A single **Recording** column SHALL own the recording time: the effective start, the finish, and the recording-timezone badge. The standalone **Timezone** column SHALL be removed. The standalone **GPX file** column SHALL also be removed: the actions column SHALL offer a download action for the track's resolved GPX file (its own file or the linked route's file) with the file size beneath the button, and the track status badge SHALL stay visible in the title cell. The **GPX summary** cell SHALL be limited to parsing state, distance, point count, timeline, and timezone evidence. The Recording column SHALL be sortable through the same effective-start value its cell renders, and the `/my/workouts` short table SHALL remain unchanged.

#### Scenario: Classification combines kind and type

- **WHEN** an owner or administrator views a full track table row
- **THEN** one Classification cell shows the kind badge and the activity-type badge
- **AND** separate Kind and Type columns are no longer rendered

#### Scenario: Recording owns the time and timezone

- **WHEN** a row has a parsed GPX start and finish
- **THEN** the Recording cell shows the start and finish in the track's recording timezone
- **AND** the same cell shows the recording-timezone badge
- **AND** no standalone Timezone column is rendered

#### Scenario: Manual recording shows its derived finish

- **WHEN** a row is a MANUAL track with a recording start and duration but no parsed GPX time
- **THEN** the Recording cell shows the confirmed start and the finish derived from start + duration
- **AND** the GPX summary cell does not repeat those values

#### Scenario: Missing recording values stay empty

- **WHEN** a row has no effective start, finish, or timezone
- **THEN** the Recording cell renders an empty value instead of a zero or a placeholder date

#### Scenario: GPX summary does not duplicate recording time

- **WHEN** a row is parsed successfully
- **THEN** the GPX summary cell shows parse status, timezone evidence, distance, point count, and timeline
- **AND** it does not repeat the recording start, finish, or manual duration

#### Scenario: GPX file becomes a download action

- **WHEN** a full-table row resolves a GPX file, either its own or its linked route's
- **THEN** the actions column shows a download button for that file
- **AND** the file size is shown beneath the button
- **AND** no standalone GPX file column is rendered

#### Scenario: Row without a GPX file

- **WHEN** a row resolves no GPX file
- **THEN** the download action is disabled or absent
- **AND** the size area stays empty rather than showing a zero

#### Scenario: Track status stays visible

- **WHEN** a full-table row is rendered
- **THEN** its draft/published status badge appears in the title cell
- **AND** removing the GPX file column does not hide the status

#### Scenario: Recording sorting matches the visible order

- **WHEN** the owner or administrator sorts by Recording
- **THEN** rows order by the same effective start the cell renders
- **AND** rows without an effective start sort last in both directions

#### Scenario: Workouts table is unchanged

- **WHEN** the owner opens `/my/workouts`
- **THEN** the short column set, including its own timezone column, is unchanged

### Requirement: Owner can create a draft workout

The system SHALL let a signed-in owner create a draft workout for the walking activity type without any GPX file or route. The draft SHALL capture a recording start date-time, a duration entered in minutes (fractional minutes allowed), an optional private note, and optional gear. The system SHALL generate the title and slug, store `status = DRAFT` and `geometryState = PENDING`, and apply the same trust gate and track quota as other track creation.

#### Scenario: Owner creates a draft walk

- **WHEN** a signed-in owner submits a draft with a start date-time, a duration, a note, and a pair of walking shoes
- **THEN** the system creates a workout with activity type `walking`, kind `TRAINING`, status `DRAFT`, and geometry state `PENDING`
- **AND** the workout stores the start instant, the duration in seconds, the private note, and the gear
- **AND** it stores no GPX file, no route, and no parsed metadata

#### Scenario: Draft duration accepts fractional minutes

- **WHEN** the owner enters a duration such as `90.5` minutes
- **THEN** the system stores `5430` seconds
- **AND** the stored duration is a positive whole number of seconds

#### Scenario: Draft title and slug are generated

- **WHEN** the owner creates a draft for a morning recording
- **THEN** the title is generated from the daypart and the walking wording, for example `Morning walk` or `Утренняя прогулка`
- **AND** the slug base is `walking-YYYY-MM-DD-HHmm` and is made unique with a numeric suffix when needed

#### Scenario: Draft recording timezone defaults to the device

- **WHEN** the owner creates a draft from a device with a supported timezone
- **THEN** that timezone is stored as the recording timezone
- **AND** an unsupported device timezone leaves the recording timezone unset without refusing the save

#### Scenario: Draft rejects incomplete required values

- **WHEN** the owner submits a draft without a recording start or without a duration
- **THEN** the system refuses the save with a validation message
- **AND** no workout is created

#### Scenario: Draft creation respects trust and quota

- **WHEN** an owner whose account may not upload tracks, or whose track quota is full, submits a draft
- **THEN** the system refuses the save with the same trust or quota outcome as other track creation
- **AND** no workout is created

#### Scenario: Draft is available only for the walking activity type

- **WHEN** the walking activity type is inactive or has no wording entry
- **THEN** the owner's workouts page does not offer the draft action
- **AND** no other activity type receives a draft action in this slice

### Requirement: A draft workout is completed by attaching geometry

The system SHALL complete a `PENDING` draft when the owner attaches geometry, moving it to `READY`. The owner SHALL be able to upload a GPX file, choose an existing owned route, or create a new route. A route SHALL always become the primary geometry; a demoted file is allowed only as secondary geometry on an already-ready workout.

#### Scenario: Owner completes a draft with a GPX file

- **WHEN** the owner attaches a GPX file to a pending draft
- **THEN** the file becomes the draft's primary geometry and the draft becomes `READY`
- **AND** the file is parsed and its summary and map geometry become available
- **AND** when the file carries usable recording timestamps, the parsed start and duration replace the draft's provisional values
- **AND** when the file carries no usable recording timestamps, the draft's entered start, duration, and timezone are kept and the track is marked `MANUAL`

#### Scenario: Owner completes a draft with a GPX file that has no timestamps

- **WHEN** the owner attaches a GPX file without usable `<time>` values to a pending draft
- **THEN** the file supplies the geometry and distance
- **AND** the draft's entered start, duration, and recording timezone remain
- **AND** the track's time source is `MANUAL`

#### Scenario: Owner completes a draft with an existing route

- **WHEN** the owner chooses one of their own routes for a pending draft
- **THEN** the route becomes the draft's primary geometry and the draft becomes `READY`
- **AND** the draft keeps its entered start, duration, and recording timezone
- **AND** the route supplies distance and map geometry

#### Scenario: Owner completes a draft with a new route

- **WHEN** the owner creates a route from placed points for a pending draft
- **THEN** the system stores the route and links it as the draft's primary geometry
- **AND** the draft becomes `READY` and keeps its entered recording values

#### Scenario: Route belongs to another owner

- **WHEN** the owner tries to attach a route they do not own
- **THEN** the system refuses the save
- **AND** the draft remains `PENDING`

#### Scenario: Completed draft stays unpublished

- **WHEN** a draft becomes `READY`
- **THEN** its status remains `DRAFT`
- **AND** the owner can publish it later through the existing publication flow

#### Scenario: Pending draft cannot be published

- **WHEN** an owner or administrator tries to set a `PENDING` workout to `PUBLISHED`
- **THEN** the system refuses the change
- **AND** the workout stays `DRAFT` and `PENDING`

### Requirement: Draft workouts appear in the owner's workouts list and week filter

The system SHALL list a `PENDING` workout in the owner's workouts page and period filters, using its recording start as the period anchor. The distance SHALL render as unavailable rather than zero, and the week summary SHALL count the draft as a workout without adding distance.

#### Scenario: Draft appears in the workouts list

- **WHEN** the owner opens `/my/workouts`
- **THEN** the draft row shows the `Draft` status and an incomplete-geometry indicator
- **AND** its distance cell shows `—`
- **AND** its duration cell shows the entered duration

#### Scenario: Draft appears in the selected week

- **WHEN** the owner selects the ISO week that contains the draft's recording start
- **THEN** the draft is listed in that week
- **AND** it participates in the existing start-date sorting

#### Scenario: Week summary counts the draft without distance

- **WHEN** the selected week contains a pending draft and workouts with parsed distance
- **THEN** the workout count includes the draft
- **AND** the summed distance includes only workouts with distance
- **AND** the existing distance-coverage note explains that the draft has no distance

#### Scenario: Pending draft is never public

- **WHEN** a visitor opens `/tracks` or `/tracks/[slug]`
- **THEN** no `PENDING` workout is listed or reachable
- **AND** the public queries exclude pending rows even if their status is `PUBLISHED`

### Requirement: A private workout note stays owner-only

The system SHALL store `Track.privateNote` as an owner-only field. The owner SHALL be able to add, edit, and clear it in the draft and owner edit surfaces. The owner SHALL also see it on their own published track page. The field SHALL NOT appear in public projections or public pages for any viewer other than the owner, nor in administrative lists or administrative edit dialogs.

#### Scenario: Owner reads and edits the private note

- **WHEN** the owner opens a draft or owned workout for editing
- **THEN** the private note is shown and editable
- **AND** clearing it stores no note

#### Scenario: Owner sees the private note on the published track page

- **WHEN** the owner opens `/tracks/[slug]` for their published workout that has a private note
- **THEN** the page renders the note in an owner-only block
- **AND** the block is not rendered for any other viewer
- **AND** the note is absent from the public payload served to other viewers

#### Scenario: Public page hides the private note

- **WHEN** a visitor who is not the owner opens the public page of a published workout that has a private note
- **THEN** the note is not rendered and is absent from the public payload

#### Scenario: Administrator cannot see the private note

- **WHEN** an administrator opens `/admin/tracks` or its edit dialog
- **THEN** the private note is not shown and is absent from the administrative projection

#### Scenario: Another user cannot read the private note

- **WHEN** a signed-in user requests a workout they do not own
- **THEN** the system does not return the private note

### Requirement: The owner can rename the file of their own workout

The public track detail page SHALL offer the track owner a rename control next to the displayed file name when the track owns its GPX file. The control SHALL open a modal with a single field for the file's base name and a fixed `.gpx` suffix that is not editable.

#### Scenario: Owner sees the rename control

- **WHEN** the track owner opens the public page of a track that owns its GPX file
- **THEN** a rename control appears next to the displayed file name
- **AND** activating it opens a modal with the current base name and a fixed `.gpx` suffix

#### Scenario: The suffix is not editable

- **WHEN** the owner edits the name in the modal
- **THEN** the field holds the base name only
- **AND** the `.gpx` suffix is shown next to it and cannot be changed or dropped

### Requirement: Renaming a workout file changes only its stored name

Saving the rename SHALL store the new name on the track's file asset and SHALL leave the stored object, its provider key, and its URL unchanged, so the application's download URL for the file stays the same while the name it serves changes. The new name SHALL replace the old one for every viewer of the track.

#### Scenario: Owner renames the file

- **WHEN** the owner enters a new base name and saves
- **THEN** the page shows the new file name
- **AND** the file asset carries the new name
- **AND** the stored object, its provider key, and its URL are unchanged

#### Scenario: The new name is public

- **WHEN** the owner renames the file of a published track
- **THEN** every viewer of the track, including an anonymous one, sees the new name
- **AND** the previous name is no longer shown

#### Scenario: The download carries the new name

- **WHEN** the owner downloads the renamed file
- **THEN** the downloaded file carries the new name
- **AND** the download URL is the same one the file had before the rename

### Requirement: Only a workout that owns its file can be renamed

The rename control SHALL NOT be offered for a track whose geometry belongs to a route, nor for a viewer who does not own the track, and a direct save request for such a track SHALL be rejected without changing any file.

#### Scenario: A workout that borrows a route's file has no control

- **WHEN** the owner opens a track whose geometry belongs to a route
- **THEN** the page shows no rename control
- **AND** a direct save request for that track is rejected without changing any file

#### Scenario: A viewer who is not the owner has no control

- **WHEN** a visitor who does not own the track opens its public page
- **THEN** the page shows no rename control
- **AND** a direct save request for that track is rejected without changing any file

### Requirement: An unusable name is refused

The system SHALL refuse a save whose base name is empty or consists only of path separators or control characters, and SHALL leave the track, its file, and its download exactly as they were.

#### Scenario: An unusable name is refused

- **WHEN** the owner saves an empty name, or a name that consists only of path separators or control characters
- **THEN** the save is rejected with an explanatory message
- **AND** the file keeps its previous name

#### Scenario: A refused save leaves the track intact

- **WHEN** the save fails
- **THEN** the track, its file, and its download stay exactly as they were
- **AND** the owner sees an error instead of a success state

### Requirement: Owner can make a route the primary geometry of a file-based workout

The owner SHALL be able to make an owned route the primary geometry of a published workout. The route SHALL become primary and the workout's own file and parsed metadata SHALL move to one secondary `TrackGeometry` row in a single transaction. A workout that already has a primary route SHALL accept a replacement route, leaving its secondary file untouched. The owner SHALL confirm the public geometry change before it is written.

#### Scenario: Owner attaches an existing route

- **WHEN** the owner chooses one of their own routes for a file-based published workout and confirms
- **THEN** the route becomes the workout's primary geometry
- **AND** the workout's former file and parsed metadata are stored as one secondary file
- **AND** the map, distance, and point count resolve through the route

#### Scenario: Owner replaces the primary route

- **WHEN** the owner chooses a different route for a workout that already has a primary route and confirms
- **THEN** the chosen route becomes the primary geometry
- **AND** the existing secondary file and its metadata stay unchanged
- **AND** the map, distance, and point count resolve through the new route

#### Scenario: Owner creates a route while attaching it

- **WHEN** the owner places points for a new route in the attach flow
- **THEN** the system stores the route in the owner's route library
- **AND** the new route becomes the workout's primary geometry
- **AND** the route reports the workout as a linked track

#### Scenario: Recording data is preserved

- **WHEN** a workout with parsed recording values attaches or changes its route
- **THEN** its recording start, duration, timezone, and time source stay as they were
- **AND** a demoted file keeps its parsed metadata

#### Scenario: Recording window stays visible

- **WHEN** a published file-based workout with a parsed recording start and duration attaches a route
- **THEN** the public header still shows the recording start and finish
- **AND** the finish derives from the preserved start and duration when the primary route has no timed summary

#### Scenario: Presentation fields are preserved

- **WHEN** a workout attaches or changes its route
- **THEN** its title, slug, description, status, kind, activity type, gear, trip links, and private note stay unchanged

#### Scenario: Confirmation names the public change

- **WHEN** the owner chooses a route
- **THEN** a confirmation states that the public map, distance, and point count will come from the route
- **AND** it states that the current file remains available as the original recording
- **AND** no change is stored until the owner confirms

#### Scenario: Attaching a route does not create a track

- **WHEN** the owner attaches a route to an existing workout
- **THEN** no track row is added
- **AND** the owner's track count and quota usage do not change

#### Scenario: Route belongs to another owner

- **WHEN** the owner tries to attach a route they do not own
- **THEN** the system refuses the change with a validation error
- **AND** the workout keeps its current geometry

#### Scenario: Pending draft cannot use the action

- **WHEN** a workout is a pending draft
- **THEN** it has no published page and no attach action
- **AND** no file or route is moved

#### Scenario: A non-owner cannot attach a route

- **WHEN** a visitor, an ordinary user who does not own the workout, or an administrator acting outside the owner's workspace tries to attach a route
- **THEN** the system refuses the change
- **AND** the workout is unchanged

### Requirement: The route action is offered only on the owner's published track page

The system SHALL render the **Attach route** control only on the public track page when the viewer owns the track. It SHALL render **Change route** instead when the track already has a primary route. Anonymous visitors, other users, and administrators who do not own the track SHALL see no control. A draft workout SHALL have no page and no control until it is published.

#### Scenario: Owner sees the control

- **WHEN** the owner opens their published file-based track page
- **THEN** the page shows an **Attach route** control
- **AND** when the track already has a primary route it shows **Change route** instead

#### Scenario: Other viewers see no control

- **WHEN** an anonymous visitor, another user, or an administrator who does not own the track opens the page
- **THEN** the page shows no route control
- **AND** a direct request from that viewer is refused

#### Scenario: Draft has no control

- **WHEN** a workout is a draft
- **THEN** no public page exists for it
- **AND** the owner attaches a route only after publishing it

### Requirement: Route creation during the attach flow shows the recorded track

When the owner creates a new route while attaching it to a file-based workout, the placement map SHALL draw the workout's current parsed geometry beneath the placed points as a non-interactive reference. The reference SHALL NOT be saved as part of the route and SHALL NOT add, move, or select route points.

#### Scenario: Current track is drawn under the placed points

- **WHEN** the owner opens the new-route step from the attach flow for a workout with parsed map geometry
- **THEN** the map draws that geometry as a muted reference line
- **AND** the owner's placed points remain the only editable points

#### Scenario: Reference is not saved

- **WHEN** the owner saves the new route
- **THEN** the route contains only the points the owner placed
- **AND** the reference line's points are not stored

#### Scenario: Workout has no parsed geometry

- **WHEN** the workout's GPX file has no parsed map geometry
- **THEN** the map opens without a reference line
- **AND** the owner can still place and save the route

### Requirement: Public track page lists secondary files under the primary file's download rules

The public detail page of a published workout SHALL list each track-owned secondary file by name, size, and upload/update time. It SHALL expose a download link through an app-owned file route only when the file asset is active and either has public or unlisted visibility or is owned by the current viewer. It SHALL NOT expose a provider URL. A track with no secondary files SHALL render no secondary-file section, and public listings SHALL NOT carry secondary files.

#### Scenario: Secondary file is publicly downloadable

- **WHEN** a published workout has a secondary file asset that is active and public or unlisted
- **THEN** its detail page shows the file with a download link through the app-owned file route
- **AND** it does not link directly to the provider URL

#### Scenario: Owner views a private secondary file

- **WHEN** the owner opens a published workout whose active secondary file asset has `PRIVATE` visibility
- **THEN** the page shows the file with a download link through the app-owned file route
- **AND** the server authorizes the request as the file owner

#### Scenario: Secondary file is not downloadable

- **WHEN** an anonymous visitor or a non-owner user opens a published workout whose secondary file asset is private or inactive
- **THEN** the detail page reports that its download is unavailable
- **AND** it exposes no download link or provider URL

#### Scenario: Track has no secondary files

- **WHEN** a track renders with no secondary files
- **THEN** its detail page shows no secondary-file section
- **AND** the public track list payload is unchanged

### Requirement: Deleting a workout retires its secondary files

Deleting a workout SHALL mark every track-owned secondary file asset as `PENDING_DELETE` in the same transaction as the track deletion. A route's own file SHALL stay untouched.

#### Scenario: Deleting a route-primary workout retires the secondary file

- **WHEN** the owner deletes a workout whose primary geometry is a route and whose original file is secondary
- **THEN** the workout is removed
- **AND** the secondary file asset is marked pending delete
- **AND** the route and its own file stay active

#### Scenario: The route can still back other workouts

- **WHEN** the deleted workout shared its route with another workout
- **THEN** the other workout keeps the route's geometry
- **AND** only the deleted workout's own secondary file is retired

### Requirement: Secondary files stay read-only in this slice

The public track page SHALL NOT offer the rename control or the point-cleanup action for a route-primary workout or any of its secondary files. A direct rename or cleanup request for such a workout SHALL be rejected without changing any file.

#### Scenario: Owner sees no file-edit controls

- **WHEN** the owner views a published workout whose primary geometry is a route
- **THEN** the page shows no rename control and no cleanup action
- **AND** the secondary file remains downloadable under the visibility rules

#### Scenario: A direct file-edit request is refused

- **WHEN** a rename or cleanup request targets a route-primary workout
- **THEN** the system rejects it
- **AND** the route and the secondary file stay unchanged

### Requirement: A workout reports the lap count of its route

A workout whose route has a composition SHALL report the laps of its `MAIN` segments and, when the route has more than one segment, its segment count on the public detail page, the public tracks list, and the owner's workouts table. Laps SHALL count `MAIN` laps only, so a lead-in or a lead-out segment never adds a lap. A workout without a composition SHALL show no lap count. The reported distance SHALL stay the generated line's distance.

#### Scenario: The public detail page shows the lap count

- **WHEN** a viewer opens a published workout built on a three-lap variant
- **THEN** the header shows a `3 laps` badge
- **AND** the distance is the generated three-loop distance

#### Scenario: A route with a lead-in and a lead-out shows laps and segments

- **WHEN** a workout's route is composed of a lead-in segment, a `MAIN` segment with three laps, and a lead-out segment
- **THEN** the header badge reads `3 laps · 3 segments`
- **AND** the lead-in and the lead-out add no lap
- **AND** the distance includes both connectors and all three laps

#### Scenario: The public list shows the lap count

- **WHEN** a viewer opens `/tracks`
- **THEN** the card of a composited workout shows its lap count
- **AND** a card of a plain route workout shows no lap badge

#### Scenario: The owner's workouts table shows the lap count

- **WHEN** the owner opens `/my/workouts`
- **THEN** the **Laps** column shows the count for a composited row, with the segment count when there is more than one segment
- **AND** it shows a dash for a row that has no composition
- **AND** the column can be sorted

#### Scenario: Distance stays the generated line

- **WHEN** a composited workout is read on any surface
- **THEN** its distance is the generated line's distance
- **AND** the lap display never recalculates the distance from the lap count

### Requirement: Moving time is derived from timed GPX points

The parser SHALL derive a moving duration from the full timed point list and store it as an optional field of the time summary without changing the metadata version. A stopped interval SHALL be a window of at least 60 seconds whose net displacement is at most 25 metres, and the stopped intervals SHALL be subtracted from the elapsed time. An older parse without the field SHALL remain readable with no moving value.

#### Scenario: A pause is removed from moving time

- **WHEN** a timed GPX contains a stationary window of at least 60 seconds and the remaining points move continuously
- **THEN** the stored moving duration is the elapsed time minus that stopped window
- **AND** the elapsed duration is unchanged

#### Scenario: Continuous movement keeps both values equal

- **WHEN** every 60-second window of a timed GPX moves farther than the stop radius
- **THEN** the moving duration equals the elapsed duration

#### Scenario: A short pause is not subtracted

- **WHEN** the track stops for less than 60 seconds
- **THEN** no stopped window qualifies
- **AND** the moving duration stays equal to the elapsed duration

#### Scenario: A GPX without usable timestamps has no moving value

- **WHEN** the file has no `<time>` elements
- **THEN** the time summary is absent as today
- **AND** no moving duration is stored

#### Scenario: An older parse stays readable

- **WHEN** a stored summary predates this field
- **THEN** the summary keeps its start, end, duration, and timezone evidence
- **AND** it reports no moving value instead of failing the parse validation

### Requirement: Moving time is shown and can be recalculated by the owner

The public track page SHALL show total and moving time for a timed GPX workout, the workouts table SHALL offer a sortable moving column, and the owner SHALL be able to update an outdated parse through the general **Update track data** action to fill a missing moving value. A manual or route-based workout SHALL show total time only, and a viewer who does not own the workout SHALL see no update action.

#### Scenario: The public header shows both durations

- **WHEN** a viewer opens a published timed GPX workout with a moving duration
- **THEN** the header shows the total and the moving time
- **AND** a manual or route-based workout shows only its existing time line

#### Scenario: The workouts table shows moving time

- **WHEN** the owner opens `/my/workouts`
- **THEN** the **Moving** column shows the moving duration for a timed GPX row
- **AND** it shows a dash for a manual row or an older parse without the value
- **AND** the column can be sorted

#### Scenario: An older parse offers recalculation to its owner

- **WHEN** the owner opens a timed GPX workout whose parse has no moving value
- **THEN** the page shows the **Update track data** action next to the unavailable value
- **AND** activating it re-parses the file, reports progress, and refreshes the page with the new value

#### Scenario: The recalculation action is owner-only and GPX-only

- **WHEN** another viewer opens the same workout, or the workout is manual or route-based
- **THEN** no update action is shown
- **AND** the public durations keep their existing values

### Requirement: The owner manages extra GPX files on a ready workout

The owner SHALL be able to attach a secondary GPX file to their own `READY` workout and remove one again, up to five secondary files per workout. An added file SHALL be parsed into its geometry metadata so the existing map and download surfaces pick it up. Removing a secondary file SHALL retire its file asset instead of deleting it. A file that belongs to another track, is already used as a primary file, or is already attached, SHALL be refused. A pending draft SHALL not accept secondary files. Primary geometry statistics SHALL NOT change when a secondary file is added or removed.

#### Scenario: The owner adds an extra file

- **WHEN** the owner attaches an uploaded GPX file to a ready workout
- **THEN** the file appears in the workout's secondary file list
- **AND** its parsed line appears on the track map when the parse succeeded
- **AND** the primary distance, time, and laps stay unchanged

#### Scenario: An extra file is added to a route-based workout

- **WHEN** the owner adds a secondary file to a workout whose primary geometry is a route
- **THEN** the route remains the primary geometry
- **AND** the extra file is listed and drawn beside it
- **AND** removing the extra file never touches the route's own file

#### Scenario: The owner removes an extra file

- **WHEN** the owner removes a secondary file
- **THEN** it disappears from the list and from the map
- **AND** its file asset is marked for deletion
- **AND** the primary geometry and its file stay active

#### Scenario: The five-file cap is enforced

- **WHEN** a workout already has five secondary files and the owner tries to add another
- **THEN** the system refuses the add with a readable message
- **AND** the existing files stay unchanged

#### Scenario: A duplicate or foreign file is refused

- **WHEN** the chosen file is already attached to a track or another geometry, belongs to somebody else, or is not an active GPX file
- **THEN** the system refuses the add with a validation message
- **AND** no geometry row is created

#### Scenario: A pending draft cannot take extra files

- **WHEN** the owner tries to add a secondary file to a pending draft
- **THEN** the system refuses it with a validation message
- **AND** the draft stays as it was

#### Scenario: Other viewers get the list without controls

- **WHEN** a viewer who does not own the workout opens the page
- **THEN** the stored secondary files are listed under the existing download rules
- **AND** no add or remove control is shown

### Requirement: Durations include seconds when present

The shared duration formatter SHALL render hours, minutes, and seconds from the stored whole seconds, SHALL include seconds whenever the remainder is non-zero, SHALL omit zero units, and SHALL keep `0 min` for a zero duration. Every surface SHALL use that formatter without its own rounding.

#### Scenario: A duration with a seconds remainder shows seconds

- **WHEN** a duration of `5310` seconds is rendered on any surface
- **THEN** it reads `1 h 28 min 30 s`
- **AND** the surface applies no additional rounding

#### Scenario: A sub-minute duration shows seconds

- **WHEN** a duration of `45` seconds is rendered
- **THEN** it reads `45 s`

#### Scenario: A whole minute stays compact

- **WHEN** a duration of `60` seconds is rendered
- **THEN** it reads `1 min`
- **AND** no zero seconds are appended

#### Scenario: An hour with only seconds omits the zero minutes

- **WHEN** a duration of `3630` seconds is rendered
- **THEN** it reads `1 h 30 s`

#### Scenario: A missing duration stays absent

- **WHEN** a duration is null or not finite
- **THEN** the formatter returns no value
- **AND** the surface keeps its existing placeholder

### Requirement: Time labels and kind badges follow the data

The public track header SHALL label its time line by the track's source: `Logged` for a manual workout, `Recorded` for a GPX parse, and `Time` for an unclassified row. The label SHALL be omitted when no time is recorded. The kind badge SHALL read `Route track` when the primary geometry is a route and `GPX track` otherwise, on both the detail page and the public list card.

#### Scenario: A manual workout reads as logged

- **WHEN** a viewer opens a manual or route-based workout with a time line
- **THEN** the header labels it `Logged`

#### Scenario: A GPX workout reads as recorded

- **WHEN** a viewer opens a GPX workout with a time line
- **THEN** the header labels it `Recorded`

#### Scenario: An unclassified row reads as time

- **WHEN** a viewer opens a workout whose `timeSource` is null and which has a time line
- **THEN** the header labels it `Time`

#### Scenario: An unknown time line hides the label

- **WHEN** a workout has no recorded time
- **THEN** the header shows `Time not recorded`
- **AND** no label is prepended

#### Scenario: A route-primary workout carries a route badge

- **WHEN** a viewer opens a workout whose primary geometry is a route
- **THEN** the header badge reads `Route track`
- **AND** the same workout reads `Route track` on the `/tracks` list card

#### Scenario: A file-based workout keeps the GPX badge

- **WHEN** a viewer opens a workout whose primary geometry is its own GPX file
- **THEN** the header badge reads `GPX track`

### Requirement: Public track pages share a content width

The public `/tracks` list and `/tracks/[slug]` detail SHALL use one shared content width from the site width scale, and the detail SHALL NOT be pinned to the narrow reading width. Readable prose on the detail page — the description and the private note — SHALL stay inside the narrow reading width, while the map, file list, badges, and summaries SHALL use the shared width. Narrow viewports SHALL keep a single column without horizontal overflow.

#### Scenario: The detail page is wider than the reading width

- **WHEN** a viewer opens `/tracks/[slug]`
- **THEN** the page container uses the shared content width
- **AND** the map and file sections use that width

#### Scenario: Long prose stays readable

- **WHEN** a track has a long description or a private note
- **THEN** that text stays inside the narrow reading width
- **AND** it does not stretch across the whole content container

#### Scenario: The list and the detail agree

- **WHEN** a viewer compares `/tracks` and `/tracks/[slug]`
- **THEN** both use the same content width token
- **AND** the list grid reflows without horizontal overflow

#### Scenario: A narrow viewport keeps one column

- **WHEN** a viewer opens either page on a narrow viewport
- **THEN** the content stays in one column
- **AND** no horizontal scroll appears

### Requirement: The owner edits the private note from the track page

On `/tracks/[slug]`, the owner SHALL be able to add, edit, and clear the track's private note without opening the full edit dialog. The note SHALL stay owner-only, SHALL be limited to 2000 characters, and an empty value SHALL clear it and hide the block. A viewer who does not own the track SHALL see neither the note nor the edit controls.

#### Scenario: The owner adds a note to a track without one

- **WHEN** the owner opens their published track that has no private note
- **THEN** the page offers an **Add private note** action
- **AND** saving a note shows it in the private-note block

#### Scenario: The owner edits an existing note

- **WHEN** the owner opens the edit action next to their note, changes the text, and saves
- **THEN** the stored note is updated
- **AND** the block shows the new text after the page refreshes

#### Scenario: The owner clears the note

- **WHEN** the owner opens the editor, empties the text, and saves
- **THEN** the stored note is cleared
- **AND** the private-note block disappears

#### Scenario: Overlong notes are refused

- **WHEN** the text is longer than 2000 characters
- **THEN** the system refuses the save with a validation message
- **AND** the stored note stays unchanged

#### Scenario: Only the owner sees the note and controls

- **WHEN** an anonymous visitor or another user opens the track page
- **THEN** the private note is not shown
- **AND** no add or edit control is shown

#### Scenario: A foreign track cannot be edited

- **WHEN** a direct note update reaches the server for a track the caller does not own
- **THEN** the system refuses it
- **AND** the stored note stays unchanged

### Requirement: A stored GPX parse records the parser capabilities

The metadata envelope SHALL record, as an additive optional list, which outputs the parser that produced the row could derive. The list SHALL describe the parser rather than the specific file, SHALL be written for both a successful and a failed parse, and SHALL NOT change `TRACK_GPX_METADATA_VERSION`. A reader SHALL tolerate an absent list, unknown names, and older rows.

#### Scenario: A new parse records the current capabilities

- **WHEN** a GPX file is parsed successfully
- **THEN** its metadata records the current parser capability list
- **AND** the envelope version stays `v1`

#### Scenario: A file without timestamps still records the time capability

- **WHEN** a GPX file has no `<time>` elements
- **THEN** the parse records the same capability list
- **AND** the time summary stays empty because the file has no data

#### Scenario: An older parse stays readable

- **WHEN** a stored parse predates the capability field
- **THEN** the summary, map geometry, and timeline remain readable
- **AND** the row reports no capability list instead of failing validation

#### Scenario: A failed parse still records the capabilities

- **WHEN** a file cannot be parsed into coordinates
- **THEN** the failed metadata records the current capability list
- **AND** the failure reason stays visible

### Requirement: One owner action updates an outdated parse

The track detail page SHALL offer one owner-only **Update track data** action when the stored parse is missing, failed, stale, or produced by an older parser, and SHALL NOT offer it for a manual, unclassified, route-based, or non-owned track. The action SHALL require the track's own active GPX file and no route as its primary geometry. The action SHALL reuse the existing parse path, preserve `timeSource`, keep a confirmed recording timezone, and report a failed reparse as a failure rather than as a refresh.

#### Scenario: An outdated parse offers the action

- **WHEN** the owner opens a GPX workout whose stored capabilities miss a current one
- **THEN** the page shows **Update track data**
- **AND** activating it reparses, reports progress, and refreshes the page

#### Scenario: A fresh parse with no timestamps offers no action

- **WHEN** a GPX workout was parsed with the current capabilities but its file has no timestamps
- **THEN** no update action is shown
- **AND** the page keeps its "time not recorded" state

#### Scenario: A fresh parse without a moving value offers no action

- **WHEN** a file yields a timed summary from a single timestamp but no moving duration
- **THEN** the moving value reads unavailable
- **AND** no update action is shown, because the capability is present and a retry cannot add data

#### Scenario: A failed parse can be retried

- **WHEN** the owner opens a GPX workout whose parse failed
- **THEN** the page offers the update action in a dedicated status row
- **AND** a successful retry replaces the failed state
- **AND** a retry that fails again keeps the failed state and reports the failure

#### Scenario: A stale parse can be refreshed

- **WHEN** the owner replaced a track's GPX file and the stored metadata was marked stale
- **THEN** the page offers the update action in the status row
- **AND** the action reparses the new file and restores the summary

#### Scenario: A never-parsed file can be parsed

- **WHEN** an owned GPX workout has no stored parse
- **THEN** the page offers the update action in the status row
- **AND** a successful parse fills the summary and clears the status row

#### Scenario: Manual and route-based workouts are excluded

- **WHEN** the owner opens a manual, unclassified, or route-based workout
- **THEN** no update action is shown
- **AND** its stored start, duration, and timezone are never rewritten by this action
- **AND** a route-primary workout is not mistaken for a file-based one because its resolved geometry is the route's file

#### Scenario: Another viewer sees no action

- **WHEN** a viewer who does not own the workout opens it
- **THEN** no update action is shown
- **AND** the existing durations stay visible

### Requirement: The owner promotes a secondary file to primary when no route exists

On a route-less, ready workout with several GPX files, the owner SHALL be able to make a secondary file the primary geometry. The current primary SHALL become a secondary file in the same transaction, the file-XOR-route invariant SHALL hold throughout, and the map, distance, time, and photo inference SHALL follow the new primary. A route-primary workout SHALL never offer the action, and a foreign, pending, or non-owned geometry SHALL be refused.

#### Scenario: A secondary file becomes primary

- **WHEN** the owner chooses **Make primary** on a secondary file of a route-less ready workout
- **THEN** the chosen file becomes the primary geometry
- **AND** the previous primary becomes a secondary file with its own parsed metadata
- **AND** the map, distance, total and moving time follow the new primary

#### Scenario: The previous primary keeps its own line

- **WHEN** a promotion completes
- **THEN** the previous primary file appears in the secondary list
- **AND** its parsed line is still drawn as a secondary recording
- **AND** it can be promoted back later

#### Scenario: A route-primary workout offers no promotion

- **WHEN** the owner opens a workout whose primary geometry is a route
- **THEN** no **Make primary** action is shown for its secondary files
- **AND** a direct promotion request for that workout is refused

#### Scenario: A pending or foreign geometry is refused

- **WHEN** the owner requests a promotion on a pending draft, on another user's track, or on a geometry that does not belong to the track
- **THEN** the system refuses the request with a validation or not-found result
- **AND** neither the primary nor the secondary files change

#### Scenario: A failed reparse after the swap is reported

- **WHEN** the swap succeeds but the new primary file cannot be parsed
- **THEN** the files keep the swapped state
- **AND** the action reports the failure
- **AND** the general **Update track data** action remains available on the workout

#### Scenario: Another viewer sees no action

- **WHEN** a viewer who does not own the workout opens it
- **THEN** no **Make primary** action is shown
- **AND** the stored primary and secondary files stay unchanged

### Requirement: A parsed GPX records its recording app and device

The parser SHALL record the `<gpx creator>` value as `recordingApp` and an explicitly named `device` or `deviceName` extension element as `deviceName`, as an additive `sourceInfo` object on the metadata. Both values SHALL be nullable, the object SHALL be written for a successful and a failed parse, and `TRACK_GPX_METADATA_VERSION` SHALL stay `v1`. The parser SHALL NOT infer a device from an unknown creator or from unrelated metadata. The `sourceInfo` capability SHALL join the parser capability list so an older parse becomes outdated.

#### Scenario: A creator is recorded as the app

- **WHEN** a GPX file names an app in its `<gpx creator>` attribute
- **THEN** the parsed metadata records it as `recordingApp`
- **AND** the value is trimmed and capped

#### Scenario: A device extension is recorded as the device

- **WHEN** the file carries a `device` or `deviceName` extension element, with or without a namespace prefix
- **THEN** the parsed metadata records its text as `deviceName`

#### Scenario: Unknown creator does not invent a device

- **WHEN** the file has a creator but no explicit device element
- **THEN** `deviceName` is null
- **AND** `recordingApp` keeps the creator value

#### Scenario: A file with no source still records the object

- **WHEN** the file names neither an app nor a device
- **THEN** `sourceInfo` is written with both values null
- **AND** the parser capability list includes `sourceInfo`

#### Scenario: An older parse stays readable

- **WHEN** a stored parse predates `sourceInfo`
- **THEN** its summary, map, and timeline remain readable
- **AND** it reports no source and becomes outdated for the update action

### Requirement: Track surfaces show the source and label the map legend

The public track detail page SHALL show a source badge when a device or app is known, preferring `deviceName` over `recordingApp`, and SHALL NOT duplicate the existing time-source badge for a manual workout. A multi-line map legend SHALL label each line with `deviceName`, then `recordingApp`, then `Manual route` for a manual or route-based primary, then the existing title. A single-line map SHALL keep its legend hidden.

#### Scenario: The detail page shows a known source

- **WHEN** a viewer opens a GPX workout with a parsed device or app
- **THEN** the header shows a source badge with the device name, or the app when no device exists

#### Scenario: A manual workout keeps one source badge

- **WHEN** a viewer opens a manual workout
- **THEN** the existing `Source: Manual` badge stays
- **AND** no additional source badge is shown

#### Scenario: The legend names each line

- **WHEN** a track page renders a primary line and a secondary recording
- **THEN** the legend labels the primary line by its device, app, or `Manual route`
- **AND** the secondary line uses its own device or app, falling back to `Original recording`

#### Scenario: A single line keeps no legend

- **WHEN** the map draws only one line
- **THEN** the legend stays hidden
- **AND** the line keeps its existing style

#### Scenario: An older parse offers the update action

- **WHEN** a GPX workout predates the source extraction
- **THEN** the page shows no source badge
- **AND** the general **Update track data** action is available to its owner

### Requirement: Extra files expose their parsed source and can be reparsed

The system SHALL show each track-owned secondary GPX file's parsed source — a device name or a recording app — in the Extra files list when that file's stored metadata contains it, and SHALL show no source for a file whose metadata predates the extraction. The owner of the track SHALL be able to reparse one extra file, which SHALL rebuild only that file's stored metadata, including its source, and SHALL NOT change the primary geometry, the primary distance, or the primary recording time. Every other viewer SHALL see the source line but no reparse control.

#### Scenario: An extra file shows its source

- **WHEN** a track's extra file metadata contains a device name or a recording app
- **THEN** its Extra files row shows that source with the matching `Device:` or `App:` prefix
- **AND** the map legend for that line uses the same source

#### Scenario: A legacy extra file shows no source

- **WHEN** an extra file was parsed before the source extraction and has no source metadata
- **THEN** its Extra files row shows no source
- **AND** its map legend keeps the existing `Original recording` title

#### Scenario: The owner reparses an extra file

- **WHEN** the track owner reparses one extra file
- **THEN** the system rebuilds that file's stored metadata
- **AND** the Extra files row and the map legend show the file's own source

#### Scenario: A failed reparse keeps the previous source

- **WHEN** the file cannot be fetched or parsed during a reparse
- **THEN** the stored metadata stays unchanged
- **AND** the row and the legend keep the previous source

#### Scenario: A reparse does not change the primary figures

- **WHEN** the owner reparses an extra file
- **THEN** the primary geometry, distance, and recording time stay unchanged
- **AND** only the reparsed file's row and line are affected

#### Scenario: Another viewer sees no reparse control

- **WHEN** a viewer who does not own the track opens the Extra files list
- **THEN** the source line is visible
- **AND** no reparse control is shown
