# Design

## Context

See `proposal.md` — Why. The current state that shapes the approach:

- No capture surface exists. `Link` (`prisma/schema.prisma`, `model Link`) is publication-first: a public `shortCode`, no note, no type, and its edit branch is still a stub. `VideoBookmark` is a timestamp inside an already-published video. `Post` and `Video` are public content with their own state. `research-004` compared those carriers and recommended one generic private table.
- The closest owner-scoped precedent is `feature-148` (saved places): a server page (`app/(public)/my/places/page.tsx`), a panel/columns/form trio in `components/admin-pages/`, and an owner-scoped action module `app/_data/favorite-places.ts` that resolves the owner from the session, scopes every mutation with `where: { id, userId }`, answers `{ ok: true, ... } | { ok: false, code, message }`, and revalidates its own path.
- The provider integration is pure URL parsing: `getYouTubeVideoId` in `lib/video-providers/youtube.ts` already recognizes `youtube.com`, `m.youtube.com`, `youtu.be`, `/watch?v=`, `/shorts/`, and `/embed/`, and validates the 11-character id. There is no HTTP client and no metadata fetch anywhere in the repo.
- `FileAsset` already has `PREVIEW_IMAGE` and a `PRIVATE` visibility, so the image slice has a ready carrier.
- `prisma migrate dev` refuses to run in this repository because a previously applied migration was edited; every recent slice created its migration with `prisma migrate diff ... --script` and applied it with `prisma migrate deploy`.
- Owner pages are listed in `components/blog-pages/navbar-user-menu.tsx` through the `navigation` namespace and titled through `workspace.pages.*`; the same file already renders **My places** and **Source names**, so the new entry slots in beside them.

## Goals / Non-Goals

**Goals:**

- One durable carrier that later slices (image, per-type form, promotion, folders) extend without reshaping the table.
- Duplicate detection that is a property of the data layer and the database constraint, not of the form.
- Zero network requests: the capture parses text only.
- A page and panel indistinguishable in behavior from the existing owner-scoped lists.

**Non-Goals:**

- A type selector, `typeMeta`, or a per-type form; the `/live/` parser branch; a provider thumbnail.
- Any image read or write, even though the column exists.
- Promotion, publication, sharing, folders, tags, bulk actions, search.
- Turning `Link`, `VideoBookmark`, or `Video` into the carrier, or migrating any existing row.

## Decisions

### 1. One generic `SavedItem` table, not a per-type table and not `Link`

```prisma
enum SavedItemType {
  GENERIC
  VIDEO
}

model SavedItem {
  id               String        @id @default(uuid())
  title            String
  url              String
  note             String?
  normalizedKey    String
  type             SavedItemType @default(GENERIC)
  imageFileAssetId String?
  imageFileAsset   FileAsset?    @relation(fields: [imageFileAssetId], references: [id], onDelete: SetNull)
  userId           String
  user             User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt

  @@unique([userId, normalizedKey])
  @@index([userId, createdAt])
  @@index([userId, type])
}
```

plus `User.savedItems` and `FileAsset.savedItems`.

**Why:** a saved item is one title, one URL, one owner, one optional note, and one optional image. A per-type table would duplicate the owner/key/note machinery, and `Link` cannot host it without a public short code and without a note.

**Alternative considered:** reuse `Link` with a nullable `shortCode`. Rejected — `shortCode` is `@unique` and is the public address, so a private capture would have to invent one or widen the table's meaning.

### 2. The identity is a persisted namespaced key, unique per owner

`normalizedKey` is `youtube:<videoId>` or `url:<normalized>`, and `@@unique([userId, normalizedKey])` makes duplicate detection a database fact.

**Why:** two rows for the same resource is the failure mode the owner will hit; the constraint is the only place that cannot be bypassed by a second code path. The namespaced single column beats three nullable columns with partial unique indexes because Prisma cannot express a partial index, so that shape would need hand-written SQL the schema does not know about.

**Alternative considered:** compare URLs at read time. Rejected — a list scan on every capture and no protection against concurrent writes.

### 3. Normalization lives in one pure module: `lib/saved-item-key.ts`

The module exports one function that turns a validated URL into a key:

- **YouTube class** — `getYouTubeVideoId` returns an id → `youtube:<videoId>`. Reusing the existing parser means `youtu.be/<id>`, `/watch?v=`, `/shorts/<id>`, and `/embed/<id>` collapse into one key for free. `/live/<id>` is still unrecognized, so a live link becomes `url:` today and joins the video class when slice 3 adds the branch.
- **Everything else** — `url:` plus the normalized URL, in this order: drop the scheme (`http` and `https` are the same resource for dedupe); lowercase the host; drop a leading `www.`; keep the path and drop its trailing slash; drop the fragment; drop `utm_*`, `si`, `fbclid`, and `gclid`; keep the remaining query parameters in their original order; keep the path's case.

**Why:** the rules come from `research-004` §11.3 and describe exactly the variants an owner produces by copying a link from a browser, an app share sheet, or a newsletter.

**Alternatives considered:** a per-provider table of identities (only YouTube exists today, so it would be speculative); sorting query parameters (changes the meaning of some URLs); lowercasing the path (paths are case-sensitive on many hosts).

**Consequence:** the key is stored, not derived at read time, so changing the rules later does not silently rewrite history — old rows keep their key until the owner edits the URL.

### 4. The type is derived at capture; the selector waits for slice 3

`type` is `VIDEO` when the key is `youtube:*`, `GENERIC` otherwise. The server decides; the form has no control and the table shows no type badge in this slice.

