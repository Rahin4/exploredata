# ExploreData

<div align="center">

**Turn a folder of messy files into one clean, trustworthy dataset — right in your browser.**

No code needed to clean, join, chart or export. Your files never leave your device.

![Local-first](https://img.shields.io/badge/100%25_local--first-no_uploads-7F5D99?style=for-the-badge)
![React](https://img.shields.io/badge/React_19-4C2365?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7F5D99?style=for-the-badge&logo=typescript&logoColor=white)
![DuckDB-Wasm](https://img.shields.io/badge/DuckDB--Wasm-9E7EB5?style=for-the-badge)
![Tests](https://img.shields.io/badge/tests-54_passing-7F5D99?style=for-the-badge)

Live app: https://exploredata.pages.dev (no install needed, runs in the browser)

</div>

---

## Why I built this

I kept starting research work the same painful way: five files — `GDP.xlsx`, `Population.csv`, `Energy_Consumption.csv`, `Trade_Data.xlsx`… each with different column names, a `Year` stored as text, `NA` and `-` where values should be, duplicate rows, and gaps nobody documented.

The tools I had either cleaned one table at a time in a spreadsheet, or wanted me to write a script before I could even *see* the data properly. And when I finally merged everything, I could not explain — a month later — exactly what I had changed or why a row count looked wrong.

So I built ExploreData for that first, hardest step: **getting several raw files into one dataset I can trust, understand, and reproduce later.** Charts and statistics help, but trust is the product. Every change is previewed, recorded in a history you can undo, and exportable as a script someone else can rerun.

## What it does

| Step | What happens |
|---|---|
| **Import** | Drop CSV, TSV, TXT, Excel, Parquet, JSON, NDJSON or XML files anywhere on the page. Excel workbooks are split sheet by sheet — one dataset per sheet. |
| **Understand** | Every column gets a card the moment a dataset opens: type, completeness, distribution chart, key statistics, and a plain-words “Reading” at the bottom. No skipped columns, no blank charts. |
| **Clean** | Visual fixes only — fill missing values, fix text, parse dates, cap outliers, calculate columns, filter, rename/drop. Each fix shows a preview and creates a new version (v2, v3…). |
| **Combine** | Join two datasets on key columns with match diagnostics *before* you commit (projected rows, unmatched rows, duplicate keys, fan-out), or append/stack them with a `_source` column. |
| **Explore** | Guided Insights (distribution, relations, trend, filter), a chart studio, an analysis lab, and statistical tests — all with sample sizes shown. |
| **Deliver** | Export CSV, Excel, Parquet, JSON or TSV, plus a data dictionary, a project report, and a reproducible Python script generated from your history. |

## Tabs at a glance

| Tab | What you will find there |
|---|---|
| **Start** | A 7-step guide for first-time users: import → rows → columns → clean → combine → explore → export. |
| **Explore** | Virtualised data preview, downloads, column search, and the full column guide. |
| **Rows** | Searchable row view with missing cells highlighted and a per-record detail view. |
| **Charts** | Chart studio with PNG download under every chart. |
| **Insights** | Distribution / relation / trend / filter walkthroughs with suggested next actions. |
| **Analyse** | Relationships, group comparisons and correlation tables. |
| **Tests** | Statistical tests picked from a list, each with assumptions and plain-language results. |
| **Clean** | Column-by-column fixes: missing values, text case/trim, empty-word codes, dates, outliers, calculated columns, filters, rename/drop. |
| **Join** | Left/right datasets + keys, join type, live diagnostics, and a real DuckDB-Wasm SQL join in the browser. |

## Features in detail

### Import & workspace
- Drag-and-drop anywhere, multi-file batch import, or the Import button in the sidebar.
- Datasets live in a clean list in the left sidebar under **Datasets in this project** (the pane scrolls when the list is long) — click a name to open it, hover for rows/columns/version, use the small × icon to remove it (with confirmation; Undo brings it back).
- Sessions are saved in your browser (IndexedDB), so a refresh does not lose your work. A storage card shows usage, and **Clear saved session** removes the saved copy.
- Everything runs locally. No account, no upload, no telemetry.

### Column guide (Explorer)
For every column, automatically: detected type badge, completeness bar, an appropriate distribution visual, and statistics (count, missing %, unique values; min/max/quartiles/mean/median/spread for numbers). Text, ID, constant and all-missing columns get sensible summaries instead of misleading numeric charts. Search filters columns by name.

### Cleaning
Nothing changes silently. Pick a column, choose a fix, read the before/after preview, then **Apply**:
- fill empty cells (constant, mean, median, mode, fill-down, zero, or drop those rows)
- trim whitespace, change case, find & replace
- convert to numbers, round, remove exact duplicate rows
- turn empty-code words (`NA`, `N/A`, `-`, `..`, `null`, `?`) into true empties across all columns
- parse dates (auto, DMY, MDY), flag outliers by IQR and cap or remove them
- build a new column from two others (+ − × ÷), filter rows by condition, rename or drop a column

Every apply bumps the dataset version and appends a history step. **Undo / Redo** (buttons or `Ctrl+Z` / `Ctrl+Y`) move through them safely.

### Join & append (Combiner)
- Inner, left, right and full joins on single or composite keys; differently named keys are supported.
- Before committing you see: projected output rows, matched/unmatched rows on both sides, duplicate-key counts, fan-out ratio, and preflight warnings (null keys, type mismatch, whitespace/case differences) — never auto-fixed.
- Run the real join with **DuckDB-Wasm** in your browser, or use the instant local preview. Many-to-many fan-out is flagged before it can multiply your rows unnoticed.
- Append stacks two datasets by column mapping, blanks columns that exist on one side only, and adds `_source` provenance.

### Insights, charts, analysis & tests
- **Insights** walks through distribution, relation, trend and filter — each step names what to look at and suggests the clean/join action that follows. Correlations always show sample size; association is never presented as causation.
- **Charts** studio builds line/bar/scatter/histogram/box-style views with grouping and filters, downloadable as PNG.
- **Analyse** lab covers strongest numeric relationships, group summaries and correlation.
- **Tests** panel offers guided statistical tests with assumption notes and plain-language interpretation. Clicking a chart bar can filter the rows everywhere else.

### Export & reproducibility
From the Explore tab, for the active dataset version:
- **CSV · Excel (.xlsx) · Parquet · JSON · TSV** downloads
- **Data dictionary (CSV)** — every column with type and summary statistics
- **Project report (.md)** — overview + your full operation history
- **Reproduce script (.py)** — a standalone pandas script generated from the history that replays your steps

On the design side: one purple palette (`#4C2365`, `#7F5D99`, `#9E7EB5`, `#C4A4DA`), Onest for text and Share Tech for headings, numbers and the logo. Buttons and tabs are all the same height, icons are simple SVGs, and the layout collapses properly on phones. I also darkened the smaller text so it's easier to read.

## Quick start

You need [Node.js](https://nodejs.org) 18+.

```bash
git clone https://github.com/Rahin4/exploredata.git
cd exploredata/app
npm install
npm run dev
```

Then open the URL Vite prints (by default **http://localhost:5173**).

No file handy? Click **Try sample data** — it loads GDP, Population and Energy country files with deliberate mess (a text `Year`, a duplicate row, a missing value) so you can practise Clean → Join → Insights → Export.

> **Tip:** in Excel or Google Sheets use *File → Save As / Download → CSV*, then drop the file in. The first row must be column headers.

## Scripts

Run from the `app/` folder:

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the Vitest suite (54 tests) |
| `npm run lint` | Run oxlint |

## Project structure

```text
exploredata/
├── app/                  # the web app (React + Vite + TypeScript)
│   ├── src/
│   │   ├── App.tsx       # workspace shell, sidebar, tabs, history/undo
│   │   ├── components/   # Overview, Clean, Insights, Viz, Analysis, Econ…
│   │   └── lib/          # stats, import, join, filter, export, persistence
│   ├── public/           # favicon and icons
│   └── index.html
├── docs/
│   └── product-plan.md   # the full product plan I wrote before building
└── README.md
```

Key libraries: React 19, DuckDB-Wasm (in-browser SQL joins), PapaParse (CSV), SheetJS/xlsx (Excel), Apache Arrow (Parquet), ECharts (charts), TanStack Virtual (fast large tables).

## Design principles

1. **Sources are untouched.** Imports are working copies; cleaning creates new versions.
2. **Preview before commit.** Every operation shows its effect first, with Cancel and an explicit Apply.
3. **Visual by default.** No built-in feature needs code, a console, or a formula language. Code is *generated output* for reproducibility.
4. **No silent fixes.** Invalid casts, null keys and type mismatches are surfaced, never quietly converted.
5. **Every change is recorded.** History, undo/redo and the exported script all come from the same step list.
6. **Private by default.** Local-only by design — no accounts, no cloud, no telemetry.
7. **Association is not causation.** Statistics always show sample size and caveats.

## Who it is for

Economists, social scientists, policy analysts and students working with multi-file tabular data — especially country-year, firm-year or survey data — who need to join files on keys like `Country + Year` and hand the result to Excel, Stata, R or Python.

It is deliberately **not** a replacement for Stata/R/Python, a BI dashboard, or a billion-row pipeline. It is the step before analysis: where scattered files become one dataset you can defend.

## Status & roadmap

The core workflow — import → understand → clean → join/append → export with dictionary, report and script — is shipped, along with guided Insights, the chart studio and the analysis/tests panels.

Next on my list:

- [ ] Named multi-dataset projects with full recipe replay and a lineage graph
- [ ] R and Stata code generation alongside the Python script
- [ ] Richer Excel workbooks (data + dictionary + quality sheets)
- [ ] Faster handling for very wide/large files, informed by profiling

## Testing

```bash
cd app
npm test
```

The suite covers filtering, joining, statistics, insights and econ helpers (54 tests across 6 files).

## Deployment

Hosted on Cloudflare Pages: https://exploredata.pages.dev

Redeploying is just:

```bash
cd app
npm run build
npx wrangler pages deploy dist --project-name=exploredata
```

`wrangler.toml` points at `dist/` and falls back to `index.html` for unknown routes. `npm run build` type-checks first, so a broken build won't get deployed by accident. One thing to know: DuckDB-Wasm needs COOP/COEP headers — the Vite dev server sets them, and if you ever put the app behind a proxy or custom domain, keep them on the WASM files.

## License

MIT — see [`LICENSE`](LICENSE).

---

<div align="center">

Built by me, for anyone who has ever merged five spreadsheets at midnight and *hoped* the row count was right.

**Drop a file. Clean it. Join it. Export it. Reproduce it.**

</div>
