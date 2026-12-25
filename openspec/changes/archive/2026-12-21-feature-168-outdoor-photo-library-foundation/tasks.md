# Tasks

## 1. Schema and migration

- [x] 1.1 Update `prisma/schema.prisma`: add `enum AlbumStatus { DRAFT PUBLISHED }`, `model Album` (owner relation, `title`, `description?`, `status`, `photos AlbumToPhotos[]`, timestamps, `@@index([userId])`, `@@index([status])`, `@@index([updatedAt])`), `model AlbumToPhotos` (`albumId`/`photoId` composite id, `position`, `@@unique([albumId, position])`, `@@index([photoId])`, both relations `Cascade`), `Photo.albums AlbumToPhotos[]`, `User.albums Album[]`, and nullable `FileAsset.width Int?` / `FileAsset.height Int?`; run `npx prisma validate` and `npx prisma generate`.
- [x] 1.2 Generate the additive migration with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script --output prisma/migrations/<timestamp>_feature_168_photo_library_foundation/migration.sql`, review that it only creates the enum, both tables, their indexes and FKs, and the two nullable `FileAsset` columns; apply with `npx prisma migrate deploy` (do not use `migrate dev`), then confirm `npx prisma migrate status` reports 49 applied and `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` is empty.

## 2. Image dimensions at upload

- [x] 2.1 Add `lib/image-dimensions.ts` with `readImageDimensions(url)` — `fetch`, `Buffer.from(await response.arrayBuffer())`, dynamic `sharp` `metadata()`, returning `{ width, height }` with `null` for any unreadable or failed value and never throwing; verify with a temporary script (a small generated PNG data URL yields its dimensions, a bad URL yields `{ null, null }`), then delete the script.
- [x] 2.2 Extend `UploadThingFileAssetInput` in `app/_data/files.ts` with `width?: number | null` and `height?: number | null` and write them in both the `create` and `update` branches of `recordUploadThingFileAsset`.
- [x] 2.3 In `app/api/uploadthing/core.ts`, await `readImageDimensions(file.ufsUrl)` in the `onUploadComplete` handlers of `outdoorPhotoImageUploader` and `savedItemImageUploader` and pass the result to `recordUploadThingFileAsset`; leave `fileUploader`, `imageUploader`, and `trackGpxUploader` untouched.

## 3. Owner-scoped album data layer

- [x] 3.1 Add `app/_data/photo-albums.ts` with the typed result shape (`{ ok: true, ... } | { ok: false, code, message }`, codes `VALIDATION | NOT_FOUND | UNAUTHORIZED`, English messages) and the reads `getOwnerAlbums()` (own albums ordered by `updatedAt desc`, with `photoCount` and derived `coverFileAssetId` from the lowest `position`) and `getOwnerAlbumById(id)` (owned album with ordered photos: `photoId`, `fileAssetId`, `name`, `title`, `status`); confirm no helper accepts an owner id.
- [x] 3.2 Add the mutations: `createAlbum`, `updateAlbum`, `setAlbumStatus`, `deleteAlbum`, `addPhotoToAlbum`, `removePhotoFromAlbum`, `reorderAlbumPhotos`. Enforce title 1–120, description ≤2000, valid status, `photoIds` unique; every album lookup uses `where: { id, userId }`; `addPhotoToAlbum` requires the photo's `userId` to equal the caller, is idempotent, and appends at `max(position) + 1` inside a transaction that first takes `pg_advisory_xact_lock(hashtext(albumId))`; `removePhotoFromAlbum` and `reorderAlbumPhotos` rewrite positions densely with the two-phase `-index-1` then `index` update; `reorderAlbumPhotos` refuses an id list that does not match the current membership; `setAlbumStatus` writes only `Album.status`; `deleteAlbum` leaves photos untouched.
- [x] 3.3 Verify the membership ordering with a temporary database script that creates a throwaway user, album, and photos, applies the same append/remove/reorder queries, checks that positions stay dense and ordered and that a duplicate membership is rejected, then deletes the rows and the script.

## 4. Published-album file access

- [x] 4.1 Extend `FileAssetPhotoAccess` in `app/_data/files.ts` with `albums: { albumId: string }[]`; add the `albums: { where: { album: { status: "PUBLISHED" } }, select: { albumId: true }, take: 1 }` selection next to the published-hike selection in the shared include; rename `isPublishedHikePhotoAsset` to `isPublishedPhotoAsset` and accept `photo.status === "PUBLISHED" && (photo.hikes.length > 0 || photo.albums.length > 0)`; keep `getFileAssetForDownload` session-required for published photos and `getFileAssetForThumbnail` returning `publicCache: true`.
- [x] 4.2 Confirm by reading the module that no publish/unpublish path writes `FileAssetVisibility`, and that a draft album, a draft photo, or a photo in neither a published trip nor a published album still falls through to the guest refusal in `getFileAssetForThumbnail`.

## 5. Verification

- [x] 5.1 Run `npm run tsc`, a targeted `npx eslint` on the changed files, and `npx openspec validate "feature-168-outdoor-photo-library-foundation" --strict`, and confirm all pass.
- [x] 5.2 Ask the owner to run `npm run build` locally and confirm it passes.
- [x] 5.3 File the deferred browser checks as `feature-168-outdoor-photo-library-foundation-manual-qa` in the Manual QA Follow-ups table of `openspec/backlog.md`: no new UI exists, so verify no regression on existing surfaces — a published trip photo thumbnail still loads for an anonymous visitor and its full-size download still requires a session, `/admin/photos` create/edit/delete still works, and no file asset visibility changed. A seeded published album is checked at the data level (member asset is served as a guest thumbnail only when both the photo and the album are published).

## Workflow follow-up

- Sync the `outdoor-photos` and `file-sharing-structure` deltas into the main specs with the `openspec-sync-specs` skill, then archive the change with the `openspec-archive-change` skill.
- Add the completed `feature-168-outdoor-photo-library-foundation` row to `openspec/feature-history.md`, remove the `outdoor-photo-library-foundation` candidate from `openspec/backlog.md`, and update the photo-library group progress (next: `outdoor-my-photos-page`).
