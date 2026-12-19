# Output — research-006 photo albums structure

Read date: 2026-12-19, against `master` at 8ca82a8 plus this branch's committed proposal. All claims below cite the file and the model/function/component that proves them; assumptions and proposals are labeled as such.

## 1. Executive summary

The universal photo library should be **a layer over the existing `Photo` entity, not a new entity** — and the `Photo` record itself collapses to **one image per row**: the owner settled the never-decided multi-image question (`outdoor-photo-multi-image-vs-single-row-model`) during this read (section 3.7), dropping the up-to-three-image `PhotoImage` bundle, so a series of shots becomes several `Photo` rows grouped by an album. Albums are new rows plus one typed join table (`Album` + `AlbumToPhotos`), `HikesToPhotos` stays untouched, and `FileAsset` gains only two nullable columns (`width`, `height`) — no renditions, no visibility transitions, no polymorphic tables. Access keeps the shipped read-time pattern: assets stay `PRIVATE` and published parents (hike today, album next) make them guest-servable through the existing `/files/{id}/thumbnail` and `/files/{id}/download` routes. The orphan rule adopts the already-shipped GPX discard pattern: last-parent detach flips the asset to `PENDING_DELETE`, and a sweep retires never-attached uploads.

The single biggest trade-off: **every image render must stay on the app-owned `/files` routes with plain `<img>`** — `next/image` cannot be used because its optimizer fetches without the browser session (`components/admin-pages/saved-item-image-control.tsx:33-35`), and each new published parent type widens the read-time access predicate by one branch (`publishedHikePhotoImageInclude`, `app/_data/files.ts:235`). That is the price of never flipping `FileAssetVisibility` on publish. The second trade-off is the **split migration**: existing multi-image `Photo` rows are divided on prod into one row per image (owner 2026-12-19; row-count gate in section 6), so no later slice ever carries the dual shape.

**Owner decisions (recorded during the read, 2026-12-19):** (a) the library is a layer over `Photo` — no second photo entity; (b) photo attachment to trips keeps working exactly as shipped (`HikesToPhotos`), the library adds a separate management surface, and v1 attaches individual photos with album-to-trip attachment deferred (section 3.6); (c) the multi-image `PhotoImage` bundle is dropped in favor of one image per `Photo` row, migrated on prod by splitting existing rows (section 3.7).

## 2. Current-state inventory

Every entry below was verified during the read; "no X" claims state what was searched.

### 2.1 Data model (`prisma/schema.prisma`)

- `FileAsset` (schema.prisma:696-725): `provider` (`FileAssetProvider` — `UPLOADTHING` only, :668-670), `fileKey @unique`, `customId?`, `url`, `name`, `mimeType`, `sizeBytes`, `purpose`, `visibility`, `status`, `ownerUserId` (Cascade to `User`), `deletedAt?`. **No width/height, no rendition columns** — a "small image" is produced on demand (section 2.4). Indexes: `(ownerUserId, status)`, `(purpose)`, `(visibility)`, `(uploadedAt)` (:721-724).
- `FileAssetPurpose` (:672-681): `ADMIN_UPLOAD`, `ARCHIVE_ATTACHMENT`, `VIDEO_ATTACHMENT`, `PREVIEW_IMAGE`, `RICH_TEXT_IMAGE`, `STANDALONE_SHARED_FILE`, `TRACK_GPX`, `OUTDOOR_PHOTO_IMAGE`.
- `FileAssetVisibility` (:683-687): `PRIVATE` / `UNLISTED` / `PUBLIC`. `FileAssetStatus` (:689-694): `ACTIVE` / `DETACHED` / `PENDING_DELETE` / `DELETED`.
- `Photo` (:605-623): `title`, `description?`, `status PhotoStatus` (`DRAFT`/`PUBLISHED`, :269-272), `metadata Json?` (EXIF state), owner Cascade, relations `images PhotoImage[]`, `hikes HikesToPhotos[]`, `likes`, `comments`. Indexes: `(status)`, `(userId)`, `(updatedAt)`.
- `PhotoImage` (:652-663): `fileAssetId @unique` — one asset belongs to at most one photo; `@@unique([photoId, sortOrder])`; `fileAsset` relation `onDelete: Restrict` (:657).
- `HikesToPhotos` (:638-650): `position Int`, `@@id([hikeId, photoId])`, `@@unique([hikeId, position])` — dense per-hike positions; both ends Cascade.
- `PostImage` (:188-200): legacy UploadThing bookkeeping (`url`, `fileKey?`, `userId?` SetNull, `postId?` SetNull) — **not linked to `FileAsset` at all**.
- `SavedItem.imageFileAssetId` (:775-776): single nullable FK, `onDelete: SetNull`.

### 2.2 Upload routes (`app/api/uploadthing/core.ts`) and the asset-recording helper

