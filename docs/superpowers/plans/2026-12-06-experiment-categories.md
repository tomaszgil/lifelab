# Experiment Categories Implementation Plan

**Goal** — Create and assign reusable colored categories, display them on experiments and Today reminders, and filter experiments by category.

**Architecture** — Store category definitions alongside experiments, which retain an optional category ID. Resolve the current category in the UI for all rows, including logged reminders. Reuse a single category form for inline creation and Settings edits.

**Tech stack** — JavaScript, HTML, CSS, Capacitor Preferences, Node test runner, esbuild.

**Spec** — `docs/superpowers/specs/2026-12-06-experiment-categories-design.md`.

## Storage and backups

- [x] Add storage regression tests covering stable assignments across recoloring, case-insensitive duplicate names, invalid colors and references, and legacy backup restore.
- [x] Define eight named swatches in `www/categories.js`. Add serialized `request('categories', 'POST', {id?, name, color})` in `www/storage.js`, returning the saved category. Preserve optional `categoryId` on experiments, validate references on saves and imports, and include categories in the exported backup in `www/app.js`.
- [x] Run `npm test`.

## Experiment editor and lists

- [x] Use a category select in `www/index.html` with an inline creation entry. Open a shared category dialog for creation or editing, preserving the draft on cancel and selecting the saved category on creation. Render Settings name and color controls through the same dialog.
- [x] Add a single-category filter alongside status. Show a dot in place of the experiment flask for categorized rows, display the category name in the row, and add a dot beside reminder titles while retaining status icons. Resolve colors against the current experiment by ID. Style controls and dots in `www/style.css`.
- [x] Build `www/bundle.js` with `npm run build`. Exercise creation, cancellation, autosave, combining filters, reminders before and after logging, recoloring, and backups in the app. Run `npm test` and check the diff.
