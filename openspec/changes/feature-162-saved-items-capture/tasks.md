# Tasks

## 1. Data model and migration

- [x] 1.1 Add `enum SavedItemType { GENERIC VIDEO }` and `model SavedItem` to `prisma/schema.prisma` — `title`, `url`, `note?`, `normalizedKey`, `type` defaulting to `GENERIC`, nullable `imageFileAssetId` with a `FileAsset` relation and `onDelete: SetNull`, `userId` with a `User` relation and `onDelete: Cascade`, `createdAt`, `updatedAt`, `@@unique([userId, normalizedKey])`, `@@index([userId, createdAt])`, `@@index([userId, type])` — plus the `User.savedItems` and `FileAsset.savedItems` back-relations; verify `npx prisma generate` succeeds and the client exposes `prisma.savedItem`.
- [x] 1.2 Create the additive migration with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` and apply it with `npx prisma migrate deploy` — `npx prisma migrate dev` refuses to run because `20261013211113_feature_112_outdoor_track_creation_public_metadata` was edited after it was applied. **Do not reset the database.** Verify the diff shows only the new enum, table, indexes, and foreign keys, that no existing table is altered, and that `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` prints an empty script afterwards.

## 2. Normalization module

- [x] 2.1 Add the pure module `lib/saved-item-key.ts` exporting one function that validates a URL and returns its normalized key and derived type: `youtube:<videoId>` (reusing `getYouTubeVideoId`) with `VIDEO`, or `url:<normalized>` with `GENERIC`; return nothing for a value that does not parse as an absolute `http`/`https` URL. Implement the generic rules in this order — drop the scheme, lowercase the host, drop a leading `www.`, keep the path without a trailing slash, drop the fragment, drop `utm_*`, `si`, `fbclid`, and `gclid`, keep the remaining query parameters in their original order, keep the path's case. Verify with a throwaway `tsx` script (not committed) that `http`/`https`, `www.`, a trailing slash, a fragment, and a tracking parameter collapse to one key, that the YouTube forms `watch?v=`, `youtu.be/`, `shorts/`, and `embed/` collapse to one key, that path case and meaningful query order stay distinct, and that a non-http scheme or an unparseable value returns nothing.

## 3. Owner-scoped data layer

- [x] 3.1 Add `app/_data/saved-items.ts` with `"use server"` and `getOwnerSavedItems`, `createSavedItem`, `updateSavedItem`, `deleteSavedItem`; resolve the owner from `requireActionUser()`, read every mutated row with the owner in the `where` clause (`{ id, userId }`), answer `{ ok: true, item }` or `{ ok: false, code, message }` with `VALIDATION | NOT_FOUND | DUPLICATE | UNAUTHORIZED` and English messages, and confirm no helper accepts an owner id from the client.
- [x] 3.2 Validate before every write: a trimmed title of 1 to 200 characters, a URL of at most 2048 characters that the key module accepts, and a note of at most 2000 characters when present; verify an empty title, an over-long field, or a non-http URL is refused with `VALIDATION` and stores nothing.
- [x] 3.3 Return `code: "DUPLICATE"` with the existing item's id and title when a capture's key already belongs to the owner, create no row, and leave the existing title and note untouched; map Prisma `P2002` from a concurrent write to the same result instead of throwing.
- [x] 3.4 On a URL edit, recompute the key and refuse with `DUPLICATE` naming the conflicting item when another item of the owner already holds it, keeping the edited row's previous URL and key; verify a non-colliding edit stores both the new URL and its key.
- [x] 3.5 List the owner's items ordered `createdAt desc`, and revalidate `/my/saved` after every mutation; handle the signed-out `AuthorizationError` as `UNAUTHORIZED` the way `app/_data/favorite-places.ts` does.

## 4. The saved items page and panel

- [x] 4.1 Add the server page `app/(public)/my/saved/page.tsx` mirroring `/my/places`: `initServerI18next`, `dynamic = "force-dynamic"`, `buildPageMetadata` with title `Saved` and path `/my/saved`, `await requireAuth()`, the owner's list read, and `<PageLayout title={t("pages.mySaved")} contentWidth="wide">` around the panel.
- [x] 4.2 Add the client panel `components/admin-pages/saved-items-panel.tsx` with the capture button, the `DataTable` of the owner's items, the gear/places empty state, `useDeleteRowConfirm` + `ConfirmDialog` for deletion, and toasts for every outcome.
- [x] 4.3 Add `components/admin-pages/saved-item-columns.tsx`: columns for the title (linked to the stored URL with `target="_blank"` and `rel="noopener noreferrer"`, truncated label with the full URL in `title`), the note, and the capture date, plus edit and delete row actions; render no type column in this slice.
- [x] 4.4 Add `components/admin-pages/saved-item-form-dialog.tsx` covering create and edit — title, URL, optional note — with Zod validation matching the server limits, a spinner while submitting, and an inline message that names the existing item on `DUPLICATE` while keeping the dialog open and the typed values in place.
- [x] 4.5 Add the **Saved** entry to `components/blog-pages/navbar-user-menu.tsx` after **My places** with the lucide `Bookmark` icon, pointing at `/my/saved`.

## 5. Strings and navigation copy

- [x] 5.1 Add `navigation.mySaved` (`Saved` / `Сохранённое`) and `workspace.pages.mySaved`, plus the panel, form, validation, and duplicate-message keys under `workspace.saved.*`, in both `app/i18n/locales/en` and `app/i18n/locales/ru`; verify both locale files parse and every new key resolves on the page, in the menu, and in the dialog, with no raw key rendered in either language.

## 6. Verification

- [x] 6.1 Run `npm run tsc`, targeted ESLint on the changed files (`npx eslint <files> --quiet`), and `npx openspec validate "feature-162-saved-items-capture" --strict`, and confirm all pass.
- [x] 6.2 Ask the owner to run `npm run build` locally and confirm it passes.
- [x] 6.3 Do a read-only privacy pass: confirm no public route or query reads `savedItem`, that `/admin` has no saved-items surface, and that the page's data layer scopes every query by the session user.

## 7. Browser check

The browser checks of this section are the owner's — the agent does not open a browser. They are filed as a candidate in the Manual QA Follow-ups table of `openspec/backlog.md` — see task 7.1 — and are not tasks of this change anymore:

- `/my/saved` opens for the signed-in owner, shows the empty state before the first capture, and lists the owner's items newest first.
- A capture with a title, a URL, and a note appears in the list; the title opens the stored URL in a new tab.
- Capturing the same URL a second time adds no row and shows the "already saved" message naming the existing item, with its edited title intact.
- Editing an item's URL to one already saved is refused and the row keeps its previous URL; editing to a fresh URL succeeds.
- Deleting asks for a confirmation and drops the row.
- An anonymous visitor is sent to sign-in from `/my/saved`, and a second account never sees the first owner's items.
- The menu entry and the page title read in the active language in both English and Russian.

- [x] 7.1 File the deferred browser checks as a candidate in `openspec/backlog.md` rather than leave them open here.

## Workflow follow-up

- Sync the `saved-items` and `workspace-localization` deltas into the main specs and archive the change after review.
- Add the completed `feature-162-saved-items-capture` entry to the feature history and remove the `saved-items-capture` candidate from the `P0 Now` backlog on archive.
