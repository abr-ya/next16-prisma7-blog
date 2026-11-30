# Tasks

## 1. Upload route

- [x] 1.1 Add `SAVED_ITEM_IMAGE_UPLOAD_MAX_SIZE` (4 MB), `SAVED_ITEM_IMAGE_UPLOAD_MAX_BYTES`, and a one-file count to `lib/file-upload-limits.ts`.
- [x] 1.2 Add `savedItemImageUploader` to `app/api/uploadthing/core.ts`: session middleware, `canUserUploadGeneralFiles` quota check, and `recordUploadThingFileAsset` with `purpose: "PREVIEW_IMAGE"` and `visibility: "PRIVATE"`; return `{ fileAssetId }`.

## 2. Data layer

- [x] 2.1 Add `imageFileAsset: { select: { id: true } }` to `savedItemListSelect` and the derived `SavedItemListItem` type.
- [x] 2.2 Add `imageFileAssetId?: string | null` to `SavedItemValues`.
- [x] 2.3 In `updateSavedItem`, treat the field by presence: omitted keeps the current image, `null` clears it, a string is validated against `ownerUserId`, `purpose: "PREVIEW_IMAGE"`, and `status: "ACTIVE"` before it is stored; a mismatch returns `VALIDATION` and changes nothing.
- [x] 2.4 Confirm the URL recomputation and `createSavedItem` never touch `imageFileAssetId`, and that replacing an image does not delete the previous asset.

## 3. Interface

- [x] 3.1 Add a client image control used by the edit dialog: upload through `savedItemImageUploader`, read `serverData.fileAssetId`, preview through `/files/<id>/thumbnail`, and support replace and remove.
- [x] 3.2 Render the image section in `saved-item-form-dialog.tsx` for the edit flow only; capture stays image-less.
- [x] 3.3 Add the row thumbnail to `saved-item-columns.tsx`: owner image first, then the derived YouTube thumbnail for a `VIDEO` item, then a placeholder.
- [x] 3.4 Add the new labels to `app/i18n/locales/{en,ru}/workspace.json` under `saved`.

## 4. Thumbnail access

- [x] 4.1 Keep `isThumbnailEligibleFileAsset` for published photos and add a separate owner-preview predicate for `PREVIEW_IMAGE`.
- [x] 4.2 Extend `getFileAssetForThumbnail` to allow the owner of an `ACTIVE` `PREVIEW_IMAGE` asset and keep the published-photo and administrator paths unchanged.
- [x] 4.3 Make the thumbnail route's `Cache-Control` conditional: public for a published hike photo, `private` for an owner-only asset, non-cacheable on error.
- [x] 4.4 Confirm no other surface (the photo panel, the hike galleries) starts accepting a `PREVIEW_IMAGE` asset.

## 5. Verification

- [x] 5.1 Run `npm run tsc`.
- [x] 5.2 Run `npm run lint` and targeted `npx eslint` for the changed components and the route.
- [x] 5.3 Run `npx openspec validate feature-164-saved-items-image --strict`.
- [x] 5.4 Run a production build, or ask the owner to run it locally.
- [x] 5.5 Browser check: the owner verified on 2026-11-29 that a saved YouTube link shows its derived thumbnail; the upload, replace, remove, placeholder, denial, and cache-header cases are deferred to `feature-164-saved-items-image-manual-qa`.
- [x] 5.6 File the deferred browser checks as `feature-164-saved-items-image-manual-qa` in `openspec/backlog.md`.
