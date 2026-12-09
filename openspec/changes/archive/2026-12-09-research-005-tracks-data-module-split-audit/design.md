# Research Design

## Method

1. **Measure and section the file.** Read `app/_data/tracks.ts` top to bottom and record every section: imports, constants and selects, types, projections/view models, reads, create/update/delete, recording metadata, manual reclassification, drafts, quick workouts, route attachment, primary-file changes, extra files, parsing and reparse, point cleanup, and shared helpers. For each exported symbol record its line range and the section it belongs to.
2. **Inventory the exports.** List every export with its kind (async action, async read, type) and its dependencies on non-exported helpers. Flag any export that is not `async` (a `"use server"` violation or a type) and any helper that is shared across sections.
3. **Map the callers.** Search every import of `@/app/_data/tracks` under `app/`, `components/`, and `lib/`, and classify each importing file as a client component (`"use client"`), a server component/page, a server action module, or a library helper. Record which exports it imports and whether it calls them from an event handler or from a render.
4. **Test the `"use server"` boundary.** For every read currently exported from the action module, decide whether the caller is server-only. A read called only from server components can move to a plain server-only module; a read called from a client component cannot. Record the exact files that block a move.
5. **Compare split options.** Evaluate a vertical domain split, a commands/queries split, a pure-helper extraction, and no split on: import churn, action identity (client `import` paths and serialization), circular-dependency risk, revalidation behavior, review size, and how each option handles the shared projections.
6. **Propose the slice plan.** Order the slices so each lands independently and leaves the app working: pure extractions first, then the low-risk read moves, then the action groups, then the optional directory rename. Name the dependency and the validation for each slice, and name the sections that must stay together.
7. **Write the output.**

## Evidence Standard

- Every claim about the file cites an export name and its line range; every claim about a caller cites the file and whether it is a client component.
- The export inventory is exhaustive: a count of exports in the output must match the file.
- Every split option gets a verdict.
- The recommendation names what must **not** be split and why.
- The slice plan names, for each slice, the files it touches and the check that proves it is behavior-preserving (`npm run tsc`, targeted imports, `openspec validate`).

## Rubric

- **Recommend** — the slice is behavior-preserving, its import churn is bounded, and it does not change the action surface.
- **Skip** — the move would change a client/server boundary, a revalidation, or the action identity without a clear win.
- **Needs more research** — the caller inventory is insufficient; name the missing search.

## Required Output Structure

`output.md` must contain, in this order:

1. Executive summary.
2. File anatomy: sections, line ranges, and shared helpers.
3. Export inventory: every export, kind, section, and dependencies.
4. Caller matrix: importer, client/server, exports used, invocation context.
5. The `"use server"` boundary: which reads can leave and which cannot.
6. Split options considered.
7. Comparison matrix with a verdict per option.
8. Recommended target shape.
9. Ordered refactor slices with dependencies and validation.
10. What must not be split.
11. Risks and open questions.
12. Evidence.
