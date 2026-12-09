# Refactor Backlog

This backlog tracks live refactor candidates — internal code-hygiene changes that ship **without** any user-visible behavior change. Live features, bug fixes, and verify scripts stay in [`backlog.md`](./backlog.md); live research candidates stay in [`research-backlog.md`](./research-backlog.md). Completed refactors archive in [`refactor-history.md`](./refactor-history.md).

## Status Values

- `Candidate`: identified, but scope or timing is still flexible.
- `Ready`: scope is clear enough to promote into a numbered OpenSpec change.
- `In Progress`: implementation has started and the candidate has a `refactor-XXX` number.
- `Paused`: numbered work exists and should be preserved, but it is not the current implementation focus.

## Priority Values

- `P0 Now`: next or near-next work; important, unblocking, or clearly time-sensitive.
- `P1 Soon`: useful and reasonably clear, but not the immediate focus.
- `P2 Later`: valid work with known value, but sequencing is not urgent.
- `P3 Someday`: parked ideas, experiments, or large fuzzy directions.

## Numbering Rules

- `refactor-XXX-<short-slug>` — internal refactors with **no** observable behavior change. Numbered follow-up slices stay in this backlog until completed, then move to [`refactor-history.md`](./refactor-history.md).
- Refactor proposals keep `proposal/`, `design/`, and `tasks/` for reviewability, and **omit the `specs/` block** because there are no behavior deltas.
- **Hybrid rule:** if a candidate exposes *any* user-visible behavior change it is not a refactor — promote it under `feature-XXX` and let the refactor ride inside.
- Number by taking the lowest unused `refactor-XXX` counter after checking this file and [`refactor-history.md`](./refactor-history.md). Do not reuse numbers.
- Existing archived features that look like refactors (for example `feature-088-comments-helper-refactor`, `feature-117-outdoor-tracks-admin-panel-split`) stay on their original numbers; git history is the source of truth. They may be marked `reclassified: refactor` in `feature-history.md` if disambiguation is useful.

## Candidates

| Status | Candidate | Priority | Area | Summary |
| --- | --- | --- | --- | --- |
| Candidate | tracks-module-extract-shared | P1 Soon | outdoor/tracks-data | Slice 1 of research-005: move the client-safe types, the Prisma selects, the public projections (`toPublicTrack`, `toPublicTrackFile`, `getSecondaryFileSource`, `toSecondaryTrackMapViewModel`, `canChangeTrackPrimaryFile`), and the shared validation helpers (`getTrackData`, `ensureSlugAvailable`, `ensureEligibleTrackFileAsset`, the normalizers, `ensureUniqueTrackSlug`) out of `app/_data/tracks.ts` into `app/_data/tracks/`, delete the unused `getTrackById`, and leave every action in place. Update type import paths and `app/_data/hikes/mutations.ts`. No behavior change; validate with `tsc`, `lint`, and a build. |
| Candidate | tracks-module-read-queries | P1 Soon | outdoor/tracks-data | Slice 2 of research-005: move the six live reads (`getAllTracks`, `getOwnerWorkoutTracks`, `getCreatorUnlinkedTracks`, `getActiveTrackActivityTypes`, `getPublicTracks`, `getPublicTrackBySlug`) into a server-only `app/_data/tracks/queries.ts` without `"use server"`. No client component imports a read, so only the eight server pages change. Depends on `tracks-module-extract-shared`. Validate the public list/detail, `/my/tracks`, `/my/workouts`, and the admin tracks table. |
| Candidate | tracks-module-actions-by-domain | P2 Later | outdoor/tracks-data | Slices 3–5 of research-005: split the remaining action module into `actions/tracks.ts` (CRUD, recording metadata, manual reclassification, private note), `actions/workouts.ts` (route creation, quick workouts, drafts, complete draft), and `actions/files.ts` (route attach, extra files, parse/reparse, primary file), each `"use server"`. Update the client import paths; keep `parseTrackGpx` client-callable because `lib/track-row-actions.ts` calls it. Depends on `tracks-module-extract-shared`; the three groups are independent of each other. |
| Candidate | timezone-input | P1 Soon | outdoor/tracks-edit | Extract the timezone input + datalist duplicated in the tracks admin files (same `getSupportedTrackRecordingTimezones()` option source memoized twice). The photo-timezone variant (`photos-admin-panel.tsx`, 4 hardcoded options UTC / Europe/Sofia / Europe/Moscow / America/New_York) shows the same markup but different semantics — decide inside this slice whether it consumes the supported track timezone list. Source: research-001 output Q3. |
| Candidate | hikes-admin-panel-split | P1 Soon | outdoor/hikes-edit | Split `components/admin-pages/hikes-admin-panel.tsx` (1316 lines as of 2026-10-20) along the **feature-by-feature** grouping research-001 recommended. Prerequisite satisfied — research-001 shipped 2026-10-20 and returned a grouping. Note the audit found no shared filter-state and no bulk-action plumbing (both were false premises of the original hypothesis), so the split axes are the per-feature extractions: `useDeleteRowConfirm` from `delete-row-confirm`, the `HikeNotesEditor` note-delete confirm, and the panel-root/toolbar extras. **Depends on** `refactor-001-delete-row-confirm` — satisfied on 2026-10-21, so the split can proceed against a smaller file. Source: research-001 output Q1/Q2/Q3. |
| Candidate | photos-admin-panel-split | P2 Later | outdoor/photos-edit | Split `components/admin-pages/photos-admin-panel.tsx` (892 lines as of 2026-10-20) along the same feature-by-feature axes as the hikes panel. Inherits `useDeleteRowConfirm` from `delete-row-confirm`; remaining axes are the inline column-def `useMemo` and the panel-root/toolbar extras. **Depends on** `refactor-001-delete-row-confirm` — satisfied on 2026-10-21 — and is sequenced after `hikes-admin-panel-split` so the shared hook shape is proven on two panels first. Source: research-001 output Q1/Q2/Q3. |
| Candidate | hike-photo-gallery-extract | P2 Later | outdoor/photos | Extract shared photo-rendering building blocks from `components/hike-pages/hike-photo-gallery.tsx` (641 lines as of 2026-10-20) and any other photo-rendering components it duplicates with. Note the audit found **zero** `ConfirmDialog` invocations here — its four dialogs are content viewers, not confirms — so the extraction axes are the rendering blocks, not dialog plumbing. Prerequisite satisfied — research-001 shipped 2026-10-20. Independent of the panel splits. Source: research-001 output Q2. |
| Candidate | manual-qa-backlog-split | P2 Later | docs/workflow | Extract the `Manual QA Follow-ups` table from `openspec/backlog.md` into a dedicated `openspec/manual-qa.md`, leave a short pointer in the backlog, and update `AGENTS.md` plus the `Verification Scripts` cross-reference. Move the existing manual-QA rows without changing their names or statuses; archived tasks that point at `openspec/backlog.md` stay historical. No behavior change; verify every link and run `openspec validate` after the move. |
