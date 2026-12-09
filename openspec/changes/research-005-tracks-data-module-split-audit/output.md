# research-005 — tracks data module split audit: output

## 1. Executive summary

`app/_data/tracks.ts` is **3323 lines** with **30 exported async functions** and **29 exported types**. It is a `"use server"` module, so its export boundary is also the server-action boundary — and it currently mixes seven reads, twenty client-invoked actions, three shared validation helpers, the public read model, the GPX parse pipeline, and the extra-file lifecycle in one file.

The split is safe **because the boundaries already exist in the call graph**: every read is imported only by server pages, and every client component imports only actions and types. No read is called from a client component, so the reads can leave the `"use server"` module without changing the client surface. The one export that must stay client-callable is `parseTrackGpx`, because `lib/track-row-actions.ts` is a client module that calls it.

The recommendation is a **vertical domain split under `app/_data/tracks/`**, landed in five behavior-preserving slices: types/selects/projections first, then reads, then three action groups (tracks, workouts, files). A commands/queries split is rejected because it leaves a ~2500-line actions file; a pure helper extraction is kept as slice 1 rather than the whole answer.

One dead export surfaced: `getTrackById` has no caller anywhere and should be deleted, not moved.

The audit also fixes the target shape: no `"use server"` barrel, because a barrel that re-exports reads from an action module would make every read an action again.

## 2. File anatomy

| Section | Lines | Contents |
| --- | --- | --- |
| Types and result types | 57–280 | `TrackActionValues`, create/create-route/draft/quick inputs and results, public-file types |
| Public read model types | 281–367 | `PublicTrackFile`, `PublicTrackSecondaryFile`, `PublicTrack` |
| Constants and session helper | 369–440 | status/kind sets, active-file status, `getRequiredUserId`, geometry/notes/slug normalizers |
| Track creation helpers | 442–554 | `getTrackData`, `ensureSlugAvailable`, `ensureEligibleTrackFileAsset` |
| Gear and list selects | 555–716 | `trackGearSelect`, `ensureEligibleTrackGear`, four list select shapes, `TrackListItem` types |
| Public selects and projections | 717–1104 | `publicTrackSelect`, `publicTrackDetailSelect`, `toPublicTrackFile`, `getSecondaryFileSource`, `toSecondaryTrackMapViewModel`, `canChangeTrackPrimaryFile`, `toPublicTrack`, `revalidateTrackDetailPaths` |
| Reads | 1111–1277 | `getAllTracks`, `getOwnerWorkoutTracks`, `getCreatorUnlinkedTracks`, `getActiveTrackActivityTypes`, `getTrackById`, `getPublicTracks`, `getPublicTrackBySlug` |
| Track mutations | 1278–1794 | `createTrack`, `updateTrack`, `updateTrackRecordingTimezone`, `updateTrackRecordingMetadata`, `markTrackAsManual`, `parseTrackGpx`, `deleteTrack` |
| Workout creation | 1795–2488 | `createTrackFromRoute`, `createQuickWorkout`, `createQuickRouteWorkout`, `createDraftWorkout`, `ensureUniqueTrackSlug` |
| Draft and route flows | 2489–2823 | `attachRouteToTrack`, `updateDraftWorkout`, `completeDraftWithFile`, `MAX_TRACK_EXTRA_FILES` |
| Extra files | 2826–2994 | `TrackExtraFileResult`, `addTrackExtraFile`, `removeTrackExtraFile` |
| Private note | 2995–3048 | `updateTrackPrivateNote` |
| Parse refresh | 3049–3182 | `updateTrackParse`, `refreshTrackExtraFileSource` |
| Primary-file change | 3183–3323 | `makeTrackPrimaryFile` |

Shared helpers that cross sections: `getRequiredUserId` (every action), `revalidateTrackDetailPaths` (track mutations, parse, extra files, primary file), `toPublicTrack` + its selects (both public reads), `getTrackData`/`ensureSlugAvailable`/`ensureEligibleTrackFileAsset` (track creation and `app/_data/hikes/mutations.ts`).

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

