import { Link, useLocation } from "wouter";
import { ArrowRight, BookMarked, FileSearch, History, Library, Plus, ShieldCheck, Users } from "lucide-react";
import { EmptyState, PageHeader, Panel, Tag, useConnectionState } from "@/components/common";
import { useAccess } from "@/lib/demo-access";
import { useResearchStore, storageScopeLabel } from "@/lib/research-store";
import { SHORTCUTS, TEMPLATE_META, formatLocalTime, outcomeLabel, shortcutSlug, sourceGroupLabel, SOURCE_KINDS } from "@/lib/research";

export default function DashboardPage() {
  const { role, can } = useAccess();
  const { records, loadQuestion, active } = useResearchStore();
  const [, navigate] = useLocation();
  const connection = useConnectionState(records.some((r) => r.result?.mode === "live"));
  const recent = records.slice(0, 6);
  const saved = records.filter((r) => r.saved).slice(0, 5);
  const canResearch = can("research");

  const counts = SOURCE_KINDS.map((kind) => ({
    kind,
    count: records.reduce((n, r) => n + (r.result?.sources.filter((s) => s.kind === kind).length ?? 0), 0),
  }));

  return (
    <div className="page-wide">
      <PageHeader
        title="Market Intelligence Dashboard"
        subtitle="Your workspace for financial research, source analysis, and market preparation."
        actions={canResearch && (
          <Link href="/research" className="btn btn-primary" data-testid="button-new-research">
            <Plus size={15} aria-hidden="true" /> New Research
          </Link>
        )}
      />

      {active.kind === "loading" && (
        <div className="notice notice-info" role="status">
          <FileSearch size={16} aria-hidden="true" />
          <p>A research request is running. <Link href="/research" className="text-link">Return to the workspace</Link> to follow it.</p>
        </div>
      )}

      <div className="dash-grid">
        <div className="dash-column">
        <Panel title="Research Activity" id="activity-heading" flush
          aside={can("history") && <Link href="/history" className="text-link">Full history</Link>}>
          {recent.length ? (
            <ul className="activity-list" data-testid="list-recent-activity">
                {recent.map((r) => (
                  <li key={r.id}>
                    <div className="activity-question">
                      {r.result ? <Link href={`/brief/${r.id}`} className="row-link">{r.question}</Link> : <span>{r.question}</span>}
                      <span className="cell-sub">{r.company || "No company specified"} · {storageScopeLabel(r.persistence)}</span>
                    </div>
                    <div className="activity-details">
                      <Tag tone={r.outcome === "answered" ? "positive" : r.outcome === "failure" ? "negative" : "muted"}>{outcomeLabel(r.outcome)}</Tag>
                      <span className="mono-meta">Recorded locally</span>
                      <time className="num mono-meta" dateTime={new Date(r.recordedAt).toISOString()}>{formatLocalTime(r.recordedAt)}</time>
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <EmptyState icon={<History size={18} />} title="No research activity recorded" testId="state-activity-empty"
              action={canResearch && <Link href="/research" className="btn btn-secondary">Open Research Workspace</Link>}>
              {canResearch
                ? "Run a research question and it will appear here with its status and local timestamp."
                : "This role doesn't submit research. Activity from your own session would appear here."}
            </EmptyState>
          )}
        </Panel>

        {canResearch && (
          <Panel title="Quick Research" id="quick-heading"
            aside={<span className="mono-meta">Loads into the workspace for review</span>}>
            <ul className="template-list">
              {SHORTCUTS.map((s) => (
                <li key={s.label}>
                  <button type="button" className="template-row" data-testid={`button-dashboard-template-${shortcutSlug(s.label)}`}
                    onClick={() => { loadQuestion(s.prompt); navigate("/research"); }} disabled={active.kind === "loading"}>
                    <span className="ticker">{TEMPLATE_META[s.label].symbol}</span>
                    <span className="template-text">
                      <span className="template-name">{s.label}</span>
                      <span className="template-focus">{TEMPLATE_META[s.label].focus}</span>
                    </span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {can("team") && (
          <Panel title="Team Research Activity" id="team-heading" flush>
            <EmptyState icon={<Users size={18} />} title="No shared research service connected" testId="state-team-empty">
              Team activity and shared briefs need organizational storage and real authentication. Your own briefs stay in this browser and aren't visible to colleagues.
            </EmptyState>
          </Panel>
        )}

        {can("audit") && (
          <Panel title="Audit Metadata" id="audit-heading" flush>
            <EmptyState icon={<ShieldCheck size={18} />} title="Review recorded research metadata"
              action={<Link href="/governance#audit" className="btn btn-secondary">Open audit view</Link>}>
              Reference IDs, modes, statuses and any guardrail or evaluation values the service reported, for requests recorded in this browser.
            </EmptyState>
          </Panel>
        )}
        </div>

        <div className="dash-column">
        <Panel title="Source Coverage" id="coverage-heading">
          <div className={`connection-line tone-${connection.tone}`}>
            <span className="status-dot" aria-hidden="true" />
            <div><strong>{connection.label}</strong><p>{connection.detail}</p></div>
          </div>
          <ul className="coverage-list">
            {counts.map(({ kind, count }) => (
              <li key={kind}>
                <span>{sourceGroupLabel(kind).replace(" Records", "")}</span>
                <span className="coverage-meta">
                  <span className="mono-meta">Dataset coverage: not verified</span>
                  <span className="mono-meta">{count} in your recorded briefs</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="fine-print">Dataset counts and reporting periods aren't reported by the research service, so none are shown.</p>
        </Panel>

        {can("saved") && (
          <Panel title="Saved Research" id="saved-heading" flush aside={<Link href="/saved" className="text-link">All saved</Link>}>
            {saved.length ? (
              <ul className="compact-list">
                {saved.map((r) => (
                  <li key={r.id}>
                    <Link href={`/brief/${r.id}`} className="row-link">{r.savedTitle}</Link>
                    <span className="mono-meta">{formatLocalTime(r.savedAt ?? r.recordedAt)} · {storageScopeLabel(r.persistence)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<BookMarked size={18} />} title="No saved briefs yet.">Save a research brief to keep it accessible from your workspace.</EmptyState>
            )}
          </Panel>
        )}

        <Panel title="Research Resources" id="resources-heading" flush>
          <ul className="resource-list">
            {can("sources") && <li><Link href="/sources" className="resource-link"><Library size={15} aria-hidden="true" />Source Library</Link></li>}
            {can("saved") && <li><Link href="/saved" className="resource-link"><BookMarked size={15} aria-hidden="true" />Saved Briefs</Link></li>}
            {can("history") && <li><Link href="/history" className="resource-link"><History size={15} aria-hidden="true" />Research History</Link></li>}
            <li><Link href="/governance" className="resource-link"><ShieldCheck size={15} aria-hidden="true" />Research Disclosures</Link></li>
          </ul>
        </Panel>
        </div>
      </div>
    </div>
  );
}
