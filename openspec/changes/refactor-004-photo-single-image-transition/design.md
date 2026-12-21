# Design

## Context

See `proposal.md` — Why, and `research-006` §2–§3.7 for the full inventory. The facts that shape this slice:

- `Photo` (`prisma/schema.prisma:605-623`) relates to `PhotoImage[]`; `PhotoImage` (`:652-663`) holds `photoId`, `fileAssetId @unique`, `sortOrder` with `@@unique([photoId, sortOrder])` and an `onDelete: Restrict` file-asset FK. `FileAsset` (`:694-725`) has the `photoImages PhotoImage[]` back-relation.
- Every read already selects the first image: the public page uses `photo.images.at(0)?.fileAsset` (`app/(public)/hikes/[slug]/page.tsx:109`), map markers and public projection read `images.at(0)` (`app/_data/hikes/internal.ts:171,401`), photo options select `images[0]` (`app/_data/hikes/queries.ts:107-111`), and comment previews read `photo.images[0]?.fileAsset.url` (`app/_data/photo-comments.ts:115`, `app/_data/comments.ts:89`). The admin panel renders `photo.images.at(0)` and maps all images into its edit state (`components/admin-pages/photos-admin-panel.tsx:102,110,563`).
- The write side carries the bundle: `createPhoto`/`updatePhoto` validate `fileAssetIds[]` (`app/_data/photos.ts:102-165,187-285`), `refreshPhotoExifMetadata` parses `photo.images` as an array (`:298-356`), `contributePhotoToHike` creates `PhotoImage` rows (`app/_data/hikes/mutations.ts:237-310`), and `app/_data/files.ts:235-266,290,327` reaches the photo through `photoImages`.
- `lib/photos.ts` normalizes `fileAssetIds` with `PHOTO_IMAGE_MIN_COUNT = 1`, `PHOTO_IMAGE_MAX_COUNT = 3`; `lib/file-upload-limits.ts:10` sets `OUTDOOR_PHOTO_IMAGE_UPLOAD_MAX_COUNT = 3`; `app/api/uploadthing/core.ts` passes it to `outdoorPhotoImageUploader`.
- `PhotoUploadDialog` (`components/common/photo-upload-dialog.tsx`) holds the `feature-095` opt-in (`multiImageOptIn`, `isMultiImageEnabled`, lines 35-43, 92-107) and a multi-slot image grid.
- EXIF parsing is deliberately array-shaped: `PhotoExifSourceImage[]` in `lib/photo-exif-metadata.ts` / `lib/photo-exif-parser.ts`, exercised by `scripts/check-photo-exif-capture-summary.ts`.
- **Measured on the Neon database on 2026-12-21:** `photos total: 15`, `images total: 15`, `multi-image: 0`.

## Goals / Non-Goals

**Goals:**

- One `Photo` owns exactly one `FileAsset` through `Photo.fileAssetId @unique` (`Restrict`), and `PhotoImage` is gone.
- The migration is safe to run on the live database: it backfills every photo's single image, and refuses instead of dropping data if it ever meets a multi-image photo or a photo without an image.
- Every call site and UI reads and writes a single image, with the same rendering contract as today (the one image the surfaces already showed).
- The EXIF parser and metadata helpers are not reshaped; the caller passes a one-element array.

**Non-Goals:**

- Album/library tables, owner library page, public gallery, orphan sweep, storage purge, `width`/`height` capture, `PostImage` retirement.
- Splitting multi-image rows. Measured 0 on prod; the guard raises with a clear message and the split procedure lives in `research-006` §3.7 for any database that triggers it.
- Removing `feature-095` as a historical archive or editing its history entry; only its runtime opt-in goes away.

## Decisions

### 1. Fold the FK onto `Photo` and drop `PhotoImage`

```prisma
model Photo {
  // ...
  fileAssetId String    @unique
  fileAsset   FileAsset @relation(fields: [fileAssetId], references: [id], onDelete: Restrict)
}

model FileAsset {
  // ...
  photo Photo?
}
```

`PhotoImage` is deleted. **Why:** a join table for a cardinality of one is dead structure; it carries `sortOrder` and `@@unique([photoId, sortOrder])` for ordering that no longer exists. **Alternative considered:** keep `PhotoImage` as a 1:1 join with `@@unique([photoId])` — rejected by `research-006` §3.7 for the same reason: a join with nothing to join.

### 2. Hand-written data-carrying migration with a guard, not a bare `migrate diff`

