# Tasks

## 1. Key and write path

- [ ] 1.1 Add `lib/track-source-alias-key.ts` with the trim/lowercase/whitespace-collapse normalizer.
- [ ] 1.2 Add `createTrackSourceAlias` (kind, raw value, label; limits 120/60; upsert by `(userId, kind, rawKey)`), `updateTrackSourceAlias` (label only, owner-scoped), and `deleteTrackSourceAlias` (owner-scoped) to `app/_data/track-source-aliases.ts`, with typed results.
- [ ] 1.3 Keep the owner in every `where` and never accept an owner id from the client.

## 2. Management page

- [ ] 2.1 Turn `/my/source-aliases` into an editable page: explanation, **Add source name**, rows grouped into Apps and Devices, empty state.
- [ ] 2.2 Add the create/edit dialog (kind, raw value read-only on edit, label ≤60) and the delete confirmation reusing the shared hook.
- [ ] 2.3 Show the raw value next to the label so the owner can see what the alias replaces.

## 3. Read-time resolution

- [ ] 3.1 In `getPublicTrackBySlug`, load the owner's alias lookup only when `viewerId` equals `track.userId`.
- [ ] 3.2 Resolve the source badge label (device first, then app) and the primary and secondary legend labels through the lookup, falling back to the raw value.
- [ ] 3.3 Keep another viewer, an anonymous visitor, and an administrator on the raw value; do not load aliases for them.
- [ ] 3.4 Keep the `App:` / `Device:` badge prefix and put the raw value in the badge `title`.

## 4. Inline rename

- [ ] 4.1 Add a client badge component that renders the resolved label, shows **Rename source** only for the owner, and opens a dialog prefilled with the raw value (read-only) and the current label.
- [ ] 4.2 Save through the upsert action and refresh the route; show no action on a manual or route track with no source.
- [ ] 4.3 Pass only display data and the track slug across the client boundary; the action resolves the owner.

## 5. Localization

- [ ] 5.1 Add the page, dialog, and action labels to `app/i18n/locales/{en,ru}/workspace.json`, and replace the read-only page copy.

## 6. Verification

- [ ] 6.1 Run `npm run tsc`.
- [ ] 6.2 Run `npm run lint` and targeted `npx eslint` for the changed files.
- [ ] 6.3 Run `npx openspec validate feature-166-track-source-aliases-management --strict`.
- [ ] 6.4 Run a production build, or ask the owner to run it locally.
- [ ] 6.5 Browser check: create, edit, and delete an alias; a case/space variant updates the same row; the owner sees the label in the badge and both legend lines; incognito and another user see the raw value; the inline rename saves and refreshes; a manual or route track shows no action.
- [ ] 6.6 File any deferred browser checks as a manual QA candidate in `openspec/backlog.md`.