Five routes; four record `FileAsset` rows via `recordUploadThingFileAsset` (`app/_data/files.ts:188-233`, an upsert on `fileKey` with defaults `purpose: "ADMIN_UPLOAD"`, `visibility: "PRIVATE"`, `status: "ACTIVE"`, and `deletedAt: null` reset on update):

| Route | Purpose / visibility written | Limits (`lib/file-upload-limits.ts`) | Notes |
| --- | --- | --- | --- |
| `imageUploader` (:45-83) | **writes no `FileAsset`** — only a `Log` row (:66-76) | 1MB, 1 file | legacy post-image path; rows land in `PostImage` via post save, see 2.6 |
| `fileUploader` (:84-119) | default → `ADMIN_UPLOAD` / `PRIVATE` | 64MB, 1 file | `/admin/files` flow |
| `trackGpxUploader` (:120-171) | `TRACK_GPX` / `PRIVATE` | 16MB, 1 file | validates name + content sample (:28-40) |
| `outdoorPhotoImageUploader` (:172-209) | `OUTDOOR_PHOTO_IMAGE` / `PRIVATE` | 8MB, up to 3 files | used by the trip contribution dialog and `/admin/photos` |
| `savedItemImageUploader` (:213-249) | `PREVIEW_IMAGE` / `PRIVATE` | 4MB, 1 file | feature-164; the comment at :210-212 states `PREVIEW_IMAGE` was chosen "so the thumbnail route can treat it separately from a published outdoor photo" |

Quota enforcement: the only quota is **byte-based and per-user** — `canUserUploadGeneralFiles` (`app/_data/files.ts:182-186`) sums `sizeBytes` of the owner's `ACTIVE` assets (`getUserFileStats`, :59-85) against `GENERAL_FILE_USER_STORAGE_LIMIT_BYTES` = 512MB (`lib/file-upload-limits.ts:4`). It gates `fileUploader`, `trackGpxUploader`, `outdoorPhotoImageUploader`, and `savedItemImageUploader` middleware (:94, :141, :182, :221). There is no count-based global quota; the one count quota is per-trip photo contributions — 10 for non-admin contributors (`getHikePhotoContributionCapabilityBySlug`, `app/_data/hikes/queries.ts:498`). Because the quota filters `status: "ACTIVE"` (:64), `DETACHED`/`PENDING_DELETE`/`DELETED` assets do not count.

### 2.3 Photo read/write paths (`app/_data`)

- `app/_data/photos.ts` (admin-only CRUD): `listPhotos` (:167) lists **all photos admin-wide with no owner filter**; `createPhoto` (:187) / `updatePhoto` (:212) gate file assets through `ensureEligiblePhotoFileAssets` (:102 — owner + `OUTDOOR_PHOTO_IMAGE` + `ACTIVE` + not already bound to another photo) and rebuild `PhotoImage` rows transactionally (:260-280); `refreshPhotoExifMetadata` (:298) parses EXIF from the raw asset URL into `Photo.metadata`; `deletePhoto` (:358) does a hard `prisma.photo.delete` — cascades `PhotoImage`, but **leaves the photo's `FileAsset` rows `ACTIVE` as orphans that still count toward quota** (no retirement call anywhere in the function).
- `app/_data/files.ts`: access layer detailed in section 3.4 evidence below; `getUploadThingUsagePoints` (:130-180) documents the legacy `imageUploader` surfaces (rich-text editor, admin image controls, md-doc form, post form) as not migrated to `FileAsset`.
- `app/_data/hikes/types.ts`: `hikeListInclude.photos` (:60-87) orders `[{ position: "asc" }, { assignedAt: "desc" }]`; `publicHikeInclude(options).photos` (:164-203) filters `photo.status: "PUBLISHED"` and `fileAsset.status: "ACTIVE"` and **selects no `fileAsset.url`** — all URLs are derived from `fileAsset.id` by the page.
- `app/_data/hikes/mutations.ts`: `contributePhotoToHike` (:237) is trust-gated, creates `Photo` directly as `PUBLISHED` + `PhotoImage` rows + `HikesToPhotos` at `position: last + 1` (:291-310); `detachPhotoFromHike` (:703) and `reorderHikePhotos` (:744) call `normalizeHikePhotoPositions` (`internal.ts:499`, two-phase `-index-1` then `index` rewrite of `HikesToPhotos.position`).
- `app/_data/saved-items.ts`: `updateSavedItem` (:253) validates `imageFileAssetId` against the owner's `ACTIVE` `PREVIEW_IMAGE` asset (:330-354).
- `app/_data/photo-comments.ts` / `app/_data/comments.ts`: expose `previewImageUrl` from the **raw `fileAsset.url`** (`photo-comments.ts:115`, `comments.ts:89`); `comment-list.tsx` renders only `target.href` (:73), so the raw URL is never rendered as an image.

### 2.4 Rendering and derivatives

**A small version is produced on demand by an app-owned route; no stored derivative exists.**

