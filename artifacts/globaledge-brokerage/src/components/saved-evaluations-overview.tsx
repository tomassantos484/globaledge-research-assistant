import { Link } from "wouter";
import { AlertTriangle, Database, RefreshCw } from "lucide-react";
import { EmptyState, Panel } from "@/components/common";
import { AttentionTag, StatusTag, formatStoredTime } from "@/components/saved-evaluations";
import { describeSavedError, useSavedEvaluationPage } from "@/hooks/use-saved-evaluations";

/** Dashboard summary of the latest saved evaluations; counts describe loaded rows only. */
export function SavedEvaluationsOverview() {
  const page = useSavedEvaluationPage({ limit: 10 });
  const records = page.data?.records ?? [];
  const flagged = records.filter((r) => r.needsAttention).length;

  return (
    <Panel title="Saved Research Evaluations" id="saved-overview-heading" flush
      aside={<span className="btn-row">
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => page.refetch()} disabled={page.isFetching} data-testid="button-refresh-saved-overview">
          <RefreshCw size={13} className={page.isFetching ? "spin" : undefined} aria-hidden="true" /> Refresh
        </button>
        <Link href="/governance#saved-evaluations" className="text-link" data-testid="link-open-saved">Open review</Link>
      </span>}>
      {page.isLoading ? (
        <div className="panel-body" aria-hidden="true"><div className="skeleton w-86" /><div className="skeleton w-57" /><div className="skeleton w-86" /></div>
      ) : page.isError ? (() => {
        const info = describeSavedError(page.error);
        return (
          <EmptyState icon={<AlertTriangle size={18} />} title={info.title} testId="state-saved-overview-error"
            action={info.status !== 503 && <button type="button" className="btn btn-secondary" onClick={() => page.refetch()}>Try again</button>}>
            {info.message}
          </EmptyState>
        );
      })() : !records.length ? (
        <EmptyState icon={<Database size={18} />} title="No saved evaluations yet" testId="state-saved-overview-empty">
          Evaluations appear after the research workflow stores them.
        </EmptyState>
      ) : (
        <>
          <p className="saved-overview-summary" data-testid="text-saved-overview-summary">
            Latest {records.length} loaded: <strong className="num">{flagged}</strong> with a review suggestion.
            <span className="mono-meta"> Read {formatStoredTime(page.data?.fetchedAt ?? null) ?? ""}</span>
          </p>
          <ul className="activity-list" data-testid="list-saved-overview">
            {records.slice(0, 6).map((r) => {
              const id = Number(r.id);
              const ok = Number.isSafeInteger(id) && id > 0;
              return (
                <li key={r.id}>
                  <div className="activity-question">
                    {ok ? <Link href={`/governance?record=${id}`} className="row-link clamp-2" data-testid={`link-saved-overview-${r.id}`}>{r.question ?? "Question not recorded"}</Link>
                      : <span className="clamp-2">{r.question ?? "Question not recorded"}</span>}
                    <span className="cell-sub">Saved row {r.id}</span>
                  </div>
                  <div className="activity-details">
                    <StatusTag record={r} />
                    <AttentionTag record={r} />
                    <span className="num mono-meta">{formatStoredTime(r.recordedAt) ?? "Time not recorded"}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="fine-print table-note">Demonstration access to non-sensitive school data. The role selector is not authentication.</p>
        </>
      )}
    </Panel>
  );
}
