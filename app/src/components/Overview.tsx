import { useMemo, type ReactNode } from 'react'
import { profile, numFmt, fmt, type Dataset } from '../lib/data'
import { isMissing } from '../lib/stats'

function Step({ n, kicker, title, children, check }: { n: number; kicker: string; title: string; children: ReactNode; check?: ReactNode }) {
  return (
    <li className="stepcard">
      <div className="stepnum" aria-hidden="true">{n}</div>
      <div className="stepmain">
        <span className="stepkicker">{kicker}</span>
        <h4>{title}</h4>
        <div className="steptext">{children}</div>
        {check && <div className="stepcheck"><b>Check</b><span>{check}</span></div>}
      </div>
    </li>
  )
}

export default function Overview({datasets, active}:{datasets:Dataset[]; active?:Dataset; onTab?:unknown; theme?:'light'|'dark'}){
  const totalRows=datasets.reduce((a,d)=>a+d.rows.length,0)
  const missingCells=useMemo(()=>active? active.rows.reduce((a,r)=>a+active.columns.filter(c=>isMissing(r[c])).length,0):0,[active])
  const dupRows=useMemo(()=>active? active.rows.length-new Set(active.rows.map(r=>JSON.stringify(r))).size:0,[active])
  return <div>
    <section className="guide-hero">
      <span className="guide-kicker">Start here · 7 steps</span>
      <h2>Complete guideline — read this first, before you analyse anything</h2>
      <p>Follow these steps in order. Do not jump straight to charts or analysis — clean data first, or the charts will mislead you. Every step below tells you where to click, what you will see, and what to check before moving on.</p>
    </section>

    <ol className="steplist">
      <Step n={1} kicker="Step 1 of 7 — Import your files (do this first)" title="Drop files anywhere on this page"
        check="each file appears in the left sidebar with its row and column counts. Click a file name to make it the active file.">
        <p>Accepted files: CSV, TSV, TXT, Excel (.xlsx / .xls), Parquet (.parquet / .pq), JSON, NDJSON (.ndjson / .jsonl) and XML. You can drop many files at once, or use the <b>Import files</b> button (in the sidebar on desktop) or <b>Choose files</b> on the start screen. Excel workbooks with several sheets are imported sheet by sheet — one dataset per sheet. The first row of a CSV must be column names (headers). If you see a red error bar, read it: it tells you exactly which file failed and why. Your original files are never changed.</p>
      </Step>

      <Step n={2} kicker="Step 2 of 7 — Look at the raw rows" title="Open the Rows tab"
        check="do the numbers look like numbers? Is a “Year” column stored as text? Are there odd words like NA, - or .. where values should be? Note them down for Step 4.">
        <p>Scroll the table (only visible rows are drawn, so large files stay smooth). Type in the search box to find any value in any cell. Tick “Rows with missing values only” to jump straight to problem rows. Empty cells are shown in red as <i>missing</i>. Click any row to see every column of that record underneath the table. Tap a row to see its full values, including any that are cut off.</p>
      </Step>

      <Step n={3} kicker="Step 3 of 7 — Understand every column" title="Open the Explore tab — the Column guide"
        check="write down — in your head or on paper — which columns have many empties, duplicates, text where numbers should be, or extreme values. Those are your cleaning list for Step 4.">
        <p>Every column gets a card. Read it top to bottom: (1) the <b>type badge</b> (numeric / categorical / text / date) tells you what kind of column it is; (2) the <b>completeness bar</b> shows how much is filled (green = 95%+, amber = 70–95%, red = below 70%); (3) the <b>chart</b> shows the shape — for numbers, bar height = rows in each value range, left to right = low to high; for categories, taller bars = more common values; (4) the <b>stat grid</b> gives counts, unique values, and for numbers also min, max, mean (average), median (middle value), quartiles, spread, and possible outliers; (5) the <b>Reading</b> note at the bottom translates this into plain words, for example “18% missing”, “right-skewed”, or “looks like an ID”. Use the search box above the cards to find a column quickly in wide files.</p>
      </Step>

      <Step n={4} kicker="Step 4 of 7 — Clean the data (before any charts or analysis)" title="Open the Clean tab and work column by column">
        <p>Select the column at the top, then use the tools:</p>
        <ul className="stepul">
          <li><b>Fill empty cells</b> — type a value, or fill with the average (mean), the middle value (median), the most common value (mode), the value from the row above (fill down), zero, or remove those rows. Say the choice out loud to yourself — the method changes the answer later, so pick deliberately.</li>
          <li><b>Fix text</b> — trim extra spaces, lowercase / UPPERCASE / Title Case, or find &amp; replace (for example “NYC” to “New York”).</li>
          <li><b>Quick fixes</b> — change a column to numbers, round decimals, remove exact duplicate rows.</li>
          <li><b>Empty-code words</b> — turn NA, N/A, -, .., null, ? into truly empty cells, in every column at once.</li>
          <li><b>Dates</b> — convert a column to dates (auto, Day/Month/Year, or Month/Day/Year).</li>
          <li><b>Outliers</b> — extreme values beyond the normal range: cap them at the limit, or remove those rows. Look at the count first; removing real data needs a reason.</li>
          <li><b>New column / filter / rename / drop</b> — calculate a new column from two others (+ − × ÷), keep only rows matching a condition (for example Year ≥ 2000), rename a column, or drop a useless one.</li>
        </ul>
        <p>Every fix creates a <b>new version</b> (v2, v3, …) and is written in the History panel. If a result looks wrong, press <b>Undo</b> (or Ctrl+Z) in the History panel; press <b>Redo</b> (or Ctrl+Y) to go forward again. After cleaning, return to Steps 2–3 and confirm the problems are gone.</p>
      </Step>

      <Step n={5} kicker="Step 5 of 7 — Combine files (only if you have more than one file)" title="Open the Join tab">
        <p>Choose a left file, a right file, the key column in each (the column that must match, such as Country or ID), and the join type: <b>Inner</b> = only matching rows; <b>Left</b> = keep all left rows; <b>Right</b> = keep all right rows; <b>Full</b> = keep everything. Before you run anything, read the diagnostics: projected output rows, matched vs unmatched rows, duplicate keys, and fan-out (how many times rows multiply). If duplicate keys are flagged, go back to Step 4 and remove duplicates first — otherwise rows will silently multiply. When the numbers look right, run the instant preview or the DuckDB-Wasm SQL join. The joined result becomes a new dataset you can clean further.</p>
      </Step>

      <Step n={6} kicker="Step 6 of 7 — Now you may chart and analyse" title="Open the Charts tab, then the Analyse tab, then Tests">
        <p><b>Charts:</b> pick a chart type (grouped bars, line, area, trend over time, scatter + trend line, donut, histogram, box plot, heatmap), choose the category column (X), the value column (Y), the aggregation (count / mean / sum / median) and Top-N. Read the caption under the chart — it states exactly what is plotted. Tap any bar or dot (or hover with a mouse) for exact values.</p>
        <p><b>Analyse:</b> the scatter shows two numeric columns with Pearson r (strength of a straight-line link, −1 to +1), the sample size n, the regression line equation and R². The group comparison shows mean/median/spread for each group in a table. The “strongest relationships” list and correlation heatmap rank all numeric pairs. <b>Always read n</b> (rows actually used) and remember: a link between two columns does not prove one causes the other.</p>
        <p><b>Tests tab:</b> compare two group means (Welch t-test), check if two categories are linked (chi-square) and predict one number from others (OLS regression). Each test shows a plain result, n and a chart.</p>
      </Step>

      <Step n={7} kicker="Step 7 of 7 — Download your result" title="Save data and pictures">
        <p>In the Explore tab, use <b>“Download this data”</b> to save the active file as CSV, Excel (.xlsx), Parquet, JSON or TSV — plus a data dictionary, project report and reproducible Python script. To save a chart, open the Charts, Insights or Analyse tab and press <b>“Download this chart (PNG)”</b> under the chart. Keep the cleaned file together with a note of which cleaning choices you made (Step 4) — that record is what makes the dataset trustworthy and reproducible.</p>
      </Step>
    </ol>

    <section className="goldenrules" aria-label="Golden rules">
      <b>Golden rules</b>
      <span>clean before you chart</span>
      <span>preview before you commit</span>
      <span>undo is always available (Undo / Redo buttons, Ctrl+Z / Ctrl+Y)</span>
      <span>your original files are never changed</span>
      <span>everything runs on this device — nothing is uploaded</span>
    </section>

    <div className="stats" style={{gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',marginTop:16}}>
      <div className="stat"><b>{datasets.length}</b><span>files loaded</span></div>
      <div className="stat"><b>{numFmt(totalRows)}</b><span>total rows</span></div>
      <div className="stat"><b>{active?numFmt(missingCells):'0'}</b><span>empty cells in active file</span></div>
      <div className="stat"><b>{active?numFmt(dupRows):'0'}</b><span>duplicate rows in active file</span></div>
    </div>
    {active && <section className="panel panelspaced"><h3>Active file at a glance — {active.name}</h3>
      <div className="statstable" style={{display:'block',overflowX:'auto'}}><table className="statstable"><thead><tr><th>Column</th><th>Type</th><th>Filled</th><th>Empty</th><th>Different values</th><th>Most common</th></tr></thead><tbody>
      {active.columns.map(c=>{const p=profile(active,c); return <tr key={c}><td><b>{c}</b></td><td>{p.type}</td><td>{numFmt(p.count)} ({p.completenessPct}%)</td><td>{numFmt(p.missing)} ({p.missingPct}%)</td><td>{numFmt(p.unique)}</td><td>{p.mode? fmt(p.mode)+' x'+numFmt(p.modeCount):'—'}</td></tr>})}
      </tbody></table></div></section>}
    {!active && <section className="panel panelspaced"><h3>Start with Step 1</h3><p className="muted">Drop a file anywhere on this page, or use the Choose files button. Accepted: CSV, TSV, TXT, Excel (.xlsx/.xls), Parquet, JSON, NDJSON, XML.</p></section>}
  </div>
}
