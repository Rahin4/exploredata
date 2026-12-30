# ExploreData — Website Audit and Feature Plan

Date: 2026-12-27
Scope: `app/` (React 19 + TypeScript + Vite + ECharts + DuckDB-Wasm + PapaParse + SheetJS).
Checks run: `npm run build` (pass), `npm run lint` (0 errors, 19 warnings).

---

## 1. What the website is today

A single-page, local-only data workbench. A user drops files (CSV, TSV, TXT, JSON, NDJSON, XML, XLSX/XLS, Parquet), and the app:

- shows every column as a card with statistics and a chart (Explorer),
- shows a virtualised, searchable table (Detailed preview),
- builds charts (Charts studio),
- shows correlation, OLS trend line and group means (Analysis lab),
- cleans data: fill, text fix, cast, dedupe, sentinels, dates, outliers, round, new column, filter, rename, drop (Clean & fill),
- joins two datasets with match diagnostics, a JS preview and a DuckDB-Wasm SQL join (Combiner),
- exports CSV, JSON, TSV and a chart PNG,
- has undo/redo, light/dark theme and an in-memory history list.

The README describes a larger product (local projects, recipe DAG, data dictionary, lineage, Python script, Stata/XLSX/Parquet export, statistical tests). The app is a good prototype of the Explorer, Clean and Combine parts. It does not yet meet the README's MVP promise.

---

## 2. Audit findings

### Fixed in this pass

| # | Severity | Finding | Fix |
| --- | --- | --- | --- |
| 1 | High | DuckDB join stopped at `LIMIT 5000` and saved the cut result as a normal dataset, with no warning. Users could export a silently incomplete join. | Cap raised to 200,000 (`JOIN_ROW_CAP`). Status line and history now say clearly when the result hit the cap. |
| 2 | High | "Right" join in the instant preview kept all left rows too, so it behaved like a full outer join. | Right join now keeps matched left rows plus every right row. |
| 3 | High | Projected row count ignored the join type: left/full joins did not count unmatched rows. Fan-out was divided by all left rows, not matched rows. | `keyDiagnostics` now takes the join type, counts unmatched right rows, and reports matches per matched left row. |
| 4 | Medium | Join results were added to the dataset list without a history snapshot, so Undo could not remove a join. | Both join paths now push an undo snapshot. |
| 5 | Medium | Type inference turned identifier codes with leading zeros (`00123`) into numbers, against the README rule. | Leading-zero strings now block numeric inference. |
| 6 | Medium | Broken characters in the UI: `œempty`, `œ{col}`, `RÂ²`, `âˆ’1.00`, `¦`. | Replaced with correct text. |
| 7 | Low | Drop-column message said the column list updates "on next load", which is not true. | Message corrected. |

### Open findings (not fixed yet)

