# Proposal

## Why

`research-006` settled the photo library as a layer over the existing `Photo` entity, with albums as the grouping mechanism, but nothing of that substrate exists yet: there is no `Album` table, no way to group photos, no image dimensions recorded on `FileAsset`, and the guest-access predicate in `app/_data/files.ts` knows only the published-trip branch. `refactor-004` collapsed `Photo` to one image per row on 2026-12-21, which is the shape this foundation builds on. This is slice 2 of the photo-library group and the prerequisite for `outdoor-my-photos-page` and `outdoor-photos-public-gallery`.

## What Changes

- Add the album substrate: an owner-scoped `Album` (`title`, `description?`, `status` `DRAFT`/`PUBLISHED`) and the typed `AlbumToPhotos` join (`position`, dense per album with a two-phase normalize), with `Photo` and `User` back-relations.
- Add owner-scoped album server actions (`app/_data/photo-albums.ts`): list and read the owner's albums, create, rename/describe, publish/unpublish, delete, add an owned photo at the end, remove a photo and renormalize positions, and reorder the album's photos.
- Add nullable `FileAsset.width` and `FileAsset.height` and capture them in the upload completion of the two image uploaders (`outdoorPhotoImageUploader`, `savedItemImageUploader`) with a best-effort `sharp` metadata read; unreadable dimensions stay `null` and never fail the upload.
- Extend the file-access predicate in `app/_data/files.ts`: a published photo that belongs to a published album is guest-servable as a thumbnail (public cache) and full-size only for an authenticated session, mirroring the published-trip branch. No `FileAssetVisibility` value is ever written by publish or unpublish.
- Correct the stale outdoor-photo upload-route requirement while touching it: the route accepts one image (not one to three) from an authenticated user, and records the captured dimensions.

### Non-goals

- Any page or UI in this slice: no `/my/photos`, no public album gallery, no album dialog. The owner page is `outdoor-my-photos-page`; the public view is `outdoor-photos-public-gallery`.
- Uploading a photo from the library itself — `createPhoto` stays administrator-only in this slice; the library upload action arrives with the owner page.
- Attaching an album to a trip, inline album rendering on trip pages, album slugs or public album routes.
- Visibility transitions, stored renditions, a `LIBRARY_PHOTO_IMAGE` purpose, or a second photo entity.
- Orphan retirement on delete/detach (`photo-asset-orphan-sweep`), provider storage purge, `PostImage` retirement, or the guest full-size download decision.

## Capabilities

### Modified Capabilities

- `outdoor-photos`: adds the owner-scoped album substrate and its management actions; extends the publication requirement so a published photo in a published album is guest-servable as a thumbnail, with no standalone public gallery yet.
- `file-sharing-structure`: the outdoor-photo upload route records one upload per call (correcting the stale one-to-three wording) and captures nullable image dimensions on the `FileAsset`.

## Impact

- **Schema and migration**: `prisma/schema.prisma` — `AlbumStatus` enum, `Album`, `AlbumToPhotos`, `Photo.albums`, `User.albums`, `FileAsset.width`, `FileAsset.height`; one additive migration.
- **Data layer**: new `app/_data/photo-albums.ts`; `app/_data/files.ts` (dimension inputs on `recordUploadThingFileAsset`, album branch in the access include and predicate).
- **Uploads**: `lib/image-dimensions.ts` (new, `sharp`-based best-effort read), `app/api/uploadthing/core.ts` for the two image uploaders.
- **Specs**: deltas for `outdoor-photos` and `file-sharing-structure`.
- **No new dependency** (`sharp` is already used by the thumbnail route), **no route, no UI, no data backfill**.
