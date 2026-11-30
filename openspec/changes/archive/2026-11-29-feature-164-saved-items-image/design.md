# Design

## Data Model

No migration. The slice uses the existing nullable relation and the existing purpose value:

```prisma
model SavedItem {
  imageFileAssetId String?
  imageFileAsset   FileAsset? @relation(fields: [imageFileAssetId], references: [id], onDelete: SetNull)
}
```

- `onDelete: SetNull` already keeps the item when an asset is deleted; the item simply loses its image.
- `PREVIEW_IMAGE` is declared in `FileAssetPurpose` and currently has no writer; this slice becomes its first one.
- The list payload selects `imageFileAsset: { select: { id: true } }` only. The provider URL is not sent to the client; the browser renders the app-owned thumbnail route instead.

## Upload Path

A dedicated route, `savedItemImageUploader`, in `app/api/uploadthing/core.ts`:

- image input, one file, 4 MB (`SAVED_ITEM_IMAGE_UPLOAD_MAX_SIZE` / `_BYTES` in `lib/file-upload-limits.ts`);
- session middleware, like every other upload route;
- `canUserUploadGeneralFiles` with the incoming size, so the existing 512 MB per-user quota applies;
- `recordUploadThingFileAsset` with `purpose: "PREVIEW_IMAGE"`, `visibility: "PRIVATE"`, owner = the session user;
- returns `{ fileAssetId }`, which the client control needs for the FK.

The legacy `imageUploader` is unsuitable: it writes no `FileAsset`. `outdoorPhotoImageUploader` is unsuitable: it assigns `OUTDOOR_PHOTO_IMAGE`, which the thumbnail route treats as a published-photo asset. A dedicated route keeps both invariants intact.

## Client Control

`ImageUploader` cannot be reused as-is: it returns only the uploaded URL and accepts no callback for the asset id, and two existing forms depend on that contract. The dialog gets a small client control built on the same `UploadDropzone` pattern:

- reads `file.serverData.fileAssetId` from `onClientUploadComplete` (the same access pattern `photo-upload-dialog.tsx` and `track-gpx-upload-section.tsx` already use);
- shows a preview through `/files/<id>/thumbnail`;
- offers replace and remove;
- calls the update action with `imageFileAssetId`, then refreshes the list.

The control lives with the saved-item components (`components/admin-pages/`) and is used only in the edit dialog. Capture (`createSavedItem`) does not accept an image.

## Server Boundary

`updateSavedItem` treats the new field by presence, not by truthiness:

- `undefined` — the caller did not touch the image; keep the stored value;
- `null` — clear the reference;
- a non-empty string — validate with `fileAsset.findFirst({ id, ownerUserId: userId, purpose: "PREVIEW_IMAGE", status: "ACTIVE" })`; if it does not match, return `VALIDATION` and change nothing.

The URL recomputation already rewrites `title`, `url`, `note`, `normalizedKey`, and `type`; it must not touch `imageFileAssetId`. `createSavedItem` ignores the field, so a capture can never arrive with an image.

Setting a new image does not delete or mutate the previous asset. The old reference is dropped, the asset stays `ACTIVE` in the owner's file list, and orphan cleanup remains with the media-layer candidate.

## Thumbnail Access

The route is the app-owned proxy: `/files/<fileId>/thumbnail` reads the stored provider URL and returns a resized WebP. Today `getFileAssetForThumbnail` accepts only:

- an `ACTIVE` image whose purpose is `OUTDOOR_PHOTO_IMAGE`, publicly when it belongs to a published hike photo;
- otherwise a session whose role is administrator.

A saved-item asset is private and purpose `PREVIEW_IMAGE`, so the current route refuses it for its own owner. This slice adds an owner branch:

1. published hike photo — unchanged, still public;
2. `PREVIEW_IMAGE` + `ACTIVE` + session user is the asset owner — allowed;
3. administrator preview — unchanged;
4. everything else — denied.

`isThumbnailEligibleFileAsset` keeps its published-photo meaning for the photo panel; the owner-preview rule is a separate predicate, so broadening the saved-item access cannot widen what the photo surfaces accept.

## Cache Header

The route currently sets `Cache-Control: public, max-age=604800, stale-while-revalidate=86400` for every response. A public cache for a private image is a leak through shared proxies, so the header becomes conditional:

- published hike photo — keep the existing public header;
- owner-only `PREVIEW_IMAGE` — `Cache-Control: private, max-age=3600` (or `no-store` if the owner prefers no browser caching);
- an error response stays non-cacheable.

## Rendering

- Owner image: a plain `<img>` pointed at `/files/<id>/thumbnail`. The route authorizes the browser session, and the Next image optimizer fetches the URL server-side without those cookies, so `next/image` would receive a 403. The same choice is already made in the hike photo gallery.
- Derived video thumbnail: a plain `<img>` with `getYouTubeThumbnailUrl`, which returns `https://i.ytimg.com/vi/<id>/hqdefault.jpg`; `i.ytimg.com` is already an allowed `next/image` host if optimization is wanted later.
- Generic item without an image: a neutral placeholder icon, no network request.
- The row shows a fixed-size thumbnail; the detail view shows the larger preview.

## Risks

- **Cache leakage.** If the route keeps a public header for owner-only assets, a shared cache could serve a private image. The header is part of the change, not a follow-up.
- **Storage growth.** Replaced images stay `ACTIVE`; the 512 MB quota bounds the damage until the media layer owns cleanup.
- **Component divergence.** A dedicated control exists because `ImageUploader` cannot return the asset id; if a third caller needs the id later, the shared component should gain an optional asset callback rather than a third copy.
- **Quota interaction.** An image upload consumes the same general quota as files and tracks; the error message is the existing "File storage limit reached".
- **Host allowlist.** Only `/files/...` and `i.ytimg.com` are rendered, so no new host is needed. A future direct CDN render would require a `remotePatterns` entry.

## Verification

`npm run tsc`, `npm run lint`, targeted `npx eslint` for the changed components, `npx openspec validate --changes --strict`, and a production build (the owner runs it locally). Browser checks: upload, replace, remove, a video item showing the derived thumbnail, a generic item showing the placeholder, another owner and an anonymous visitor denied on the thumbnail route, and the private cache header on the owner-only response.
