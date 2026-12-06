# Experiment categories

## Intent

Make experiments and their reminders recognizable by color and let users narrow the Experiments list to a category they define.

## Approaches

- **Create in the picker.** Users can create and assign a category while editing an experiment. This adds a name and color step inside the editor and keeps the experiment draft in place. This is the chosen approach.
- **Create in Settings.** The experiment picker only needs to list existing categories. Users have to visit Settings before they can assign a category they just thought of.

## Behavior

- Each experiment has one optional category. The editor offers **No category**, existing categories, and **+ New category**. To create one, enter a name and pick a color from a predefined palette. Confirming saves the reusable category and selects it in the current draft. Canceling returns to the picker with the previous selection.
- In Experiments, a colored category dot replaces the leading flask icon on categorized rows. The category name appears in the row metadata, and uncategorized rows use the flask. A category filter defaults to **All categories** and can narrow the list to a single category. It combines with the existing **All**, **Active**, and **Paused** status filter.
- In Today, scheduled, completed, and skipped reminders display a small category dot beside the title when their experiment has a category. The status icon stays in the leading position. The dot uses the experiment’s current category and exposes the category name to assistive technology. Reminders without a matching categorized experiment have the existing status display.
- **Settings → Categories** lets users rename and recolor categories. Experiments refer to categories by ID, so both changes appear on every linked experiment.
- Backups include category definitions and assignments. Experiments and backups created before categories were added open with their experiments uncategorized.

## Proposed first-version defaults

Use eight named swatches that are easy to distinguish on LifeLab’s dark background. Check category names for duplicates after trimming spaces and ignoring case. Leave category deletion, grouping by category, and filtering Today by category for a later version. Category assignment affects how reminders are displayed. Scheduling and notification delivery use the experiment’s reminder settings.
