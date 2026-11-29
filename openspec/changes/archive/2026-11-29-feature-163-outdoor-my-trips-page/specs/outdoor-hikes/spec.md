# Spec Delta

## ADDED Requirements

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
