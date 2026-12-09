# research-005 — tracks data module split audit: output

## 1. Executive summary

`app/_data/tracks.ts` is **3323 lines** with **30 exported async functions** and **29 exported types**. It is a `"use server"` module, so its export boundary is also the server-action boundary — and it currently mixes seven reads, twenty client-invoked actions, three shared creation helpers, the public read model, the GPX parse pipeline, and the extra-file lifecycle in one file.

The split is safe **because the boundaries already exist in the call graph**: every read is imported only by server pages, and every client component imports only actions and types. No read is called from a client component, so the reads can leave the `"use server"` module without changing the client surface. The one export that must stay client-callable is `parseTrackGpx`, because `lib/track-row-actions.ts` is a client module that calls it.

The recommendation is a **vertical domain split under `app/_data/tracks/`**, landed in five behavior-preserving slices: types and their Prisma select constants first, then reads, then three action groups (tracks, workouts, files), and finally the barrel that replaces the old file. It follows the folder convention recorded in [`docs/data-layer-refactor-plan-2026-10-08.md`](../../../docs/data-layer-refactor-plan-2026-10-08.md) — the one that already produced `app/_data/hikes/` — and extends it with a third action module, because a single `mutations.ts` would hold ~1900 lines and reproduce the problem this audit was commissioned to fix.

The split keeps the import path `@/app/_data/tracks` alive for **actions and types** through an `index.ts` barrel, so none of the 12 client importers and none of the 7 type-only importers change; only the 7 server files that call reads switch to `@/app/_data/tracks/queries`. The barrel re-exports no read on purpose: `queries.ts` leaves `"use server"` and carries `import "server-only"`, so re-exporting it would put the Prisma-touching read module into every client bundle that imports an action.

