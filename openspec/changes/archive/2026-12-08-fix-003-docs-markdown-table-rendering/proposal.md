# Proposal

## Why

Markdown tables in the Docs section are broken for readers. A doc whose table rows are separated by blank lines is not recognized as a GFM table (GFM requires contiguous lines), so the whole table renders as raw pipe-separated text; and even a correctly authored table renders unstyled, because the markdown renderer defines no table components at all and the `prose` utility classes on the article wrapper are inert (`@tailwindcss/typography` is not a dependency). A finance table in `/docs/[slug]` currently reaches the reader as broken text.

## What Changes

- Public doc pages (`/docs/[slug]`) and the admin doc preview render GFM tables as real tables: a distinguished header row, visible cell borders, readable cell padding, and a keyboard-focusable, horizontally scrollable wrapper that keeps a wide table inside the article column on narrow viewports instead of overflowing it.
- Markdown whose table rows are separated by blank lines is normalized before parsing, so such a table renders as a table without rewriting or backfilling the stored content.
- The inert `prose` utility classes are dropped from the article wrapper: the renderer styles each markdown element itself, so table presentation is delivered with the project's own Tailwind classes and no new CSS dependency.
- The admin doc preview uses the same rendering rules as the public page, so an author sees in the preview what a reader gets.

## Non-goals

- Rewriting, migrating, or backfilling stored markdown content. Existing documents keep their text; the blank-line fix happens at render time.
- Adding `@tailwindcss/typography` or any other dependency.
- Changing how links open (`target="_blank"` for every link stays as it is).
- Extending the admin doc form (a plain markdown textarea today) with a table-aware editor, or adding table support to the Tiptap-based blog post editor.
- Touching markdown rendering outside the Docs section; `MdRenderer` is used only by the public doc page and the admin doc preview.

## Capabilities

### New Capabilities

- `md-doc-markdown-rendering`: how markdown doc content is parsed and presented on the public doc page and in the admin doc preview — GFM table rendering, table presentation and overflow behavior, and tolerance for table rows separated by blank lines.

### Modified Capabilities

- None.

## Impact

- Code:
  - `components/docs/md-components-config.tsx` — add `table`/`thead`/`tbody`/`tr`/`th`/`td` component overrides with borders, padding, header emphasis, and a scroll wrapper.
  - `components/docs/md-renderer.tsx` — normalize the content before handing it to `react-markdown`.
  - `components/docs/post-article.tsx` — drop the inert `prose` classes from the article wrapper.
  - `lib/markdown-table-normalization.ts` (new) — the table-row normalizer, kept out of the component so it can be reasoned about and exercised on its own.
- Surfaces: public `/docs/[slug]`; admin `/admin/md-docs` create/edit preview.
- Data: none. The `MdDoc.content` column is read as-is; no Prisma schema change and no migration.
- Dependencies: none added. `react-markdown` and `remark-gfm` are already used; `@tailwindcss/typography` is deliberately not introduced.
