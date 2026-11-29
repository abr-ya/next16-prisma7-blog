# Tasks

## 1. Upload route

- [ ] 1.1 Add `SAVED_ITEM_IMAGE_UPLOAD_MAX_SIZE` (4 MB), `SAVED_ITEM_IMAGE_UPLOAD_MAX_BYTES`, and a one-file count to `lib/file-upload-limits.ts`.
- [ ] 1.2 Add `savedItemImageUploader` to `app/api/uploadthing/core.ts`: session middleware, `canUserUploadGeneralFiles` quota check, and `recordUploadThingFileAsset` with `purpose: "PREVIEW_IMAGE"` and `visibility: "PRIVATE"`; return `{ fileAssetId }`.

## 2. Data layer

- [ ] 2.1 Add `imageFileAsset: { select: { id: true } }` to `savedItemListSelect` and the derived `SavedItemListItem` type.
- [ ] 2.2 Add `imageFileAssetId?: string | null` to `SavedItemValues`.
- [ ] 2.3 In `updateSavedItem`, treat the field by presence: omitted keeps the current image, `null` clears it, a string is validated against `ownerUserId`, `purpose: "PREVIEW_IMAGE"`, and `status: "ACTIVE"` before it is stored; a mismatch returns `VALIDATION` and changes nothing.
- [ ] 2.4 Confirm the URL recomputation and `createSavedItem` never touch `imageFileAssetId`, and that replacing an image does not delete the previous asset.

## 3. Interface

- [ ] 3.1 Add a client image control used by the edit dialog: upload through `savedItemImageUploader`, read `serverData.fileAssetId`, preview through `/files/<id>/thumbnail`, and support replace and remove.
- [ ] 3.2 Render the image section in `saved-item-form-dialog.tsx` for the edit flow only; capture stays image-less.
- [ ] 3.3 Add the row thumbnail to `saved-item-columns.tsx`: owner image first, then the derived YouTube thumbnail for a `VIDEO` item, then a placeholder.
- [ ] 3.4 Add the new labels to `app/i18n/locales/{en,ru}/workspace.json` under `saved`.

## 4. Thumbnail access

- [ ] 4.1 Keep `isThumbnailEligibleFileAsset` for published photos and add a separate owner-preview predicate for `PREVIEW_IMAGE`.
- [ ] 4.2 Extend `getFileAssetForThumbnail` to allow the owner of an `ACTIVE` `PREVIEW_IMAGE` asset and keep the published-photo and administrator paths unchanged.
- [ ] 4.3 Make the thumbnail route's `Cache-Control` conditional: public for a published hike photo, `private` for an owner-only asset, non-cacheable on error.
- [ ] 4.4 Confirm no other surface (the photo panel, the hike galleries) starts accepting a `PREVIEW_IMAGE` asset.

## 5. Verification

- [ ] 5.1 Run `npm run tsc`.
- [ ] 5.2 Run `npm run lint` and targeted `npx eslint` for the changed components and the route.
- [ ] 5.3 Run `npx openspec validate feature-164-saved-items-image --strict`.
- [ ] 5.4 Run a production build, or ask the owner to run it locally.
- [ ] 5.5 Browser check: upload, replace, and remove; a video item showing the derived thumbnail; a generic item showing the placeholder; another owner and an anonymous visitor denied on the thumbnail; the private cache header on the owner-only response.
- [ ] 5.6 File any deferred browser checks as a manual QA candidate in `openspec/backlog.md`; do not create images or saved items in shared data.
