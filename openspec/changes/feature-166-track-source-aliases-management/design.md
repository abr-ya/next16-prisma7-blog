# Design

## Data Model

No migration. `TrackSourceAlias` already has the owner, `kind` (`APP` / `DEVICE`), `rawValue`, `rawKey`, `label`, timestamps, `@@unique([userId, kind, rawKey])`, and the `userId` index ([`prisma/schema.prisma`](../../../prisma/schema.prisma)). This slice is the first writer of the table.

## Normalizer

One module, used by both the write and the read path — `lib/track-source-alias-key.ts`:

```ts
export const getTrackSourceAliasKey = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, " ");
```

The write path stores the trimmed original in `rawValue` and the normalized form in `rawKey`. The read path normalizes the parsed source the same way before the lookup, so `Garmin Connect`, `garmin connect`, and `garmin  connect` resolve to the same alias without a reparse.

## Write Path

All helpers live in `app/_data/track-source-aliases.ts`, resolve the owner from the session, and keep the owner in every `where`:

- `createTrackSourceAlias({ kind, rawValue, label })` — validates the kind, trims the raw value (≤120) and the label (≤60), computes `rawKey`, and **upserts** by `(userId, kind, rawKey)`. A second write for the same source updates the label instead of failing, which is exactly the inline rename semantics.
- `updateTrackSourceAlias({ id, label })` — validates the label and updates only a row that belongs to the caller.
- `deleteTrackSourceAlias(id)` — deletes only a row that belongs to the caller; a missing or foreign id is `NOT_FOUND`.
- Results are typed (`ok` / `VALIDATION` / `NOT_FOUND` / `UNAUTHORIZED`), matching the saved-item and favorite-place helpers.

The kind is never free-form: an `APP` alias applies only to the app string, a `DEVICE` alias only to the device string, because the UI derives the kind from which value the parser chose.

## Read-Time Resolution

The track detail page already reads the viewer for the private note and the parse action (`getPublicTrackBySlug(slug, viewerId)` at [`app/_data/tracks.ts`](../../../app/_data/tracks.ts)). The same call now decides the source labels:

1. Build the raw source — `deviceName` first, then `recordingApp` — and its kind (`DEVICE` when a device name exists, otherwise `APP`).
2. If `viewerId` is present and equals `track.userId`, load that owner's aliases once (`findMany` with `kind`, `rawKey`, `label`) and build a two-level lookup.
3. Resolve the badge label and the primary and secondary legend labels through the lookup; a miss falls back to the raw text.
4. Any other viewer — anonymous, another owner, or an administrator — keeps the raw text; aliases are never loaded for them.

`getTrackLegendLabel` keeps returning the raw label (or `Manual route`); the resolution wraps it, so a manual or route primary is untouched. The secondary-line builder receives the same lookup, so an owner sees the alias on both map lines.

The badge keeps its `App:` / `Device:` prefix and shows the label after it; its `title` attribute keeps the raw value, so the owner can still see what the label replaces.

## Interface

**`/my/source-aliases`** becomes a management page:

- a short explanation and a **Add source name** button;
- the owner's aliases grouped into Apps and Devices, each row showing the label, the raw value, and edit and delete actions;
- an empty state that explains the page and the badge action;
- create and edit use a small dialog with a kind select, the raw value (disabled on edit, because the raw value is the identity), and the label; delete uses the shared confirmation hook.

**Inline rename on the track badge** — a client component that replaces the static badge only for the owner:

- renders the same `Badge` with the resolved label;
- shows a small **Rename source** action when the track has a source and the viewer owns the track;
- opens a dialog prefilled with the raw value (read-only) and the current label, calls the upsert action, and refreshes the route.

The page passes the raw value, the kind, whether the viewer owns the track, and the current label; no owner id crosses the client boundary.

## Privacy and Caching

- The alias lookup runs only for the owner branch, so another viewer's request never reads the alias table.
- The track page is already `dynamic = "force-dynamic"`; the rendered badge is per-session and must not be cached in a shared cache.
- The admin table and the public list keep the raw source; no alias leaks into them.
- Deleting an alias makes the next render fall back to the raw value; no track is modified.

## Risks

- **Source drift.** A reparse can change `recordingApp`/`deviceName` or flip the kind. The lookup simply misses and the raw value appears; the alias row stays for the source it was created for.
- **Upsert versus duplicate.** `create` updating an existing label is deliberate; a caller expecting a duplicate error should use the dedicated update action.
- **Identity on edit.** The raw value is immutable in the edit dialog because `(kind, rawKey)` is the unique identity; changing it would silently re-point the alias. Renaming the source is a delete plus a create in the management page and does not need the edit path.
- **Owner-only resolution.** An administrator does not see another owner's aliases; this is the privacy rule, not an oversight.
- **Client boundary.** The rename dialog receives only display data and the track slug; the server action resolves the owner.

## Verification

`npm run tsc`, `npm run lint`, targeted `npx eslint` for the page, the panel, the badge, and the data helpers, `npx openspec validate --changes --strict`, and a production build (the owner runs it locally). Browser checks: create an alias, edit its label, delete it; a case/space variant updates the same row; the owner sees the label in the badge and both legend lines; an incognito visitor and another user see the raw value; the inline rename from the badge saves and refreshes; a manual or route track shows no badge action.
