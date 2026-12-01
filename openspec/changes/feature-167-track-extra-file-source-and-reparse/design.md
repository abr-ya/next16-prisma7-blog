# Design

## Data Model

No migration. Each secondary GPX is a `TrackGeometry` row whose `metadata` already stores the parsed `TrackGpxMetadata`, including `sourceInfo` when the file was parsed after the extraction shipped. The legacy gap is data, not schema: those rows have no `sourceInfo` until they are parsed again.

## Payload

`PublicTrackSecondaryFile` gains three display fields, computed in `toPublicTrack` where the owner lookup is already available:

- `sourceRawLabel: string | null` — the file's own device name, then its recording app;
- `sourceKind: "APP" | "DEVICE" | null` — which value the label came from;
- `sourceLabel: string | null` — the owner's alias when the viewer owns the track and a lookup matches, otherwise `sourceRawLabel`.

A file without `sourceInfo` gets `null` in all three. The computation reads `readTrackGpxMetadata(row.metadata)?.sourceInfo`; it never falls back to the primary file's source, because a secondary can come from a different device — that assumption produced the wrong label this feature exists to fix.

The primary source, the legend resolution, and the badge are unchanged; once a file's metadata carries its own `sourceInfo`, the existing legend code shows it.

## Reparse Action

`refreshTrackExtraFileSource(geometryId)` in `app/_data/tracks.ts`:

1. resolve the owner with `getRequiredUserId`;
2. load the geometry with `track: { userId, slug }` and the file asset's `url`, `fileKey`, `purpose`, and `status`, filtered by the owner and `purpose = TRACK_GPX` and `status = ACTIVE`;
3. fetch the file with the existing `fetchTrackGpxContent`;
4. rebuild the metadata with `buildTrackGpxMetadata({ content, fileAssetId, fileKey })`;
5. update only `TrackGeometry.metadata` for that geometry;
6. `revalidateTrackDetailPaths(track.slug)`.

Typed result: `{ ok: true }` or `{ ok: false, code: "NOT_FOUND" | "VALIDATION" | "INTERNAL", message }`. A fetch or parse failure leaves the stored metadata untouched, so a broken reparse never erases a previous good parse.

The action reuses the parser, so the refreshed metadata includes the map geometry and summary as well as the source; the map line and the panel stay consistent.

## Interface

In `components/track-pages/track-extra-files-section.tsx`, each row gains a source line under the dates:

- `Device: <label>` or `App: <label>` with the raw value in `title` when an alias replaces it;
- `Source unknown` when the file has no parsed source;
- a **Reparse** control (`RefreshCw`) rendered only for the owner (`canManage`), with a per-row pending state, a success toast, and `router.refresh()` on completion.

The panel stays English-only, like the rest of the component. Public viewers see the raw source line without the control.

## Risks

- **Reparse cost.** The action fetches and parses one GPX; a large file takes as long as the primary parse. The pending state is per row, so other rows stay usable.
- **Failure semantics.** A failed fetch or parse must not clear the previous metadata; the update happens only after a successful build.
- **Alias privacy.** The alias lookup is the owner-only one already loaded for the page; a non-owner request never loads it, and the panel receives the already-resolved string.
- **Different devices.** The panel and the legend use the file's own source, never the primary's, so a secondary from another device is labelled correctly.
- **No bulk refresh.** Reparsing every extra file from the primary action is deliberately out of scope; the owner triggers the file that needs it.

## Verification

`npm run tsc`, `npm run lint`, targeted `npx eslint` for the data layer and the panel, `npx openspec validate --changes --strict`, and a production build (the owner runs it locally). Browser checks: a legacy extra file shows `Source unknown` and its legend reads `Original recording`; the owner reparses it and both the row and the legend show the device/app; an alias replaces it for the owner and not for another viewer; the Reparse control is absent for other viewers; a failed reparse leaves the previous source intact; the primary figures do not change.
