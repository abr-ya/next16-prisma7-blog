# Proposal

## Why

feature-162 shipped the private capture list, but every row is text: a saved video shows no preview, and a saved link cannot carry the one small image the owner asked for. The schema already has a nullable `SavedItem.imageFileAssetId`, `FileAsset` already declares the unused `PREVIEW_IMAGE` purpose, and the storage quota already exists. This slice adds the missing path — an upload that records a private asset, the detail-view image control, and a list thumbnail — without a migration.

## What Changes

- Add an authenticated UploadThing route `savedItemImageUploader` that accepts one image, checks the existing per-user storage quota, and records a `FileAsset` with `purpose: "PREVIEW_IMAGE"` and `visibility: "PRIVATE"`, owned by the session user. The route returns the new `fileAssetId`.
- Extend the saved-item data layer: the list payload includes the image asset id, and `updateSavedItem` accepts `imageFileAssetId` with three states — omitted keeps the current image, `null` clears it, a string sets it after an ownership, purpose, and status check.
- Add the image control to the existing edit dialog: upload, replace, and remove. Capture still creates an image-less item.
- Show a row thumbnail: the owner image through the app-owned `/files/<id>/thumbnail`, the derived YouTube thumbnail for a `VIDEO` item without an owner image, and a placeholder otherwise.
- Extend the thumbnail route so an `ACTIVE` `PREVIEW_IMAGE` asset is served to its owner or an administrator, with a private cache header; published hike photos keep their current behavior.
- Localize the new labels in English and Russian.

### Non-goals

- **Multiple images, ordering, or albums.** The FK is single by design; the join table is media-layer work.
- **Deleting the previous `FileAsset`.** Replacing or removing an item's image detaches the reference and leaves the asset in the owner's file list; orphan cleanup belongs to `outdoor-photo-albums-structure`.
- **Pasted third-party image URLs or remote fetching.** No arbitrary URL is rendered or downloaded.
- **Derivatives storage.** The thumbnail is produced on demand by the existing route, not stored.
- **Promotion, publication, folders, tags, or search.** Slice 2 only adds the image.
- **A schema change or migration.** `SavedItem.imageFileAssetId` and the purpose enum already exist.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `saved-items`: one owner image per item, the row thumbnail, and the privacy rules around an owner-scoped `PREVIEW_IMAGE` asset.

## Impact

- `lib/file-upload-limits.ts` — a saved-item image size and count constant.
- `app/api/uploadthing/core.ts` — one new route.
- `app/_data/saved-items.ts` — the image in the list select and the update validation.
- `components/admin-pages/saved-item-form-dialog.tsx`, `saved-item-columns.tsx`, and a new client image control — the detail view and the row thumbnail.
- `app/_data/files.ts`, `lib/file-thumbnail.ts`, and `app/files/[fileId]/thumbnail/route.ts` — owner access and the cache header for an owner-only asset.
- `app/i18n/locales/{en,ru}/workspace.json` — the new labels.
- No schema, migration, or public-page change.