| Importer | Side | Exports used |
| --- | --- | --- |
| `app/admin/tracks/page.tsx` | server | `getAllTracks` |
| `app/admin/hikes/page.tsx` | server | `getAllTracks` |
| `app/_data/hikes/mutations.ts` | server | `TrackActionValues`, `ensureEligibleTrackFileAsset`, `ensureSlugAvailable`, `getTrackData`, `parseTrackGpx` |
| `app/(public)/my/workouts/page.tsx` | server | `getOwnerWorkoutTracks` |
| `app/(public)/my/tracks/page.tsx` | server | `getAllTracks` |
| `app/(public)/tracks/page.tsx` | server | `getPublicTracks` |
| `app/(public)/tracks/[slug]/page.tsx` | server | `getPublicTrackBySlug` |
| `app/(public)/hikes/[slug]/page.tsx` | server | `getActiveTrackActivityTypes`, `getCreatorUnlinkedTracks` |
| `lib/track-effective-values.ts` | server | `PublicTrack`, `TrackListItem` (types) |
| `lib/track-period.ts` | server | `TrackListItem` (type) |
| `lib/track-iso-week.ts` | server | `TrackListItem` (type) |
| `components/track-pages/draft-workout-dialog.tsx` | client | `TrackListItem`, `attachRouteToTrack`, `completeDraftWithFile`, `createDraftWorkout`, `updateDraftWorkout` |
| `components/track-pages/track-private-note-section.tsx` | client | `updateTrackPrivateNote` |
| `components/track-pages/track-extra-files-section.tsx` | client | `PublicTrackSecondaryFile`, `addTrackExtraFile`, `makeTrackPrimaryFile`, `refreshTrackExtraFileSource`, `removeTrackExtraFile` |
| `components/track-pages/track-route-control.tsx` | client | `attachRouteToTrack` |
| `components/track-pages/quick-workout-upload-dialog.tsx` | client | `createQuickWorkout`, `createQuickRouteWorkout` |
| `components/track-pages/track-parse-update-button.tsx` | client | `updateTrackParse` |
| `components/admin-pages/tracks-admin-columns.tsx` | client | `TrackListItem` |
| `components/admin-pages/tracks-workout-columns.tsx` | client | `TrackListItem` |
| `components/admin-pages/tracks-admin-panel.tsx` | client | `TrackListItem`, `createTrack`, `createTrackFromRoute`, `deleteTrack`, `markTrackAsManual`, `updateTrack`, `updateTrackRecordingMetadata`, `updateTrackRecordingTimezone` |
| `components/admin-pages/tracks-admin-panel-parse-cell.tsx` | client | `TrackListItem` |
| `components/hike-pages/hike-track-contribution-form.tsx` | client | `CreatorUnlinkedTrack` |
| `lib/track-row-actions.ts` | client | `TrackListItem`, `markTrackAsManual`, `parseTrackGpx` |

## 5. The `"use server"` boundary

- **Reads are server-only.** No client component imports `getAllTracks`, `getOwnerWorkoutTracks`, `getCreatorUnlinkedTracks`, `getActiveTrackActivityTypes`, `getTrackById`, `getPublicTracks`, or `getPublicTrackBySlug`; all seven are imported only by server pages. They can move to a plain server-only module without touching a client import.
- **Actions are client-invoked.** Twenty functions are imported by client components or by the client module `lib/track-row-actions.ts`; they must stay in `"use server"` modules.
- **`parseTrackGpx` is the exception that proves the rule.** It is imported by the server `hikes/mutations.ts` **and** by the client `lib/track-row-actions.ts`, so it must remain client-callable even though the parse pipeline is otherwise server work.
- **Shared helpers are server-only.** `getTrackData`, `ensureSlugAvailable`, and `ensureEligibleTrackFileAsset` are imported only by `hikes/mutations.ts`. They can leave `"use server"`; they only need to remain importable from another server module.
- **Types cross the boundary safely.** Client components import `TrackListItem`, `PublicTrackSecondaryFile`, and `CreatorUnlinkedTrack` as types; the compiler erases those imports.
- **`getTrackById` is dead.** It has no caller in `app/`, `components/`, `lib/`, or `scripts/`; it should be deleted before any move.

## 6. Split options considered

**A. Vertical domain directory (`app/_data/tracks/`).** Types, selects, projections, validation, queries, and three action modules. Matches the call graph and gives each future feature a home. Import churn is the highest of the options but is mechanical and type-checked.

**B. Commands/queries split (two files).** `tracks.queries.ts` + `tracks.actions.ts`. Smallest churn, but the actions file stays ~2500 lines, so the original problem survives; the biggest section (workout creation) keeps growing.

**C. Pure extraction only.** Move types, selects, projections, and validation to `lib/tracks/*`, keep all actions in `tracks.ts`. Lowest risk and a real shrink (~700 lines), but the action file still holds twenty functions and the workout creation block.

**D. No split.** Zero risk, but the file grows with every track slice; the audit would have produced nothing.

## 7. Comparison matrix

| Criterion | A — vertical directory | B — commands/queries | C — pure extraction | D — no split |
| --- | --- | --- | --- | --- |
| Shrink of the action file | High (three action modules) | None (one actions file remains) | Medium | None |
| Import churn | High, mechanical | Low | Medium | None |
| Client surface change | Only import paths | One path | Type paths only | None |
| Read boundary | Reads become server-only helpers | Reads separated | Reads stay actions | Reads stay actions |
| Circular-dependency risk | Contained by the DAG below | Low | Low | None |
| Review size | Best sliced into five | One large PR | One large-ish PR | None |
| **Verdict** | **Recommend** | **Skip** | **Recommend as slice 1, not the whole** | **Skip** |

