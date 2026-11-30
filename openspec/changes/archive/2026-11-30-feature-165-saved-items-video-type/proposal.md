# Proposal

## Why

feature-162 derives a `type` from the URL at capture, but nothing uses it: every saved item renders the same form and stores no type-specific data. The schema has no `typeMeta` at all, so `VIDEO` is a label with no behavior. Slice 3 of research-004 turns the stored type into behavior — the owner sees the suggestion and may override it, a `VIDEO` item gets its own detail field, and `/live/<id>` stops falling into the generic class.

## What Changes

- Add `SavedItem.typeMeta Json?` with one additive migration. No existing row changes.
- Make the type an **owner-confirmed** value: the form preselects the type derived from the URL (`VIDEO` for a supported YouTube link, `GENERIC` otherwise) and lets the owner override it; the server stores the submitted type and never silently rewrites a stored type when the URL changes.
- Give a `VIDEO` item a strict `typeMeta` shape with one optional `channel` field; `GENERIC` stores no metadata. A type change resets metadata that does not belong to the new type.
- Add the `/live/<id>` segment to the YouTube parser so a live link is recognized as a video and dedupes with its `watch?v=` form.
- Localize the new form labels in English and Russian.

### Non-goals

- **Metadata fetching.** No oEmbed, no duration, no provider request; the channel is entered by the owner.
- **Promotion or publication.** The type still has no public surface.
- **Folders, tags, or search.**
- **A second non-video type.** The mechanism is proven with `VIDEO`; the next type is its own slice.
- **Changing the identity rule.** The normalized key stays URL-derived and independent of the type.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `saved-items`: the type becomes owner-confirmed rather than server-derived only, a video item carries optional channel metadata, and `/live` links are recognized.

## Impact

- `prisma/schema.prisma` and one additive migration — `SavedItem.typeMeta`.
- `lib/video-providers/youtube.ts` — the `/live` branch.
- `app/_data/saved-items.ts` — submitted type, per-type metadata validation, and metadata reset.
- `components/admin-pages/saved-item-form-dialog.tsx` — the type select and the video channel field.
- `app/i18n/locales/{en,ru}/workspace.json` — the new labels.
- No change to the dedupe key, the stored URL, or the image path.