**Why:** the per-type form, `typeMeta`, and an override control are slice 3 by the research plan. Shipping a control whose value nothing reads would add UI without behavior. The stored value is what slice 3 starts from, and a future override can rewrite it.

### 5. Duplicate results are a typed outcome, not an exception

`createSavedItem` and `updateSavedItem` answer with `code: "DUPLICATE"` and the existing item's `{ id, title }`. The form shows an inline message naming the existing title and keeps the dialog open so the owner can correct the URL. On a URL edit the message names the conflicting item and the row keeps its previous URL and key.

**Why:** the research requires the owner to be told and requires the existing row to stay untouched. A toast alone would lose the "which item" fact; the unique constraint on a concurrent write surfaces as Prisma `P2002`, which is mapped to the same `DUPLICATE` result rather than thrown.

### 6. `imageFileAssetId` is reserved, not written

The column and the `FileAsset` relation ship with `onDelete: SetNull`, and nothing in this slice sets it.

**Why:** slice 2 adds the upload and the detail control; the column now keeps that slice from a second migration on the same table. `SetNull` means deleting the asset never deletes the capture.

### 7. The page, panel, columns, and form copy the `/my/places` trio

`app/(public)/my/saved/page.tsx` follows the owner page shape: `initServerI18next`, `dynamic = "force-dynamic"`, `buildPageMetadata`, `await requireAuth()`, one owner-scoped read, `PageLayout contentWidth="wide"`, title from `workspace.pages.mySaved`. `components/admin-pages/saved-items-panel.tsx` owns the capture/edit dialog plus `useDeleteRowConfirm` + `ConfirmDialog`; `saved-item-columns.tsx` defines the table; `saved-item-form-dialog.tsx` holds the create/edit form.

The table shows title (with the URL as a secondary line or a link action), note, and capture date, ordered `createdAt desc`, paginated client-side at 10 rows like the places panel. The empty state names the action instead of saying "No results".

**Why:** the repository already has this shape for owner-private tables; a second shape for the same page class would be noise.

### 8. The data layer mirrors `app/_data/favorite-places.ts`

`app/_data/saved-items.ts` exposes `getOwnerSavedItems`, `createSavedItem`, `updateSavedItem`, `deleteSavedItem`. The owner comes from `requireActionUser()`; every mutation reads its row with `where: { id, userId }`; results are `{ ok: true, item } | { ok: false, code, message }` with `VALIDATION | NOT_FOUND | DUPLICATE | UNAUTHORIZED`; messages are English; `revalidatePath("/my/saved")` after every mutation.

**Why:** one convention for owner-scoped private data, already proven by gear and places.

### 9. URL validation doubles as the rendering boundary

The server accepts only an absolute `http`/`https` URL, and the list renders the anchor with `target="_blank"` and `rel="noopener noreferrer"`, showing a truncated label with the full URL in `title`.

**Why:** a `javascript:` or `data:` value stored from a hand-crafted request would otherwise be renderable; refusing the scheme at write time and again at render time keeps a stored row safe even if it predates the rule. There is no fetch, so no SSRF surface.

### 10. No trust gate and no admin surface

Capture uses `requireActionUser`, not `requireTrustGatedAction`, and no `/admin` page reads `savedItem`.

**Why:** the gate throttles actions that reach other users. A saved item reaches nobody; it is one private row, like a gear item or a saved place. An admin listing would also give one user's private links to another user without a product reason.

### 11. New strings in `navigation` and `workspace`

`navigation.mySaved` (menu entry, after **My places**), `workspace.pages.mySaved` (page title), and the panel/form/dialog strings under `workspace.saved.*`, in both `en` and `ru`. The lucide icon is `Bookmark`.

**Why:** the menu and owner page titles are covered by `workspace-localization`; new UI ships translated rather than hardcoded.

## Risks / Trade-offs

- **[Normalization is a judgment call at the edges]** → IDN hosts, default ports, percent-encoding, and query order can still surprise. Mitigation: the WHATWG `URL` parser does the host and port normalization, the rules are pinned in one pure module, and two links that differ only in path case stay distinct on purpose.
- **[A duplicate message can feel like a failure]** → the copy says the item is already saved and names it; the dialog stays open with the URL intact so the owner can edit the existing row instead of retyping.
- **[A capture is text-only in this slice]** → the list reads as a link list, which is what the research calls the v1 cut line; the image and the provider thumbnail arrive in slice 2/3 without a schema change.
- **[A stored URL can go stale or start pointing at different content]** → out of scope; the owner edits or deletes the row. Nothing is fetched or cached, so there is no metadata to refresh.
- **[The list grows long]** → newest-first order plus table pagination; search is deliberately absent and belongs to a later slice with a trigram index.
- **[The key is persisted, so a rule fix does not repair old rows]** → deliberate: silent merges are worse than a visible duplicate, and the owner's own edit recomputes the key.

## Migration Plan

1. Prisma schema change: the `SavedItemType` enum, the `SavedItem` model, and the `User.savedItems` / `FileAsset.savedItems` back-relations.
2. One additive migration generated with `npx prisma migrate diff ... --script` and applied with `prisma migrate deploy`; `prisma migrate dev` must not be used and the database must not be reset. No existing table is altered and no row is backfilled — every owner starts with an empty list.
3. Rollback is dropping the table and the enum; nothing else references a saved item.

## Open Questions

None. The type label's exact future wording and the image control's placement belong to slices 2 and 3.
