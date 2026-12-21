# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
