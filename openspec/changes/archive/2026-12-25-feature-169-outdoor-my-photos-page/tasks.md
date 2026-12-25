# Tasks

## 1. Owner photo data layer

- [x] 1.1 Extract `ensureEligiblePhotoFileAsset` from `app/_data/photos.ts` into a non-action helper `lib/photo-library.server.ts` together with a `parseAndStorePhotoExifMetadata(photoId)` helper (reusing `parsePhotoExifMetadata`, `readPhotoExifMetadata`, the active/full-size check) and have the administrator `refreshPhotoExifMetadata` plus `createPhoto`/`updatePhoto` import them, so administrator behavior is unchanged; confirm with `npm run tsc`.
- [x] 1.2 Add `app/_data/my-photos.ts` with the typed result shape (`{ ok: true, ... } | { ok: false, code, message }`, codes `VALIDATION | NOT_FOUND | UNAUTHORIZED`, English messages): `getOwnerPhotos()` (own photos ordered by `updatedAt desc`, with `fileAsset`, `metadata`, and album memberships), `createOwnedPhoto(values)`, `updateOwnedPhoto({ id, ...values })`, `deleteOwnedPhoto(id)`, `refreshOwnedPhotoExifMetadata(id)`. Resolve the owner from `requireActionUser()`, read every mutated row with `where: { id, userId }`, validate title/description/status/fileAssetId through `normalizePhotoInput`, check the asset with the shared eligibility helper, and never write `FileAssetVisibility`.
- [x] 1.3 Verify with a temporary database script that the shared eligibility helper accepts the caller's active unbound `OUTDOOR_PHOTO_IMAGE` asset and refuses a foreign owner's asset, an asset bound to another photo, and a non-photo purpose; delete the script and its throwaway rows afterwards.

## 2. Page, panels and navigation

- [x] 2.1 Add `app/(public)/my/photos/page.tsx` in the `/my/tracks` shape: `initServerI18next`, `dynamic = "force-dynamic"`, `buildPageMetadata` (`My photos`, `/my/photos`), `await requireAuth()`, parallel `getOwnerPhotos()` + `getOwnerAlbums()`, and `PageLayout title={t("pages.myPhotos")} contentWidth="wide"` around the panel.
- [x] 2.2 Build the photos section of `components/admin-pages/my-photos-panel.tsx`: thumbnail through `getFileThumbnailUrl`, title, description, status badge, album badges, owner-localized EXIF status with a refresh button calling `refreshOwnedPhotoExifMetadata`, Edit and Delete actions, and an empty state. **Add photo** opens the shared `PhotoUploadDialog` with a status `Select` in `beforeDescription` submitting `createOwnedPhoto`; Edit opens it prefilled and submits `updateOwnedPhoto`; Delete uses `useDeleteRowConfirm` + `ConfirmDialog` naming the photo; every success calls `router.refresh()`.
- [x] 2.3 Build the albums section: list the owner's albums with cover thumbnail or placeholder, title, description, photo count, and status badge; **New album**, **Edit** (title/description), **Delete** (confirm, states photos stay), **Publish**/**Unpublish**; an album detail dialog listing members in order with **Move up**, **Move down**, **Remove**, and **Add photo** (picker of the owner's photos not already in the album), plus empty states for no albums and an empty album.
- [x] 2.4 Add the **My photos** entry to `components/blog-pages/navbar-user-menu.tsx` right after **My trips**, with the lucide `Images` icon, pointing at `/my/photos`.
- [x] 2.5 Add `navigation.myPhotos`, `workspace.pages.myPhotos`, and the `workspace.myPhotos.*` keys (photos section, albums section, dialogs, confirmations, toasts, validation, empty states) in both `app/i18n/locales/en` and `app/i18n/locales/ru`; verify both files parse and have matching key sets.

## 3. Policy document and check script

- [x] 3.1 Update `docs/workspace-access-policy.md`: add `/my/photos` to the Routes table (`U`, owner-scoped photos, albums, and members), and add the owner photo actions to the Actions tables (`U/O`, owner check against `Photo.userId`) while leaving the administrator photo rows `A`.
- [x] 3.2 Extend `scripts/check-workspace-access-policy.ts` with assertions that `app/_data/my-photos.ts` scopes its photo lookups with `where: { id, userId }`, checks asset eligibility through the shared helper, and never writes `visibility`; run `npm run check:workspace-access-policy` and confirm it passes.

## 4. Verification

- [x] 4.1 Run `npm run tsc`, targeted `npx eslint` on the changed files, and `npx openspec validate "feature-169-outdoor-my-photos-page" --strict`, and confirm all pass.
- [x] 4.2 Ask the owner to run `npm run build` locally and confirm it passes.
- [x] 4.3 File the deferred browser checks as `feature-169-outdoor-my-photos-page-manual-qa` in the Manual QA Follow-ups table of `openspec/backlog.md`: `/my/photos` from the menu after My trips; upload one image as draft and as published; edit title/description/status and replace the image; delete confirms and drops the row; EXIF refresh updates the status line; album create/rename/describe/publish/unpublish/delete; add/remove/move-up/move-down membership and the add picker excludes members; second account sees neither photos nor albums and direct calls are refused; anonymous visitor is sent to sign-in; page chrome, badges, dialogs, and empty states read in English and Russian while the shared photo dialog stays English.

## Workflow follow-up

- Sync the `outdoor-photos`, `workspace-localization`, and `workspace-access-policy` deltas into the main specs with the `openspec-sync-specs` skill, then archive with the `openspec-archive-change` skill.
- Add the completed `feature-169-outdoor-my-photos-page` row to `openspec/feature-history.md`, remove the `outdoor-my-photos-page` candidate from `openspec/backlog.md`, and update the photo-library group progress.
- File the deferred follow-up candidate in the feature backlog on archive: owner-scoped attach/detach/reorder of individual owned library photos to the owner's own trips (new actions because the existing photo-association actions are administrator-only), with coordinate review reachable through the existing trip-page flow once attached.
