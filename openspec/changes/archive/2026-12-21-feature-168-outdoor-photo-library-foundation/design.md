# Design

## Context

See `proposal.md` — Why, and `research-006` §3.1–3.4, §4, §5 for the full evidence. The state this slice builds on:

- `refactor-004` collapsed `Photo` to one image per row: `Photo.fileAssetId String @unique` (`Restrict`), `PhotoImage` dropped, `FileAsset.photo Photo?` (`prisma/schema.prisma:605-623,685-715`). `Photo` owns `userId`, `status` (`DRAFT`/`PUBLISHED`), `metadata`, and joins `HikesToPhotos`, `likes`, `comments`.
- `HikesToPhotos` (`schema.prisma:638-650`) is the typed-join precedent: `@@id([hikeId, photoId])`, `position Int`, `@@unique([hikeId, position])`, both ends `Cascade`, `@@index([photoId])`. Its dense-order rewrite is `normalizeHikePhotoPositions` (`app/_data/hikes/internal.ts:499`).
- Photo writes are administrator-only today (`createPhoto`/`updatePhoto`/`deletePhoto` in `app/_data/photos.ts`); trip contribution creates `PUBLISHED` photos owned by the contributor (`contributePhotoToHike`, `app/_data/hikes/mutations.ts`). There is no owner photo-upload action.
- Guest access lives in `app/_data/files.ts`: `publishedHikePhotoInclude` selects the photo's status and one published hike; `isPublishedHikePhotoAsset` (≈ lines 233-255) checks `purpose === "OUTDOOR_PHOTO_IMAGE" && photo.status === "PUBLISHED" && photo.hikes.length > 0`; `getFileAssetForDownload` (≈ 275) lets a published photo through only with a session, and `getFileAssetForThumbnail` (≈ 312) returns `publicCache: true` for it. Visibility stays `PRIVATE`; publishing never writes `FileAssetVisibility`.
- `outdoorPhotoImageUploader` accepts one image and records it in `onUploadComplete` via `recordUploadThingFileAsset` (`app/_data/files.ts:186-231`). `savedItemImageUploader` does the same for `PREVIEW_IMAGE`. `FileAsset` has no `width`/`height`; `sharp` is already a dependency and is imported dynamically by the thumbnail route (`app/files/[fileId]/thumbnail/route.ts`) after `fetch(url)` + `Buffer.from(await res.arrayBuffer())`.
- `file-sharing-structure` still describes the outdoor-photo route as "one to three" admin uploads; that wording is stale since refactor-004 made it one image for any authenticated user, and this slice touches the same upload completion, so the delta corrects it.
- Owner-scoped action modules follow `app/_data/favorite-places.ts` / `app/_data/saved-items.ts`: owner from the session, `where: { id, userId }` on every mutation, `{ ok: true, ... } | { ok: false, code, message }` with `VALIDATION | NOT_FOUND | UNAUTHORIZED`, English messages.

## Goals / Non-Goals

**Goals:**

- The smallest durable substrate for the photo library: albums grouping existing `Photo` rows, with dense per-album ordering, owner-scoped actions ready for the owner page, and a published-album branch in file access.
- Image dimensions captured on `FileAsset` at upload, best-effort, without a new dependency or backfill.
- No visibility transitions, no second photo entity, no renditions.

**Non-Goals:**

- Any page, route, dialog, or locale string. The owner page (`outdoor-my-photos-page`) and the public gallery (`outdoor-photos-public-gallery`) are later slices.
- An owner-scoped photo upload action; `createPhoto` stays administrator-only.
- Album-to-trip attachment, album slugs or public album addresses, album covers stored as a column.
- Orphan asset retirement, storage purge, `PostImage` retirement, guest full-size downloads.

## Decisions

### 1. `Album` + `AlbumToPhotos`, reusing the typed-join pattern

```prisma
enum AlbumStatus {
  DRAFT
  PUBLISHED
}

model Album {
  id          String        @id @default(uuid())
  title       String
  description String?
  status      AlbumStatus   @default(DRAFT)
  userId      String
  user        User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  photos      AlbumToPhotos[]
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @default(now()) @updatedAt

  @@index([userId])
  @@index([status])
  @@index([updatedAt])
}

model AlbumToPhotos {
  albumId    String
  album      Album    @relation(fields: [albumId], references: [id], onDelete: Cascade)
  photoId    String
  photo      Photo    @relation(fields: [photoId], references: [id], onDelete: Cascade)
  position   Int
  assignedAt DateTime @default(now())
  updatedAt  DateTime @default(now()) @updatedAt

  @@id([albumId, photoId])
  @@unique([albumId, position])
  @@index([photoId])
}
```

