# Proposal

## Why

A signed-in owner has nowhere private to keep a link they want to come back to. `Link` is a publication-first record with a public short code and no note, `VideoBookmark` is a timestamp inside an already-published video, and `Post` and `Video` are public content with their own publication state. `research-004` (archived 2026-11-28) inventoried those carriers and recommended one generic private `SavedItem` record with a persisted per-owner key. This change ships slice 1 of that plan, the capture itself, which is the owner's original ask and needs no image pipeline, per-type form, or promotion target.

## What Changes

- Add a private, owner-scoped **saved items** list at `/my/saved`: a capture form with a title, a URL, and an optional note, plus a table with edit and delete, newest first.
- Deduplicate a capture per owner on a persisted normalized key — `youtube:<videoId>` for a supported YouTube link and `url:<normalized>` for anything else — so `http`/`https`, `www.`, a trailing slash, a fragment, and known tracking parameters do not create a second row. A repeated capture stores nothing and reports the existing item. Editing a URL recomputes the key, and a collision is refused instead of silently merged.
- Record the item type at capture: `VIDEO` for a supported YouTube link, `GENERIC` otherwise. There is no type control and no `typeMeta` in this slice; both arrive with the per-type form in slice 3.
- Reserve the nullable `imageFileAssetId` column for slice 2, but ship no image control and no upload route.
- Add a **Saved** entry to the signed-in user menu after **My places**, with English and Russian copy.

### Non-goals

- **Images.** No upload, no provider thumbnail, no image column write in this slice; the column exists so slice 2 needs no second migration.
- **The video type's detail.** No type selector, no strict `typeMeta` schema, no `/live/{id}` parser branch, no per-type form. The derived `VIDEO` type is the schema's forward-compatible half only.
- **Promotion into `Video`.** No `SavedItemPromotion` table, no promotion dialog, no copy into published content.
- **Organization.** No folders, no tags, no bulk move or bulk delete, and no search. The list is the owner's inbox and is paginated by the table.
- **Metadata fetching.** The URL is parsed, never requested. No duration, channel, or title lookup, and no SSRF surface.
- **Publication and sharing.** A saved item has no visibility field, no public route, and no public payload; it never appears on `/videos`, `/blog`, or any other public surface.
- **A trust gate.** The list is private, publishes nothing, and costs one row per capture, so it is not throttled like comments, likes, and uploads.
- **An administrative surface.** Saved items are never listed for an administrator; `/admin` is untouched.

## Capabilities

### New Capabilities

- `saved-items`: an owner's private capture list — title, URL, optional note, a type, and a persisted normalized key — with owner-scoped create, edit, delete, dedupe, and read.

### Modified Capabilities

- `workspace-localization`: the signed-in user menu gains a **Saved** entry and the owner-page title list gains `/my/saved`, with English and Russian values.

## Impact

- **Data model**: new `SavedItem` table and `SavedItemType` enum, the `User.savedItems` and `FileAsset.savedItems` back-relations, and one additive Prisma migration. No existing table is altered and no existing row is changed.
- **New route**: `/my/saved`, an owner-only page in the `/my` family, with a panel, columns module, and form dialog that mirror the `/my/places` trio in `components/admin-pages/`.
- **Data layer**: new `app/_data/saved-items.ts` (owner-scoped list, create, edit, delete, `revalidatePath`), following the `app/_data/favorite-places.ts` pattern, and a new pure module `lib/saved-item-key.ts` for the normalization rules that reuses `getYouTubeVideoId`.
- **Existing surfaces**: the signed-in user menu in `components/blog-pages/navbar-user-menu.tsx`, plus `app/i18n/locales/{en,ru}/navigation.json` and `workspace.json`.
- **No public surface changes** and no change to `Link`, `VideoBookmark`, `Post`, or `Video`.
