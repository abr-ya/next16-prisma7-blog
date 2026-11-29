# Design

## Context

See `proposal.md` — Why. The current state that shapes the approach:

- **The shared trip form already exists.** `feature-107` extracted `components/forms/trips/hike-form-fields.tsx` (the field layout), `hike-form-schema.ts` (validation and value types), and `components/dialogs/trips/hike-form-dialog.tsx`, which owns form lifecycle and defers the data call to a surface-provided `onSubmit`. Both the administrator panel and the public `/trips` control already mount it.
- **The trip reads and writes are already owner-scoped.** `getAllHikes` (`app/_data/hikes/queries.ts:52`) filters `where: { userId }` and orders by `startDate desc, createdAt desc`; `updateHike` and `deleteHike` (`app/_data/hikes/mutations.ts:839,869`) resolve the row with `{ id, userId }`. Only the name of `getAllHikes` is misleading.
- **Creation is server-authoritative.** `createHike` (`mutations.ts:821`) runs `requireTrustGatedAction("trip-create")` and `assertVerifiedResourceQuota(tx, user, "trip")`, so an ineligible user is refused even if a stale page shows an enabled control.
- **The eligibility projection exists.** `getPublicTripCreationCapability` (`queries.ts:190`) answers `{ eligible: true }` or `{ eligible: false, reason }` for `anonymous`, `insufficient-trust`, and `verified-trip-quota-reached`; `components/hike-pages/public-trip-add-control.tsx` renders the localized reasons from the `trips` namespace.
- **The administrative panel is not an owner panel.** `HikesAdminPanel` takes `hikes`, `tracks`, `photos`, and `isAdmin`, renders track/photo name badges, and mounts three manager dialogs (`HikeTracksDialog`, `HikePhotosDialog`, notes) that an ordinary owner must not reach.
- **Owner surfaces follow one shape.** `gear-panel.tsx`, `favorite-places-panel.tsx`, and `saved-items-panel.tsx` live in `components/admin-pages/`, read their rows from props, own the create/edit dialog and the delete confirmation, and leave owner scoping to the data layer. Pages under `app/(public)/my/` use `requireAuth`, `dynamic = "force-dynamic"`, `buildPageMetadata`, and `PageLayout contentWidth="wide"`.

## Goals / Non-Goals

**Goals:**

- An owner workspace that lists drafts and published trips together, with no administrator-only control on it.
- Reuse of the one shared form, the one delete-confirmation hook, and the one table primitive, so the owner surface behaves like every other owner surface.
- The create control's disabled state matches what the server will actually allow.

**Non-Goals:**

- Any change to `/admin/trips`, `HikesAdminPanel`, or the administrator flows.
- Re-pointing the public `/trips` draft redirect (a separate, spec-changing follow-up).
- Making `getAllHikes` easier to read by renaming it — a refactor across its callers, out of scope here.
- Translating the shared `HikeFormDialog`, whose labels are hardcoded English for every caller today.
- A schema change; nothing new is stored.

## Decisions

### 1. A dedicated `MyTripsPanel`, not `HikesAdminPanel` with a flag

`components/admin-pages/my-trips-panel.tsx` is a new small client component: a create button, a `DataTable` of the owner's trips, a `HikeFormDialog` for create/edit, and `useDeleteRowConfirm` + `ConfirmDialog` for deletion.

**Why:** the administrative panel carries `tracks`, `photos`, and three manager dialogs that the owner page must not mount, plus hardcoded English copy and name badges suited to an administrator. Extending it with an owner mode would thread conditional props through a 1,300-line file and put administrator behavior at risk.

**Alternative considered:** reuse `HikesAdminPanel` with `isAdmin={false}` and empty `photos`. It already works that way on `/admin/trips` for ordinary users, but the surface then still lives under `/admin`, keeps the administrative copy, and cannot be localized without editing the shared panel.

### 2. Reuse `getAllHikes` as the owner read

The page calls `getAllHikes()` next to `getPublicTripCreationCapability()` and passes both to the panel.

