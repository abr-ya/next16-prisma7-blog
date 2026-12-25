# Proposal

## Why

`feature-168` shipped the album substrate (`Album`, `AlbumToPhotos`, owner-scoped actions) and `refactor-004` made `Photo` single-image, but an ordinary owner has no surface for any of it: the only place to manage photos is the administrator-only `/admin/photos` (cross-user, `requireAdmin`), photo upload goes through the admin dialog or the trip contribution flow, and albums exist only as server actions no page calls. A signed-in user cannot yet upload a photo into their own library, group their own photos into an album, publish the album, or refresh EXIF on a library photo. This is slice 4 of the photo-library group: the owner-facing library surface at `/my/photos`.

## What Changes

- Add the owner page `/my/photos` in the public `/my` family — session-gated, server-checked owner scoping, wide layout — reached from a new **My photos** entry in the user menu.
- Add an owner-scoped photo action module (`app/_data/my-photos.ts`): list the caller's own photos, create a photo from an uploaded `OUTDOOR_PHOTO_IMAGE` asset (title, optional description, `DRAFT`/`PUBLISHED`), edit one's own photo, delete one's own photo, and refresh EXIF metadata on one's own photo. Administrator `app/_data/photos.ts` actions keep their behavior; the shared asset-eligibility check is extracted once.
- Add the library UI on the page: the owner's photos with a thumbnail, title, status, EXIF state, and edit / refresh / delete actions plus an upload dialog reusing the shared `PhotoUploadDialog`; and the owner's albums with create, rename/describe, publish/unpublish, delete, and per-album membership management (add own photos, remove, reorder) calling the existing `app/_data/photo-albums.ts` actions.
- Localize the new page, panel, and dialog copy in English and Russian; add **My photos** to the user menu and to the localized owner-page list.

### Non-goals

- **Attaching library photos to trips from this page.** `attachPhotoToHike` / `detachPhotoFromHike` / `reorderHikePhotos` are administrator-only cross-user actions in the access matrix (`docs/workspace-access-policy.md`); an owner-scoped "attach my own photo to my own trip" workflow is its own slice with its own policy and spec update. It is filed as a follow-up candidate.
- **Coordinate review for library photos.** Review is anchored on a trip's track timeline (`getPhotoDetailAccess` takes `hikeId` + `photoId`); unattached library photos have no trip context. Once the attach follow-up lands, the existing trip-page review covers them.
- Album-to-trip attachment, inline album rendering on trip pages, a public album gallery, album slugs or public album routes (`outdoor-photos-public-gallery`).
- Orphan retirement on delete/detach and provider storage purge (`photo-asset-orphan-sweep`, `file-asset-storage-purge`); deleting a photo keeps today's behavior and leaves its asset untouched.
- Localizing the shared `PhotoUploadDialog` strings (hardcoded English today for every caller, like the shared trip dialog).
- Filters, search, drag-and-drop ordering (up/down controls ship in v1; richer ordering is the `outdoor-photo-manual-ordering` candidate), stored renditions.
- Any schema or migration change — `feature-168` already added the tables and columns.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `outdoor-photos`: adds owner-scoped photo library management (list, upload/create, edit, delete, EXIF refresh) and the `/my/photos` surface for managing albums and their membership.
- `workspace-localization`: the signed-in user menu gains **My photos** and the owner-page title list gains `/my/photos`, with English and Russian values.
- `workspace-access-policy`: ordinary users may create, read, update, and delete their own photos, and the access matrix documents the new owner actions.

## Impact

- **New route**: `/my/photos`.
- **Data layer**: new `app/_data/my-photos.ts`; a shared asset-eligibility helper extracted from `app/_data/photos.ts`; reuse of `app/_data/photo-albums.ts`.
- **UI**: new owner photos panel/dialogs under `components/admin-pages/` following the owner-panel convention; reuse of `PhotoUploadDialog`, `ConfirmDialog`, `DataTable`/badges.
- **Existing surfaces**: `components/blog-pages/navbar-user-menu.tsx`, `app/i18n/locales/{en,ru}/navigation.json` and `workspace.json`, `docs/workspace-access-policy.md`, and the workspace access-policy check script.
- **No schema change, no migration, no new dependency, no public surface.**
