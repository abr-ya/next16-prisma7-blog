# Tasks

## 1. Secondary-file payload

- [x] 1.1 Add `sourceRawLabel`, `sourceKind`, and `sourceLabel` to `PublicTrackSecondaryFile` and compute them from the file's own `metadata.sourceInfo`.
- [x] 1.2 Resolve `sourceLabel` through the owner's alias lookup only when the viewer owns the track; keep the raw label for every other viewer.
- [x] 1.3 Do not fall back to the primary source; a file without `sourceInfo` keeps all three fields `null`.

## 2. Reparse action

- [x] 2.1 Add `refreshTrackExtraFileSource(geometryId)` to `app/_data/tracks.ts`, owner-gated, with the geometry loaded through `track: { userId, slug }` and an eligible active `TRACK_GPX` file.
- [x] 2.2 Fetch the file, rebuild `TrackGeometry.metadata` with `buildTrackGpxMetadata`, update only that row, and revalidate the detail paths.
- [x] 2.3 Return a typed result; a failed fetch or parse leaves the previous metadata untouched.

## 3. Interface

- [x] 3.1 Add the source line to each Extra files row: `Device:` / `App:` with the raw value in the title, or `Source unknown` when the file has no source.
- [x] 3.2 Add the owner-only **Reparse** control with a per-row pending state, a success toast, and `router.refresh()`.
- [x] 3.3 Keep the control and the raw label hidden from every other viewer.

## 4. Verification

- [x] 4.1 Run `npm run tsc`.
- [x] 4.2 Run `npm run lint` and targeted `npx eslint` for the data layer and the panel.
- [x] 4.3 Run `npx openspec validate feature-167-track-extra-file-source-and-reparse --strict`.
- [x] 4.4 Run a production build, or ask the owner to run it locally.
- [x] 4.5 Browser check: the owner verified on 2026-12-02 that after reparsing, the second track's extra file shows its own device; the legend, alias visibility, denial, failure, and primary-figure cases are deferred to `feature-167-track-extra-file-source-and-reparse-manual-qa`.
- [x] 4.6 File the deferred browser checks as `feature-167-track-extra-file-source-and-reparse-manual-qa` in `openspec/backlog.md`.