**Why:** the query already scopes by the session user and already orders the rows the way the owner reads them.

**Alternative considered:** add a `getOwnerHikes` alias. Rejected — a second name for one query suggests two behaviors where there is one.

### 3. Columns: identity, dates, type, status, linked counts, updated, actions

The table shows the title (a link to `/trips/[slug]` only when the row is published), the date range, the type badge, the status badge, the number of linked tracks and photos, and the update date. Actions are **Edit** and **Delete**, plus **Open** for a published row. Title and start date use the shared `SortableHeader`.

**Why:** the owner decides what to publish and what still needs work from exactly these facts, and the counts are already loaded by `getAllHikes` (it includes the associations).

**Alternative considered:** mirror the administrator's name badges for tracks and photos. Rejected — a long trip with many links would turn a row into a wall of names; counts are enough for an index page, and the trip page has the detail.

### 4. The create control is disabled from the same capability the public page uses

The panel receives the `PublicTripCreationCapability` and disables the create button with the localized reason text (`addTripInsufficientTrust`, `addTripQuotaReached`) from the `trips` namespace. The `anonymous` reason is unreachable because the page requires a session.

**Why:** the owner should learn why the button is off before opening a dialog that the server would refuse, and the wording already exists.

**Alternative considered:** leave the button always enabled and surface the server error as a toast. That turns a known, measurable state into a failure.

### 5. Data calls stay on the existing mutations; the panel refreshes itself

Create calls `createHike`, edit calls `updateHike`, delete goes through `useDeleteRowConfirm` with `deleteHike`. After a successful save or delete the panel calls `router.refresh()`; the page is `force-dynamic`, and the mutations already revalidate the public trip paths.

**Why:** no new server code, and the owner sees the row change immediately without adding a second revalidation path.

### 6. Localized panel and page; the shared dialog stays English

New strings live under `workspace.myTrips.*` plus `workspace.pages.myTrips` and `navigation.myTrips`, in English and Russian. The `HikeFormDialog` keeps its hardcoded English labels, as it does on every surface today.

**Why:** new UI should not ship untranslated, but translating the shared dialog touches the public and administrator flows at once and belongs to its own change.

### 7. The menu entry sits before **My tracks**

`navigation.myTrips` renders in `components/blog-pages/navbar-user-menu.tsx` above **My tracks**, with the lucide `Map` icon.

**Why:** trips are the container that tracks, photos, and notes hang off; the menu reads best when the container comes before the things it contains.

### 8. No trust gate beyond creation, and no new schema

Viewing, editing, and deleting are owner-scoped rather than trust-gated; creating keeps the existing gate inside `createHike`. Nothing new is stored, so there is no migration and no backfill.

**Why:** the gate exists to throttle actions that reach other users; editing your own draft does not, and the creation gate is already the product rule.

## Risks / Trade-offs

- **[A Russian owner sees an English dialog]** → the page, table, empty state, and toasts are localized while the shared dialog is not, which is the same gap the public `/trips` control has. Filed as a follow-up.
- **[A draft created from `/trips` still opens `/admin/trips`]** → unchanged by this slice; the draft is also visible on `/my/trips`. Re-pointing it changes an existing requirement, so it is a separate change.
- **[Two trip lists exist for an ordinary user]** (`/my/trips` and `/admin/trips`) → they read the same owner-scoped query, so they cannot disagree; the administrative one remains for administrators and is covered by the separate `admin-surface-role-guard` fix.
- **[Deleting a trip from the owner page is new for ordinary users]** → the action is the same `deleteHike` the administrator already uses, with a confirmation that names the trip, and it is owner-scoped.
- **[A long trip title or slug change breaks a shared link]** → unchanged behavior: `updateHike` still revalidates both the old and the new slug, and the owner sees the result on the public page.

## Migration Plan

None. No schema change, no migration, no backfill, and no data rewritten; the slice adds a page and reads and writes records through the existing owner-scoped helpers.

## Open Questions

None. The draft-redirect follow-up and the shared-dialog localization are recorded as non-goals and filed separately.
