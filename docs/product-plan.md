# ExploreData

**Turn a folder of raw datasets into one trustworthy, reproducible dataset — without writing code.**

ExploreData is an open-source, local-first, no-code data workbench for researchers and analysts who need to combine, clean, understand, and document real-world datasets. It is the step before analysis: the place where scattered files become an analysis-ready dataset you can trust, and reproduce later.

> **Status:** Working web app in `app/` (React + Vite + DuckDB-Wasm). Sample data, guided Insights (distribution, relations, trend, filter + suggested actions), clean previews, join/append, and CSV/XLSX/Parquet/JSON exports plus data dictionary, report and Python script are shipped. Named projects, full recipe replay and lineage graph are next.

> **Visual-first rule:** Every built-in cleaning step, standardization rule, data-quality check, and statistical test is configured and reviewed in the interface. Writing code is never required to use a built-in feature; generated code is an output for reproducibility.

**Contents:** [The refined idea](#1-the-refined-idea) · [Decisions before coding](#2-decisions-before-coding) · [Architecture](#3-architecture) · [Build order](#4-build-order) · [Risks and guardrails](#5-risks-and-guardrails) · [Success measures](#6-how-we-will-know-it-is-working) · [Start here](#7-start-here)

---

## 1. The refined idea

### The problem

Real research rarely starts with one tidy table. It starts with `GDP.xlsx`, `Population.csv`, `Inflation.xlsx`, `Energy_Consumption.csv`, and `Trade_Data.xlsx` — each with its own column names, data types, missing-value conventions, duplicates, and coverage.

Today that work is split across spreadsheets, scripts, cleaning tools, and statistical packages. Most tools see one table at a time. The most error-prone step — combining files correctly — is usually the least visible.

### The insight

Users do not primarily need another chart library or another automated cleaner. They need a workspace that remembers what every file contains and exactly what happened when the files were combined.

**Trust is the product.** Profiling, charts, and statistics make data understandable, but the reason to choose ExploreData is confidence in the final dataset.

### What ExploreData is

A local project workspace where a user can:

- **Import** many raw datasets and keep every original file untouched.
- **Understand** each column automatically: every column gets a statistics summary and a distribution chart as soon as the dataset is opened.
- **Combine** datasets through a visual join/append builder that shows match quality before anything is committed.
- **Prepare** working copies visually: fix types, missing values, duplicates, outliers, inconsistent text and category formats, and calculated columns.
- **Deliver** a clean dataset with a data dictionary, quality summary, lineage graph, operation history, and reproducible code.
- **Explore further** with a chart studio and exploratory statistics once the core workflow is solid.

ExploreData is **not** a replacement for Stata, R, Python, or a BI dashboard tool. It prepares and documents the data those tools consume.

### The hero workflow

The product is designed around one end-to-end job:

1. **Import** five files into a new project: GDP, population, inflation, energy, and trade.
2. **Understand** each file. Automatic column cards show every column's statistics and distribution at a glance, revealing missingness, identifiers, a `Year` column stored as text, and unusual patterns.
3. **Prepare working copies.** Cast `Year` to integer, remove duplicate rows, and filter to 2000–2025. Source files stay unchanged.
4. **Combine** GDP with energy on `Country + Year`. Before committing, see how many rows match, which rows fail to match, and whether duplicate keys will multiply rows. Then join or append the remaining datasets.
5. **Deliver** `final_dataset.dta`, `.xlsx`, `.csv`, and `.parquet`, plus a data dictionary, report, lineage graph, and a standalone Python script that reproduces the result.
6. **Come back later** and rerun the script, or inspect any step that produced the final dataset.

If a proposed feature does not make this workflow faster, safer, or easier to trust, it waits.

### Who it is for

**Primary user:** economists, social scientists, and policy or data analysts who work with multi-file tabular data (especially country-year, firm-year, or survey data), need to join files on keys, and often hand off results to Excel, Stata, R, or Python.

**Secondary users:** students, journalists, and independent researchers who want a guided, no-code path from raw files to a clean dataset.

**Not the first target:** data engineering teams, billion-row workloads, real-time dashboards, production ETL pipelines, or econometric work that requires Stata/R-level depth. Those users need different tools; trying to satisfy them early would dilute the MVP.

### What makes it different

- **Collection-first, not single-table.** The workspace is built around several datasets and the relationships between them.
- **Zero-configuration understanding.** Every column — including text, identifiers, constant, and all-missing columns — gets statistics and a distribution view the moment a dataset is opened. Users never start from an empty chart.
- **Joins are evidence-based.** Match counts, unmatched rows, duplicate keys, projected fan-out, and a row-level preview are shown before a join is applied.
- **Reproducible by construction.** Every action is a typed recipe step, not a hidden UI mutation. History, lineage, data dictionaries, and code export all come from the same recipe.
- **Research-ready handoff.** Stata and Excel exports, editable data dictionaries, and Python code generation are first-class — not afterthoughts.
- **Private by default.** Everything runs locally. No account, no cloud, no telemetry, and no AI required.

**Compared with DataDoctor:** DataDoctor is primarily a cleaning tool. ExploreData includes cleaning, but its identity is broader: assemble, understand, and document a dataset from several sources. Cleaning exists to make combination and analysis trustworthy.

### Product principles

1. **Sources are immutable.** Original files are copied once, hashed, and never modified.
2. **Working copies only.** Cleaning and combining create new dataset versions.
3. **Preview before commit.** Every operation shows its effect first.
4. **Visual by default.** Every built-in cleaning step, standardization rule, quality check, and statistical test has a visual form, preview, and result view. Code is generated output, never a prerequisite.
5. **No silent fixes.** Invalid casts, null keys, and type mismatches are surfaced and require an explicit choice.
6. **Every change is a recipe step.** If it is not recorded, it did not happen.
7. **Local and private by default.** Network access is off unless the user explicitly enables a feature that needs it.
8. **Association is not causation.** Insights and statistics describe patterns and always show sample size and caveats.
9. **Depth before breadth.** Finish the core workflow before adding modules around it.

### The seven modules, scoped

The seven modules from the original concept are capabilities, not seven separate products. They ship in this order:

| Module | In the MVP | First release |
| --- | --- | --- |
| 1. Data Workspace | Local projects, batch upload, preview, rename, source metadata | v0.1 |
| 2. Smart Dataset Explorer | Type inference; an automatic statistics + distribution card for every column; full profiles, suggested and automatic charts | v0.1 |
| 3. Visual Combiner | Inner/left/right/full joins, append, composite keys, match diagnostics, preview | v0.2 |
| 4. Visualization Studio | Automatic first-look charts in Explorer; chart builder, filters, saved views, image export | v0.4 |
| 5. Data Quality & Cleaning | Visual cleaning and standardization: missing values, duplicates, outliers, type casts, filters, calculated columns, text/category/date normalization, custom quality checks, undo | v0.2 |
| 6. Statistical Analysis Lab | Guided visual analysis: descriptive statistics and correlation in v0.4; regression, Welch's t-test, chi-square, rolling averages in v0.5 | v0.4–v0.5 |
| 7. Export & Reproducibility | CSV/XLSX/DTA/Parquet/JSON, data dictionary, lineage, report, Python script, operation history | v0.3 |

**The MVP is completed at the end of Phase 5 (v0.3).** v0.1 is a useful single-table explorer, and v0.2 adds safe combination, but only v0.3 delivers the full promise: several raw files in, one trustworthy and reproducible dataset out.

### How it should feel

- One project is open at a time. The MVP sidebar has **Overview, Workspace, Explorer, Combiner, Quality & Checks, Export & Reports**. **Studio** and **Stats Lab** appear when v0.4 and v0.5 ship; no empty modules.
- Cleaning, standardization, quality checks, and statistical tests are visual forms: choose columns and options, preview what changes, and read results as cards and charts. Built-in workflows have no code box.
- Opening a dataset shows a **column gallery**: every column has a card with its key statistics and a distribution chart drawn automatically. Nothing is generated by hand, and no column is skipped; text and identifier columns get value-frequency and length summaries instead of misleading numeric charts.
- Explorer, Combiner, and Quality & Checks always operate on a named dataset version shown at the top, for example: `energy_merged · v4 · 1,182 rows`.
- Every change ends in a preview with **Cancel** and an explicit commit button such as **Apply join** or **Remove 12 rows**.
- **History** and **Undo** are always one click away. Nothing happens silently.

### Explicit non-goals for the MVP

- AI assistant, chat-with-data, or natural-language-to-recipe
- React/FastAPI rewrite, cloud accounts, sharing, or real-time collaboration
- Polars/DuckDB execution, distributed compute, or datasets beyond the supported laptop envelope
- Drag-and-drop dashboard studio (automatic first-look charts are in scope)
- R and Stata code generation (Python comes first; R/Stata follow with fidelity tests)
- Fuzzy record linkage, probabilistic matching, model-based imputation, and custom standardization plugins (deterministic cleaning and standardization are in the MVP)
- Regression, hypothesis tests, forecasting, panel models, or causal inference
- Geographic maps
- Excel formatting as a reporting product

---

## 2. Decisions before coding

Four decisions define the build.

### Decision 1 — Identity: a dataset assembly workbench, not a suite

ExploreData wins by being the best local tool for turning several imperfect files into one dataset that a researcher can trust and defend. Charts and statistics support that job; they are not the headline. The test for every feature: **does it help a user assemble, understand, or document a dataset from multiple raw files?**

### Decision 2 — Beachhead: multi-file research data, especially panel-shaped data

The first users are researchers and analysts combining files by keys such as `Country + Year` or `Firm + Year`. This drives concrete priorities: visual joins with fan-out diagnostics, an editable data dictionary, Stata/Excel exports, local privacy, and reproducible code. Students and journalists benefit from the same workflow, but they are not the design drivers for v0.1–v0.3.

### Decision 3 — Interaction: cleaning, standardization, checks, and tests are visual

No built-in operation requires code, a console, or a formula language. Every operation declares a parameter schema that the interface renders as a visual form with column pickers, options, previews, and plain-language results. The same rule applies to data-quality checks (not-null, unique, range, allowed values, format) and to statistical tests (choose variables and options, then read results, charts, and assumption warnings). Code appears only as generated output for reproducibility. A safe, restricted arithmetic builder covers simple calculated columns; arbitrary scripts are not accepted in the UI.

### Decision 4 — Architecture: recipe-first local engine; Streamlit is only the shell

The core is a UI-agnostic Python package. Every transformation is a typed, serializable `Operation` in a recipe DAG. Streamlit renders the recipe and collects parameters; it never contains transformation logic. This decision makes history, undo, lineage, data dictionaries, code generation, headless tests, and a future React/FastAPI UI possible without rewriting the product.

**Supporting choices for the MVP:**

- **One engine:** pandas. Do not run pandas and Polars side by side in v0.1. Keep the engine boundary small and revisit Polars/DuckDB when profiling shows a real bottleneck.
- **One UI:** Streamlit + Plotly. Move to React + FastAPI only when a validated workflow is blocked, not because a desktop-style UI would be nicer.
- **One source of truth:** the recipe DAG plus immutable sources. Cached tables, charts, reports, and exports are derived artifacts.

---

## 3. Architecture

### High-level shape

```text
Streamlit UI (thin)          Core package (pure Python)         Local project folder
───────────────────          ──────────────────────────         ────────────────────
Workspace / Explorer   ───▶  Recipe DAG + operations      ───▶  project.db (SQLite)
Combiner / Quality           Parameter schemas → forms          sources/   (immutable)
Exports / Reports            Profiling + check engine           cache/     (Parquet, rebuildable)
Visual forms + Plotly        IO + validation + codegen          exports/ + charts/
```

### Proposed stack

| Layer | MVP choice | Notes |
| --- | --- | --- |
| UI | Streamlit | Fast iteration, drag-and-drop multi-file upload, Plotly integration. No domain logic here. |
| Core engine | Python 3.11+, pandas | One engine in the MVP. Mature readers/writers, statsmodels integration, contributor familiarity. |
| Metadata and recipe | SQLite, JSON | Local, transactional, portable. Recipe exports as JSON. |
| Derived table cache | Parquet via PyArrow | Content-hash keyed, disposable, fast to reload. |
| Charts | Plotly | Automatic charts in v0.1; interactive studio and PNG/SVG export later. |
| Readers and writers | pandas, openpyxl, xlrd, pyreadstat, PyArrow | CSV, XLSX, legacy XLS, JSON, Parquet, Stata DTA. |
| Statistics | SciPy, statsmodels | Added in v0.4–v0.5; validated against reference fixtures. |
| Testing | pytest, fixture corpus, UI smoke tests | Unit, integration, golden script-reproduction, and visual-form smoke tests. |
| Later UI/API | React, TypeScript, FastAPI | Only when Streamlit blocks validated workflows. |
| Later scale | Polars or DuckDB | Only after profiling shows a concrete bottleneck. |

### Domain model

- **Project** — a local workspace with a name, settings, datasets, quality checks, saved views, and exports.
- **Source** — one imported file, stored byte-for-byte with its original filename, format, sheet, size, SHA-256 hash, and import metadata.
- **DatasetVersion** — an immutable table at one point in the recipe. It is either a source or the output of an operation, with input version IDs, output schema, row count, content hash, and a Parquet cache path.
- **Operation** — a typed, versioned recipe step: input IDs, typed parameter schema (used to generate the visual form), parameters, validation rules, output schema, deterministic execution, human-readable description, and code renderer.
- **ColumnMetadata** — semantic roles, user-edited descriptions, units, and provenance. Metadata never changes data values.
- **QualityCheck** — a visually configured rule for a dataset version, such as not-null, unique, numeric range, allowed values, format/pattern, type validity, or cross-column comparison. Running a check never mutates data; results record pass/fail counts and failing rows.
- **View** — a saved chart, dashboard, or statistical analysis configuration with its result. Views never mutate the recipe.
- **Export** — a generated artifact: dataset file, data dictionary, report, script, or image.

A join has two inputs, so lineage is a **DAG**, not a flat list. A linear history is simply how one chain through the DAG is displayed.

### Operation contract

Every operation — present or future — must provide:

1. **Declare parameters:** provide a typed parameter schema (column selectors, enums, defaults, constraints) so the interface can render a visual form automatically.
2. **Validate:** check parameters and inputs, and return actionable issues before execution.
3. **Describe:** produce a plain-language sentence for history and reports.
4. **Execute:** compute a deterministic output from input versions; inputs are never mutated.
5. **Explain impact:** return the output schema and, where feasible, a projected row count and preview before commit.
6. **Render code:** emit the equivalent step for supported export dialects (fully wired up in Phase 5).

Every built-in cleaning, standardization, and check operation must be fully usable through this visual contract. If it cannot be configured, previewed, and committed in the interface, it is not ready to ship. If it cannot be represented faithfully in an export dialect, code generation must fail loudly and name the unsupported step; it must never silently omit it.

### Working copies, undo, and lineage

- Each committed change appends a new `DatasetVersion` and moves that dataset's current head.
- Undo moves the head to an ancestor; redo restores a later version when it is still valid. Old versions remain available for lineage and audit.
- The cache is disposable: deleting `cache/` and rerunning the recipe rebuilds every derived table from sources.
- What-if previews run without committing. Only explicit confirmation adds a node to the recipe.

### Proposed project layout

```text
MyProject.exploredata/
  project.db          # metadata, versions, recipe, checks, views
  sources/            # immutable imported copies
  cache/              # materialized derived tables (Parquet)
  exports/            # datasets, dictionaries, reports, scripts
  charts/             # exported PNG/SVG files
```

The project folder is portable: copy or back it up like any other document. Nothing leaves the machine.

### Initial data envelope

Optimize for research-scale files (thousands to a few million rows, tens of files per project), not data-lake scale. Enforce explicit row, time, and memory limits on joins and previews, and show a clear message when a request exceeds them. Larger-data support comes only after measuring real bottlenecks.

---

## 4. Build order

Each phase produces something usable and ends with a clear exit test. Do not start the next phase until the current exit test passes.

| Phase | Outcome | Release |
| --- | --- | --- |
| 0 | Identity, contracts, fixtures, CI | Foundations |
| 1 | Projects, batch import, preview | v0.1 |
| 2 | Column profiles and automatic charts | v0.1 |
| 3 | Recipe engine, visual cleaning, standardization, checks, undo | v0.2 |
| 4 | Visual join and append with diagnostics | v0.2 |
| 5 | Exports, data dictionary, lineage, Python script | v0.3 (MVP) |
| 6 | Chart studio and rule-based signals | v0.4 |
| 7 | Visual Statistical Lab | v0.5 |
| 8 | Relationship discovery, R/Stata codegen, scale, optional AI | Post-MVP |

### Phase 0 — Foundations: lock the contract

**Goal:** make the product identity and core data model explicit before building UI.

**Build**
- Finalize this README. Choose and add a license (MIT or Apache-2.0 recommended) before any public release.
- Scaffold a `pyproject.toml` project with `exploredata/core/` (no Streamlit imports), `exploredata/app/` (Streamlit), and `tests/`.
- Define the domain model, operation contract (including parameter schemas for visual forms), QualityCheck model, and SQLite schema. Implement project storage and a minimal round-trip persistence test.
- Add a fixture corpus: tiny CSV, XLSX/XLS, JSON, Parquet, and DTA files, including messy keys, duplicates, missing values, leading-zero identifiers, multiple sheets, and encoding edge cases.
- Add linting, formatting, and CI running pytest on Windows and Linux.

**Exit test**
- CI is green; the core package imports and passes tests without Streamlit installed.
- A synthetic recipe containing a join with two parents can be persisted, reloaded, and validated.
- At least one fixture exists for every MVP input format.
- One trivial operation renders as a visual form in the UI skeleton and commits through the core API without code.

### Phase 1 — Workspace and ingestion (v0.1)

**Goal:** get real files into a durable local project without losing data.

**Build**
- Create, open, rename, list, and remove local projects.
- Drag-and-drop batch upload, with sheet selection for Excel and import overrides for CSV (encoding, delimiter, header row) when detection is uncertain.
- Readers for CSV, XLSX/XLS, flat JSON arrays of records, Parquet, and Stata DTA.
- Store immutable source copies with SHA-256 hashes; detect duplicate imports; keep source metadata.
- Dataset list and paginated preview: row and column counts, inferred types, file size, format, import time; rename dataset display names.
- Clear, actionable errors for corrupt, empty, unsupported, or oversized files.

**Exit test**
- A user can create a project, upload five mixed-format files at once, rename them, preview rows and columns, close the app, reopen the project, and see everything intact.
- Source hashes are unchanged after every action.
- Reader tests cover each format and its main failure modes.

### Phase 2 — Smart Dataset Explorer: automatic stats and distributions (v0.1)

**Goal:** automatically explain every column with statistics and a distribution chart — no configuration and no column skipped.

**Build**
- Conservative type inference: integer, float, boolean, date/datetime, categorical, text. Identifier-like codes with leading zeros must not be coerced into numbers. Semantic roles such as identifier, geographic, currency, and unit are stored separately as metadata.
- **Automatic column gallery:** as soon as a dataset is opened, render a card for every column without asking the user to choose chart types. Each card shows the column name, detected type, completeness or missingness bar, key statistics, and an automatically selected distribution visual.
- **Type-specific statistics and distribution charts** (all generated automatically):
  - numeric: count, missing, missing %, unique, min, max, quartiles, mean, median, standard deviation, and top values; histogram (automatic bins) and box plot;
  - categorical and boolean: count, missing, unique, top categories with percentages, and cardinality warnings for ID-like columns; frequency bar chart of the top categories plus "Other";
  - date/datetime: count, missing, min, max, range, and granularity; counts over time as the distribution view, or a line chart over time when paired with a numeric column;
  - text and identifiers: count, missing, unique, length statistics, example values, and pattern or cardinality notes; top-value frequency bars and a value-length distribution instead of a misleading histogram;
  - constant column and all-missing column: an explicit card state with the constant value or "all missing" status, never a blank or broken chart.
- **Expanded column profile:** clicking a card opens larger charts, the full statistics table, missingness detail, and relationship scatter suggestions for numeric columns, ranked by absolute correlation with sample size shown.
- **Wide datasets:** compute and cache profiles keyed by dataset content hash, and render the gallery as a searchable, paginated grid so datasets with 100+ columns remain usable. Every column still gets a card; none is dropped from the gallery.
- Dataset summary: rows, columns, completeness, duplicate-row count, and column-type mix. Manual type changes are introduced as explicit cast operations in Phase 3.

**Exit test**
- Opening any fixture dataset automatically renders a statistics + distribution card for every column, with no chart configuration.
- No column type is skipped: numeric, categorical, boolean, date, text/ID, constant, and all-missing columns each have a defined card with accurate statistics and an appropriate visual.
- Profile statistics match reference calculations on fixtures, and each chart type renders the underlying data correctly.
- Selecting a numeric column shows larger distribution charts and relationship scatter suggestions with sample sizes.
- A wide fixture (100+ columns) still gives every column a card in the searchable gallery and meets the agreed load-time budget with cached profiles.
- Dataset Explorer is reachable within two clicks from the dataset list.

### Phase 3 — Operation engine, visual cleaning, standardization, and checks (v0.2)

**Goal:** let users clean, standardize, and validate data entirely through visual controls — safely, with previews and undo.

**Build**
- Persist the recipe DAG, dataset versions, current heads, undo/redo, and the materialized Parquet cache.
- Visual operation framework: the UI reads each operation's parameter schema and renders column pickers, options, and a live preview. Committing creates a new version; no built-in operation requires a code box or console.
- Core cleaning operations:
  - select, drop, and rename columns;
  - cast types with an invalid-value report (invalid values are surfaced, never silently converted to null);
  - filter rows with a visual condition builder;
  - drop rows with missing values, or fill with constant, mean, median, or mode (imputation is explicit and recorded);
  - review duplicate rows and duplicate keys, then remove the selected rows;
  - review outlier candidates flagged by IQR and choose to keep, cap (winsorize), or remove them;
  - create a calculated column with a safe, restricted arithmetic expression builder (no arbitrary Python).
- Visual standardization operations:
  - trim and collapse whitespace, and normalize case (lowercase, UPPERCASE, Title Case);
  - find and replace values, and map or merge categories;
  - unify sentinel missing codes (for example `"NA"`, `"-"`, `".."`) into null;
  - parse dates and numbers with an explicit format when inference is ambiguous;
  - round numeric values to a chosen precision.
- Every cleaning and standardization step previews affected values and row counts before and after commit. Mapping previews also list values that were not covered by the mapping, so nothing is changed by a hidden default.
- Visual checks ("data tests"): a rule builder for not-null, unique, numeric range, allowed values, format/pattern, type validity, and cross-column comparisons such as `start_date <= end_date`. Checks run without modifying data; results show pass/fail counts, inspectable failing rows, and a summary that is included in reports.
- Quality page: missingness, duplicate rows and keys, invalid parses, outlier candidates, constant columns, high-cardinality identifiers, and check results. Each issue can propose a visual operation with impact preview and before/after counts.
- History panel: readable step list, parameters, row and column counts before and after, undo/revert.
- Tests: determinism, invalid inputs, DAG persistence, undo, and source immutability for every operation and check; plus UI smoke tests that configure, preview, and commit each built-in cleaning or standardization operation and run each check type without code.

**Exit test**
- The hero cleaning steps (cast `Year`, remove duplicates, filter to 2000–2025, create GDP per capita) all work visually and can be undone.
- Whitespace, case, missing-code, category-merge, and date-parsing standardization can be completed with accurate before/after previews and no code.
- On fixtures, at least one visual check passes and one fails; failing rows can be inspected and the result appears in the report.
- Restarting the app preserves recipe, working versions, checks, and history. Original source files are byte-identical, and every built-in operation and check has unit and UI smoke tests.

### Phase 4 — Visual Combiner (v0.2)

**Goal:** combine multiple datasets with enough evidence to trust the result.

**Build**
- Join builder for two dataset versions, chained for more tables:
  - inner, left, right, and full outer joins; no cross join in the UI;
  - composite keys and mapping between differently named key columns;
  - column-collision handling with explicit suffixes or renames.
- Pre-flight checks:
  - key type compatibility, requiring an explicit cast step when incompatible;
  - null keys (they do not match by default) and likely issues such as whitespace or case differences (suggested as cleaning operations, never auto-fixed);
  - duplicate-key counts on both sides, maximum matches per key, projected output rows, and fan-out ratio;
  - a sample of unmatched rows and one-to-many or many-to-many keys;
  - warnings and a confirmation guard when fan-out would multiply rows beyond a threshold.
- Match report: left rows matched and unmatched, right rows matched and unmatched, duplicate keys, projected and actual result size.
- Append/union builder for two or more versions: align columns by name or explicit mapping, block on type conflicts until cast, fill missing columns with null explicitly, and offer an optional `_source` provenance column.
- Commit creates a joined or appended `DatasetVersion` with lineage edges. The result opens in Explorer and can be cleaned further.

**Exit test**
- Joining the fixture GDP and energy files on `Country + Year` produces diagnostics that match hand-verified counts.
- Fixture tests cover composite keys, duplicate keys, null keys, type mismatch, column collisions, and full outer joins.
- A deliberate many-to-many join is correctly flagged and shows the fan-out before commit.
- Resulting datasets work everywhere: preview, profiles, cleaning, and export in Phase 5.

### Phase 5 — Export and reproducible handoff (v0.3 — MVP complete)

**Goal:** close the loop from raw files to a trustworthy, reproducible output.

**Build**
- Export any selected dataset version as CSV, XLSX, Stata DTA, Parquet, or JSON.
- Automatic data dictionary: variable name, source, type, role, description and unit (editable), missing count and percentage, summary statistics, and transformations applied.
- Project report in Markdown or HTML: final dataset overview, data dictionary, cleaning and standardization summary, visual check results, operations history, and selected charts.
- Lineage view generated from the recipe DAG, plus Mermaid and JSON export.
- One-click standalone Python script generated from the recipe: reads original sources, applies each step, and writes the final dataset. It should be readable, use relative paths, and require no ExploreData-specific framework at runtime.
- Golden reproduction tests: run each generated script in a clean temporary directory and compare its result with the app-generated dataset (schema, row count, values).

**Exit test — MVP acceptance**
1. A new user can complete the hero workflow from five raw files to a documented merged dataset and export it without writing code or asking for help.
2. Original source files remain byte-identical; every transformation is visible in history and undoable.
3. Join diagnostics are correct on hand-verified fixtures, including a warned many-to-many case.
4. CSV, XLSX, DTA, Parquet, and JSON exports re-open correctly.
5. The generated Python script reproduces the final dataset exactly on every fixture.
6. The data dictionary, visual check results, and lineage reflect the actual recipe and include every operation.
7. The full workflow runs offline with no account, no telemetry, and no AI service.

### Phase 6 — Visualization Studio and exploration signals (v0.4)

**Goal:** make interactive exploration fast and reusable without turning ExploreData into a general BI tool.

**Build**
- Chart builder for any dataset version: line, bar, scatter, histogram, box, heatmap, and correlation matrix.
- Variable selectors (drag-and-drop where it works well), filters, grouping/color, aggregation (none, count, sum, mean, median, min, max), sorting, and top-N.
- Save charts and dashboards as project metadata; export charts as PNG and SVG.
- Click-to-filter where the framework supports it reliably. Test this early and keep explicit filter controls as the fallback.
- Scatter plots with an OLS trend line, correlation coefficient, and sample size.
- Deterministic **Signals** panel: strong correlations, notable trends, missingness clusters, high-cardinality identifiers, and outlier concentrations. No LLM, no causal language; always show sample size and a caveat.

**Exit test**
- A user can build "GDP per capita over Year by country", filter to 2000–2025, save the view, export the chart, and reopen the dashboard.
- Click-to-filter works, or is replaced by clearly equivalent controls. It never silently changes the recipe or underlying data.
- Saved views survive restart and point to explicit dataset versions.

### Phase 7 — Visual Statistical Lab (v0.5)

**Goal:** add trustworthy exploratory statistics that users configure, run, and interpret visually.

**Build**
- Guided visual test builder: every analysis is a form — choose the method, pick columns and grouping variables, set options such as confidence level, tail, or missing-value handling, then run it. No syntax or code entry.
- Descriptive tables overall and by group; skewness and kurtosis.
- Covariance and correlation with explicit missing-value handling (pairwise complete, with n reported per pair).
- OLS regression: simple and multiple, numeric regressors plus categorical dummy encoding. Report coefficients, standard errors, t-values, p-values, confidence intervals, R², adjusted R², and n, with residual and fitted-versus-residual plots.
- Visual hypothesis tests: Welch's t-test (group comparison with box/strip plot) and chi-square test of independence (with observed-versus-expected view). Result cards show the test statistic, p-value, effect size where standard, n, and a plain-language interpretation.
- Time-series helpers: trend line and rolling average (no forecasting).
- Every result states its dataset version, sample size, missing-value handling, effect size, and key assumptions in plain language. Save analysis definitions as views, rerun them on a newer version, and export tables to CSV/HTML for the report.
- Tests: results match SciPy and statsmodels reference values within tolerance on fixtures; UI smoke tests configure, run, and export every built-in analysis visually; changing missing-value handling changes reported n and is clearly visible.

**Exit test**
- Every built-in statistical analysis and test can be selected, configured, run, interpreted, and exported using only visual controls.
- Results match reference libraries on fixtures; reported n responds visibly to missing-value handling.
- No statistical view mutates data or appears in the recipe. Reports carry assumptions and caveats and never imply causality.

Panel summaries, instrumental variables, difference-in-differences, fixed effects, and forecasting are explicitly deferred.

### Phase 8 — After the MVP (v0.6+, evidence-led)

Rule-based cleaning and standardization, visual quality checks, and visual statistical tests already ship in v0.2–v0.5. Phase 8 extends those capabilities rather than introducing the visual workflow. Order the items below by what user testing shows is the biggest remaining friction; do not build all of them by default.

1. **Dataset relationship discovery:** suggest candidate keys across datasets using names, types, uniqueness, and value overlap. Show confidence and evidence, prefill the join builder, and never auto-join.
2. **R and Stata code generation:** begin with operations that have faithful, tested translations. Publish a fidelity matrix and fail loudly on unsupported steps. Add Stata variable labels and richer Excel workbooks (data, dictionary, and quality sheets).
3. **Extended cleaning:** fuzzy duplicate candidates (review only), reusable cleaning and standardization templates applied to new datasets with previews, and suggestions for cross-column consistency.
4. **Geographic understanding:** country and region semantic roles, geographic charts, and maps.
5. **Scale:** Polars/DuckDB execution and larger-file workflows only after profiling shows a concrete bottleneck.
6. **UI evolution:** React + TypeScript + FastAPI when Streamlit demonstrably blocks drag-and-drop, linked selection, or large-data interaction.
7. **Deeper statistics:** panel summaries and econometric extensions only with domain review.
8. **Optional AI assistant (last):** off by default; bring-your-own key or local model; explicit consent before any data leaves the machine; metadata shared by default rather than raw rows; suggestions are never auto-applied.

---

## 5. Risks and guardrails

| Risk | Guardrail |
| --- | --- |
| Scope sprawl across seven modules | Build vertical slices. The MVP ends at v0.3. A release is not done until the hero workflow works end to end. |
| Silent data corruption | Immutable sources with hashes; explicit casts; before/after previews for every cleaning and standardization step; row counts; tests assert originals never change. |
| Visual workflow has hidden gaps | Every built-in operation, check, and test must declare a parameter schema, render as a visual form, and pass a UI smoke test that configures, previews, and commits or runs it without code. Nothing ships as API-only. |
| Join fan-out surprises | Pre-flight projection of output rows; duplicate-key cards; row-level previews; warnings and a confirmation guard for many-to-many joins. |
| Streamlit becomes a ceiling | Keep all domain logic in the core package. Do not put rules in Streamlit callbacks. Migrate UI only on evidence. |
| Generated code drifts from the app | The recipe is the single source of truth. Golden tests execute generated scripts and compare results. Unsupported steps fail loudly. |
| Large files exhaust memory | State the supported envelope; estimate before joins; use Parquet caches; sample where appropriate; add Polars/DuckDB only after profiling. |
| Privacy claims become hollow | No accounts or product telemetry in the MVP; explicitly disable framework usage stats; any future AI feature is opt-in and documented. |
| Statistics mislead users | Visual result cards always show n, missing-value handling, effect size, and assumptions; deterministic signals only; never imply causality. |

---

## 6. How we will know it is working

These are validation targets, not vanity metrics:

- **Activation:** in moderated tests with five target users, at least four can go from three raw files to a joined, cleaned, exported dataset in under 10 minutes without assistance.
- **Trust:** every generated Python script passes reproduction tests; zero known bugs where originals are modified or values change silently.
- **No-code completeness:** 100% of built-in cleaning, standardization, quality-check, and statistical-test features pass UI smoke tests. No built-in workflow requires a code box, console, or script.
- **Column coverage:** 100% of columns receive an automatic statistics and distribution card; no column type is skipped or left as an empty state.
- **Core value:** among active projects, the majority use at least one join or append and produce at least one export.
- **Retention signal:** users return to create a second project or reopen an existing one to continue work or rerun a script.
- **Contribution:** after the MVP, a new cleaning or standardization operation can be added as one module with tests and a code renderer; its visual form is generated from the parameter schema without touching the UI framework.
- **GitHub stars are not a success metric.** Useful exports and repeat projects are.

---

## 7. Start here

The first milestone is **Phase 0**, not the chart builder and not the AI assistant. The first pull request should contain:

- [ ] Package scaffold with `core` and `app` separated
- [ ] Domain model, SQLite schema, and a persistence round-trip test
- [ ] Operation contract (including visual parameter schemas) and one trivial operation behind it, rendered as a visual form
- [ ] Fixture corpus covering every MVP input format
- [ ] UI smoke-test harness for visual operations, checks, and analyses
- [ ] CI running tests on Windows and Linux
- [ ] License decision recorded

Then build vertical slices in the order above: **import → profile → clean and standardize visually → combine → export and reproduce → explore → test visually.**

---

## License

Not yet selected. Add a `LICENSE` file before the first public release; MIT and Apache-2.0 are the leading candidates. Without a license file, the project is not yet formally open source.

