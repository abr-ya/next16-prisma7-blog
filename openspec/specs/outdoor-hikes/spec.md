## Purpose

Defines the first hike content capability: storing hikes, managing them from admin, and showing published hike pages publicly before tracks, photos, maps, and richer outdoor workflows are added.

## Requirements

### Requirement: Legacy hike terminology remains URL-compatible

The system SHALL preserve legacy hike URLs as compatibility entry points while the primary user-facing domain is Trips.

#### Scenario: Existing hike link remains usable

- **WHEN** a visitor follows an existing `/hikes/[slug]` link
- **THEN** the system permanently redirects to `/trips/[slug]`
- **AND** it does not expose a duplicate public detail page at the legacy URL

### Requirement: Hike records store core trip information

The system SHALL store hikes with title, unique slug, optional description, start date, end date, type, publication status, owner, creation timestamp, and update timestamp.

#### Scenario: Hike has required fields

- **WHEN** an authenticated admin creates a hike with valid title, slug, start date, end date, type, and status
- **THEN** the system stores the hike with those values
- **AND** it records the creating user and timestamps

#### Scenario: Hike date range is invalid

- **WHEN** an authenticated admin submits a hike whose end date is earlier than its start date
- **THEN** the system rejects the save with a validation error
- **AND** it does not persist the invalid date range

#### Scenario: Hike slug conflicts

- **WHEN** an authenticated admin submits a hike slug that is already used by another hike
- **THEN** the system rejects the save with a validation error
- **AND** it preserves the existing hike using that slug

### Requirement: Admin can manage hikes

The system SHALL provide an authenticated admin page for listing, creating, editing, and deleting hike records.

#### Scenario: Admin opens hikes page

- **WHEN** an authenticated admin opens `/admin/hikes`
- **THEN** the page displays stored hikes with title, date range, type, status, and updated timestamp

#### Scenario: Admin creates hike

- **WHEN** an authenticated admin submits a valid new hike from the admin UI
- **THEN** the hike appears in the admin hikes list
- **AND** the admin can continue editing it later

#### Scenario: Admin edits hike

- **WHEN** an authenticated admin updates editable fields for an existing hike
- **THEN** the system persists the changes
- **AND** it preserves the hike identity

#### Scenario: Admin deletes hike

- **WHEN** an authenticated admin deletes a hike
- **THEN** the hike is removed from admin and public hike lists

### Requirement: Public can browse published hikes

The system SHALL provide public hike listing and detail pages that expose only published hikes.

#### Scenario: Visitor opens public hikes listing

- **WHEN** a visitor opens `/hikes`
- **THEN** the page lists published hikes with title, date range, type, and summary text when available

#### Scenario: Visitor opens public hike detail

- **WHEN** a visitor opens `/hikes/[slug]` for a published hike
- **THEN** the page displays the hike title, description when available, date range, and type

#### Scenario: Visitor requests draft hike

- **WHEN** a visitor opens `/hikes/[slug]` for a draft or missing hike
- **THEN** the system returns the same not-found behavior used for unavailable public content

### Requirement: Hikes are discoverable in admin navigation

The system SHALL expose the hike admin page through the admin navigation for authenticated admins.

#### Scenario: Admin sees hikes navigation item

- **WHEN** an authenticated admin opens the admin area
- **THEN** the admin navigation includes a Hikes link that points to `/admin/hikes`

### Requirement: Public hike detail uses a wide content container

The system SHALL render published hike detail pages in a wide content container so the route map, linked-track list, and photo gallery can use more horizontal space than the default public prose column, while keeping the hike title, type, date range, and description on a narrower readable measure.

#### Scenario: Visitor opens hike detail with map and photos

- **WHEN** a visitor opens `/hikes/[slug]` for a published hike that shows a route map or a photo gallery
- **THEN** the map and photo gallery occupy the wide hike-detail content container
- **AND** that container is wider than the default public prose column used for title and description
- **AND** the hike title, type, date range, and description remain on the narrower readable measure

#### Scenario: Visitor opens hike detail without map or photos

- **WHEN** a visitor opens `/hikes/[slug]` for a published hike that has no route map and no photo gallery
- **THEN** the page remains usable with title, type, date range, and description on the narrower readable measure
- **AND** it does not show an empty wide media shell

#### Scenario: Other public pages keep the default prose column

- **WHEN** a visitor opens a public page that is not `/hikes` or `/hikes/[slug]`
- **THEN** that page keeps the default public prose column
- **AND** it does not inherit the wide hike content container

### Requirement: Public hike listing uses the wide content container

The system SHALL render the public hike listing in the same wide content container as hike detail and show published hike cards in up to three columns on medium-or-wider viewports.

#### Scenario: Visitor opens hike listing with published hikes

- **WHEN** a visitor opens `/hikes` and at least one published hike exists
- **THEN** the listing occupies the wide content container
- **AND** hike cards show up to three cards per row on a medium-or-wider viewport
- **AND** a narrow viewport still stacks those cards in a single column

#### Scenario: Visitor opens empty hike listing

- **WHEN** a visitor opens `/hikes` and no published hikes exist
- **THEN** the page remains usable with the empty-state message in the wide content container

### Requirement: Eligible users can create trips from the public Trips listing