plus `Photo.albums AlbumToPhotos[]` and `User.albums Album[]`. `AlbumStatus` is its own enum with the same two values as `PhotoStatus`; reusing `PhotoStatus` would tie the album lifecycle to the photo lifecycle in the generated types for a cosmetic gain. A separate `Album` row (not a `Photo` flag) is required because one photo can sit in many albums — the join's composite key is the membership, the `@@unique([albumId, position])` is the per-album order. No slug column: there is no public album route in this slice, and the public-gallery slice chooses its own address shape.

**Alternatives considered:** a polymorphic `(entityType, entityId)` attachment — Prisma cannot express it as a foreign key (`research-006` §3.2); relaxing `Photo.fileAssetId @unique` — irrelevant, reuse is at the photo level.

### 2. Purely additive migration

`AlbumStatus` enum, `Album`, `AlbumToPhotos`, their indexes and foreign keys, and two nullable columns `ALTER TABLE "FileAsset" ADD COLUMN "width" INTEGER;` / `"height" INTEGER;`. Generated with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, reviewed, and applied with `npx prisma migrate deploy` (`migrate dev` is not used because of the `feature-112` checksum drift). After applying: `migrate status` shows 49 migrations, `migrate diff` prints an empty script. Rollback drops the two tables, the enum, and the two columns; no existing row is touched.

### 3. Image dimensions captured best-effort at upload completion

New `lib/image-dimensions.ts`:

```ts
export const readImageDimensions = async (url: string): Promise<{ width: number | null; height: number | null }> => {
  try {
    const response = await fetch(url);
    if (!response.ok) return { width: null, height: null };
    const buffer = Buffer.from(await response.arrayBuffer());
    const { default: sharp } = await import("sharp");
    const metadata = await sharp(buffer).metadata();
    return { width: metadata.width ?? null, height: metadata.height ?? null };
  } catch {
    return { width: null, height: null };
  }
};
```

`UploadThingFileAssetInput` gains `width?: number | null; height?: number | null;`, written in both branches of `recordUploadThingFileAsset`. The `onUploadComplete` handlers of `outdoorPhotoImageUploader` and `savedItemImageUploader` await `readImageDimensions(file.ufsUrl)` before recording. Only the two image-only routes capture dimensions; `fileUploader`, `imageUploader`, and `trackGpxUploader` are untouched. Existing assets keep `null`; no backfill — the library page slice renders `null` dimensions gracefully.

**Why:** the provider URL is the upload the route just accepted, fetched server-side the same way the thumbnail route already fetches it; an unreadable image or a failed fetch degrades to `null` instead of failing an upload. **Alternative considered:** reading dimensions from EXIF during `parsePhotoExifMetadata` — that happens only when an admin refreshes metadata, often never for library uploads, and EXIF dimensions are frequently missing.

### 4. Album actions are owner-scoped, in a new module

`app/_data/photo-albums.ts`, modelled on `app/_data/saved-items.ts`:

- **Reads:** `getOwnerAlbums()` returns the caller's albums ordered by `updatedAt desc` with `photoCount` and a derived `coverFileAssetId` (the `fileAssetId` of the photo at the lowest `position`, `null` for an empty album); `getOwnerAlbumById(id)` returns one owned album with its ordered photos (`photoId`, `fileAssetId`, `name`, `title`, `status`). Neither accepts an owner id from the client.
- **Mutations:** `createAlbum({ title, description })`, `updateAlbum({ id, title, description })`, `setAlbumStatus({ id, status })`, `deleteAlbum(id)`, `addPhotoToAlbum({ albumId, photoId })`, `removePhotoFromAlbum({ albumId, photoId })`, `reorderAlbumPhotos({ albumId, photoIds })`.
- **Validation:** title 1–120 chars after trimming, description at most 2000 chars (empty becomes `null`); `status` is validated against `AlbumStatus`; `photoIds` must be an array of strings without duplicates.
- **Ownership:** owner from `requireActionUser()`. Every album lookup is `where: { id, userId }`; `addPhotoToAlbum` additionally requires the photo's `userId` to equal the caller — the owner can only group their own photos. A foreign album or photo answers `NOT_FOUND`, a refused payload answers `VALIDATION`, an unauthenticated call answers `UNAUTHORIZED`.
- **Membership rules:** `addPhotoToAlbum` is idempotent (an existing membership keeps its position and answers success); a new membership takes `max(position) + 1` inside a transaction that takes `pg_advisory_xact_lock(hashtext(albumId))` first, mirroring the trip contribution lock, because `@@unique([albumId, position])` would otherwise race under two concurrent adds. `removePhotoFromAlbum` deletes the membership and rewrites remaining positions densely with the two-phase `-index-1` → `index` update (`normalizeHikePhotoPositions` shape) inside the transaction. `reorderAlbumPhotos` refuses a list whose id set differs from the album's current membership, then applies the same two-phase update.
- **Publish/unpublish:** `setAlbumStatus` writes only `Album.status`; it never touches `Photo` rows or `FileAsset.visibility`.
- **Delete:** deleting the album cascades its `AlbumToPhotos` rows; photos stay.
- **No `revalidatePath`:** nothing renders albums yet; the owner-page slice adds the revalidation calls when its route exists.

