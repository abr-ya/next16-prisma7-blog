# Tasks

## 1. Schema and migration

- [x] 1.1 Add `typeMeta Json?` to `SavedItem` in `prisma/schema.prisma`.
- [x] 1.2 Run `npx prisma validate` and `npx prisma generate`.
- [x] 1.3 Create the additive migration (`ALTER TABLE "SavedItem" ADD COLUMN "typeMeta" JSONB`). If the direct Neon endpoint is unavailable, apply it through the pooler (`prisma db execute` plus `migrate resolve --applied`) and confirm an empty `migrate diff`.
- [x] 1.4 Do not edit generated Prisma files or an existing migration.

## 2. Parser

- [x] 2.1 Add the `live` segment to `getYouTubeVideoId` next to `shorts` and `embed`.
- [x] 2.2 Confirm `youtu.be`, `/watch`, `/shorts`, and `/embed` still resolve, and that `/live/<id>` and `/watch?v=<id>` produce the same `youtube:<id>` key.

## 3. Data layer

- [x] 3.1 Add `type?: SavedItemType` and `typeMeta?: unknown` to `SavedItemValues`.
- [x] 3.2 On create, default an omitted type to the URL-derived suggestion; on update, keep the stored type when the field is omitted.
- [x] 3.3 Validate the type against the enum and `typeMeta` against the strict per-type schema (`GENERIC` → `null`; `VIDEO` → `{ channel: string | null }`, channel ≤120, unknown keys rejected).
- [x] 3.4 Reset `typeMeta` when the type changes to one the payload does not belong to; store `null` for `GENERIC`.
- [x] 3.5 Keep `normalizedKey` URL-derived and independent of the type.

## 4. Interface

- [x] 4.1 Add the **Type** select to the saved-item form with the URL-derived suggestion and the owner override; on edit the stored type is the initial value.
- [x] 4.2 Add the **Channel** input shown only for `VIDEO`, and clear it when the type becomes `GENERIC`.
- [x] 4.3 Send `type` and `typeMeta` with create and update, and reset the local choice when the dialog closes.
- [x] 4.4 Add the new labels to `app/i18n/locales/{en,ru}/workspace.json`.

## 5. Verification

- [x] 5.1 Run `npm run tsc`.
- [x] 5.2 Run `npm run lint` and targeted `npx eslint` for the dialog, the data layer, and the parser.
- [x] 5.3 Run `npx openspec validate feature-165-saved-items-video-type --strict`.
- [x] 5.4 Run a production build, or ask the owner to run it locally.
- 5.5 Browser check (deferred to the manual QA candidate filed below): YouTube preselects `VIDEO`; switching to `GENERIC` persists; a generic capture can switch to `VIDEO` with a channel; a URL edit keeps the stored type; `/live/<id>` is `VIDEO` and duplicates its `watch` form; a type change clears the old metadata.
- [x] 5.6 File any deferred browser checks as a manual QA candidate in `openspec/backlog.md`.
