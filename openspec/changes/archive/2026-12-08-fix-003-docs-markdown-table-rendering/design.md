# Design

## Context

Markdown doc content is stored verbatim in `MdDoc.content` and rendered by `MdRenderer` ([components/docs/md-renderer.tsx](components/docs/md-renderer.tsx)), which wraps `react-markdown` with the `remark-gfm` plugin. Two consumers exist: the public doc page (`/docs/[slug]` → `components/docs/post-article.tsx`, a server component) and the admin doc preview (`components/admin-pages/md-doc-form.tsx`, a client component). Both go through the same `MdRenderer`, so a fix applied there covers both surfaces at once.

Current constraints that shape the approach:

- `remark-gfm` only recognizes a table when the header row, the delimiter row, and the body rows are **contiguous** lines. A blank line ends the block, so a table whose rows are separated by blank lines is parsed as a sequence of paragraphs. This was confirmed by parsing the reported content with the project's own `remark-parse` + `remark-gfm`: every line came back as a `paragraph` node and no `table` node was produced.
- `components/docs/md-components-config.tsx` styles headings, paragraphs, lists, code, blockquotes, and links — there is no `table`/`thead`/`tbody`/`tr`/`th`/`td` override, so a valid table falls back to the browser's default table rendering: no cell padding, no deliberate borders, and no overflow container.
- The article wrapper carries `prose prose-neutral dark:prose-invert` ([components/docs/post-article.tsx:12](components/docs/post-article.tsx#L12)), but `@tailwindcss/typography` is not a dependency and `app/globals.css` has no `@plugin` directive for it, so those utility classes are inert.
- `react-markdown` v10 passes the hast element's extra attributes to component overrides, which is how a cell's alignment (`style="text-align:…"`) reaches the DOM.

## Goals / Non-Goals

**Goals:**

- A GFM table reaches the reader as a table: correct row/column structure, a distinguished header row, visible cell borders, real cell padding, and horizontal scrolling that keeps a wide table inside the article column.
- A table whose rows are separated by blank lines is rendered as one table, without rewriting the stored content.
- The public page and the admin preview stay in lockstep, because both consume the same renderer.
- No new dependency, no schema change, no data migration.

**Non-Goals:**

- Validating table structure for the author (mismatched column counts, malformed delimiter rows) — `remark-gfm` already refuses to build a table in those cases and the content then renders as plain text.
- Changing link behavior (`target="_blank"` on every link stays).
- Giving the admin doc form a table-aware editor; it stays a plain markdown textarea.

## Decisions

### Normalize the markdown text before parsing, not in a remark plugin

The normalizer runs on the raw markdown string, before it reaches `react-markdown`.

A remark plugin was considered and rejected: remark plugins receive the already-parsed mdast, and by that point the blank lines have done their damage — the table tokenizer never fired, so there is no table node to repair. Repairing the damage therefore has to happen on the text.

Alternative rejected: normalizing on save (`createMdDoc` / `updateMdDoc` in `app/_data/mdDocs.ts`). It would fix the data once, but it silently rewrites author content, needs a backfill for documents already stored, and would leave existing broken tables broken until each one is re-saved. Render-time normalization fixes old and new documents at once and keeps the stored content exactly as the author wrote it.

### The normalizer only regroups lines; `remark-gfm` still decides what is a table

`normalizeMarkdownTables(content)` in a new `lib/markdown-table-normalization.ts` works on lines and does one thing: inside a table region it drops the blank lines that separate the rows, so the rows become contiguous and `remark-gfm` sees an ordinary table.

The rule set:

1. **Fenced code is opaque.** Lines between an opening fence (` ``` ` or `~~~`, at least three characters) and its closing fence (the same character, at least as long as the opening) are copied verbatim, and no table region can open inside them. A code sample that happens to look like a table therefore stays code.
2. A **pipe line** is a line with at most three leading spaces whose trimmed form starts with `|`. The three-space bound is GFM's own: four or more leading spaces are an indented code block, which the normalizer does not rewrite.
3. A **delimiter row** is a pipe line whose cells (split on `|`, ignoring the empty leading/trailing cells, each trimmed) are all `:`/`-`/`:-` style cells — at least one cell, at least one dash per cell.
4. A **table region** opens at a pipe line that is followed, after any blank lines, by a delimiter row: the pipe line is the header, the delimiter row is the second line of the region.
5. Inside an open region, blank lines are dropped and every following pipe line is appended as a row.
6. The region closes at the end of input, when the next non-blank line is not a pipe line, or when the next non-blank pipe line **starts a new table** — i.e. the line after it is a delimiter row. That lookahead is what keeps two adjacent GFM tables divided by a blank line as two tables instead of merging the second table's header into the first table's body.
7. A pipe line that is not followed by a delimiter row is left untouched, so a paragraph that happens to contain pipes stays a paragraph.

Consequences worth stating: the normalizer never invents a table (a table needs a delimiter row, exactly as in GFM), it never merges two complete tables, and it leaves every non-table line byte-identical. Column-count mismatches are still resolved by `remark-gfm`, which is the desired authority. Line endings are preserved: the content is split on `\r?\n` and rejoined with the separator the document used, so a CRLF document stays CRLF and normalization never turns into a line-ending rewrite.

The function is pure and framework-free so it can be exercised on its own; it lives in `lib/` next to the other shared helpers rather than inside the component, because it is markdown logic, not React logic.

### Style tables with component overrides and the project's own Tailwind classes

`components/docs/md-components-config.tsx` gains `table`, `thead`, `tbody`, `tr`, `th`, `td` overrides:

- `table` returns a wrapper `div` with `overflow-x-auto` around the `table` element, which is what keeps a wide table inside the `max-w-3xl` article column and makes it scrollable instead of overflowing the viewport. `react-markdown` has no "wrapper" hook, so the wrapper has to come from the `table` override itself. The wrapper also carries `tabIndex={0}`, `role="region"`, and an `aria-label`, because a plain overflow container is not focusable and a keyboard reader would otherwise have no way to reach the hidden columns.
- `th` and `td` carry `border border-border px-3 py-2` — `border-border` resolves to the `--color-border` token defined in `app/globals.css`, so the borders follow the light/dark theme; `th` additionally gets `font-semibold` and a muted background so the header row is distinguishable from the body.
- `th`/`td` destructure `node` out and forward only the DOM-usable props — `style` (which carries the cell alignment produced by `remark-gfm`), `className`, and `children`. Spreading the whole props object would pass react-markdown's `node` to a real `<th>`/`<td>` and trigger a React warning about an unknown attribute.

Adding `@tailwindcss/typography` was considered and rejected: it is a new dependency, it would restyle every markdown element the renderer already styles by hand, and the tables are the only element actually missing presentation.

### Drop the inert `prose` classes from the article wrapper

`post-article.tsx` currently asks for `prose prose-neutral dark:prose-invert`, which resolves to nothing in this project. The classes are removed so the file no longer suggests styling that does not exist, and the article keeps its own `max-w-3xl` width. `max-w-none` is dropped with them, since it only existed to override `prose`'s own max width.

### The admin preview inherits the fix for free

`MdRenderer` is the single entry point for both surfaces, so the normalization and the table components apply to the admin preview without a second code path. The spec keeps an explicit scenario for the admin preview so the parity stays observable rather than incidental.

## Risks / Trade-offs

- **The normalizer regroups a paragraph that contains pipes** → it only acts when a delimiter row follows the pipe line, which is the same condition GFM itself uses; a paragraph with pipes and no delimiter row is untouched.
- **A table-shaped code sample is rewritten** → fenced regions are tracked and copied verbatim before any table rule runs, so code that contains `|` and `-` lines stays code; a fixture with such a fence is part of the normalizer check.
- **Two adjacent tables get merged into one** → mitigated by the new-table lookahead in rule 5; verified by rendering a two-table document and a header-plus-delimiter-plus-rows document side by side in the manual browser check.
- **A wide table is still hard to read on a phone even when scrollable** → the horizontal scroll, reachable by pointer and by keyboard through the focusable wrapper, is the accepted outcome; a card-per-row layout for small screens is a larger redesign that is out of scope.
- **Cells inherit the inline-`code` and link styling already used in the document body** → intentional, so a table and the surrounding prose look like one document.
- **The stored content still contains the blank lines** → deliberate; the file on disk keeps the author's text and the reader gets a table. Anyone reading the raw markdown in the admin textarea still sees the blank lines.
- **`react-markdown` v10 does not forward `node` typing to custom components** → the existing `md-components-config.tsx` already suppresses this with a `@ts-expect-error` in `md-renderer.tsx`; the new overrides follow the same pattern of explicitly typed props.

## Migration Plan

No data migration and no schema change. The change ships as a code-only commit touching three files under `components/docs/` plus one new file under `lib/`. Rollback is a revert of that commit; nothing in the database depends on the new behavior.

## Open Questions

None.