Prisma's generated diff for this schema change would add a `NOT NULL` column without a default and drop `PhotoImage` before any backfill. The migration is written by hand in this order:

```sql
-- 1. nullable column
ALTER TABLE "Photo" ADD COLUMN "fileAssetId" TEXT;

-- 2. refuse to lose data if this database is not the measured shape
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "PhotoImage" GROUP BY "photoId" HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Photo rows with more than one PhotoImage exist; apply the research-006 split procedure before this migration';
  END IF;

  IF EXISTS (
    SELECT 1 FROM "Photo" p
    WHERE NOT EXISTS (SELECT 1 FROM "PhotoImage" pi WHERE pi."photoId" = p."id")
  ) THEN
    RAISE EXCEPTION 'Photo rows without an image exist; resolve them before this migration';
  END IF;
END $$;

-- 3. backfill the one image per photo
UPDATE "Photo" p
SET "fileAssetId" = (
  SELECT pi."fileAssetId"
  FROM "PhotoImage" pi
  WHERE pi."photoId" = p."id"
  ORDER BY pi."sortOrder" ASC
  LIMIT 1
);

-- 4. enforce one image per photo
ALTER TABLE "Photo" ALTER COLUMN "fileAssetId" SET NOT NULL;
CREATE UNIQUE INDEX "Photo_fileAssetId_key" ON "Photo"("fileAssetId");
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_fileAssetId_fkey"
  FOREIGN KEY ("fileAssetId") REFERENCES "FileAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. retire the join table
DROP TABLE "PhotoImage";
```

**Why the guard:** the split procedure needs new `Photo` rows, suffixed titles, appended `HikesToPhotos` positions, and fresh EXIF parses; encoding all of that in SQL for zero rows would be untested code. The guard fails cleanly before any destructive step if the assumption ever breaks. The current database was measured at 15 photos / 15 images / 0 multi-image, so on prod the guard passes and step 3 copies each photo's only image.

**Applying:** create the migration folder, run `npx prisma migrate deploy`, then confirm `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` is empty and `prisma migrate status` shows the new migration (48 total). `prisma migrate dev` is not used because of the known `feature-112` checksum drift.

**Rollback:** before applying, revert the commit. After applying, recreate `PhotoImage`, insert one row per photo from `Photo.fileAssetId` with `sortOrder = 0`, drop the column and index — no split row exists, so this restores the pre-migration shape exactly.

### 3. Keep the EXIF helpers array-shaped

`refreshPhotoExifMetadata` passes `[{ fileAssetId, fileKey, sortOrder: 0, url }]` to `parsePhotoExifMetadata`, and `updatePhoto` passes the same one-element list to `markPhotoExifMetadataStale`. **Why:** `lib/photo-exif-parser.ts`, `lib/photo-exif-metadata.ts`, and `scripts/check-photo-exif-capture-summary.ts` are tested and untouched; the metadata blob's `images` list holds one entry, which the existing reader already handles. **Alternative considered:** flattening the parser to a single image — a wider change to EXIF code for no behavioral gain.

### 4. Single-asset action contract

- `PhotoInputValues` / `NormalizedPhotoInput` (`lib/photos.ts`) carry `fileAssetId: string` instead of `fileAssetIds: string[]`; `normalizePhotoInput` trims it and rejects an empty value with the existing "At least one photo image is required" rule.
- `PhotoActionValues` (`app/_data/photos.ts`) gains `fileAssetId?: string | null`; `ensureEligiblePhotoFileAsset` (replacing `ensureEligiblePhotoFileAssets`) fetches one asset by id with `ownerUserId`, `purpose: "OUTDOOR_PHOTO_IMAGE"`, `status: "ACTIVE"`, and rejects one already bound to another photo (`fileAsset.photo` is not null and differs from `photoId`).
- `createPhoto` writes `fileAssetId` directly. `updatePhoto` writes `fileAssetId` directly instead of deleting and recreating `PhotoImage` rows in a transaction; the stale-EXIF check still compares the previous and next asset.
- `refreshPhotoExifMetadata` selects `fileAsset` and validates its purpose/status as before.
- `contributePhotoToHike` (`app/_data/hikes/mutations.ts`) takes `fileAssetId: string` instead of `fileAssetIds: string[]`, checks the asset is not bound to another photo through `fileAsset.photo`, and creates the `Photo` with `fileAssetId` — no `PhotoImage` rows.

