# Design

## Context

This is a `research-XXX` change: it reads the repository and writes `output.md`; it changes no code, no schema, no spec. See `proposal.md` for motivation and the six question groups. The preconditions (hike photo association and ordering, feature-055/057/126) and the research-004 media deferral are already merged, so the investigation can start against the live schema (`prisma/schema.prisma`: `FileAsset`, `FileAssetPurpose`/`FileAssetVisibility`/`FileAssetStatus`, `Photo`, `PhotoImage` with `fileAssetId @unique`, `HikesToPhotos` with `position`, legacy `PostImage`, `SavedItem.imageFileAssetId`).

## Goals / Non-Goals

**Goals:**

- Settle the six question groups from the proposal with a verdict for **every** option examined — `recommend`, `skip`, or `needs more research`. An option without a verdict counts as not investigated.
- Produce one recommended design for the universal photo library (entities, album membership, attachment rule, visibility transitions, lifecycle) that later `feature-XXX` slices can implement without re-opening the structural questions.
- Price each option honestly (schema/migration cost, query cost, migration risk) so the owner can accept or reject the recommendation on evidence.

**Non-Goals:**

- No code change, no schema change, no migration, no spec delta.
- No design of likes, comments, or polymorphic tagging on albums (the mini-CMS guardrail from the backlog row).
- No re-opening of the saved item's single-image design (settled by research-004, shipped in feature-164).
- No UX/copy design for the "My photos" page or the public gallery — later slices own that; this investigation only fixes the data-model substrate they stand on.

## Decisions

**Investigation method — read checklist, not implementation plan.** `tasks.md` is the ordered read checklist; each task names the files/models/functions to inspect and the question group it feeds. All reading is read-only. Evidence standard: every claim about current behavior cites a file and the function, model, or component that proves it (for example, `PhotoImage.fileAssetId @unique` in `prisma/schema.prisma`; the upload route that writes `FileAsset` rows in `app/api/uploadthing/core.ts`). Assumptions and proposals are labeled as such, never mixed with observed behavior.

**Findings rubric.** Each question group ends in a comparison matrix; every option gets exactly one verdict:

- `recommend` — adopt in the recommended design, with the price stated.
- `skip` — do not adopt, with the reason recorded.
- `needs more research` — cannot be settled from the current read; state precisely what evidence is missing and whether it blocks the recommended design.

**Output structure fixed before the read begins.** `output.md` must contain, in order:

1. **Executive summary** — the recommended design in a short paragraph plus the single biggest trade-off.
2. **Current-state inventory** — the photo/file universe as observed: `FileAsset` and its enums, `Photo`/`PhotoImage`/`HikesToPhotos`, legacy `PostImage`, `SavedItem.imageFileAssetId`, the upload routes that create assets, the trip photo surfaces, `/admin/photos`, and any on-demand thumbnail path; every entry cited.
3. **Six question groups** — one section per group from the proposal: comparison matrix (options × verdicts × price), the recommendation, and what it commits later slices to.
4. **Recommended design** — the entities, the album membership and ordering rule, the attachment rule for any parent, the visibility/publication transition rule, and the detach/orphan/quota rule, each traced back to the group sections that decided it.
5. **Ordered implementation slices** — the follow-up candidates this design hands on (library foundation, attachment to trips, "My photos" page, public gallery, refactor cleanups), each with the pool that owns it (`feature-XXX` / `refactor-XXX`) and a draft backlog-row text; filing the rows into the pool backlogs happens at archive bookkeeping, not during the read.
6. **Open items** — anything left at `needs more research`, with the exact missing evidence.

**Scope boundary for the read.** In: `prisma/schema.prisma`, `app/_data` photo/file/trip helpers, trip photo pages and the photo lightbox, `/admin/photos`, `app/api/uploadthing/core.ts`, the saved item image path, `PostImage` usage in post surfaces. Out: everything unrelated to photos/files (videos, comments internals, auth), and any speculative redesign the six questions do not require.

## Risks / Trade-offs

- [The "two photo universes" group cannot be settled without an owner product decision (album-on-trip rendering, library vs `Photo` coexistence)] → Present both options with prices and a provisional recommendation; mark it `needs more research` only if the read genuinely cannot price it, and surface the decision to the owner in the executive summary instead of guessing silently.
- [The read discovers facts that invalidate the backlog row's framing] → Record the discrepancy explicitly in the inventory section; do not silently reframe the question groups.
- [Scope creep into implementation] → `tasks.md` contains no coding tasks; if a question turns out to need a throwaway script to answer (for example counting assets), prefer a read-only `psql`/query check over writing repository code, and record the query in `output.md` instead of committing a script.
- [Stale evidence if the schema moves before implementation slices start] → Every citation names the file and the model/function, so a later slice can re-verify cheaply; the executive summary states the read date.
