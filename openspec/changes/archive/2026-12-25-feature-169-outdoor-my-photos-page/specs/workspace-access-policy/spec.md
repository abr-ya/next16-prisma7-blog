# Spec Delta

## MODIFIED Requirements

### Requirement: Server actions enforce ownership and administrator override

The system SHALL enforce the access matrix independently of UI visibility for audited workspace mutations. A `user` MAY create owner-scoped posts, tracks, trips, and photos and MAY read, update, or delete only records they own. An `admin` MAY perform the explicitly listed cross-user, media-association, file-lifecycle, map-review, and global-control actions. Accepted trip participation SHALL grant only the separately defined trip contribution capabilities.

#### Scenario: User updates own content

- **WHEN** a signed-in `user` submits an update for a post, track, trip, or photo they own
- **THEN** the system permits the update according to that content type's normal validation

#### Scenario: User creates and manages their own library photo

- **WHEN** a signed-in `user` uploads, updates, deletes, or refreshes EXIF metadata for a photo they own
- **THEN** the system permits the action under that content type's normal validation
- **AND** another user attempting the same action on that photo is denied

#### Scenario: User attempts another user's content mutation

- **WHEN** a signed-in `user` submits a read, update, delete, or association mutation targeting content owned by another user
- **THEN** the system denies the request
- **AND** it does not disclose protected content or change its ownership

#### Scenario: Photo owner works with their own linked photo metadata

- **WHEN** a signed-in `user` requests EXIF extraction or coordinate review for their own photo linked to the named published trip
- **THEN** the system permits the action after it confirms photo ownership and the published trip/photo linkage
- **AND** a trip creator who does not own the photo and an accepted participant remain denied

#### Scenario: User attempts administrator-only media or file control

- **WHEN** a signed-in `user` directly invokes an audited administrator-only cross-user photo, file, map-review, or global-control action
- **THEN** the system denies the request
- **AND** it does not change the protected resource

#### Scenario: Accepted participant uses trip contribution

- **WHEN** an accepted trip participant uses an explicitly supported public trip contribution workflow
- **THEN** the system grants only that trip-scoped contribution capability
- **AND** it does not grant personal-workspace access to the trip owner's records or administrator controls
