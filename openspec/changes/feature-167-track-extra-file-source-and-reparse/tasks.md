# Tasks

## 1. Secondary-file payload

- [ ] 1.1 Add `sourceRawLabel`, `sourceKind`, and `sourceLabel` to `PublicTrackSecondaryFile` and compute them from the file's own `metadata.sourceInfo`.
- [ ] 1.2 Resolve `sourceLabel` through the owner's alias lookup only when the viewer owns the track; keep the raw label for every other viewer.
- [ ] 1.3 Do not fall back to the primary source; a file without `sourceInfo` keeps all three fields `null`.

## 2. Reparse action

- [ ] 2.1 Add `refreshTrackExtraFileSource(geometryId)` to `app/_data/tracks.ts`, owner-gated, with the geometry loaded through `track: { userId, slug }` and an eligible active `TRACK_GPX` file.
- [ ] 2.2 Fetch the file, rebuild `TrackGeometry.metadata` with `buildTrackGpxMetadata`, update only that row, and revalidate the detail paths.
- [ ] 2.3 Return a typed result; a failed fetch or parse leaves the previous metadata untouched.

## 3. Interface

- [ ] 3.1 Add the source line to each Extra files row: `Device:` / `App:` with the raw value in the title, or `Source unknown` when the file has no source.
- [ ] 3.2 Add the owner-only **Reparse** control with a per-row pending state, a success toast, and `router.refresh()`.
- [ ] 3.3 Keep the control and the raw label hidden from every other viewer.

## 4. Verification

- [ ] 4.1 Run `npm run tsc`.
- [ ] 4.2 Run `npm run lint` and targeted `npx eslint` for the data layer and the panel.
- [ ] 4.3 Run `npx openspec validate feature-167-track-extra-file-source-and-reparse --strict`.
- [ ] 4.4 Run a production build, or ask the owner to run it locally.
- [ ] 4.5 Browser check: a legacy extra file shows `Source unknown` and its legend reads `Original recording`; reparse fills both with the device/app; an alias replaces it for the owner only; no Reparse control for other viewers; a failed reparse keeps the previous source; the primary figures do not change.
- [ ] 4.6 File any deferred browser checks as a manual QA candidate in `openspec/backlog.md`.
