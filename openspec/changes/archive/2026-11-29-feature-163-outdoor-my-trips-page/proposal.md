# Proposal

## Why

Every other owner-scoped thing in the product already has a private workspace: tracks, routes, workouts, gear, places, saved items. Trips do not. The only page that lists a signed-in user's trips today is `/admin/trips`, an administrative address — it happens to show only the caller's rows because `getAllHikes` filters by the session user, which is why it works as a personal list at all, but it is the wrong door for an ordinary user and it carries administrator-only controls. Feature-107 already extracted the shared trip fields, validation, and dialog, so the remaining work is the owner surface itself rather than a refactor.

## What Changes

- Add a private owner page at `/my/trips` that lists every trip the signed-in owner created — Draft and Published alike — with its dates, type, status, and linked track/photo counts, ordered by the existing trip ordering.
- Let the owner create, edit, and delete their own trips from that page, reusing the shared `HikeFormDialog` and its fields so the public, administrator, and owner flows accept the same values and validation.
- Keep creation server-authoritative: the existing trust and verified-account quota rules stay in `createHike`, and the page disables the create control with the same localized reasons the public `/trips` control already shows.
- Add a **My trips** entry to the signed-in user menu before **My tracks**, and localize the page title, panel, and empty state in English and Russian.

### Non-goals

- **The public creation redirect.** A draft created from `/trips` still lands on `/admin/trips`; re-pointing it would change the existing "Eligible users can create trips" requirement and is left as a follow-up.
- **Administrator cross-user behavior.** `/admin/trips` keeps its current semantics; this slice adds no administrator override to the owner page.
- **Track, photo, and note management from the owner page.** Those dialogs stay on the administrative surface; the owner page links to the public trip instead.
- **A publish/unpublish control outside the form.** Status stays a field of the create/edit dialog.
- **Localizing the shared trip dialog.** Its labels are hardcoded English today for every caller; translating it is a separate change.
- **Schema or migration work.** The slice reuses `Hike`, `getAllHikes`, `createHike`, `updateHike`, and `deleteHike` as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `outdoor-hikes`: adds an owner-scoped `/my/trips` management surface over the existing trip records, alongside the administrative page and the public creation control. The existing requirements are unchanged.
- `workspace-localization`: the signed-in user menu gains **My trips** and the owner-page title list gains `/my/trips`, with English and Russian values.

## Impact

- **New route**: `/my/trips`, an owner-only page in the `/my` family (`requireAuth`, `dynamic = "force-dynamic"`, `buildPageMetadata`, `PageLayout contentWidth="wide"`).
- **New components**: `components/admin-pages/my-trips-panel.tsx` and `my-trips-columns.tsx`, built in the shape of the existing owner panels; the panel mounts the shared `HikeFormDialog` and the shared delete-confirmation hook.
- **Existing surfaces**: the signed-in user menu in `components/blog-pages/navbar-user-menu.tsx`, plus `app/i18n/locales/{en,ru}/navigation.json` and `workspace.json`.
- **Reused server code**: `getAllHikes` (already owner-scoped), `getPublicTripCreationCapability`, `createHike`, `updateHike`, `deleteHike`, and `HikeFormDialog`.
- **No schema, migration, public page, or administrative behavior changes.**