## 8. Recommended target shape

```
app/_data/tracks/
  types.ts            client-safe inputs, results, and payload types
  selects.ts          Prisma select shapes (server-only)
  projections.ts      toPublicTrack and its serializers (server-only)
  validation.ts       normalizers, getTrackData, ensure* helpers, slug rules
  queries.ts          getAllTracks, getOwnerWorkoutTracks, getPublicTracks, …
  actions/tracks.ts   "use server": create/update/delete, recording metadata, manual, private note
  actions/workouts.ts "use server": route creation, quick workouts, drafts, complete draft
  actions/files.ts    "use server": route attach, extra files, parse/reparse, primary file
```

Dependency direction: `types` ← `selects` ← `projections` ← `queries`; `validation` ← `actions`. No barrel that re-exports actions from a module with `"use server"`, because that would turn every re-exported read into an action. Imports are updated explicitly.

## 9. Ordered refactor slices

1. **Extract types, selects, projections, validation.** Move without moving actions; delete `getTrackById`; update type import paths and `hikes/mutations.ts` for the validation helpers. Leaves `tracks.ts` with only actions and its shared imports. Validate with `tsc`, `lint`, and a build.
2. **Extract reads into `queries.ts`.** Move the six live reads; the module has no `"use server"`. Update eight server pages. Validate the public and owner lists plus the detail page.
3. **Extract `actions/tracks.ts`.** CRUD, recording metadata, manual reclassification, private note. Update the admin panel, columns, and the private-note component.
4. **Extract `actions/workouts.ts`.** Route creation, quick workouts, drafts, complete-draft. Update the two dialogs and the admin panel.
5. **Extract `actions/files.ts`.** Route attach, extra files, parse/reparse, primary file. Update the extra-files section, route control, parse button, and `lib/track-row-actions.ts`.

Dependencies: 1 → 2, 3, 4, 5; slices 3–5 are independent of each other once 1 lands. Slices 3–5 can ship in any order; each is one PR with the same validation.

## 10. What must not be split

- `toPublicTrack` with `publicTrackSelect`/`publicTrackDetailSelect` and its serializers — one read model; splitting invites silent drift between the list and the detail.
- `parseTrackGpx`, `updateTrackParse`, and `refreshTrackExtraFileSource` with the GPX builder/fetcher — one parse pipeline; `refreshTrackExtraFileSource` already reuses `buildTrackGpxMetadata`.
- `revalidateTrackDetailPaths` from the actions that call it, unless it moves to `lib/` as a shared helper (acceptable; keep one definition).
- `getTrackData`/`ensureSlugAvailable`/`ensureEligibleTrackFileAsset` from `hikes/mutations.ts` — they are a shared creation contract, so they belong in `validation.ts`, not inside `actions/tracks.ts`.
- `ensureUniqueTrackSlug` from the workout creation actions that call it.

## 11. Risks and open questions

- **Action identity.** Moving an action changes its module path; Next encodes the path in the action id. Nothing persists an action id, so this is safe, but a client import left behind fails at build time — which is the intended guard.
- **Type-only imports.** Client files import types without the `type` keyword in places; ensure the compiler still elides them after the move, or add `import type` while touching those files.
- **Bundle boundary.** A client component must never import `queries.ts`, `selects.ts`, or `validation.ts`; the caller matrix is the check.
- **Circular dependencies.** The DAG above prevents `projections → queries → actions` cycles; do not let a projection import an action.
- **Revalidation.** `revalidateTrackDetailPaths` is used by actions in three future modules; keep it in `projections.ts` or move it to `lib/` in slice 1.
- **Dead code.** `getTrackById` is unused; delete it rather than carry it into `queries.ts`.
- **Open:** should `getTrackData`/`ensure*` live in `lib/tracks/` rather than `app/_data/tracks/validation.ts`, since they are not data reads? The slice can decide; the recommendation is `validation.ts` because they are track-domain rules, not generic helpers.

## 12. Evidence

- File size and export count: `app/_data/tracks.ts` — 3323 lines, 30 `export const` functions, 29 `export type` declarations (measured 2026-12-09).
- Section boundaries: the export line numbers in §3 and the helper list at lines 369–440, 555–603, 814–1109, 1979, 2824.
- Caller matrix: imports of `@/app/_data/tracks` under `app/`, `components/`, and `lib/` (23 files, 12 with `"use client"`).
- Client-side parse: `lib/track-row-actions.ts` imports `parseTrackGpx` and `markTrackAsManual`.
- Server-only reads: the eight server importers in §4; no client importer names a `get*` function.
- Dead export: `getTrackById` at line 1232 has no reference outside its definition.
- Existing module precedent: `app/_data/routes.ts` (793), `gear.ts` (451), `saved-items.ts` (420), `track-source-aliases.ts` (separate read-only module), `files.ts` (383) — none is a `"use server"` action dump of this size.
