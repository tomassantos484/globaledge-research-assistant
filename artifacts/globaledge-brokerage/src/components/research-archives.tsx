import { useEffect, useMemo, useState } from "react";
import { parseArchiveCsv } from "@/lib/archive-csv";

const snapshots = [
  { label: "Live RAG evaluations (archived)", rows: 44, readme: 44,
    load: () => import("../../../../attached_assets/globaledge_rag_evaluations_1795835787098.csv?raw"),
    note: "These older evaluation rows do not store the underlying price records. They cannot reconstruct complete historical price evidence." },
  { label: "Groundedness benchmark", rows: 206, readme: 206,
    load: () => import("../../../../attached_assets/globaledge_groundedness_benchmark_results_1795835787093.csv?raw"),
    note: "Includes pilot and final runs. These model judgments are not independently established accuracy scores." },
  { label: "Judge benchmark cases", rows: 7, readme: 79,
    load: () => import("../../../../attached_assets/globaledge_judge_benchmark_cases_1795835787098.csv?raw"),
    note: "All seven supplied rows are empty case placeholders, not usable benchmark questions." },
  { label: "Judge benchmark results", rows: 63, readme: 333,
    load: () => import("../../../../attached_assets/globaledge_judge_benchmark_results_1795835787098.csv?raw"),
    note: "Partial supplied export. Do not infer complete benchmark coverage or a universal model ranking." },
  { label: "Judge results", rows: 6, readme: 256,
    load: () => import("../../../../attached_assets/globaledge_judge_results_1795835787098.csv?raw"),
    note: "Partial supplied export, not a live view of the current n8n table." },
  { label: "Prompt experiment results", rows: 9, readme: 270,
    load: () => import("../../../../attached_assets/prompt_experiment_results_1795835787099.csv?raw"),
    note: "Partial supplied export. Missing usage and cost fields cannot support dollar-savings claims." },
  { label: "Prompt experiment errors", rows: 0, readme: 0,
    load: () => import("../../../../attached_assets/prompt_experiment_errors_1795835787099.csv?raw"),
    note: "No error rows were included. This is not proof that all experiments succeeded." },
  { label: "Stock prices", rows: 7480, readme: 8480,
    load: () => import("../../../../attached_assets/stock_prices_1795835787099.csv?raw"),
    note: "5,980 rows lack dates. The 1,500 valid dated closes represent 500 unique ticker/date pairs and 1,000 matching duplicates. This snapshot is not used as the app’s live price source." },
];

export function ResearchArchives() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const snapshot = snapshots[selected];
  useEffect(() => {
    if (!open) return;
    let disposed = false;
    setState("loading");
    snapshot.load().then(module => {
      const parsed = parseArchiveCsv(module.default);
      if (!disposed) { setRows(parsed); setState("ready"); }
    }).catch(() => { if (!disposed) setState("error"); });
    return () => { disposed = true; };
  }, [open, snapshot]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter(row => Object.values(row).some(v => v.toLowerCase().includes(q))) : rows;
  }, [rows, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  return (
    <section className="panel research-archives" aria-labelledby="archives-heading" style={{ marginTop: 24 }}>
      <div className="panel-head">
        <h2 id="archives-heading">Archived workflow records</h2>
        <button type="button" className="btn btn-secondary" aria-expanded={open} aria-controls="archive-content" onClick={() => setOpen(!open)}>
          {open ? "Close archives" : "Browse archives"}
        </button>
      </div>
      <div className="panel-body">
        <p>Read-only CSV snapshots supplied with the final workflows. These are not your session history, current n8n tables, or new research results. Browsing does not execute workflows.</p>
        {open && <div id="archive-content">
          <label htmlFor="archive-select">Snapshot</label>
          <select className="input" id="archive-select" value={selected} onChange={e => { setSelected(Number(e.target.value)); setPage(0); setQuery(""); }}>
            {snapshots.map((s, index) => <option key={s.label} value={index}>{s.label} — {s.rows.toLocaleString()} supplied rows</option>)}
          </select>
          <p className="scope-line">{snapshot.note}</p>
          {snapshot.rows !== snapshot.readme && <p role="note">The README describes {snapshot.readme.toLocaleString()} rows; this attachment contains {snapshot.rows.toLocaleString()}. The supplied export is incomplete.</p>}
          <label htmlFor="archive-search">Search snapshot fields</label>
          <input id="archive-search" className="input" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} placeholder="Search questions, models, or records" />
          <p role="status">{state === "loading" ? "Loading snapshot…" : state === "error" ? "This snapshot could not be loaded. Close and reopen the archives to try again." : `${filtered.length.toLocaleString()} matching rows / ${rows.length.toLocaleString()} supplied rows`}</p>
          {state === "ready" && <>
            <div className="source-stack">
              {filtered.slice(page * 20, page * 20 + 20).map((row, index) => (
                <details className="source-card archive-record" key={`${selected}-${page}-${index}`}>
                  <summary>Record {page * 20 + index + 1}{row.question ? `: ${row.question.slice(0, 160)}` : ""}{row.ticker ? `: ${row.ticker}` : ""}{row.model ? ` — ${row.model}` : ""}</summary>
                  <dl>{Object.entries(row).map(([key, value]) => <div key={key} style={{ marginTop: 12 }}>
                    <dt><strong>{key}</strong></dt>
                    <dd style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 }}>{value || "Not supplied"}</dd>
                  </div>)}</dl>
                </details>
              ))}
            </div>
            {!filtered.length && <p>No records match this search.</p>}
            <div className="btn-row" style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-secondary" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button>
              <span>Page {page + 1} of {pages}</span>
              <button type="button" className="btn btn-secondary" disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </>}
        </div>}
      </div>
    </section>
  );
}
