# Design

## Data Model

One additive column, no backfill:

```prisma
model SavedItem {
  type     SavedItemType @default(GENERIC)
  typeMeta Json?
}
```

```sql
ALTER TABLE "SavedItem" ADD COLUMN "typeMeta" JSONB;
```

`typeMeta` is `null` for `GENERIC` and either `null` or `{ "channel": string | null }` for `VIDEO`. Rows created before this slice keep `typeMeta = null`, which is valid for both types.

The migration is applied through the project's flow; if the direct Neon endpoint is unavailable, use the pooler path (`prisma db execute` plus `migrate resolve --applied`) and confirm an empty `migrate diff`, as the previous migrations did.

## Type Semantics

The type is a **hint with an owner decision on top**, not a second identity:

- **Capture:** the URL suggests `VIDEO` for a supported YouTube link and `GENERIC` otherwise. The form preselects that suggestion; the owner may change it before saving. The submitted value is stored.
- **Edit:** the stored type wins. Changing the URL does not silently rewrite it, because the owner already made that decision and a type is not a fact about the URL.
- **API shape:** `SavedItemValues.type?: SavedItemType`. On create, an omitted type falls back to the derived suggestion. On update, an omitted type keeps the stored one; a provided value is validated against the enum.
- **Identity is unchanged:** `normalizedKey` is still derived from the URL only, so overriding the type never changes which link is a duplicate.

The two scenarios the rule must not break: a YouTube link captured without touching the select is `VIDEO`; a YouTube link explicitly switched to `GENERIC` stays `GENERIC` after save and after a URL edit that does not touch the type.

## Type Metadata

A strict, discriminated shape, validated on every write:

- `GENERIC` — no metadata; the stored value is `null`.
- `VIDEO` — `{ channel: string | null }`; `channel` is trimmed, capped at 120 characters, and stored as `null` when empty. Unknown keys are rejected.

The form always sends `type` and `typeMeta` together on edit. The server applies the rule:

1. validate the type;
2. parse `typeMeta` against that type's schema;
3. if the type changed and the payload does not belong to the new type, store `null` instead of stale keys;
4. store the parsed object, or `Prisma.DbNull` for `null`.

`typeMeta` is never read by the list; it is a detail-form payload until a future slice needs an indexed video field.

## Parser

`getYouTubeVideoId` currently accepts `youtu.be`, `/watch`, `/shorts/<id>`, and `/embed/<id>` ([`lib/video-providers/youtube.ts:25-49`](../../../lib/video-providers/youtube.ts)). Add `live` to the path-segment branch:

```ts
if (["shorts", "embed", "live"].includes(pathParts[0])) {
  return normalizeVideoId(pathParts[1]);
}
```

Consequences, all desired: `/live/<id>` becomes `type = VIDEO`, its key becomes `youtube:<id>`, and it dedupes with `https://www.youtube.com/watch?v=<id>` and `https://youtu.be/<id>`.

## Interface

The form dialog gains:

- a **Type** select with `GENERIC` and `VIDEO`;
- the suggestion follows the URL while the owner has not touched the select;
- on edit, the stored type is the initial value and the stored value wins over the suggestion;
- a **Channel** text input that appears only when `VIDEO` is selected.

State shape, chosen to avoid a state write inside an effect:

- `const urlValue = form.watch("url")`;
- `const suggestedType = getSavedItemKey(urlValue)?.type ?? item?.type ?? "GENERIC"`;
- `const [typeChoice, setTypeChoice] = useState<SavedItemType | null>(null)`;
- `const type = typeChoice ?? (item ? item.type : suggestedType)`;
- selecting a type sets `typeChoice`; closing the dialog resets it to `null`.

This keeps create behaviour "follow the URL until the owner decides" and edit behaviour "the owner's stored choice stands", without an effect that copies props into state.

The channel input is a plain text field stored in local state and included in the form payload; it is hidden and cleared when the type is `GENERIC`.

## Risks

- **Override versus URL truth.** A `VIDEO` item may hold a non-YouTube URL and a `GENERIC` item a YouTube one. That is the point of a hint, and the link still opens; the UI shows the stored type, not a guess.
- **JSON drift.** `typeMeta` has no database constraint. The strict Zod schema on every write and the reset on a type change are the only guards; a read must tolerate a legacy `null`.
- **Enum permanence.** `SavedItemType` values cannot be removed once applied; `GENERIC` and `VIDEO` are safe names.
- **Migration on Neon.** Additive column only; no backfill and no rewrite. Apply with the pooler workaround if needed and confirm an empty `migrate diff`.
- **Form state.** The suggestion must not turn into a state write in an effect; the derived-value shape above keeps the lint rule satisfied and the behaviour predictable.

## Verification

`npm run tsc`, `npm run lint`, targeted `npx eslint` for the dialog and the data layer, `npx prisma validate`, `npx prisma generate`, `npx openspec validate --changes --strict`, and a production build (the owner runs it locally). Browser checks: a YouTube capture preselects `VIDEO`; switching it to `GENERIC` persists; a generic capture preselects `GENERIC` and can be switched to `VIDEO` with a channel; editing the URL does not change a stored type; a `/live/<id>` link is stored as `VIDEO` and is reported as a duplicate of its `watch` form; changing the type clears the previous type's metadata.
