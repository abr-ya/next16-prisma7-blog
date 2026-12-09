# Research Proposal

## Why

`app/_data/tracks.ts` is **3323 lines** (measured 2026-12-02), four times the next data module (`routes.ts`, 793) and roughly ten times a typical one. It is a `"use server"` module, so every export is also a server-action boundary, and it now holds public reads, owner reads, create/update/delete, draft workouts, quick workouts, route attachment, GPX parsing and reparse, extra files, point cleanup, projections, and shared helpers in one file. Every track feature grows it, and a blind split risks changing the action surface or the caching behavior of a read.

The panel splits already in `refactor-backlog.md` are UI work and do not touch this module. No candidate currently covers it.

## Research Question

How should `app/_data/tracks.ts` be split so the track domain stays correct and reviewable, and which slices are safe to take first?

Concretely:

1. **Anatomy.** What sections exist in the file, which exports belong to each, and which non-exported helpers do they share?
2. **Callers.** Which exports are called from client components, which only from server components or other server modules, and which are called by nothing?
3. **The `"use server"` boundary.** Which exports must stay server actions, which can become plain server-only helpers, and what breaks if a read leaves the `"use server"` module?
4. **Split options.** Compare a vertical domain split (`tracks/queries.ts`, `tracks/actions.ts`, `tracks/parse.ts`, …), a commands/queries split, extracting only pure projections and helpers, and leaving the file as is — each against import churn, action identity, circular dependencies, revalidation, and review risk.
5. **Slice plan.** Which refactor slices are safe to land in order, what each one moves, and which sections should deliberately stay together.

## Scope

- `app/_data/tracks.ts` in full, its imports, and every module that imports it.
- The two `"use server"` consequences: exported async functions are actions; type exports are erased.
- The existing data-module conventions (`app/_data/routes.ts`, `gear.ts`, `saved-items.ts`, `track-source-aliases.ts`, `files.ts`) as the precedent for the target shape.
- The call sites under `app/`, `components/`, and `lib/`.

## Non-Goals

- Implementing the split. This change produces a write-up and ordered refactor candidates.
- Changing behavior, queries, or revalidation.
- Auditing the admin/owner panels or other data modules; the existing panel-split candidates stay where they are.
- Deciding a general data-layer architecture for every module; this is the tracks module specifically.
- Renaming public functions or routes.

## Capabilities

None — investigation only. `skip_specs: true` is set in the change.

## Impact

- This change's `output.md`.
- `openspec/refactor-backlog.md`: the ordered split candidates the audit recommends.