- `app/files/[fileId]/thumbnail/route.ts`: `getFileAssetForThumbnail` (access check, `app/_data/files.ts:322-363`) → `fetch(fileAsset.url)` from the provider → `sharp(...).rotate().resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).webp({ quality: 72 })` (:37-46) → `Cache-Control: public, max-age=604800, stale-while-revalidate=86400` for published hike photos, `private, max-age=3600` otherwise (:8-9, :52). The resized bytes are a per-request buffer — nothing is written back to storage.
- Eligibility predicates, `lib/file-thumbnail.ts`: `isThumbnailEligibleFileAsset` = `ACTIVE` + `image/*` + `OUTDOOR_PHOTO_IMAGE` (:18-21); `isOwnerPreviewImageAsset` = same but `PREVIEW_IMAGE` (:28-29), deliberately separate "so widening the saved-item thumbnail access never makes the photo surfaces accept a `PREVIEW_IMAGE` asset" (:23-27); `getFileThumbnailUrl` = `/files/{id}/thumbnail` (:32).
- Full-size serving: `app/files/[fileId]/download/route.ts` streams provider bytes with `disposition=inline|attachment`; used as the lightbox `fullUrl` (`/files/{id}/download?disposition=inline`, `app/(public)/hikes/[slug]/page.tsx:123`).
- Rendering sites: gallery tiles, map popups, admin tables, saved-item tables all use the thumbnail route with **plain `<img>`** (`components/hike-pages/hike-photo-gallery.tsx:277,280`, `components/track-pages/track-map-leaflet.tsx:237,263`, `components/admin-pages/photos-admin-panel.tsx:732-738`, `components/admin-pages/saved-item-columns.tsx:43-53`). `next/image` is never used for `FileAsset`-backed photos; the reason is documented at `components/admin-pages/saved-item-image-control.tsx:33-35` ("the thumbnail route authorizes the browser session, so a plain `<img>` is required: the Next image optimizer fetches without it"). Upload dialogs preview the raw `ufsUrl` (`components/common/photo-upload-dialog.tsx:113`, `photos-admin-panel.tsx:242`).
- No UploadThing CDN transformation is used anywhere (repo-wide grep for transformation params found nothing); `next.config.ts` has no custom image optimizer and allows `utfs.io` only as a remote pattern.

### 2.5 Asset lifecycle as actually written today

- `ACTIVE → PENDING_DELETE` writers: `markFileAssetPendingDelete` (`app/_actions/files.ts:9-36`, admin-only, from `/admin/files`); `markDiscardedTrackGpxFileAssetsPendingDelete` (:45-120 — retires `TRACK_GPX` assets that have **`track: null`**, i.e. the never-attached-upload precedent, owner/admin gated); plus route/track/track-geometry retirement paths (`app/_data/routes.ts:606,698`, `app/_data/tracks.ts:1746,1758,2979`, `app/_data/track-point-cleanup.ts:231`, `lib/route-composition.server.ts:387`).
- **`DETACHED` is a dead enum value**: a repo-wide grep over `app/`, `lib/`, `components/`, `scripts/` finds no writer — only the badge label in `components/admin-pages/files-table.tsx:76`.
- **`DELETED` is also never written, and no `utapi.deleteFiles` exists**: the only UploadThing server API use is an uploader (`lib/uploadthing/server-gpx.ts:10-46`). `PENDING_DELETE` rows stay in provider storage indefinitely.
- Photo deletion leaks orphans: `deletePhoto` (`app/_data/photos.ts:358-380`) never touches `FileAsset`; the orphaned assets remain `ACTIVE` and quota-countable. (A related known leak: `fix-007-track-form-stale-upload-ids-after-mark-as-manual`, backlog.)

### 2.6 Legacy `PostImage` — write-only, zero read consumers

Grep for `PostImage`/`postImage` across `app/`, `components/`, `lib/`, `scripts/` finds: the model (`prisma/schema.prisma:188-200`), and `syncPostImages` (`app/_data/posts.ts:29`) — `deleteMany` + `createMany`, the **only writer**, called from `createPost` (:126) and `updatePost` (:174), re-syncing from the rich-text HTML via `extractImagesFromContent` (:9). **No component or route queries `prisma.postImage` to display anything** (blog covers use `Post.imageUrl`; body images are inline HTML in `RichTextViewer`). Nothing migrates it.

### 2.7 Surfaces

