# Proposal

## Why

feature-161 shipped the owner-scoped alias store and a read-only page. The value the owner asked for is still missing: the source on a track is the raw GPX creator or device string (`Garmin Connect`, `Wahoo ELEMNT`, a watch model), the page cannot add or change a name, and no track ever shows a personal label. This slice closes that gap with the write path, the owner-only read-time resolution in the detail badge and the map legend, and the inline rename the foundation reserved.

## What Changes

- Make `/my/source-aliases` editable: add an alias (kind, raw value, label), edit its label, and delete it, grouped by kind with an empty state.
- Owner-gate every write, normalize the raw value (trim, lowercase, collapse internal whitespace) into the stored `rawKey`, enforce the 120/60 limits, and upsert by `(owner, kind, rawKey)` so case and spacing variants cannot create a second row.
- Resolve aliases at read time on the track detail page: when the viewer owns the track, the source badge and the map legend (primary and secondary lines) show the alias label instead of the raw value; every other viewer, including an administrator, sees the raw value.
- Add an inline **Rename source** action to the owner's source badge, prefilled with the raw value and the current label; saving upserts the alias and refreshes the page.
- Localize the new management labels and the rename dialog in English and Russian.

### Non-goals

- **A shared or public alias.** Aliases stay owner-private; another viewer and an administrator see the raw source.
- **Baking labels into metadata.** Resolution happens at read time; no parse, reparse, or metadata rewrite.
- **Aliases on list pages or admin tables.** Only the owner's track detail badge and legend resolve; the public list and the admin table stay raw.
- **Changing the source kind.** The kind follows the value the parser already chose (a device name is a device alias, an app name is an app alias).
- **Bulk import or export of aliases.**
- **A schema change or migration.** `TrackSourceAlias` and its unique key already exist.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `outdoor-track-source-aliases`: the page becomes editable, the alias is applied to the owner's track badge and legend, and the badge gains the rename action.

## Impact

- `app/_data/track-source-aliases.ts` — create, update, delete, and the owner map used at read time.
- `lib/track-source-alias-key.ts` (new) — the one normalizer shared by the write and read paths.
- `app/(public)/my/source-aliases/page.tsx` and new components — the management surface.
- `app/_data/tracks.ts` — resolve the badge and legend labels for the owner.
- `app/(public)/tracks/[slug]/page.tsx` and a badge component — the inline rename.
- `app/i18n/locales/{en,ru}/workspace.json` and the track-page copy — the new labels.
- No change to `prisma/schema.prisma`, the parser, or the public list.
