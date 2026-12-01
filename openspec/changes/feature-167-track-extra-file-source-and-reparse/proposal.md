# Proposal

## Why

The Extra files panel lists a secondary GPX with its name, size, and dates, but never says what recorded it, and the map legend falls back to the fixed `Original recording` title when the file's metadata predates the source extraction. The primary reparse action never touches secondary files, so a legacy extra file cannot recover its own device or app. The owner wants every track line — primary and extra — to show the device, the app, or the alias.

## What Changes

- Expose each secondary file's parsed source — device name or recording app — in the track payload and show it in the Extra files row; a file whose metadata has no source shows nothing until it is reparsed.
- Add an owner-gated **Reparse** action per extra file that fetches the file, rebuilds only that file's `TrackGeometry.metadata`, and revalidates the track page; the row and the map legend then use the file's own source.
- Let the owner's alias replace the raw source in the Extra files row as well, using the existing owner-only lookup.
- Keep the primary geometry, distance, and recording time untouched, and add no migration.

### Non-goals

- **Reparsing every extra file from the primary "Update track data" action.** The per-file control is the explicit path; a bulk refresh is a later decision.
- **Automatic backfill.** A legacy file recovers its source when the owner reparses it, not by a migration.
- **A public or shared alias.** Another viewer and an administrator keep the raw source.
- **Changing download or visibility rules** for extra files.
- **Localizing the whole Extra files panel.** It is still English-only; the new labels match it.
- **A schema change.** `TrackGeometry.metadata` already stores the parse.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `outdoor-tracks`: the Extra files list shows each file's parsed source and the owner can reparse one file.
- `outdoor-track-source-aliases`: the owner's alias also replaces the raw source in the Extra files row.

## Impact

- `app/_data/tracks.ts` — the secondary-file payload gains its source and the owner-gated reparse action.
- `components/track-pages/track-extra-files-section.tsx` — the source line and the Reparse control.
- `openspec/specs/outdoor-tracks/spec.md` and `openspec/specs/outdoor-track-source-aliases/spec.md` — the two deltas.
- No schema, migration, or public-route change.