### 5. Published albums extend guest file access through the same predicate

`FileAssetPhotoAccess` in `app/_data/files.ts` is extended with `albums: { albumId: string }[]`, and the include (`publishedHikePhotoInclude` → `publishedPhotoInclude`) selects the photo's `status`, its one published `hikes` association, and its one published `albums` association:

```ts
albums: {
  where: { album: { status: "PUBLISHED" } },
  select: { albumId: true },
  take: 1,
},
```

`isPublishedHikePhotoAsset` is renamed `isPublishedPhotoAsset` and its rule becomes:

```ts
fileAsset.purpose === "OUTDOOR_PHOTO_IMAGE" &&
  fileAsset.photo?.status === "PUBLISHED" &&
  (fileAsset.photo.hikes.length > 0 || fileAsset.photo.albums.length > 0)
```

Both branches keep their current behavior: `getFileAssetForThumbnail` returns `publicCache: true` for such an asset (a guest gets the 640px webp and a shared cache may keep it up to 7 days); `getFileAssetForDownload` still requires a session for published photo files, exactly as for published-trip photos today. A draft album, a draft photo, or a photo in neither a published trip nor a published album stays behind the owner/admin checks. No `FileAssetVisibility` value is written.

**Trade-off:** an unpublish does not purge an already-cached thumbnail copy from a CDN, the same 7-day window published-trip photos already have; this is accepted for now, as the guest-full-size and cache-busting decisions belong to the public-gallery slice.

### 6. The stale upload-route requirement is corrected in this slice

The `file-sharing-structure` delta replaces the "one to three" / "admin" wording of `Dedicated outdoor photo upload route` with the shipped behavior (one image, any authenticated user) and adds the dimension capture. This is a spec correction forced by touching the same requirement's behavior; it introduces no new policy.

## Risks / Trade-offs

- **[No UI in this slice, so the action surface is unexercised by the app]** → the module mirrors the shipped owner-action conventions and is verified by `npm run tsc` plus a throwaway script that exercises the underlying position-normalization and ownership queries against the database; the owner-page slice is the first real consumer.
- **[Concurrent adds race on `@@unique([albumId, position])`]** → the advisory lock per album serializes appends; a failed transaction rolls back the whole add.
- **[Dimension read adds a provider fetch inside upload completion]** → the 8 MB / 4 MB route limits bound the buffer; any failure returns `null` and the upload still succeeds; the existing thumbnail route already assumes this fetch path is viable.
- **[Public cache keeps a thumbnail for up to 7 days after an album is unpublished]** → same window as published-trip photos today; recorded for the public-gallery slice that also decides guest full-size access.
- **[The spec note `one to three` was wrong for months]** → corrected by this delta; the check is the requirement text itself.

## Migration Plan

1. Edit the Prisma schema (`AlbumStatus`, `Album`, `AlbumToPhotos`, back-relations, `FileAsset.width`/`height`); run `npx prisma validate` and `npx prisma generate`.
2. Generate the additive migration with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, review that it only creates the enum, two tables, indexes, FKs, and two nullable columns.
3. Apply with `npx prisma migrate deploy`; confirm `migrate status` reports 49 applied and `migrate diff` is empty.
4. Rollback: drop `AlbumToPhotos`, `Album`, `AlbumStatus`, and the two `FileAsset` columns; no existing row was changed.

## Open Questions

None. The album's public address (slug or id) and album-to-trip rendering are deliberately deferred to the slices that own those surfaces.
