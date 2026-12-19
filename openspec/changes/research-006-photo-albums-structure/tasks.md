# Tasks

This is the read checklist for a `research-XXX` change: every task below is read-only inspection that feeds `output.md`. No task writes code, schema, or specs. The write-up's required sections are fixed before the read begins (see `design.md`, "Output structure fixed before the read begins"): 1) Executive summary, 2) Current-state inventory, 3) Six question groups, 4) Recommended design, 5) Ordered implementation slices, 6) Open items. Evidence standard: every claim about current behavior cites a file and the function, model, or component that proves it.

## 1. Current-State Inventory

- [x] 1.1 Read the photo/file models in `prisma/schema.prisma` (`FileAsset` with `FileAssetPurpose` / `FileAssetVisibility` / `FileAssetStatus`, `Photo` with `PhotoStatus`, `PhotoImage` with its `fileAssetId @unique`, `HikesToPhotos` with `position`, legacy `PostImage`, `SavedItem.imageFileAssetId`) and record each model's fields, constraints, and relations — verified by an inventory entry citing the file and model for every claim.
- [x] 1.2 Read `app/api/uploadthing/core.ts` and the upload helpers it uses, and record which routes write `FileAsset` rows, which purposes/visibilities they set, and where the per-user quota is enforced — verified by inventory citations naming the route and function.
- [x] 1.3 Read the photo/file read paths: `app/_data` photo and file helpers, the trip photo surfaces (list, detail, lightbox, upload dialog), `/admin/photos`, and every `PostImage` usage in post surfaces; record how thumbnails are produced today (on-demand route or stored derivative) — verified by inventory citations naming file and component/function.

## 2. Question Groups (each ends in a matrix where every option has a verdict)

- [x] 2.1 **Derivatives and the `FileAsset` boundary** — compare renditions owned by the media layer versus a fixed preview rule, and the `FileAssetPurpose` a standalone image uses (`PREVIEW_IMAGE` reuse versus a new purpose); verify by the group's `output.md` section giving each option `recommend` / `skip` / `needs more research` with a stated price.
- [x] 2.2 **Attachment model** — compare typed join tables per parent (the `HikesToPhotos` style) versus a polymorphic `(entityType, entityId)` row, including what `PhotoImage.fileAssetId @unique` blocks and what each option costs in schema, referential integrity, and queries; verify by the group's section with verdicts and prices.
- [x] 2.3 **Ordering** — confirm whether `sortOrder` on the attachment row (as `PhotoImage.sortOrder` and `HikesToPhotos.position` already do) satisfies album and cross-parent ordering, and what a library-level default order needs; verify by the group's section with a verdict.
- [x] 2.4 **Publication of assets** — compare raise-visibility-on-publish, block-until-raised, and render-differently for a `PRIVATE` asset under a published parent, using the observed upload-route visibility writes from task 1.2; verify by the group's section with verdicts and the recommended transition rule.
- [x] 2.5 **Detach and orphans** — compare reference-count rules over `FileAssetStatus` (`DETACHED`, `PENDING_DELETE`) for detach-from-last-parent, never-attached uploads, and a per-user quota (precedent: `outdoor-trip-photo-contribution-quota-tiers`); verify by the group's section with verdicts and the lifecycle rule it commits later slices to.
- [x] 2.6 **Two photo universes** — compare album-attached-to-trip rendering as an album versus creating `Photo` rows, and library coexistence with `Photo` versus eventual replacement, grounded in the observed trip photo read paths from task 1.3; verify by the group's section with verdicts, prices, and an explicit owner-decision callout in the executive summary.
- [x] 2.7 **Single-image `Photo`** (owner-added 2026-12-19) — decide whether the up-to-three-image `PhotoImage` bundle is dropped in favor of one image per `Photo` row with albums as the grouping mechanism, settling the never-decided `outdoor-photo-multi-image-vs-single-row-model` backlog candidate, and how existing multi-image rows are migrated on prod; verify by the group's `output.md` section giving each option a verdict and the migration rule later slices commit to.

## 3. Write-Up

- [x] 3.1 Write `output.md` with the six required sections in the fixed order from `design.md`; verify by re-reading it: every claim about current behavior cites a file and function/model/component, and every comparison option carries a verdict — an option without a verdict counts as not investigated.
- [x] 3.2 Draft the ordered implementation slices in `output.md` section 5 — each slice with its owning pool (`feature-XXX` for user-visible work, `refactor-XXX` for internal restructuring) and draft backlog-row text the archive bookkeeping can file; verify by each slice tracing back to the group section that decided it.
- [x] 3.3 Run `npx openspec validate research-006-photo-albums-structure --strict` and fix everything it reports; verify by a clean strict validation.

## Workflow follow-up

- Report unchecked tasks and wait for the owner's go-ahead before archiving.
- Archive with `npx openspec archive research-006-photo-albums-structure --skip-specs`, then do the pool bookkeeping: the result row lands in `openspec/research-history.md`, and the follow-up candidates from `output.md` section 5 are filed into `openspec/backlog.md` / `openspec/refactor-backlog.md` (the photo-library group ordered 2026-12-18 consumes them).