### 5. Reads switch from `images` to `fileAsset`

- `photoListInclude` (`app/_data/photos.ts`) includes `fileAsset: true` and drops `images`.
- `app/_data/hikes/types.ts` includes (`hikeListInclude.photos`, `publicHikeInclude`) become `fileAsset: true`; `app/_data/hikes/queries.ts` `getHikePhotoOptions` selects `fileAsset { id, name }` and keeps `getFileThumbnailUrl(fileAsset.id)`; `app/_data/hikes/internal.ts` `toHikePhotoMapMarker`/`toPublicHike` read `photo.fileAsset`.
- `app/_data/files.ts`: `publishedHikePhotoImageInclude` becomes `photo: { select: { status: true, hikes: { select: { hikeId: true } } } }`, and `isPublishedHikePhotoImageAsset` checks `fileAsset.photo?.status === "PUBLISHED" && fileAsset.photo.hikes.length > 0`. The access rules themselves do not change.
- `app/_data/photo-comments.ts` and `app/_data/comments.ts` read `photo.fileAsset.url`; the public page reads `photo.fileAsset`.

### 6. One upload slot everywhere

- `OUTDOOR_PHOTO_IMAGE_UPLOAD_MAX_COUNT` becomes `1` (the constant stays as the single source shared by `app/api/uploadthing/core.ts` and the dialog); `OUTDOOR_PHOTO_IMAGE_UPLOAD_MIN_COUNT` stays `1`.
- `PhotoUploadDialog` takes `image: PhotoUploadDialogImage | null` in `PhotoUploadDialogValues`, drops `multiImageOptIn` and `isMultiImageEnabled`, and renders one slot. Uploading while a slot is filled **replaces** it (the dropzone accepts one file; `onBeforeUploadBegin` keeps at most one); submit requires a title and an image.
- `components/hike-pages/hike-photo-contribution-form.tsx` sends `fileAssetId`; no opt-in checkbox.
- `components/admin-pages/photos-admin-panel.tsx` replaces `PhotoImagesField` with a single image field, prefills edit state from `photo.fileAsset`, sends `fileAssetId`, and drops the image-count column. The EXIF-status column and all other columns stay.

### 7. `deletePhoto` and asset lifecycle stay as they are

`deletePhoto` still hard-deletes the `Photo` row; the `Restrict` FK on `Photo.fileAssetId` keeps its previous guarantee that an asset bound to a photo cannot be deleted underneath it. Retiring orphaned assets belongs to `photo-asset-orphan-sweep` (slice 4 of the group).

## Risks / Trade-offs

- **[The migration meets a multi-image photo on another database]** → the `DO` block raises before any data changes; the run stops and the research-006 §3.7 split procedure is applied first. Prod was measured at 15 / 15 / 0 on 2026-12-21; re-run the count right before applying.
- **[A call site is missed in the `images` → `fileAsset` rewrite]** → `npm run tsc` fails on every `photo.images` access; a final grep for `photoImages`, `PhotoImage`, `images.at(0)`, `fileAssetIds`, and `OUTDOOR_PHOTO_IMAGE_UPLOAD_MAX_COUNT` is a task gate.
- **[Users lose a multi-upload gesture in the admin panel and contribution dialog]** → the read side already rendered only the first image, so nothing visible is removed; a second photo is now created as a second `Photo` row when albums arrive.
- **[EXIF metadata shape drifts for existing rows]** → existing rows carry one image in their metadata list; the one-element array produces the same `images` entry as before, and the existing check script stays green.
- **[Rollback after applying is manual]** → the reverse SQL is small (recreate `PhotoImage`, insert one row per photo from `fileAssetId`, drop the column); because no split row exists, it restores every row exactly.

## Migration Plan

1. Re-run the read-only count (`photos total`, `images total`, `multi-image`) on the target database; on 2026-12-21 it is 15 / 15 / 0. Stop if `multi-image > 0`.
2. Edit the Prisma schema, run `npx prisma validate` and `npx prisma generate`.
3. Write the migration SQL with the exact order above; apply with `npx prisma migrate deploy`; confirm `npx prisma migrate status` reports 48 applied and `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` prints an empty script.
4. Verify by query: `Photo` has 15 rows all with `fileAssetId`, the unique index and FK exist, and `PhotoImage` no longer exists.
5. Rollback: see decision 2.

## Open Questions

None. The only condition that could change the migration is `multi-image > 0`, and that is a pre-flight check with a recorded procedure.
