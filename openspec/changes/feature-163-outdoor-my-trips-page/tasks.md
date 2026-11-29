# Tasks

## 1. The owner trips page

- [ ] 1.1 Add the server page `app/(public)/my/trips/page.tsx` in the shape of `/my/tracks`: `initServerI18next`, `dynamic = "force-dynamic"`, `buildPageMetadata` (title `My trips`, path `/my/trips`), `await requireAuth()`, one read pairing `getAllHikes()` with `getPublicTripCreationCapability()`, and `<PageLayout title={t("pages.myTrips")} contentWidth="wide">` around the panel; verify an anonymous visitor is sent to sign-in and the page names no owner id.
- [ ] 1.2 Add the client panel `components/admin-pages/my-trips-panel.tsx`: the create button with its disabled state and localized reason, a `DataTable` of the owner's trips, the `useDeleteRowConfirm` + `ConfirmDialog` delete path, toasts for every outcome, an empty state, and the shared `HikeFormDialog`; verify the table paginates at 10 rows and the empty state renders before the first trip.
- [ ] 1.3 Add `components/admin-pages/my-trips-columns.tsx`: title (a `next/link` to `/trips/[slug]` only for a published row), date range, type badge, status badge, linked track and photo counts, updated date, and the edit / open / delete actions; use the shared `SortableHeader` on the title and start-date columns; verify a draft row renders no public link.

## 2. Data wiring

- [ ] 2.1 Wire create and edit through the existing `createHike` and `updateHike` mutations, casting the dialog's `type` and `status` to `HikeType` and `HikeStatus` as the public control does; after a save call `router.refresh()` and show a localized toast; verify a draft is created without a public page and a published trip is reachable at its new `/trips/[slug]`.
- [ ] 2.2 Wire deletion through `useDeleteRowConfirm` with `deleteHike`, a localized confirmation that names the trip, and the not-found message; verify a cancelled confirmation deletes nothing and a confirmed one removes the row from the list.
- [ ] 2.3 Confirm the owner scoping holds without a client-supplied id: `getAllHikes` filters by the session user, `updateHike` and `deleteHike` resolve their row with `{ id, userId }`, and `createHike` keeps `requireTrustGatedAction("trip-create")` plus `assertVerifiedResourceQuota(tx, user, "trip")`; verify by reading the modules that no helper accepts an owner id from the client.

## 3. Navigation and strings

- [ ] 3.1 Add the **My trips** entry to `components/blog-pages/navbar-user-menu.tsx` before **My tracks**, with the lucide `Map` icon, pointing at `/my/trips`.
- [ ] 3.2 Add `navigation.myTrips`, `workspace.pages.myTrips`, and the panel/table/empty-state/confirmation/toast keys under `workspace.myTrips.*` in both `app/i18n/locales/en` and `app/i18n/locales/ru`; reuse the existing `trips.addTrip*` reason strings for the disabled create control; verify both locale files parse, every new key resolves in both languages, and no raw key is rendered.

## 4. Verification

- [ ] 4.1 Run `npm run tsc`, targeted ESLint on the changed files (`npx eslint <files> --quiet`), and `npx openspec validate "feature-163-outdoor-my-trips-page" --strict`, and confirm all pass.
- [ ] 4.2 Ask the owner to run `npm run build` locally and confirm it passes.
- [ ] 4.3 Do a read-only scope pass: confirm no administrator component, `/admin` page, public trip page, shared mutation, or schema file was modified, and that the new page exposes only the signed-in owner's rows.

## 5. Browser check

The browser checks of this section are the owner's — the agent does not open a browser. They are filed as a candidate in the Manual QA Follow-ups table of `openspec/backlog.md` — see task 5.1 — and are not tasks of this change anymore:

- `/my/trips` opens from the menu, lists only the owner's trips with dates, type, status, and counts, and shows the empty state before the first one.
- A draft created there has no public link and does not open on `/trips/[slug]`; a published one links to its page.
- Editing a trip updates the row; a slug change moves the public page and the old address stops working.
- Deleting asks for a confirmation that names the trip and drops the row; a cancelled confirmation keeps it.
- A second account never sees the first owner's trips and cannot edit or delete them by a direct call.
- A `NEW`/`RESTRICTED` account and a verified account at quota see the disabled create control with the matching reason.
- The menu entry and page title read in the active language in English and Russian.

- [ ] 5.1 File the deferred browser checks as a candidate in `openspec/backlog.md` rather than leave them open here.

## Workflow follow-up

- Sync the `outdoor-hikes` and `workspace-localization` deltas into the main specs and archive the change after review.
- Add the completed `feature-163-outdoor-my-trips-page` entry to the feature history and remove the `outdoor-my-trips-page` candidate from the `P0 Now` backlog on archive.
- Both non-goals are already filed in `P2 Later`: `public-trip-draft-destination-my-trips` and `trip-form-dialog-localization`.
