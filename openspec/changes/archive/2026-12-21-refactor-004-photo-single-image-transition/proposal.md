# Proposal

## Why

A `Photo` can currently bundle up to three images through `PhotoImage` rows ordered by `sortOrder`, but every read surface renders only the first image — the gallery, map markers, comment previews, admin options, and the public page all take `images.at(0)` or `take: 1`. Images 2 and 3 have no surface at all, yet the write path carries three upload slots, a `sortOrder` join, and one aggregated EXIF blob shared across the bundled files. `research-006` settled the model on 2026-12-19: one image per `Photo` row, with albums as the later grouping mechanism. This change is slice 1 of the photo-library group and the shape `outdoor-photo-library-foundation` builds on.

## What Changes

- `Photo` gains `fileAssetId String @unique` with a `Restrict` foreign key and a `fileAsset` relation; `PhotoImage` is removed; `FileAsset` replaces `photoImages` with the optional `photo` back-relation. `HikesToPhotos` is untouched.
- One data-carrying migration: add the nullable column, refuse to proceed if any photo still has more than one `PhotoImage`, backfill `fileAssetId` from the single `PhotoImage` row, set `NOT NULL`, add the unique index and foreign key, and drop `PhotoImage`. Measured on the Neon database on 2026-12-21: **15 photos, 15 images, 0 multi-image rows**, so no split runs; the guard stops the migration if another database still holds multi-image rows.
- The data layer and the UI collapse to one asset: `fileAssetId: string` replaces `fileAssetIds: string[]` in `normalizePhotoInput` and `PhotoActionValues`; `createPhoto`, `updatePhoto`, `refreshPhotoExifMetadata`, and `contributePhotoToHike` write and read `Photo.fileAssetId`; all includes and selects switch from `images` to `fileAsset`.
- The upload path loses its multi-image variant: `PhotoUploadDialog` renders one image slot, `outdoorPhotoImageUploader` accepts one file, the `feature-095` opt-in checkbox is removed, and the admin Photos panel loses its second and third upload slots and the image-count column.
- Visible behavior does not change: every existing surface already showed the first image, and no multi-image row exists whose extra images could be lost.

### Non-goals

- Album and library foundation, the owner photo page, and the public gallery (`outdoor-photo-library-foundation`, `outdoor-my-photos-page`, `outdoor-photos-public-gallery`).
- Orphan asset retirement on photo delete (`photo-asset-orphan-sweep`), provider storage purge (`file-asset-storage-purge`), `FileAsset.width`/`height`, and `PostImage` retirement.
- Changing `HikesToPhotos` positions, photo visibility rules, the thumbnail route, or the EXIF parser APIs — `lib/photo-exif-metadata.ts` and `lib/photo-exif-parser.ts` stay array-shaped and callers pass a one-element array.
- Splitting multi-image rows inside this migration. The guard blocks instead; the split procedure is recorded in `research-006` §3.7 for a database that ever triggers it.
- Deciding guest full-size downloads on published photos.

## Capabilities

None — this is a behavior-preserving refactor (`skip_specs: true`). The observable contract (the first image is what every surface renders) does not change.

## Impact

- **Schema and migration**: `prisma/schema.prisma`, one migration under `prisma/migrations/`.
- **Data layer**: `app/_data/photos.ts`, `lib/photos.ts`, `app/_data/hikes/{queries,internal,mutations,types}.ts`, `app/_data/files.ts`, `app/_data/photo-comments.ts`, `app/_data/comments.ts`.
- **UI and uploads**: `app/(public)/hikes/[slug]/page.tsx`, `components/common/photo-upload-dialog.tsx`, `components/hike-pages/hike-photo-contribution-form.tsx`, `components/admin-pages/photos-admin-panel.tsx`, `app/api/uploadthing/core.ts`, `lib/file-upload-limits.ts`.
- **No new dependency, no new route, no visible behavior change.**