| # | Severity | Area | Finding | Suggested fix |
| --- | --- | --- | --- | --- |
| 1 | High | Persistence | Refresh or close loses all datasets, history and undo. README promises local projects. | Save the project to IndexedDB (or File System Access API) with autosave. |
| 2 | High | Trust | No recipe log. History is a display-only list of 8 strings. No way to see or rerun the steps that made a version. | Store typed operation steps per version; build history, lineage and script export from them. |
| 3 | High | Export | Only CSV, JSON, TSV and PNG. No XLSX, Parquet, Stata DTA, data dictionary, report or Python script. | Add XLSX (SheetJS is already installed), Parquet (DuckDB-Wasm `COPY`), DTA, dictionary and script. |
| 4 | Medium | Join | DuckDB join uses `SELECT *` with no column-collision handling; both key columns appear and same-named columns collide. Null keys and type mismatches are not flagged before the join. | Select explicit columns with suffixes; add pre-flight warnings for null keys, type mismatch and whitespace/case differences. |
| 5 | Medium | Join | No append/union builder. | Add append with column mapping and `_source` column. |
| 6 | Medium | Clean | No preview before commit. Every clean button changes the data at once. README rule: preview before commit. | Show before/after counts and sample rows, with Cancel and Apply. |
| 7 | Medium | Clean | Filter on a text column with `>=`, `<=`, `>`, `<` silently keeps all rows. Cast reports no count of values that failed to convert. | Report invalid values; block or warn on non-numeric comparisons. |
| 8 | Medium | Clean | `doDropCol` and `doRename` do not update the selected column name; the picker can point to a column that no longer exists. | Reset the selected column after drop/rename. |
| 9 | Medium | Data | Date detection only checks the first value and only `YYYY-MM-DD`. `DD/MM/YYYY` columns become text. Date min/max uses local time and can shift by one day. | Test a sample of values; parse as UTC; support common formats. |
| 10 | Medium | Data | No dataset delete or rename. No duplicate-import check (SHA-256). | Add both. |
| 11 | Medium | Performance | `profile()` runs on every row for every column, and Overview runs it again for all columns. Large files will stall. | Cache profiles by dataset content hash; sample for charts above a row limit. |
| 12 | Medium | Code health | `App.tsx` is about 400 lines and mixes UI, import, join and cleaning logic. 19 lint warnings (hook deps, unused expressions). | Move logic into `lib/` modules; fix hook dependencies. |
| 13 | Low | Import | CSV/JSON parsing lives in `App.tsx` while other formats live in `import.ts`. TSV/TXT rely on delimiter auto-detection. | Move all readers into `import.ts`; add encoding and delimiter overrides. |
| 14 | Low | Import | Parquet import is capped at 200,000 rows with no warning. | Warn when the cap is hit. |
| 15 | Low | Export | CSV has no UTF-8 BOM, so Excel can show broken characters. | Add BOM option. |
| 16 | Low | Charts | "Download chart picture" grabs the first canvas on the page, not the chart the user is looking at. | Export from the chart instance. |
| 17 | Low | UI | Labels are not linked to inputs; selects have no accessible names. Light theme sets `--bg: transparent` and relies on body background. CSS has duplicated blocks. | Add `htmlFor`/`id`, tidy CSS. |
| 18 | Low | UI | Empty state says "Drop your CSV here" while many formats are accepted. | Update copy. |
| 19 | Low | Tests | No tests. | Add unit tests for `profile`, `inferType`, `keyDiagnostics`, join and clean functions. |

---

## 3. Feature plan

Ordered by value to the core promise: several raw files in, one trustworthy dataset out.

### Phase A — Trust fixes (next)

1. Preview before commit for every clean action (counts + sample rows + Cancel/Apply).
2. Recipe log: every change is a typed step with parameters. History, undo and redo read from it.
3. Fix open findings 4, 7, 8, 9, 10.
4. Unit tests for profiling, type inference, join diagnostics and cleaning.

### Phase B — Local projects and export

1. Save and reopen projects in IndexedDB; autosave; list of recent projects.
2. Export XLSX, Parquet (via DuckDB-Wasm) and Stata DTA.
3. Data dictionary (type, missing %, stats, description, unit) editable and exportable.
4. Project report (Markdown/HTML) and standalone Python script generated from the recipe.
5. Lineage view from the recipe.

### Phase C — Better combining

1. Append/union builder with column mapping and `_source`.
2. Join pre-flight: null keys, type mismatch, whitespace/case differences, column collisions.
3. Relationship suggestions: candidate keys by name, type, uniqueness and value overlap (never auto-join).
4. Join result opens with a match report saved to the project.

### Phase D — Better cleaning and quality

1. Visual quality checks: not-null, unique, range, allowed values, pattern, cross-column compare.
2. Quality page with issue list and one-click fix proposals.
3. Category merge/mapping with uncovered-value list.
4. Reusable cleaning templates.

### Phase E — Exploration and statistics

1. Saved chart views and dashboards.
2. Welch's t-test and chi-square test with result cards (statistic, p-value, effect size, n).
3. Multiple OLS regression with categorical dummies and residual plots.
4. Rolling average and trend helpers.

### Phase F — Scale and polish

1. Profile cache by content hash; sampling for large files.
2. Move data logic out of `App.tsx`; fix lint warnings; add accessibility labels.
3. Optional Polars/DuckDB path only if profiling shows a real bottleneck.

---

## 4. Why someone would use it

### Who it is for

A person who gets files, not a database. Examples: an analyst with five country-year files, a student with a survey export, a journalist with a public spending table, a researcher who must join two files on a key before analysis.

Their question is simple: "What is in these files, and can I trust them together?"

### The reasons to choose it

