# Tasks

## 1. Schema and migration

- [x] 1.1 Update `prisma/schema.prisma`: add `fileAssetId String @unique` and the `fileAsset FileAsset @relation(fields: [fileAssetId], references: [id], onDelete: Restrict)` relation to `Photo`, remove `Photo.images`, remove `model PhotoImage`, and replace `FileAsset.photoImages` with `photo Photo?`; run `npx prisma validate` and `npx prisma generate` and confirm both succeed.
- [x] 1.2 Re-run the read-only pre-flight count on the target database (the 2026-12-21 reading was 15 photos / 15 images / 0 multi-image) and stop if `multi-image > 0`; then write the migration `prisma/migrations/<timestamp>_refactor_004_photo_single_image/migration.sql` by hand in the order from `design.md` — add nullable `fileAssetId`, the `DO` guard that raises on a multi-image photo or a photo without an image, backfill from `PhotoImage` (`ORDER BY sortOrder ASC LIMIT 1`), `SET NOT NULL`, unique index, `Restrict` foreign key, drop `PhotoImage`.
- [x] 1.3 Apply with `npx prisma migrate deploy` (do not use `migrate dev`), confirm `npx prisma migrate status` reports 48 applied migrations, `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` prints an empty script, every `Photo` row has a non-null `fileAssetId`, the unique index and foreign key exist, and `PhotoImage` is gone.

## 2. Data layer

- [x] 2.1 Update `lib/photos.ts`: `PhotoInputValues`/`NormalizedPhotoInput` carry `fileAssetId: string` instead of `fileAssetIds: string[]`; `normalizePhotoInput` trims the id and rejects an empty value; drop `PHOTO_IMAGE_MAX_COUNT` (and the uniqueness/max checks that no longer apply).
- [x] 2.2 Update `app/_data/photos.ts`: `photoListInclude` includes `fileAsset: true`; replace `ensureEligiblePhotoFileAssets`/`getPhotoImageCreateData` with a single-asset eligibility check (`ownerUserId`, `purpose: "OUTDOOR_PHOTO_IMAGE"`, `status: "ACTIVE"`, not bound to another photo through `fileAsset.photo`); `createPhoto` writes `fileAssetId`; `updatePhoto` writes `fileAssetId` directly and computes the stale-EXIF check with a one-element array; `refreshPhotoExifMetadata` reads `photo.fileAsset` and calls `parsePhotoExifMetadata` with a one-element `images` array; leave `lib/photo-exif-*.ts` untouched.
- [x] 2.3 Update the hikes data module: `app/_data/hikes/types.ts` includes read `fileAsset: true` instead of `images`; `queries.ts` `getHikePhotoOptions` selects `fileAsset { id, name }`; `internal.ts` `toHikePhotoMapMarker`/`toPublicHike` read `photo.fileAsset`; `mutations.ts` `contributePhotoToHike` takes `fileAssetId: string`, checks the asset is not bound through `fileAsset.photo`, and creates the `Photo` with `fileAssetId` (no `PhotoImage` rows); `attachPhotoToHike` and `detachPhotoFromHike` use the same eligibility shape.
- [x] 2.4 Update the remaining readers: `app/_data/files.ts` replaces `publishedHikePhotoImageInclude` with a `photo` select (`status`, `hikes.hikeId`) and checks `fileAsset.photo?.status === "PUBLISHED" && fileAsset.photo.hikes.length > 0`; `app/_data/photo-comments.ts` and `app/_data/comments.ts` read `photo.fileAsset.url`.

## 3. UI and uploads

- [x] 3.1 Set `OUTDOOR_PHOTO_IMAGE_UPLOAD_MAX_COUNT = 1` in `lib/file-upload-limits.ts` (the uploader config in `app/api/uploadthing/core.ts` already reads it) and confirm the constants' other consumers still type-check.
- [x] 3.2 Rework `components/common/photo-upload-dialog.tsx` for one image: `PhotoUploadDialogValues` carries `image: PhotoUploadDialogImage | null`, remove `multiImageOptIn` and `isMultiImageEnabled`, render one slot, uploading with a filled slot replaces it, `onBeforeUploadBegin` keeps at most one file, submit requires a title and an image.
- [x] 3.3 Update `components/hike-pages/hike-photo-contribution-form.tsx` to send `fileAssetId`; verify no opt-in checkbox remains.
- [x] 3.4 Update `components/admin-pages/photos-admin-panel.tsx`: replace `PhotoImagesField` with a single image field, prefill edit state from `photo.fileAsset`, send `fileAssetId` to `createPhoto`/`updatePhoto`, and remove the image-count column while keeping the other columns.
- [x] 3.5 Update `app/(public)/hikes/[slug]/page.tsx` to read `photo.fileAsset` (the re-exporting `/trips/[slug]` page follows automatically).

## 4. Verification

- [x] 4.1 Run the leftover grep over `app/`, `components/`, `lib/`, `scripts/`: no `photoImages`, `PhotoImage`, `images.at(0)`, `fileAssetIds`, `multiImageOptIn`, or stale `OUTDOOR_PHOTO_IMAGE_UPLOAD_MAX_COUNT = 3` remains.
- [x] 4.2 Run `npm run tsc`, a targeted `npx eslint` on the changed files, and `npx openspec validate "refactor-004-photo-single-image-transition" --strict` (with `skip_specs: true`), and confirm all pass.
- [x] 4.3 Ask the owner to run `npm run build` locally and confirm it passes.
- [x] 4.4 File the deferred browser checks as `refactor-004-photo-single-image-transition-manual-qa` in the Manual QA Follow-ups table of `openspec/backlog.md`: public trip page gallery, map markers, lightbox and comment previews still render the same photos; `/files/{id}/thumbnail` serves published photos; admin `/admin/photos` create/edit (replace image)/delete works with one slot; the contribution dialog uploads one image and creates a published photo; EXIF refresh updates `Photo.metadata`.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill (no delta specs — `skip_specs: true`).
- Add the completed `refactor-004-photo-single-image-transition` row to `openspec/refactor-history.md`, remove the `photo-single-image-transition` row from `openspec/refactor-backlog.md`, and mark the photo-library group progress in `openspec/backlog.md` (next: `outdoor-photo-library-foundation`).
