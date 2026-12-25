# Design

## Context

See `proposal.md` — Why. The state that shapes this slice:

- `feature-168` shipped `Album`, `AlbumToPhotos`, `FileAsset.width/height`, and `app/_data/photo-albums.ts` with `getOwnerAlbums`, `getOwnerAlbumById`, `createAlbum`, `updateAlbum`, `setAlbumStatus`, `deleteAlbum`, `addPhotoToAlbum`, `removePhotoFromAlbum`, `reorderAlbumPhotos`. No page calls them yet.
- `app/_data/photos.ts` is the administrator surface: `listPhotos`, `getPhotoById`, `createPhoto`, `updatePhoto`, `refreshPhotoExifMetadata`, `deletePhoto`, all behind `requireAdmin` (`getRequiredAdminUserId`). `ensureEligiblePhotoFileAsset` validates `ownerUserId === userId`, `purpose: "OUTDOOR_PHOTO_IMAGE"`, `status: "ACTIVE"`, and a `photo` not bound to another photo. `lib/photos.ts` exports `normalizePhotoInput` (title/description/status/fileAssetId).
- `components/admin-pages/photos-admin-panel.tsx` holds the admin UI: `PhotoUploadDialog` (single image slot, replace-on-upload), a `beforeDescription` slot used for the status `Select`, the EXIF status/refresh block, and the table preview via `getFileThumbnailUrl`. The EXIF display helpers live inside that file (not exported).
- Owner pages follow one shape (`/my/tracks`, `/my/trips`, `/my/saved`): server page with `initServerI18next`, `dynamic = "force-dynamic"`, `buildPageMetadata`, `await requireAuth()`, `PageLayout contentWidth="wide"`; panels in `components/admin-pages/` reading props from the page, using `useDeleteRowConfirm` + `ConfirmDialog` + `DataTable`/`Badge` and `t()`. The user menu in `components/blog-pages/navbar-user-menu.tsx` lists entries from the `navigation` namespace; page titles and panel copy live in `workspace`.
- `/files/{fileId}/thumbnail` already serves an owner's own `OUTDOOR_PHOTO_IMAGE` assets (`getFileAssetForThumbnail` checks `assertOwnerOrAdminAccess` for the owner branch), so the owner page can preview its own photos through the existing app-owned route.
- `attachPhotoToHike`, `detachPhotoFromHike`, and `reorderHikePhotos` (`app/_data/hikes/mutations.ts:636,697,738`) call `getRequiredAdminUserId()` — they are administrator cross-user actions per `docs/workspace-access-policy.md`. `getPhotoDetailAccess` (`app/_data/hikes/queries.ts`) is anchored on a `hikeId` + `photoId` pair. That is why trip attachment and coordinate review are out of this slice.

## Goals / Non-Goals

**Goals:**

- The owner's photo library is usable end-to-end for the owner's own photos and albums: upload, manage, publish, delete, refresh EXIF, group into albums with order and publish state.
- The owner actions enforce ownership server-side, independently of the UI, and the policy document + check script say so.
- Reuse the existing album actions, the shared upload dialog, and the existing thumbnail route; no schema, migration, or new dependency.

**Non-Goals:**

- Attaching library photos to trips from the owner page (new owner-scoped actions and a policy update — filed as a follow-up candidate).
- Coordinate review for library photos (trip-anchored; covered by the existing trip-page flow after the attach follow-up).
- Localizing the shared `PhotoUploadDialog` strings; drag-and-drop ordering; filters/search.
- Orphan asset retirement and provider purge; album-to-trip attachment; a public album gallery; album slugs.

## Decisions

### 1. A new owner module, with administrator actions left untouched

`app/_data/my-photos.ts` exposes `getOwnerPhotos()`, `createOwnedPhoto(values)`, `updateOwnedPhoto({ id, ...values })`, `deleteOwnedPhoto(id)`, and `refreshOwnedPhotoExifMetadata(id)`. The owner resolves from `requireActionUser()`; every mutation reads its photo with `where: { id, userId }`; results are `{ ok: true, ... } | { ok: false, code, message }` with `VALIDATION | NOT_FOUND | UNAUTHORIZED` (English messages), matching the owner-action convention. `createOwnedPhoto` / `updateOwnedPhoto` validate through `normalizePhotoInput`, then check the asset with the shared eligibility helper before writing.

**Why:** widening `createPhoto`/`updatePhoto`/`deletePhoto` from `requireAdmin` to owner-or-admin would change the administrator actions' contract and the access matrix in one step; a separate owner module leaves the admin panel behavior byte-identical.

**Shared helper:** `ensureEligiblePhotoFileAsset` moves from `app/_data/photos.ts` to a non-action server helper `lib/photo-library.server.ts` (along with a small `parseAndStorePhotoExifMetadata(photoId)` used by both refresh actions) so the eligibility rule and the EXIF parse-and-persist path exist once. `app/_data/photos.ts` imports the same helper; its callers see no change.

