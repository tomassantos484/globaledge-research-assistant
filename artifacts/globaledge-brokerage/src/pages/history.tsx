import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, History, Search, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EmptyState, PageHeader, Tag } from "@/components/common";
import { useAccess } from "@/lib/demo-access";
import { storageScopeLabel, useResearchStore } from "@/lib/research-store";
import { formatLocalTime, outcomeLabel } from "@/lib/research";
import { SavedEvaluationBrowser } from "@/components/saved-evaluations";
import { useRecordSelection } from "@/hooks/use-saved-evaluations";
import { ResearchArchives } from "@/components/research-archives";

export default function HistoryPage() {
  const { records, remove, clearHistory, loadQuestion, active } = useResearchStore();
  const { can } = useAccess();
  const [, navigate] = useLocation();
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [confirmClear, setConfirmClear] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records
      .filter((r) => !q || r.question.toLowerCase().includes(q) || (r.company ?? "").toLowerCase().includes(q))
      .sort((a, b) => (order === "desc" ? b.recordedAt - a.recordedAt : a.recordedAt - b.recordedAt));
  }, [records, query, order]);

  const [selectedId, selectRecord] = useRecordSelection();

  if (can("audit")) {
    return (
      <div className="page-wide">
        <PageHeader title="Research History" subtitle="Saved research evaluations stored by the research workflow, newest first." />
        <p className="scope-line">
          Demonstration access to non-sensitive school-project data. The role selector is not authentication and the server enforces no permissions. Scores are automated suggestions, not certification. <Link href="/governance" className="text-link">Research policies</Link>
        </p>
        <section className="panel" aria-label="Saved research evaluations" data-testid="section-history-saved">
          <SavedEvaluationBrowser selectedId={selectedId} onSelect={selectRecord} />
        </section>
      </div>
    );
  }

  return (
    <div className="page-wide">
      <PageHeader
        title="Research History"
        subtitle="Review previous research requests and revisit generated findings."
        actions={records.some((r) => !r.saved) && (
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmClear(true)} data-testid="button-clear-history">
            <Trash2 size={14} aria-hidden="true" /> Clear history
          </button>
        )}
      />
      <p className="scope-line">
        History is kept on this device for the active demonstration role. Custom and live briefs last for this session only; illustrative sample briefs stay in this browser. The connected n8n workflow separately stores evaluation rows. Removing local history does not delete those rows.
      </p>

      <section className="panel" aria-label="Research history">
        <div className="toolbar">
          <label className="search">
            <Search size={14} aria-hidden="true" />
            <span className="sr-only">Search history</span>
            <input className="input" placeholder="Search questions or companies" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="input-search-history" />
          </label>
          <button type="button" className="btn btn-ghost" onClick={() => setOrder((o) => (o === "desc" ? "asc" : "desc"))} data-testid="button-sort-date"
            aria-label={`Sort by date, currently ${order === "desc" ? "newest first" : "oldest first"}`}>
            {order === "desc" ? <ArrowDownWideNarrow size={15} /> : <ArrowUpNarrowWide size={15} />}
            {order === "desc" ? "Newest first" : "Oldest first"}
          </button>
          <span className="mono-meta toolbar-count">{rows.length} of {records.length}</span>
        </div>
        {rows.length ? (
          <div className="table-wrap">
            <table className="data-table" data-testid="table-history">
              <thead>
                <tr><th>Research question</th><th>Company / topic</th><th>Recorded locally</th><th>Status</th><th>Saved</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} data-testid={`row-history-${r.id}`}>
                    <td className="cell-question">
                      <span className="clamp-2">{r.question}</span>
                      <span className="cell-sub">{storageScopeLabel(r.persistence)}{r.result?.mode === "fixture" ? " · sample response" : ""}</span>
                    </td>
                    <td>{r.company || <span className="is-unavailable">Not specified</span>}</td>
                    <td className="num mono-meta nowrap">{formatLocalTime(r.recordedAt)}</td>
                    <td><Tag tone={r.outcome === "answered" ? "positive" : r.outcome === "failure" ? "negative" : "muted"}>{outcomeLabel(r.outcome)}</Tag></td>
                    <td>{r.saved ? "Saved" : <span className="is-unavailable">No</span>}</td>
                    <td className="cell-actions">
                      {r.result ? (
                        <Link href={`/brief/${r.id}`} className="btn btn-sm btn-secondary" data-testid={`link-reopen-${r.id}`}>Reopen</Link>
                      ) : can("research") ? (
                        <button type="button" className="btn btn-sm btn-secondary" disabled={active.kind === "loading"}
                          onClick={() => { loadQuestion(r.question); navigate("/research"); }} data-testid={`button-load-${r.id}`}>Load question</button>
                      ) : null}
                      <button type="button" className="icon-btn" aria-label="Delete from history" onClick={() => remove(r.id)} data-testid={`button-delete-${r.id}`}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : records.length ? (
          <EmptyState icon={<Search size={18} />} title="No matching research" action={<button type="button" className="btn btn-secondary" onClick={() => setQuery("")}>Clear search</button>}>
            Nothing in your history matches "{query}".
          </EmptyState>
        ) : (
          <EmptyState icon={<History size={18} />} title="No research history available." testId="state-history-empty"
            action={can("research") && <Link href="/research" className="btn btn-secondary">Open Research Workspace</Link>}>
            Research requests will appear here once research activity is recorded.
          </EmptyState>
        )}
      </section>

      <ResearchArchives />
      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogTitle>Clear research history?</AlertDialogTitle>
          <AlertDialogDescription>
            Removes every unsaved entry for this role from this device. Saved briefs stay in Saved Briefs. This can't be undone.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={clearHistory} data-testid="button-confirm-clear">Clear history</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