- `/admin/photos` (`app/admin/photos/page.tsx` → `components/admin-pages/photos-admin-panel.tsx`): admin-wide `DataTable` (all owners' photos), thumbnail previews, image count, DRAFT/PUBLISHED badge, EXIF status, associated trips; edit/create dialogs upload via `outdoorPhotoImageUploader` and submit `createPhoto`/`updatePhoto`; delete via `deletePhoto`. **There is no moderation queue**: `PhotoStatus` is a two-value select persisted directly; public visibility is enforced by read-side filtering (`publicHikeInclude` filters `photo.status: "PUBLISHED"`).
- Public trip page: `app/(public)/trips/[slug]/page.tsx` re-exports `TripPage` from `app/(public)/hikes/[slug]/page.tsx`; `/hikes/[slug]` permanently redirects to `/trips/[slug]` (:179-182). Photo URLs are built at :107-131: anonymous visitors get the thumbnail tile only; `fullUrl` requires a session. Client re-sorts by `captureInstant` when `?photoOrder=capture` (`components/hike-pages/hike-trip-media.tsx:54-70,148`); manual order keeps the SQL `position` order.
- Multi-image photos render **only their first image everywhere**: `const preview = photo.images.at(0)?.fileAsset` feeds both the gallery tile and the lightbox `fullUrl` (`app/(public)/hikes/[slug]/page.tsx:110,120-123`), map markers take a preview (`app/_data/hikes/internal.ts:163-172`), comment previews take `images[0]` (`app/_data/photo-comments.ts:115`, `app/_data/comments.ts:89`), and admin/option queries select `take: 1` (`app/_data/hikes/queries.ts:65-111`). **Images 2–3 of a multi-image `Photo` have no read-side surface at all.**

### 2.8 Backlog framing discrepancy (recorded, not silently reframed)

The photo-library group order (`openspec/backlog.md:157`) required `outdoor-photo-multi-image-vs-single-row-model` to be settled *first*, and this change's proposal claimed that precondition met — but the candidate is still an unsettled backlog row (`openspec/backlog.md:245`) and no change ever settled it. `feature-095` (archived 2026-09-26) made single-image the default contribution UX while "preserving the existing grouped-photo model when a contributor explicitly chooses it" (its `proposal.md:5`) — it changed the UX, not the data model. On 2026-12-19 the owner instructed this investigation to settle the question directly; the verdict is section 3.7 and the proposal was amended to record it.
- No public photo list/detail route exists (`find app -type d -name "*photo*"` → only `app/admin/photos`); the "detail" experience is the in-page Dialog in `hike-photo-gallery.tsx`.
- `app/(public)/my/saved`: saved-item images render through the same thumbnail route, owner-only (`saved-item-columns.tsx:43-53`, `saved-item-image-control.tsx:35,45`). No other `my/*` page renders photo images (`my/trips` shows a photo count only, `components/admin-pages/my-trips-columns.tsx:96-98`).

## 3. Six question groups

### 3.1 Derivatives and the `FileAsset` boundary

Observed: no width/height, no renditions (`schema.prisma:696-725`); the preview is an on-demand 640px webp (`app/files/[fileId]/thumbnail/route.ts:37-46`); stored derivatives already have a deferred backlog candidate of their own (`outdoor-photo-persistent-thumbnail-derivatives`, backlog "P1 Soon" table).

| Option | Verdict | Price |
| --- | --- | --- |
| Media layer owns stored renditions (original/medium/thumbnail) | **skip** | Schema + storage lifecycle + regeneration + migration scope, all to replace a route that already serves the current volume. The existing deferred candidate owns the revisit trigger ("once gallery usage or photo volume justifies it"); the library foundation must not pre-empt it. |
| Fixed preview rule: keep the on-demand thumbnail route as the only preview | **recommend** | Per-request CPU + one provider fetch, mitigated by the shipped `Cache-Control` (public 7 days for published hike photos). Zero schema/storage cost; already proven across gallery, map, admin, and saved-item surfaces. |
| Capture `width`/`height` on `FileAsset` at upload (nullable columns) | **recommend** | Two nullable columns + one migration + a `sharp` metadata read in the upload completion. Enables stable lightbox layout and gives the future derivative decision real data. Existing rows stay `null` (lazy backfill, optional). |
| Standalone library image reuses `OUTDOOR_PHOTO_IMAGE` | **recommend** | The name drifts cosmetic-wide (scope grows past "outdoor"), but `isThumbnailEligibleFileAsset` (`lib/file-thumbnail.ts:18-21`), `ensureEligiblePhotoFileAssets` (`app/_data/photos.ts:102`), and `getFileAssetForThumbnail` all keep working unchanged. A rename is a later mechanical refactor, not a schema change. |
| New purpose (e.g. `LIBRARY_PHOTO_IMAGE`) | **skip** | Must widen every predicate and filter (`lib/file-thumbnail.ts:18-29`, `files.ts:235-265,322-363`, `photos.ts:102`, admin tables) for zero behavioral gain — the library *is* the photo universe generalizing. |
| `PREVIEW_IMAGE` reuse for library images | **skip** | Breaks the feature-164 separation that the schema's own comment calls deliberate (`lib/file-thumbnail.ts:23-27`): `PREVIEW_IMAGE` is owner-only by design, and widening it would let saved-item semantics leak into photo surfaces. |

**Commits later slices to:** upload completion captures dimensions; no stored renditions in v1; library uploads keep writing `OUTDOOR_PHOTO_IMAGE` / `PRIVATE`.

### 3.2 Attachment model

Observed: `PhotoImage.fileAssetId @unique` (`schema.prisma:656`) means one asset → one photo. Every existing multi-parent relation is a typed join: `HikesToTracks` (:594-603), `HikesToPhotos` (:638-650), `LinksToPosts` (:744-752).

**Key finding: the `@unique` is not a blocker.** Library reuse is at the *photo* level (one photo in many albums/parents), not the asset level — the constraint stays valid and even guards quota semantics. The library needs photo-level joins, which the typed-join precedent already models.

| Option | Verdict | Price |
| --- | --- | --- |
| Typed join tables per relation (`AlbumToPhotos`; per-parent attachment tables) | **recommend** | One migration per future parent type; real FK referential integrity (Cascade); matches every existing precedent, so the query/mutation idioms (`normalizeHikePhotoPositions` style) carry over. |
| Polymorphic `(entityType, entityId)` row | **skip** | Prisma cannot model it as an FK — integrity becomes manual cascade code on every delete; stringly-typed queries; deviates from all four existing join precedents. The "any parent tomorrow" flexibility is bought once per parent anyway when its read path must be taught the access include (3.4). |
| Relax `PhotoImage.fileAssetId @unique` to share one asset across photos | **skip** | Unbounded asset→photos fan-in complicates access refcounts and quota; the photo-level join already delivers reuse without touching a shipped constraint. |

**Commits later slices to:** `AlbumToPhotos` in the `HikesToPhotos` image (`@@id([albumId, photoId])`, `position` + `@@unique([albumId, position])`, both ends Cascade, index on `photoId`); the asset-level uniqueness moves with the single-image fold onto `Photo.fileAssetId @unique` (section 3.7), still blocking one asset under two photo rows.

### 3.3 Ordering

Observed: `sortOrder` on `PhotoImage` with `@@unique([photoId, sortOrder])` (:652-662); `position` on `HikesToPhotos` with `@@unique([hikeId, position])` (:638-650); the two-phase normalize rewrite (`app/_data/hikes/internal.ts:499`); capture-time re-sort happens client-side from `Photo.metadata` (`hike-trip-media.tsx:54-70`).

| Option | Verdict | Price |
| --- | --- | --- |
| `sortOrder`/`position` on the attachment row, per parent | **recommend** | Same asset/photo at different positions in different parents by construction. One normalize helper per join table (precedent ships the idiom). |
| Global order column on the photo itself | **skip** | Cannot express per-parent positions — the requirement the backlog names ("the same asset can sit at different positions in different parents"). |
| Library-level default order from stored fields (no new column) | **recommend** | "All photos" defaults to `uploadedAt desc` (index exists, `schema.prisma:724`) or capture time already computed from `Photo.metadata` — read-time derivation, zero schema. |

**Commits later slices to:** album order = membership `position` with the two-phase normalize; no library-wide order column.

### 3.4 Publication of assets

Observed: **publishing never writes `FileAssetVisibility`**. Uploads land `PRIVATE` (`core.ts:201,241`); guest access to a published hike's photos is computed at read time via `publishedHikePhotoImageInclude` + `isPublishedHikePhotoImageAsset` (`app/_data/files.ts:235-265`) — `photo.status === "PUBLISHED" && photo.hikes.length > 0` with a `PUBLISHED` hike. The thumbnail route serves those guest-safe with public caching (`files.ts:335-337`); the download route requires **any session** even for published hike photos (:297-303), while `PUBLIC`/`UNLISTED` assets are link-accessible to anyone (:310).

| Option | Verdict | Price |
| --- | --- | --- |
| Raise asset visibility to `PUBLIC` on parent publish | **skip** | Requires the reverse write on unpublish/detach (refcount bookkeeping on every mutation); silently widens the full-size download surface, which today is session-gated even for published photos (:297-303) — a behavior change nobody requested; `PUBLIC` means "anyone with the link" (:310), which is stronger than what read-time authorization grants. |
| Block parent publish while assets are `PRIVATE` | **skip** | Every upload lands `PRIVATE` and the shipped contribution flow creates `PUBLISHED` photos in one step (`app/_data/hikes/mutations.ts:237,291-310`) — this would break the flow it claims to protect. |
| Keep `PRIVATE` + read-time authorization-aware serving, generalized to albums | **recommend** | Every image stays behind `/files` routes with plain `<img>` (no `next/image`; documented at `saved-item-image-control.tsx:33-35`); each new published parent adds one branch to the access include (`files.ts:235` grows an album case); one extra joined query per asset fetch, CDN-mitigated for published content. A public card can never point at a file the route would refuse — the URL builder and eligibility predicate are the same module (`lib/file-thumbnail.ts`). |

**Commits later slices to:** album `PUBLISHED` ⇒ member photos' assets guest-servable, via a published-album branch mirroring `isPublishedHikePhotoImageAsset`; no visibility column is ever written by publish/unpublish.

### 3.5 Detach and orphans

Observed: `DETACHED` never written (2.5); the never-attached retirement precedent is `markDiscardedTrackGpxFileAssetsPendingDelete` (`app/_actions/files.ts:45-120`, safety filter `track: null`); `deletePhoto` leaks `ACTIVE` orphan assets (`photos.ts:358-380`); quota is bytes of `ACTIVE` only (`files.ts:59-85,182-186`); no `utapi.deleteFiles` exists, so `PENDING_DELETE` is "retired but still stored".

| Option | Verdict | Price |
| --- | --- | --- |
| Reference-count by rows: last-parent detach ⇒ `PENDING_DELETE` | **recommend** | Detach/delete actions count referencing rows (`photoImages`, `savedItems`, future joins) transactionally before retiring — the same shape as the `safeFiles` guard at `files.ts:67-83`. An asset used elsewhere keeps `ACTIVE` by construction. |
| Revive `DETACHED` as the last-parent state | **skip** | A third lifecycle state with no consumer (dead value today, 2.5) adds confusion while `PENDING_DELETE` already means "retired, awaiting purge"; two retired states is one more invariant to document for zero safety gain. |
| Immediate hard delete from provider on last detach | **skip** | No `utapi.deleteFiles` infra exists (2.5); destroy-on-detach forecloses undo and races any re-attach flow. |
| Sweep: retire never-attached `OUTDOOR_PHOTO_IMAGE` uploads after a retention window | **recommend** | A sweep action/script + one retention constant; the guard pattern exists (`track: null` filter). Mirrors the known fix-007 leak class (uploads stranded by abandoned dialogs). |
| Quota: keep one byte-based `ACTIVE`-only quota; no new count quota in the library | **recommend** | Detach-to-`PENDING_DELETE` stops counting automatically (quota filters `ACTIVE`, `files.ts:64`), so users cannot bank detached bytes as "active" storage. Price, stated honestly: bytes remain in provider storage until a purge slice lands, so `PENDING_DELETE` accumulates uncounted — the purge is filed as its own slice. The count-based contribution tiers stay a separate candidate (`outdoor-trip-photo-contribution-quota-tiers`, backlog) and are not re-litigated here. |

**Commits later slices to:** last-parent detach ⇒ `PENDING_DELETE` (never `DETACHED`, never hard delete); `deletePhoto` retires unreferenced assets in the same transaction; never-attached uploads swept by retention; quota unchanged.

### 3.6 Two photo universes

Observed: trips consume `Photo` rows via `HikesToPhotos` with likes, comments, EXIF/coordinate review, and capture-time re-sort all anchored on `Photo` (2.3, 2.7); the contribution flow creates `Photo` as `PUBLISHED` directly (`mutations.ts:237`); `PostImage` is write-only with zero read consumers (2.6).

| Option | Verdict | Price |
| --- | --- | --- |
| Library is a layer **over** `Photo` (albums join existing photos) | **recommend** | The library inherits `PhotoImage`, EXIF, coordinate review, likes, comments unchanged; trips keep one render universe. The "personal library vs published content" tension is carried by status + album membership, not by a second entity — exactly the backlog's "without disturbing the published `Photo` content entity". |
| New `LibraryPhoto` entity beside `Photo` | **skip** | Duplicates the image/EXIF/coordinate machinery; a second attach path to trips; migration of existing photos; the backlog guardrail is precisely against this class of growth. |
| Album attached to a trip **renders as an inline album** (new trip-page render path) | **needs more research** (defer, owner decision) | A new render path on the trip page (position interplay with existing `HikesToPhotos` photos, likes/comments anchoring per member, gallery/lightbox integration). The public-gallery candidate is itself gated on photos proving useful (backlog row 23), so v1 should not build it. |
| Album attached to a trip **materializes `HikesToPhotos` rows** for members | **needs more research** (defer, owner decision) | Snapshot drift: later album edits do not propagate to already-attached trips unless detach/refresh is explicit. Cheaper than inline rendering (trip page untouched) but semantically a copy, which the backlog's "attachment never duplicates content" phrasing resists. |
| v1 attaches **individual photos** to trips (`HikesToPhotos`, as shipped) and defers album-to-trip | **recommend** | Zero new render logic — `attachPhotoToHike`/`detachPhotoFromHike`/`reorderHikePhotos` already exist (`mutations.ts:642-744`); the my-photos-page slice consumes them unchanged. Album-to-trip is revisited as its own slice once the library is in use, with the two options above already priced. |
| `PostImage`: leave as-is, file a retirement refactor | **recommend** | Nothing reads it (2.6) and it is not even used for storage cleanup (no `utapi.deleteFiles`, 2.5). Retirement is a small refactor slice, not urgent — filed below. |

**Commits later slices to:** no second photo entity; v1 trip attachment = existing photo attach; the my-photos-page backlog row's "attaches library photos or albums to their trips" narrows to photos in v1, with the album amendment recorded when the owner decides.

### 3.7 Single-image `Photo` (owner-added question, settled 2026-12-19)

Observed: a `Photo` may bundle up to three images (`PhotoImage` rows ordered by `sortOrder`, `OUTDOOR_PHOTO_IMAGE_UPLOAD_MAX_COUNT = 3`, `lib/file-upload-limits.ts:10`), EXIF is aggregated into one `Photo.metadata` blob (`refreshPhotoExifMetadata`, `app/_data/photos.ts:298`), and **images 2–3 have no read-side surface** — every render site takes the first image (section 2.7). `feature-095` already made single-image the default upload UX with multi-image as an explicit opt-in. The never-decided backlog candidate `outdoor-photo-multi-image-vs-single-row-model` (`backlog.md:245`) framed the alternative exactly: "multi-file uploads should create one Photo row per image so each row owns its own EXIF/GPS".

| Option | Verdict | Price |
| --- | --- | --- |
| Keep the multi-image `PhotoImage` bundle | **skip** | Pure write-side complexity (three upload slots, `@@unique([photoId, sortOrder])`, aggregated EXIF with the capture-time ambiguities it causes) for a feature whose read side renders image #1 only (section 2.7). Albums subsume the grouping it was approximating; `feature-095` already demoted it to an explicit opt-in. |
| One image per `Photo` row, **split existing rows on prod** | **recommend** (owner 2026-12-19) | One migration: `Photo.fileAssetId @unique` (+ `Restrict` FK), split each multi-image `Photo` into N rows — row 1 keeps `id`/`title`/likes/comments/`HikesToPhotos` position; rows 2..N are new rows of the same status, titled with a numeric suffix, `HikesToPhotos` positions appended after the original and renumbered, each with its own EXIF re-parse. The call-site rewrite is mechanical because reads already use `images.at(0)`/`take: 1`. Gate: run the row count first (section 6) — the owner expects it small. |
| One image per row going forward, **grandfather** existing multi-image rows | **skip** | Keeps the dual shape alive precisely for rows whose extra images are invisible today, so every library/gallery/marker slice must retain `images[]` handling for legacy rows forever. The owner prefers a clean migration while the row count is small. |
| Keep `PhotoImage` as a 1:1 join (`@@unique([photoId])`) instead of folding the FK onto `Photo` | **skip** | Dead structure: a join for a cardinality that is now 1, plus the `sortOrder` machinery to maintain. Folding removes a table outright; the read-side rewrite is the same either way. |

**Commits later slices to:** a `Photo` owns exactly one `FileAsset` (`@unique`, `Restrict`); `PhotoImage` is dropped after the split migration; EXIF/capture-time/coordinate review become unambiguously per-row; grouping happens in albums, never by bundling files into one row.

## 4. Recommended design

Traced to the group sections that decided each part:

- **Entities** (3.1, 3.6, 3.7): keep `FileAsset` (add nullable `width`/`height`, captured at upload); collapse `Photo` to one image per row (`Photo.fileAssetId @unique`, `Restrict` FK; `PhotoImage` dropped after the split migration); keep `HikesToPhotos` untouched; add `Album` (owner-scoped; `title`, `description?`, `status` reusing the DRAFT/PUBLISHED shape, `createdAt`/`updatedAt`) and `AlbumToPhotos` typed join (`@@id([albumId, photoId])`, `position`, `@@unique([albumId, position])`, both ends Cascade, index on `photoId`). Two migrations: the split (data-carrying, row-count-gated) and the album foundation (purely additive).
- **Attachment rule** (3.2): typed joins only, per parent; photo-level reuse; `PhotoImage.fileAssetId @unique` stays; no polymorphic rows.
- **Ordering** (3.3): `position` on every attachment row with the two-phase normalize; library default order derived at read time (`uploadedAt desc` / capture time from `Photo.metadata`).
- **Visibility/publication** (3.4): no `FileAssetVisibility` transitions; a published album extends the guest-access predicate in `app/_data/files.ts` exactly as the published-hike branch does; all rendering stays on `/files` routes with plain `<img>`.
- **Detach/orphan/quota** (3.5): reference-count by rows; last-parent detach ⇒ `PENDING_DELETE`; `deletePhoto` retires unreferenced assets transactionally; never-attached uploads swept on a retention window; byte-based `ACTIVE`-only quota unchanged; provider purge is a separate slice.
- **Photo universes** (3.6): one universe — the library layers over `Photo`; v1 trip attachment stays photo-level; `PostImage` untouched pending its retirement refactor.

## 5. Ordered implementation slices

The photo-library group's planned order (backlog, 2026-12-18) consumes these; filing into the pool backlogs happens at archive bookkeeping, not during this read. The single-image transition goes first, exactly as the group order intended ("albums and the library must not lean on the current multi-image `Photo` shape", `backlog.md:157`). Pool owner and draft backlog-row text for each:

1. **`refactor-XXX-photo-single-image-transition`** (from 3.7) — *refactor pool, first in the group.*
   > Collapse `Photo` to one image per row: add `Photo.fileAssetId @unique` (`Restrict`), split existing multi-image `Photo` rows on prod into one row per image (row 1 keeps `id`/likes/comments/positions; rows 2..N get numeric-suffix titles, appended `HikesToPhotos` positions, fresh EXIF parses), drop `PhotoImage`, and rewrite the call sites — reads already use `images.at(0)`/`take: 1`, so the rewrite is mechanical. Gate the migration on a prod row count (research-006 §3.7/§6). Upload UIs lose the multi-file slots; `feature-095`'s opt-in is removed.
2. **`feature-XXX-outdoor-photo-library-foundation`** (from 3.1–3.4) — *feature pool, next in the group, on the single-image `Photo` shape.*
   > Add the universal photo library substrate: `Album` + `AlbumToPhotos` (typed join, dense `position`, two-phase normalize), nullable `width`/`height` on `FileAsset` captured at upload, owner-scoped album CRUD server actions (create/rename/describe, add/remove photo members with ordering, publish/unpublish), and the published-album branch of the guest-access predicate in `app/_data/files.ts` mirroring the published-hike branch. No visibility transitions, no renditions, no polymorphic tables (research-006 verdicts). Library uploads keep writing `OUTDOOR_PHOTO_IMAGE`/`PRIVATE`.
3. **`outdoor-my-photos-page`** (existing candidate, promoted next) — scope amendment from 3.6, confirmed by the owner 2026-12-19: trip photo attachment keeps working as shipped, the library is a separate management surface.
   > Narrow v1 to attaching **individual library photos** to trips via the existing `attachPhotoToHike`/`detachPhotoFromHike`/`reorderHikePhotos`; album-to-trip attachment is deferred until the library proves useful, then decided between inline-album rendering and `HikesToPhotos` materialization (both priced in research-006 §3.6).
4. **`refactor-XXX-photo-asset-orphan-sweep`** (from 3.5):
   > Make `deletePhoto` retire unreferenced `FileAsset`s to `PENDING_DELETE` in the same transaction, and add a retention-window sweep for never-attached `OUTDOOR_PHOTO_IMAGE` uploads (the `track: null` guard pattern from `markDiscardedTrackGpxFileAssetsPendingDelete`). Also covers the fix-007 leak class. No quota change.
5. **`refactor-XXX-file-asset-storage-purge`** (from 3.5):
   > Wire `utapi.deleteFiles` for `PENDING_DELETE` assets (admin-triggered first, scheduled later) and write the `DELETED` terminal status; today nothing ever removes provider bytes and `DELETED` is never written. Prerequisite hygiene for slice 4's accumulated `PENDING_DELETE` rows.
6. **`outdoor-photos-public-gallery`** (existing candidate, stays gated) — from 3.6/3.4: the public view of published albums; while building it, decide the observed quirk that full-size download requires a session even for published hike photos (`files.ts:297-303`) — guests may get thumbnail-only detail, which matches today's anonymous trip view (`hikes/[slug]/page.tsx:123`).
7. **`refactor-XXX-postimage-retirement`** (from 3.6, P3):
   > `PostImage` is write-only with zero read consumers (research-006 §2.6); stop the `syncPostImages` write or drop the table once storage cleanup no longer depends on it. Low priority; no user-visible change.

## 6. Open items

- **Decided by the owner during the read (2026-12-19), no longer open:** the library is a layer over `Photo` (no second entity); trip photo attachment stays as shipped with the library as a separate management surface; v1 attaches individual photos; the multi-image `PhotoImage` bundle is dropped with a prod split migration — this also closes the backlog candidate `outdoor-photo-multi-image-vs-single-row-model` (`backlog.md:245`), which the archive bookkeeping should mark settled by this research.
- **Split-migration gate (slice 1):** run the prod count of multi-image `Photo` rows before writing the migration — the owner expects it small. Read-only check to run by hand (Prisma 7 client is TS; `npx tsx --env-file=.env -e`):
  ```js
  const { default: prisma } = await import("./lib/prisma");
  const rows = await prisma.photo.findMany({ select: { id: true, title: true, status: true, _count: { select: { images: true } } } });
  const multi = rows.filter((r) => r._count.images > 1);
  console.log("photos total:", rows.length, "multi-image:", multi.length);
  for (const m of multi) console.log(m.status, m.title, "x" + m._count.images);
  ```
  Rows 2..N of each split start with no likes/comments — accepted: their images had no render surface today, so no viewer can lose anything they could see.
- Storage purge infrastructure does not exist (§3.5): until slice 5 lands, `PENDING_DELETE` accumulates uncounted-by-quota provider bytes — accepted as stated price, worth an eye on billing.
- `width`/`height` backfill for existing assets is left lazy/optional (§3.1); no backfill slice is filed.
- Full-size download for guests on published content is an undecided surface quirk (§5 slice 6); recorded so the public-gallery slice settles it deliberately.
- Minor observation, no slice filed: `getMyLikedHikePhotos` (`app/_data/hikes/queries.ts:258`) is exported with no rendering consumer — remove opportunistically in the next touch of that module.