**Deletion:** `deleteOwnedPhoto` hard-deletes the photo row (cascading `AlbumToPhotos` memberships and comments/likes via existing cascades); the `FileAsset` row is left untouched, exactly as `deletePhoto` does today. Retiring the unreferenced asset is `photo-asset-orphan-sweep` (slice 5 of the group).

**Publication:** an owner may save a photo as `DRAFT` or `PUBLISHED`; a published own photo still only becomes guest-servable when it belongs to a published trip or a published album, through the predicate `feature-168` extended — the owner page never writes `FileAssetVisibility`.

### 2. The page composes two sections from one server read pair

`app/(public)/my/photos/page.tsx` reads `getOwnerPhotos()` and `getOwnerAlbums()` in parallel and renders `<MyPhotosPanel photos={photos} albums={albums} />`. Owner scoping stays in the data layer; the page names no owner id.

- **Photos section:** a responsive grid/table of the owner's photos — thumbnail via `getFileThumbnailUrl(fileAsset.id)`, title, optional description, `Draft`/`Published` badge, album membership badges, EXIF status line with a refresh button (owner-localized labels; the admin panel's internal `PhotoMetadataStatus`/`PhotoExifTechDetails` helpers are not imported), and Edit / Delete actions. **Add photo** opens the shared `PhotoUploadDialog` with a status `Select` in `beforeDescription` (the same wiring as `AdminPhotoUploadDialog`) and submits `createOwnedPhoto`; Edit opens the same dialog prefilled from the photo and submits `updateOwnedPhoto`; Delete uses `useDeleteRowConfirm` + `ConfirmDialog` with the photo title. Empty state names **Add photo**.
- **Albums section:** the owner's albums as cards/rows with cover thumbnail (first member photo's `fileAssetId` through the thumbnail route, or a placeholder), title, description, photo count, status badge, **Publish**/**Unpublish**, **Edit** (title + description dialog), **Delete** (confirm; says photos stay), and **Open**. The album detail dialog lists members in order with **Move up** / **Move down** (sends the swapped id list to `reorderAlbumPhotos`), **Remove** (`removePhotoFromAlbum`), and **Add photo** — a picker of the owner's photos not already in the album (`addPhotoToAlbum`). Empty album state points at **Add photo**. Albums with zero photos (the `getOwnerAlbums` cover is `null`) show a placeholder and still open.
- Every mutation calls `router.refresh()` after success and surfaces a typed action error as an error toast.

**Why up/down instead of drag-and-drop:** simple, keyboard-accessible, and matches the v1 scope; richer ordering UX is tracked by `outdoor-photo-manual-ordering`. The action already validates that a reorder list matches the album's membership, so a stale page cannot corrupt order.

### 3. Navigation and localization

`navigation.myPhotos` renders in `navbar-user-menu.tsx` right after **My trips** with the lucide `Images` icon. New strings live under `workspace.pages.myPhotos` and `workspace.myPhotos.*` (photos section, albums section, dialogs, confirmations, validation messages, empty states) in English and Russian. The shared `PhotoUploadDialog` keeps its hardcoded English copy, as it does for the admin and trip contribution surfaces.

### 4. Policy document and check script

`docs/workspace-access-policy.md` gains the `/my/photos` route row (Allowed `U`, owner-scoped photos and albums) and the owner photo actions under a new row (`U/O`, owner check against `Photo.userId`), while the admin photo rows stay `A`. `scripts/check-workspace-access-policy.ts` gains assertions that the owner module scopes its reads/writes with `where: { id, userId }` and that `createOwnedPhoto` validates asset ownership through the shared helper — so the matrix and the new module cannot drift silently.

### 5. No schema change

`Album`, `AlbumToPhotos`, `FileAsset.width/height` all exist. The owner upload reuses `outdoorPhotoImageUploader` (one image, dimensions captured). No migration.

## Risks / Trade-offs

- **[Shared upload dialog is English inside a localized owner page]** → documented non-goal; same gap as the trip form dialog; filed with the dialog localization candidate.
- **[Owner delete leaves an active orphan asset]** → same as today's admin delete; `photo-asset-orphan-sweep` is the next-but-one slice of the group and will cover both paths.
- **[Up/down ordering is slow for long albums]** → acceptable at library scale; a richer ordering slice follows if needed.
- **[An owner can publish a photo that still has no public surface]** → intended: visibility is still derived from published trip/album membership; the page explains no public preview exists yet.
- **[Duplicate logic between admin and owner panels]** → the server-side eligibility/EXIF path is shared; the panels are different surfaces (admin cross-user table vs owner library with albums), so separate components are simpler than one heavily branched panel.
- **[Someone treats the owner module's `PUBLISHED` as public exposure]** → the matrix row and spec scenario say the asset visibility and the guest predicate are unchanged; the check script asserts the module never writes `FileAssetVisibility`.

## Migration Plan

None. No schema, migration, or data change; rollback is a revert of the commit.

## Open Questions

None. Trip attachment and coordinate review for library photos are explicitly deferred to a follow-up candidate.