One dead export surfaced: `getTrackById` has no caller in code and should be deleted, not moved — [`docs/workspace-access-policy.md:73`](../../../docs/workspace-access-policy.md#L73) names it in the tracks access-policy table and has to be updated in the same slice.

A commands/queries split is rejected because it leaves a ~2500-line actions file; a pure helper extraction is kept as slice 1 rather than the whole answer.

## 2. File anatomy

| Section | Lines | Contents |
| --- | --- | --- |
| Types and result types | 57–280 | `TrackActionValues`, create/create-route/draft/quick inputs and results, public-file types |
| Public read model types | 281–367 | `PublicTrackFile`, `PublicTrackSecondaryFile`, `PublicTrack` |
| Constants and session helper | 369–440 | status/kind sets, active-file status, `getRequiredUserId`, geometry/notes/slug normalizers |
| Track creation helpers | 442–554 | `getTrackData`, `ensureSlugAvailable`, `ensureEligibleTrackFileAsset` |
| Gear and list selects | 555–716 | `trackGearSelect`, `ensureEligibleTrackGear`, four list select shapes, `TrackListItem` types |
| Public selects and projections | 717–1109 | `publicTrackSelect`, `publicTrackDetailSelect`, `toPublicTrackFile`, `getSecondaryFileSource`, `toSecondaryTrackMapViewModel`, `canChangeTrackPrimaryFile`, `toPublicTrack`, `revalidateTrackDetailPaths` |
| Reads | 1111–1277 | `getAllTracks`, `getOwnerWorkoutTracks`, `getCreatorUnlinkedTracks`, `getActiveTrackActivityTypes`, `getTrackById`, `getPublicTracks`, `getPublicTrackBySlug` |
| Track mutations | 1278–1794 | `createTrack`, `updateTrack`, `updateTrackRecordingTimezone`, `updateTrackRecordingMetadata`, `markTrackAsManual`, `parseTrackGpx`, `deleteTrack` |
| Workout creation | 1795–2488 | `createTrackFromRoute`, `createQuickWorkout`, `createQuickRouteWorkout`, `createDraftWorkout`, `ensureUniqueTrackSlug` |
| Draft and route flows | 2489–2823 | `attachRouteToTrack`, `updateDraftWorkout`, `completeDraftWithFile`, `MAX_TRACK_EXTRA_FILES` |
| Extra files | 2826–2994 | `TrackExtraFileResult`, `addTrackExtraFile`, `removeTrackExtraFile` |
| Private note | 2995–3048 | `updateTrackPrivateNote` |
| Parse refresh | 3049–3182 | `updateTrackParse`, `refreshTrackExtraFileSource` |
| Primary-file change | 3183–3323 | `makeTrackPrimaryFile` |

Shared helpers that cross sections: `getRequiredUserId` (every action), `revalidateTrackDetailPaths` (track mutations, parse, extra files, primary file), `toPublicTrack` + its selects (both public reads), `getTrackData`/`ensureSlugAvailable`/`ensureEligibleTrackFileAsset` (track creation and `app/_data/hikes/mutations.ts`).

The four list select shapes are coupled to the types that consume them: `TrackListItem` is `Prisma.TrackGetPayload<{ select: typeof trackListSelect }>` ([`app/_data/tracks.ts:665`](../../../app/_data/tracks.ts#L665)) and `TrackListItemWithGear` does the same over `trackListSelectWithGear` ([`app/_data/tracks.ts:709`](../../../app/_data/tracks.ts#L709)). A split that puts the select constants and the types in different modules creates a `types → selects` dependency, which is the cycle the convention doc already hit on the hikes split ([`docs/data-layer-refactor-plan-2026-10-08.md:61`](../../../docs/data-layer-refactor-plan-2026-10-08.md#L61)); the constants therefore travel with the types.

## 3. Export inventory

All 30 function exports are `async`; the 29 type exports are erased at compile time.

| Export | Lines | Kind | Section |
| --- | --- | --- | --- |
| `getTrackData` | 442 | shared helper | creation helpers |
| `ensureSlugAvailable` | 485 | shared helper | creation helpers |
| `ensureEligibleTrackFileAsset` | 497 | shared helper | creation helpers |
| `getAllTracks` | 1111 | read | reads |
| `getOwnerWorkoutTracks` | 1145 | read | reads |
| `getCreatorUnlinkedTracks` | 1194 | read | reads |
| `getActiveTrackActivityTypes` | 1224 | read | reads |
| `getTrackById` | 1232 | read | reads — **no caller** |
| `getPublicTracks` | 1246 | read | reads |
| `getPublicTrackBySlug` | 1261 | read | reads |
| `createTrack` | 1278 | action | track mutations |
| `updateTrack` | 1312 | action | track mutations |
| `updateTrackRecordingTimezone` | 1408 | action | track mutations |
| `updateTrackRecordingMetadata` | 1475 | action | track mutations |
| `markTrackAsManual` | 1595 | action | track mutations |
| `parseTrackGpx` | 1630 | action | track mutations |
| `deleteTrack` | 1716 | action | track mutations |
| `createTrackFromRoute` | 1795 | action | workout creation |
| `createQuickWorkout` | 2019 | action | workout creation |
| `createQuickRouteWorkout` | 2181 | action | workout creation |
| `createDraftWorkout` | 2371 | action | workout creation |
| `attachRouteToTrack` | 2489 | action | draft and route flows |
| `updateDraftWorkout` | 2649 | action | draft and route flows |
| `completeDraftWithFile` | 2741 | action | draft and route flows |
| `addTrackExtraFile` | 2838 | action | extra files |
| `removeTrackExtraFile` | 2952 | action | extra files |
| `updateTrackPrivateNote` | 3003 | action | private note |
| `updateTrackParse` | 3061 | action | parse refresh |
| `refreshTrackExtraFileSource` | 3136 | action | parse refresh |
| `makeTrackPrimaryFile` | 3193 | action | primary-file change |

Type exports (29): `TrackActionValues`, `CreateManualTrackResult`, `CreateTrackFromRouteInput/Result`, `CreateDraftWorkoutInput/Result`, `AttachRouteToTrackResult`, `UpdateDraftWorkoutInput/Result`, `CompleteDraftWithFileResult`, `CreateQuickWorkoutInput/Result`, `CreateQuickRouteWorkoutInput/Result`, `PublicTrackFile`, `PublicTrackSecondaryFile`, `PublicTrack`, `TrackListItem`, `TrackListItemWithGear`, `CreatorUnlinkedTrack`, `UpdateTrackRecordingMetadataInput/Result`, `MarkTrackAsManualInput/Result`, `TrackExtraFileResult`, `UpdateTrackPrivateNoteResult`, `UpdateTrackParseResult`, `RefreshTrackExtraFileSourceResult`, `MakeTrackPrimaryFileResult`.

## 4. Caller matrix

23 importers: **12 client** and 11 server.

| Importer | Side | Exports used | Invocation context |
| --- | --- | --- | --- |
| `app/admin/tracks/page.tsx` | server | `getAllTracks` | render |
| `app/admin/hikes/page.tsx` | server | `getAllTracks` | render |
| `app/_data/hikes/mutations.ts` | server | `TrackActionValues`, `ensureEligibleTrackFileAsset`, `ensureSlugAvailable`, `getTrackData`, `parseTrackGpx` | inside another server action |
| `app/(public)/my/workouts/page.tsx` | server | `getOwnerWorkoutTracks` | render |
| `app/(public)/my/tracks/page.tsx` | server | `getAllTracks` | render |
| `app/(public)/tracks/page.tsx` | server | `getPublicTracks` | render |
| `app/(public)/tracks/[slug]/page.tsx` | server | `getPublicTrackBySlug` | render |
| `app/(public)/hikes/[slug]/page.tsx` | server | `getActiveTrackActivityTypes`, `getCreatorUnlinkedTracks` | render |
| `lib/track-effective-values.ts` | server | `PublicTrack`, `TrackListItem` (types) | type only, erased |
| `lib/track-period.ts` | server | `TrackListItem` (type) | type only, erased |
| `lib/track-iso-week.ts` | server | `TrackListItem` (type) | type only, erased |
| `components/track-pages/draft-workout-dialog.tsx` | client | `TrackListItem`, `attachRouteToTrack`, `completeDraftWithFile`, `createDraftWorkout`, `updateDraftWorkout` | event handler — `form.handleSubmit` / `useCallback` handlers |
| `components/track-pages/track-private-note-section.tsx` | client | `updateTrackPrivateNote` | event handler — `onClick` save |
| `components/track-pages/track-extra-files-section.tsx` | client | `PublicTrackSecondaryFile`, `addTrackExtraFile`, `makeTrackPrimaryFile`, `refreshTrackExtraFileSource`, `removeTrackExtraFile` | event handler — upload callback / `onClick` promote, reparse, remove |
| `components/track-pages/track-route-control.tsx` | client | `attachRouteToTrack` | event handler — `onClick` confirm |
| `components/track-pages/quick-workout-upload-dialog.tsx` | client | `createQuickWorkout`, `createQuickRouteWorkout` | event handler — `form.handleSubmit` |
| `components/track-pages/track-parse-update-button.tsx` | client | `updateTrackParse` | event handler — `onClick` |
| `components/admin-pages/tracks-admin-columns.tsx` | client | `TrackListItem` | type only, erased |
| `components/admin-pages/tracks-workout-columns.tsx` | client | `TrackListItem` | type only, erased |
| `components/admin-pages/tracks-admin-panel.tsx` | client | `TrackListItem`, `createTrack`, `createTrackFromRoute`, `deleteTrack`, `markTrackAsManual`, `updateTrack`, `updateTrackRecordingMetadata`, `updateTrackRecordingTimezone` | event handler — form submit / `useCallback` handlers |
| `components/admin-pages/tracks-admin-panel-parse-cell.tsx` | client | `TrackListItem` | type only, erased |
| `components/hike-pages/hike-track-contribution-form.tsx` | client | `CreatorUnlinkedTrack` | type only, erased |
| `lib/track-row-actions.ts` | client | `TrackListItem`, `markTrackAsManual`, `parseTrackGpx` | event handler — `useCallback` handlers wired to the table and the confirm dialog |

No client action is invoked during render: every client call sits behind an `onClick`, a `form.handleSubmit` callback, or a `useCallback` handler. That matters for the split, because a call made during render would cross the action boundary as a plain function call rather than as a serialized action reference — nothing in the module does that today.

## 5. The `"use server"` boundary

- **Reads are server-only.** No client component imports `getAllTracks`, `getOwnerWorkoutTracks`, `getCreatorUnlinkedTracks`, `getActiveTrackActivityTypes`, `getTrackById`, `getPublicTracks`, or `getPublicTrackBySlug`; all seven are imported only by server pages. They can move to a plain server-only module without touching a client import.
- **Actions are client-invoked.** Twenty functions are imported by client components or by the client module `lib/track-row-actions.ts`; they must stay in `"use server"` modules.
- **`parseTrackGpx` is the exception that proves the rule.** It is imported by the server `hikes/mutations.ts` **and** by the client `lib/track-row-actions.ts`, so it must remain client-callable even though the parse pipeline is otherwise server work.
- **Shared helpers are server-only.** `getTrackData`, `ensureSlugAvailable`, and `ensureEligibleTrackFileAsset` are imported only by `hikes/mutations.ts`. They can leave `"use server"`; they only need to remain importable from another server module — as `internal.ts` helpers, imported directly.
- **Types cross the boundary safely.** Client components import `TrackListItem`, `PublicTrackSecondaryFile`, and `CreatorUnlinkedTrack` as types; the compiler erases those imports. All 23 importers already spell type-only imports as `import type { … }` or with an inline `type` modifier.
- **`getTrackById` is dead.** It has no caller in `app/`, `components/`, `lib/`, or `scripts/`; it should be deleted before any move, and the access-policy row that names it ([`docs/workspace-access-policy.md:73`](../../../docs/workspace-access-policy.md#L73)) updated in the same slice.

## 6. Split options considered

**A. Vertical domain directory (`app/_data/tracks/`).** Types, private helpers, public projections, queries, and three action modules. Matches the call graph and gives each future feature a home. Two variants:

- **A1 — no barrel.** Each consumer imports the module it needs: `@/app/_data/tracks/queries`, `@/app/_data/tracks/actions/workouts`, and so on. Import churn is the highest of the options (23 files) but is mechanical and type-checked.
- **A2 — `index.ts` barrel for actions and types.** The barrel re-exports the action modules and the types, and no read. `@/app/_data/tracks` keeps working for every client component and every type-only importer; only the read callers move. This is the shape the repo already ships for `app/_data/hikes/`, whose `index.ts` re-exports 15 reads from a `"use server"` `queries.ts` ([`app/_data/hikes/index.ts`](../../../app/_data/hikes/index.ts)).

**B. Commands/queries split (two files).** `tracks.queries.ts` + `tracks.actions.ts`. Smallest churn, but the actions file stays ~2500 lines, so the original problem survives; the biggest section (workout creation) keeps growing.

**C. Pure extraction only.** Move types, select constants, projections, and helpers to `lib/tracks/*`, keep all actions in `tracks.ts`. Lowest risk and a real shrink (~700 lines), but the action file still holds twenty functions and the workout creation block.

**D. No split.** Zero risk, but the file grows with every track slice; the audit would have produced nothing.

## 7. Comparison matrix

| Criterion | A1 — vertical, no barrel | A2 — vertical + actions/types barrel | B — commands/queries | C — pure extraction | D — no split |
| --- | --- | --- | --- | --- | --- |
| Shrink of the action file | High (three action modules) | High (three action modules) | None (one actions file remains) | Medium | None |
| Import churn | High — 23 files | **Low — 8 files** (7 read callers + `app/_data/hikes/mutations.ts`) | Low | Medium | None |
| Client surface change | Only import paths | **None** — `@/app/_data/tracks` keeps working | One path | Type paths only | None |
| Read boundary | Reads become server-only helpers | Reads become server-only helpers | Reads separated | Reads stay actions | Reads stay actions |
| Circular-dependency risk | Contained by the DAG in §8 | Contained by the DAG in §8; the barrel must not re-export reads | Low | Low | None |
| Review size | Best sliced into five | Best sliced into five | One large PR | One large-ish PR | None |
| **Verdict** | **skip** — A2 gives the same split for a third of the churn | **recommend** | **skip** — the ~2500-line actions file survives | **recommend** — only as slice 1, not as the whole answer | **skip** |

## 8. Recommended target shape

```
app/_data/tracks/
  index.ts        barrel: re-exports the action modules and the types — no read, no internal helper
  types.ts        the 29 type exports + the four Prisma select constants those types consume
  internal.ts     private helpers: getRequiredUserId, the normalizers, getTrackData, ensure* (with trackGearSelect and the private TrackGearRecord), revalidateTrackDetailPaths
  projections.ts  the public read model: publicTrackSelect, publicTrackDetailSelect, toPublicTrack, toPublicTrackFile, getSecondaryFileSource, toSecondaryTrackMapViewModel, canChangeTrackPrimaryFile
  queries.ts      the six live reads — no "use server", starts with import "server-only"
  actions/
    tracks.ts     "use server": create/update/delete, recording metadata, manual reclassification, private note
    workouts.ts   "use server": route creation, quick workouts, drafts, complete draft
    files.ts      "use server": route attach, extra files, parse/reparse, primary file
```

This extends the folder shape the project already committed to in [`docs/data-layer-refactor-plan-2026-10-08.md`](../../../docs/data-layer-refactor-plan-2026-10-08.md) (`index.ts` / `types.ts` / `internal.ts` / `queries.ts` / `mutations.ts`) with one extra action module and one extra file for the public read model. That convention names `tracks.ts` as the next module to split and states the same rule for every future `_data` split.

**Dependency direction.** `types` → `internal` → `projections` → `queries`; `types` and `internal` → `actions`. Two rules make it hold:

- The four Prisma list select constants stay in `types.ts` next to `TrackListItem` / `TrackListItemWithGear`, which consume them through `Prisma.TrackGetPayload<{ select: typeof … }>`. Moving them to a separate `selects.ts` inverts the dependency and is the cycle the convention doc already hit on the hikes split ([`docs/data-layer-refactor-plan-2026-10-08.md:61`](../../../docs/data-layer-refactor-plan-2026-10-08.md#L61)).
- `index.ts` re-exports actions and types only. It must not re-export `queries.ts`: `queries.ts` is not a `"use server"` module, and every read in this file reaches Prisma through a dynamic `await import("@/lib/prisma")` ([`app/_data/tracks.ts:1119`](../../../app/_data/tracks.ts#L1119) and 29 more) that bundlers do not resolve — a barrel that re-exported reads would put them into client bundles without a build error.

**Import rules.** Inside `app/_data/tracks/`, import siblings by relative path (`./types`, `./internal`, `./queries`), never through the `@/app/_data/tracks` alias: while `app/_data/tracks.ts` still exists the alias resolves to that file, not to the directory, and a sibling import written through the alias would silently bind back to the old module.

## 9. Ordered refactor slices

1. **Extract types, select constants, and private helpers.** Create `app/_data/tracks/types.ts` (the 29 type exports plus `trackListSelect`, `ownerTrackListSelect`, `trackListSelectWithGear`, `ownerTrackListSelectWithGear`) and `app/_data/tracks/internal.ts` (`getRequiredUserId`, the normalizers, `getTrackData`, `ensureSlugAvailable`, `ensureEligibleTrackFileAsset`, `ensureEligibleTrackGear` with its `trackGearSelect` / `TrackGearRecord` cluster, `revalidateTrackDetailPaths`). Leave `app/_data/tracks.ts` in place, re-exporting the moved types (`export type { … } from "./tracks/types"`) so every existing type import keeps working; delete `getTrackById` and update the row that names it in [`docs/workspace-access-policy.md`](../../../docs/workspace-access-policy.md). Point `app/_data/hikes/mutations.ts` at `@/app/_data/tracks/internal` for the three creation helpers. Touches: `app/_data/tracks.ts`, `app/_data/tracks/types.ts`, `app/_data/tracks/internal.ts`, `app/_data/hikes/mutations.ts`, `docs/workspace-access-policy.md`. Validate with `npm run tsc`, `npm run lint`, and `npm run build`.
2. **Extract the reads into `queries.ts`.** Move the six live reads into `app/_data/tracks/queries.ts` — no `"use server"`, first line `import "server-only"` — and point the seven server files at `@/app/_data/tracks/queries`. `app/_data/tracks.ts` keeps only actions. Touches: `app/_data/tracks.ts`, `app/_data/tracks/queries.ts`, `app/admin/tracks/page.tsx`, `app/admin/hikes/page.tsx`, `app/(public)/my/tracks/page.tsx`, `app/(public)/my/workouts/page.tsx`, `app/(public)/tracks/page.tsx`, `app/(public)/tracks/[slug]/page.tsx`, `app/(public)/hikes/[slug]/page.tsx`. Validate with `npm run tsc`, `npm run lint`, `npm run build`, plus a manual pass over the public list and detail pages, `/my/tracks`, `/my/workouts`, and the admin tracks table.
3. **Extract `actions/tracks.ts`.** CRUD, recording metadata, manual reclassification, private note. `app/_data/tracks.ts` re-exports them until slice 5 lands, so no client import path changes. Touches: `app/_data/tracks.ts`, `app/_data/tracks/actions/tracks.ts`. Validate with `npm run tsc`, `npm run lint`, `npm run build`, plus a manual admin-panel pass (create, edit, delete, recording metadata, mark-as-manual, private note).
4. **Extract `actions/workouts.ts`.** Route creation, quick workouts, drafts, complete draft. `ensureUniqueTrackSlug` is a private helper of exactly this block ([`app/_data/tracks.ts:1979`](../../../app/_data/tracks.ts#L1979), called at 2068, 2299, 2435) and travels with it. Touches: `app/_data/tracks.ts`, `app/_data/tracks/actions/workouts.ts`. Validate with `npm run tsc`, `npm run lint`, `npm run build`, plus a manual pass over the quick-workout upload dialog and the draft-workout dialog.
5. **Extract `actions/files.ts` and replace the file with the barrel.** Route attach, extra files, parse/reparse, primary file — including `parseTrackGpx`, which stays client-callable for `lib/track-row-actions.ts`. Delete `app/_data/tracks.ts` and add `app/_data/tracks/index.ts` re-exporting the three action modules and the types by name (no `export *`, no read, no internal helper). After this slice `@/app/_data/tracks` resolves to the directory index, and all 12 client importers and the 7 type-only importers keep their current import path unchanged — `app/_data/hikes/mutations.ts` keeps its `parseTrackGpx` import verbatim. Touches: `app/_data/tracks.ts` (deleted), `app/_data/tracks/actions/files.ts`, `app/_data/tracks/index.ts`. Validate with `npm run tsc`, `npm run lint`, `npm run build`, plus a manual pass over extra files, route attach, parse/reparse, and primary-file change.

Dependencies: 1 → 2, 3, 4, 5; slices 3–5 are independent of each other once 1 lands. Slices 3–5 can ship in any order; each is one PR with the same validation.

## 10. What must not be split

- `toPublicTrack` with `publicTrackSelect`/`publicTrackDetailSelect` and its serializers — one read model; splitting invites silent drift between the list and the detail. They all land in `projections.ts`.
- `parseTrackGpx`, `updateTrackParse`, and `refreshTrackExtraFileSource` with the GPX builder/fetcher — one parse pipeline; `refreshTrackExtraFileSource` already reuses `buildTrackGpxMetadata`. All three land in `actions/files.ts`.
- `revalidateTrackDetailPaths` from the actions that call it — it is used by actions in three future modules, so it moves to `internal.ts` as one shared definition, per the convention's placement of `revalidate*` helpers.
- `getTrackData`/`ensureSlugAvailable`/`ensureEligibleTrackFileAsset` from `hikes/mutations.ts` — they are a shared creation contract, so they belong in `internal.ts`, not inside `actions/tracks.ts`. They leave the module's public surface; their only importer switches to `@/app/_data/tracks/internal`.
- `ensureUniqueTrackSlug` from the workout creation actions that call it — it is a private helper of that block and moves with it into `actions/workouts.ts` in slice 4.
- The four Prisma list select constants from `TrackListItem`/`TrackListItemWithGear`, which consume them through `Prisma.TrackGetPayload<{ select: typeof … }>` — they stay in `types.ts` next to those types.

## 11. Risks and open questions

- **Action identity.** Moving an action changes its module path; Next encodes the path in the action id. Nothing persists an action id, so this is safe, and the barrel keeps the *import* path stable for the 12 client importers anyway.
- **Type-only imports.** The 12 importers that pull a type already spell it correctly — `import type { … }` or an inline `type` modifier — so there is no bare type import to fix today. The rule for the rewrite: keep the `type` modifier in every import that is rewritten, because `isolatedModules` is on and a bare type import survives compilation as a runtime import.
- **Bundle boundary.** A client component must never reach `queries.ts`. The caller matrix alone is a weak check here: every read reaches Prisma through a dynamic `await import("@/lib/prisma")`, which bundlers do not resolve, so a stray client import would not fail the build — it would fail at runtime. `queries.ts` therefore starts with `import "server-only"`, which turns that into a build error, the same guard `app/_data/files.ts`, `profile.ts`, and `users.ts` already use.
- **Barrel scope.** `index.ts` re-exports actions and types only. Re-exporting `queries.ts` would put the read module into every client bundle that imports an action, because the dynamic Prisma import hides the dependency from the bundler.
- **Two modules with one name.** `app/_data/tracks.ts` and `app/_data/tracks/` coexist through slices 1–4, and `@/app/_data/tracks` resolves to the *file* while it exists. Slice 5 deletes the file; before that, files inside the new directory must import siblings by relative path, or the alias silently binds back to the old module.
- **Circular dependencies.** The DAG in §8 prevents `projections → queries → actions` cycles; do not let a projection import an action. The one coupling that is easy to miss is `Prisma.TrackGetPayload<{ select: typeof … }>` — it forces the select constants to travel with the types.
- **Revalidation.** `revalidateTrackDetailPaths` is used by actions in three future modules; it moves to `internal.ts` in slice 1 as one shared definition.
- **Dead code.** `getTrackById` is unused in code; delete it rather than carry it into `queries.ts`, and update the access-policy row that names it.
- **Public surface narrowing.** The three creation helpers (`getTrackData`, `ensureSlugAvailable`, `ensureEligibleTrackFileAsset`) stop being exports of `@/app/_data/tracks` and become imports from `@/app/_data/tracks/internal`. Their only importer is `app/_data/hikes/mutations.ts`.
- **Type re-export from a `"use server"` module — verify first.** Slice 1 keeps `app/_data/tracks.ts` as the live module and re-exports the moved types from it with `export type { … } from "./tracks/types"`. Re-exporting **actions** through a non-`"use server"` barrel is already proven: `app/_data/hikes/index.ts` re-exports from the `"use server"` `mutations.ts`/`queries.ts`, and the client `hike-track-contribution-form.tsx` calls `attachCreatorTrackToHike` through it. What is unproven is a `"use server"` module re-exporting **types**, even though 19 of the 27 `"use server"` modules export types by declaration, which shows type exports are stripped before Next's "only async functions may be exported" check. Check it in slice 1 with `npm run build`. If the compiler rejects it, point the 12 type-import sites at `@/app/_data/tracks/types` directly and let the slice-5 barrel re-export the types so those sites can fall back to `@/app/_data/tracks` later.
- **Deliberate divergence from the hikes precedent.** `app/_data/hikes/queries.ts` is a `"use server"` module, so its reads remain server actions there. `app/_data/tracks/queries.ts` deliberately is not — that is what makes the `import "server-only"` guard and the barrel rule possible. This is the one place where the tracks module ends up shaped differently from the hikes module.

## 12. Evidence

- File size and export count: `app/_data/tracks.ts` — 3323 lines, 30 `export const` functions, 29 `export type` declarations (measured 2026-12-09).
- Section boundaries: the export line numbers in §3 and the helper list at lines 369–440, 555–603, 814–1109, 1979, 2824.
- Caller matrix: imports of `@/app/_data/tracks` under `app/`, `components/`, and `lib/` (23 files, 12 with `"use client"`).
- Client-side parse: `lib/track-row-actions.ts` imports `parseTrackGpx` and `markTrackAsManual`.
- Server-only reads: the seven server importers that name a `get*` function (`app/admin/tracks/page.tsx`, `app/admin/hikes/page.tsx`, `app/(public)/my/tracks/page.tsx`, `app/(public)/my/workouts/page.tsx`, `app/(public)/tracks/page.tsx`, `app/(public)/tracks/[slug]/page.tsx`, `app/(public)/hikes/[slug]/page.tsx`); the remaining four server importers use types only or the creation helpers.
- Type-import spelling: the 12 importers that pull a type write it as `import type { … }` or with an inline `type` modifier; the other 11 import no type at all.
- Dead export: `getTrackById` at line 1232 has no reference outside its definition in `app/`, `components/`, `lib/`, or `scripts/`; [`docs/workspace-access-policy.md:73`](../../../docs/workspace-access-policy.md#L73) names it in the tracks access-policy table.
- Prisma access style: all 30 Prisma accesses in the file are dynamic (`await import("@/lib/prisma")`), which is why the bundle boundary needs the `server-only` guard rather than a bundler error.
- Select/type coupling: `TrackListItem` ([`app/_data/tracks.ts:665`](../../../app/_data/tracks.ts#L665)) and `TrackListItemWithGear` ([`app/_data/tracks.ts:709`](../../../app/_data/tracks.ts#L709)) are `Prisma.TrackGetPayload` over `trackListSelect` / `trackListSelectWithGear`.
- Existing module precedent: the folder convention is [`docs/data-layer-refactor-plan-2026-10-08.md`](../../../docs/data-layer-refactor-plan-2026-10-08.md), already applied as `app/_data/hikes/{index,internal,mutations,queries,types}.ts`; `app/_data/routes.ts` (793), `gear.ts` (451), `saved-items.ts` (420), `files.ts` (383) are the single-file modules; `lib/track-source-alias-lookup.server.ts` is the precedent for a read module outside the action boundary (`import "server-only"`), split out of `app/_data/track-source-aliases.ts` by feature-166. None of them is a `"use server"` action dump of this size.