The system SHALL display an `Add Trip` control on the public `/trips` listing for every visitor. The control SHALL be enabled only for an authenticated user who is currently authorized by the existing trust and quota rules to create a trip, and SHALL otherwise remain disabled with localized, adjacent, user-actionable feedback that identifies whether sign-in, account verification/sufficient trust, or available verified-account trip capacity is required. Eligible users SHALL receive a creation dialog with title, slug, description, start date, end date, type, and Draft/Published status. The public dialog and administrator trip create/edit flow SHALL use the same field validation and accepted values while preserving their existing surface-specific authorization.

#### Scenario: Anonymous visitor views the Trips listing

- **WHEN** an anonymous visitor opens `/trips`
- **THEN** the page displays a disabled `Add Trip` control
- **AND** adjacent localized feedback explains that sign-in is required
- **AND** the visitor cannot open the creation dialog or create a trip

#### Scenario: Account without sufficient trust views the Trips listing

- **WHEN** a signed-in non-administrator user with `NEW` or `RESTRICTED` trust opens `/trips`
- **THEN** the page displays a disabled `Add Trip` control
- **AND** adjacent localized feedback explains that account verification or sufficient trust is required
- **AND** it does not expose a form that could bypass the server trust gate

#### Scenario: Verified account reaches the trip quota

- **WHEN** a signed-in `VERIFIED` user already owns the allowed number of live trips and opens `/trips`
- **THEN** the page displays a disabled `Add Trip` control
- **AND** adjacent localized feedback explains that the trip limit has been reached
- **AND** it does not expose another user's trip, quota, or trust information

#### Scenario: Eligible user creates a published trip

- **WHEN** a `TRUSTED` user, an under-quota `VERIFIED` user, or an administrator submits valid trip fields with Published status from `/trips`
- **THEN** the system creates a trip owned by that user through the existing server-authoritative creation flow
- **AND** the user is sent to the new public `/trips/[slug]` page
- **AND** existing slug, date-range, trust, quota, and ownership validation remains enforced on the server

#### Scenario: Eligible user creates a draft trip

- **WHEN** an eligible user submits valid trip fields with Draft status from `/trips`
- **THEN** the system creates a draft trip owned by that user through the existing server-authoritative creation flow
- **AND** the user is sent to the existing owner-scoped `/admin/trips` workspace to manage that draft
- **AND** the draft remains unavailable on public trip routes

#### Scenario: Creation authority changes after the listing loads

- **WHEN** a visitor submits the public creation form after their trust or quota state has changed
- **THEN** the server reevaluates the existing creation authority before writing the trip
- **AND** an ineligible submission creates no trip and receives safe actionable feedback

#### Scenario: Administrator continues using trip management

- **WHEN** an administrator creates or edits a trip from the authenticated workspace
- **THEN** the existing administrator form retains title, slug, description, date, type, and status behavior
- **AND** administrator-specific management controls and cross-user boundaries remain unchanged

### Requirement: Owners manage their own trips on /my/trips

The system SHALL provide an authenticated owner page at `/my/trips` that lists the trip records the signed-in owner created, both draft and published, and lets that owner create, edit, and delete only those trips. It SHALL show no other owner's trip.

#### Scenario: Owner opens the trips page

- **WHEN** a signed-in owner opens `/my/trips`
- **THEN** the page lists only that owner's trips, drafts and published alike
- **AND** each row shows the title, the date range, the type, the status, and the counts of linked tracks and photos

#### Scenario: Draft row offers no public destination

- **WHEN** an owner's trip is a draft
- **THEN** its row shows no link to a public trip page
- **AND** the same row stays editable and deletable

#### Scenario: Published row links to its public page

- **WHEN** an owner's trip is published
- **THEN** its row links to `/trips/[slug]` for that trip

#### Scenario: Owner creates a draft from the owner page

- **WHEN** an eligible owner submits valid trip fields with draft status from `/my/trips`
- **THEN** the system creates a draft trip owned by that owner through the existing server-authoritative creation flow
- **AND** the trip appears in that owner's list
- **AND** it remains unavailable on public trip routes

#### Scenario: Owner creates a published trip from the owner page

- **WHEN** an eligible owner submits valid trip fields with published status from `/my/trips`
- **THEN** the system creates a trip owned by that owner through the existing server-authoritative creation flow
- **AND** the trip appears in that owner's list and has a public `/trips/[slug]` page
- **AND** the existing slug, date-range, trust, and quota validation remains enforced on the server

#### Scenario: Owner edits a trip

- **WHEN** an owner submits changed fields for one of their trips from `/my/trips`
- **THEN** the system persists the changes on that trip
- **AND** it preserves the trip's identity and ownership

#### Scenario: Owner deletes a trip

- **WHEN** an owner confirms the deletion of one of their trips from `/my/trips`
- **THEN** the system removes that trip from the owner's list and from public trip routes
- **AND** every other trip, of that owner and of every other owner, stays unchanged

#### Scenario: Another owner's trip is out of reach

- **WHEN** a signed-in owner tries to edit or delete a trip owned by somebody else
- **THEN** the system refuses the operation
- **AND** it leaves that trip unchanged

#### Scenario: Anonymous visitor requests the owner trips page

- **WHEN** an unauthenticated visitor requests `/my/trips`
- **THEN** the system requires authentication instead of rendering the page
- **AND** it returns no trip

#### Scenario: Ineligible account sees a disabled create control

- **WHEN** a signed-in owner without sufficient trust, or a verified owner at the trip quota, opens `/my/trips`
- **THEN** the create control is disabled with localized feedback naming the reason
- **AND** a direct creation call is still refused by the server
