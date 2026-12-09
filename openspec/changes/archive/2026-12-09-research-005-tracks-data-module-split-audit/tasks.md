# Tasks

## 1. File anatomy

- [x] 1.1 Record the file's sections with line ranges: imports, constants and selects, types, projections, reads, create/update/delete, recording metadata, manual reclassification, drafts, quick workouts, route attachment, primary-file changes, extra files, parsing and reparse, point cleanup, shared helpers.
- [x] 1.2 Record the non-exported helpers each section depends on and any helper shared across two or more sections.

## 2. Export inventory

- [x] 2.1 List every export with its kind (async action, async read, type), line range, and section.
- [x] 2.2 Flag exports that are not `async` and exports that exist only for another module's type.
- [x] 2.3 Confirm the export count in the output matches the file.

## 3. Caller matrix

- [x] 3.1 Search every import of `@/app/_data/tracks` under `app/`, `components/`, and `lib/`.
- [x] 3.2 Classify each importer as a client component (`"use client"`), server page/component, server action module, or library.
- [x] 3.3 Record which exports each importer uses and whether the call happens in render, an event handler, or another action.
- [x] 3.4 Identify exports with no caller.

## 4. `"use server"` boundary

- [x] 4.1 For every read, record whether any client component imports it.
- [x] 4.2 Name the exact files that block a read from leaving the action module.

## 5. Options and slices

- [x] 5.1 Compare a vertical domain split, a commands/queries split, a pure-helper extraction, and no split against import churn, action identity, circular dependencies, revalidation, and review size.
- [x] 5.2 Fill the comparison matrix with a verdict per option, including what must not be split.
- [x] 5.3 Propose the ordered refactor slices with dependencies and a validation per slice.

## 6. Output

- [x] 6.1 Write `output.md` with every section required by `design.md`, each claim citing the file and line range.
- [x] 6.2 File the recommended `refactor-XXX` candidates in `openspec/refactor-backlog.md`.
- [x] 6.3 Run `npx openspec validate research-005-tracks-data-module-split-audit --strict`.