| # | Reason | What the user gets |
| --- | --- | --- |
| 1 | No setup | It runs in the browser. No Python, R or account. Drop a file and read it. |
| 2 | Private | Files stay on the device. This matters for health, company and survey data. |
| 3 | Many formats | CSV, Excel, JSON, NDJSON, XML, Parquet and TSV open the same way. |
| 4 | Answers in plain words | Every column gets a chart and a "Reading" line. The user does not need to know the names of the statistics. |
| 5 | Safe changes | Every clean action shows a before/after preview. Undo is always there. Original files are only read, never changed. |
| 6 | Evidence before a join | It shows matched rows, unmatched rows, duplicate keys and expected output size before the join runs. Most free tools hide this. |
| 7 | One place to combine and clean | The user does not move data between Excel, a join script and a chart tool. |

Reason 6 is the strongest. A wrong join is the most common silent data error. Showing the match report before the commit is the main thing this app does that a spreadsheet does not.

### When not to use it

- More than about 1 million rows, or many files at once. It works in the browser and memory is limited.
- Saved projects and teamwork. There is no save/reopen yet. A refresh loses the work.
- Dashboards, reports or scheduled jobs. It prepares data; it is not a reporting tool.
- Advanced statistics. It has correlation, a trend line and group means. It does not replace Stata or R.

### Honest state today

The app is a good prototype of "open, understand, clean, combine". The gap is repetition: no save, no recipe, no export other than data files. Today it is best for one working session with small or medium files.

---

## 5. Explore more — plan

The goal: a user can ask a question about a file and get an answer in under a minute, without building a chart by hand.

Ordered by value for the effort. Each item is small enough to ship alone.

### Phase G — Quick wins (make the current screens answer questions)

1. **Column detail panel.** Click a column card to open a large chart, the full stats table, the missing pattern, top values and 10 example rows. Today the card is the end of the path; it should be the start.
2. **Click to filter.** Click a bar, a category or a point to filter the table and the other charts. Show the active filters as chips with a Clear button.
3. **Ask a group question.** Pick one category column and one number column. Show the top groups with count, mean, median and n, sorted by the chosen measure. This covers most "which group is biggest" questions with no chart setup.
4. **Search all columns.** Today search finds rows. Add a summary: "3 columns contain 'Oslo' — 412 rows". Click a result to jump to that column.
5. **Show rows like this.** Select a row, then filter to rows with the same value in a chosen column. Useful for outliers and odd records.
6. **Copy and save small things.** Copy a cell, a column or a chart. Most users want the number in another document.

### Phase H — Compare and time

1. **Compare two columns.** Side-by-side distribution and stats, with the link (r) and n. Same idea for numeric and category columns.
2. **Compare two datasets.** Show the schema diff (columns only in A, only in B, type changes) and row counts. This is the first step before a join.
3. **Time lens.** Find date or year columns. Plot any number over time, compare two periods, and show the change as a number and a percent. Always show n per period.
4. **Group compare.** Two groups only: mean or median, the difference, and n for each side. Plain words: "Group A is 12% higher, from 84 rows and 91 rows." No p-values until the stats phase.
5. **Outlier explorer.** List extreme rows with their other values, so the user can judge whether the value is real. Link to the clean preview.

### Phase I — Meaning and memory

1. **Draft data dictionary.** For each column: type, unit, example value, missing percent, and an editable description. Export with the data.
2. **Relationship map.** Find likely keys (unique, name like `id` or `code`, value overlap) and show which datasets can join, with a match count. Never join on its own.
3. **Quality scorecard.** Run simple checks: not empty, unique, in range, allowed values, date order. Show pass/fail counts and a one-click fix that opens the clean preview.
4. **Saved views.** Save a chart, a filter set or an analysis with its dataset version. Reopen it later.
5. **Findings page.** A short list of what the user found: the charts, the numbers and the notes. Export as Markdown or HTML for a report.
6. **Column roles.** Mark a column as ID, country, year, currency or percent. Charts then choose better axes and labels.

### Phase J — Scale and repeat

1. **Profile cache and sampling.** Compute the profile once per version. Above about 50,000 rows, sample for charts and show a "sample" badge next to the exact count.
2. **Save and reopen projects.** IndexedDB autosave, a recent-project list, and a clear warning before a refresh.
3. **Recipe log.** A typed list of every step. History, undo, the data dictionary and a Python script all come from it.

### Exit test for this plan

Give one messy file to a new user. They must answer "Which group is highest, and is it growing over time?" in under two minutes, see the row counts behind the answer, and save the result. If that fails, the next work is not a new module.

### What to keep out

Do not add a chat box, an AI assistant, a dashboard builder or a map. None of them make the core job (understand, clean, combine, trust) faster or safer. Keep the labels simple and short.
