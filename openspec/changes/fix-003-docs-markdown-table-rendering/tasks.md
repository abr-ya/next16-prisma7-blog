# Tasks

## 1. Table presentation

- [ ] 1.1 Add `table`, `thead`, `tbody`, `tr`, `th`, and `td` overrides to `components/docs/md-components-config.tsx` with visible cell borders (`border border-border`), cell padding (`px-3 py-2`), a muted header background and `font-semibold` header text; in `th`/`td` destructure `node` out and forward only `style`, `className`, and `children`; confirm with `npm run tsc` that the new component signatures type-check.
- [ ] 1.2 Render the table inside an `overflow-x-auto` wrapper from the `table` override, and give that wrapper `tabIndex={0}`, `role="region"`, and an `aria-label`; confirm statically that all three attributes are present, since the `table` override is the only wrapper hook `react-markdown` offers.
- [ ] 1.3 Keep the `style` prop on `th`/`td` so the alignment `remark-gfm` emits survives; column alignment and the overall table appearance are part of the owner's browser check in task 3.3.

## 2. Table row normalization

- [ ] 2.1 Implement `normalizeMarkdownTables` in `lib/markdown-table-normalization.ts` following the rules in `design.md` (fenced-code opacity, pipe line with at most three leading spaces, trimmed delimiter cells, table region, new-table lookahead, end-of-input close, CRLF-preserving split); verify with a temporary script that is deleted before commit: a header/delimiter/rows block split by blank lines is regrouped into one contiguous block, a paragraph containing pipes is returned unchanged, a CRLF document keeps its line endings, and a fenced block that looks like a table is byte-identical. The permanent `verify-XXX` script is the follow-up filed at archive time.
- [ ] 2.2 Cover the adjacent-tables case in the same helper; verify with the temporary script that two complete GFM tables divided by a blank line stay two separate tables and that a fenced block containing pipe and delimiter-looking lines is not regrouped.
- [ ] 2.3 Call the normalizer from `components/docs/md-renderer.tsx` before the content is parsed; the reported bond-table document is part of the owner's browser check in task 3.3, which covers both `/docs/[slug]` and the admin doc preview.
- [ ] 2.4 Remove the inert `prose prose-neutral dark:prose-invert` classes from `components/docs/post-article.tsx`; confirm statically that no other markdown surface depends on them and that the article keeps its `max-w-3xl` width.

## 3. Validation

- [ ] 3.1 Run `npm run tsc` and verify it reports no type errors.
- [ ] 3.2 Run `npm run lint` and a targeted `npx eslint components/docs lib/markdown-table-normalization.ts --quiet`, and verify both report no errors.
- [ ] 3.3 Ask the owner to run the browser check: `/docs/[slug]` with the reported document — table structure, borders, header emphasis, cell padding, horizontal scroll on a narrow viewport, keyboard focus of the scroll region, dark mode — and the same document in the admin doc preview. File the deferred checks as `fix-003-docs-markdown-table-rendering-manual-qa` in the Manual QA Follow-ups table of `openspec/backlog.md`.
- [ ] 3.4 Ask the user to run `npm run build` locally and verify the build completes without errors.

## Workflow follow-up

- Sync the delta spec into `openspec/specs/md-doc-markdown-rendering/spec.md` with the `openspec-sync-specs` skill, then archive the change with the `openspec-archive-change` skill.
- When archiving, file the surfaced follow-ups: a `verify-XXX` verification script for the markdown table normalizer in the Verification Scripts section of `openspec/backlog.md`, and the `fix-003` result row in the Fix History section of `openspec/feature-history.md`.
- Delete the `fix-003` candidate row from the Fixes section of `openspec/backlog.md` in the same commit as the archive.
