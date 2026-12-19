# Proposal

## Why

Hike photos are today a trip-bound pipeline: a `Photo` content row with `PhotoImage` assets, attached to a hike through `HikesToPhotos`. The owner wants photos to be a first-class personal library — stored once in albums on the user's own "My photos" page, attachable to a trip when useful, and publishable as albums on their own — so the same photo is reachable from the trip view and from the owner's published album view without duplication. Before any code, the design questions this raises must be settled in one place: the boundary with `FileAsset` / `Photo` / `PhotoImage` / legacy `PostImage`, the attachment model, renditions, visibility transitions, orphan cleanup, and how the existing trip `Photo` universe coexists with the new library.

The stated preconditions are met: hike association and ordering shipped (feature-055, feature-057, feature-126), and the media deferral from research-004 (universal saved items) landed in this candidate. This is the second step of the photo-library group ordered by the owner on 2026-12-18. Amendment recorded on 2026-12-19: the group's first step, `outdoor-photo-multi-image-vs-single-row-model`, is in fact still an unsettled backlog candidate, and the owner instructed this investigation to settle it instead — see question group 7 below.

## What Changes

- An investigation-only change (`research-XXX`, `skip_specs: true`): no code, no schema change, no migration. The deliverable is `output.md`.
- The investigation reads the current photo/file data model and surfaces (`prisma/schema.prisma`, `app/_data` photo helpers, the trip photo pages, `/admin/photos`, the UploadThing routes) and settles the six question groups recorded in the backlog row:
  1. **Derivatives** — whether the media layer owns original/medium/thumbnail renditions (today `FileAsset` stores `url`, `mimeType`, `sizeBytes` with no width/height and no renditions), and which `FileAssetPurpose` a standalone image uses.
  2. **Attachment model** — typed join tables per parent (the `HikesToPhotos` style, with referential integrity) versus a polymorphic `(entityType, entityId)` row, given that `PhotoImage.fileAssetId` is `@unique` today; price each option.
  3. **Ordering** — whether `sortOrder` lives on the attachment row (as `PhotoImage.sortOrder` and `HikesToPhotos.position` already do), so the same asset can sit at different positions in different parents.
  4. **Publication of assets** — what happens when a parent is published while its asset stays `PRIVATE`, so a public card never points at a private file.
  5. **Detach and orphans** — the reference-count rule over `FileAssetStatus` (`DETACHED`, `PENDING_DELETE`), uploads never attached, and a per-user quota.
  6. **Two photo universes** — whether an album attached to a trip renders as an album or creates `Photo` rows, and whether the library coexists with `Photo` or eventually replaces it.
  7. **Single-image `Photo`** (owner-added 2026-12-19, settling the never-decided `outdoor-photo-multi-image-vs-single-row-model` backlog candidate) — whether the up-to-three-image `PhotoImage` bundle is dropped in favor of one image per `Photo` row, with albums as the grouping mechanism, and how existing multi-image rows are migrated.
- Every option in each comparison gets a verdict — `recommend`, `skip`, or `needs more research`; an option without a verdict counts as not investigated.
- The output recommends one design and files the ordered follow-up slices in their proper pools (`feature-XXX` for user-visible work, `refactor-XXX` for internal restructuring) so the group's later steps — the library implementation, `outdoor-my-photos-page`, `outdoor-photos-public-gallery` — can be promoted from it.

### Non-goals

- No code change, no schema change, no migration, no spec delta — this change writes `output.md` only.
- No implementation of the library, albums, the "My photos" page, or the public gallery; those are separate numbered slices promoted from this investigation's output.
- No design of likes, comments, or polymorphic tagging on albums (guardrail from the backlog row: generalizing those onto albums in v1 turns the library into a mini-CMS).
- No re-litigation of the saved item's single nullable `imageFileAssetId` image, settled by research-004 and shipped in feature-164.

## Capabilities

None. This is a research-only change with `skip_specs: true` in `.openspec.yaml`: it changes no observable behavior, so it declares no spec deltas.

## Impact

- **Read, not written:** `prisma/schema.prisma` (`FileAsset`, `FileAssetPurpose`/`FileAssetVisibility`/`FileAssetStatus`, `Photo`, `PhotoStatus`, `PhotoImage`, `HikesToPhotos`, `PostImage`, `SavedItem.imageFileAssetId`), `app/_data` photo and file helpers, trip photo surfaces, `/admin/photos`, `/my` workspace pages, UploadThing routes in `app/api/uploadthing/core.ts`.
- **Output:** `output.md` inside this change, with a recommended design and ordered follow-up candidates filed in `openspec/backlog.md` / `openspec/refactor-backlog.md`.
- **Downstream:** the photo-library group ordered on 2026-12-18 — the library implementation slices, `outdoor-my-photos-page` (the owner-facing management surface), and `outdoor-photos-public-gallery` (the public view of published albums).
