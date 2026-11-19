import { useEffect, useState, type KeyboardEvent } from "react";
import { Link } from "wouter";
import { AlertCircle, ArrowRight, Check, Clock3, FileText, LoaderCircle, RotateCw } from "lucide-react";
import { PageHeader, Panel, useConnectionState } from "@/components/common";
import { useResearchStore } from "@/lib/research-store";
import { FIXTURE_LABEL, SHORTCUTS, SOURCE_KINDS, TEMPLATE_META, shortcutSlug, sourceGroupLabel } from "@/lib/research";

const FAILURE_TITLES = {
  configuration: "Research is not configured",
  invalid: "Could not verify the response",
  timeout: "Request timed out",
  upstream: "Research request failed",
} as const;

function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  return <span className="elapsed mono-meta"><Clock3 size={14} aria-hidden="true" />{Math.max(0, Math.floor((now - startedAt) / 1000))}s elapsed</span>;
}

export default function ResearchPage() {
  const { draft, setDraft, active, submit, resetActive, getRecord, records } = useResearchStore();
  const connection = useConnectionState(records.some((record) => record.result?.mode === "live"));
  const loading = active.kind === "loading";
  const max = connection.maxLength;
  const tooLong = draft.question.length > max;
  const empty = draft.question.trim().length === 0;
  const [touched, setTouched] = useState(false);
  const dateInvalid = !!draft.dateFrom && !!draft.dateTo && draft.dateFrom > draft.dateTo;
  const selectedTemplate = SHORTCUTS.find((s) => s.prompt === draft.question)?.label ?? null;
  const readyRecord = active.kind === "ready" ? getRecord(active.recordId) : undefined;

  const run = () => {
    setTouched(true);
    if (loading || empty || tooLong || dateInvalid) return;
    submit({ missingConfiguration: connection.missingConfiguration });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      run();
    }
  };
  const toggleKind = (kind: (typeof SOURCE_KINDS)[number]) =>
    setDraft({ sourceKinds: draft.sourceKinds.includes(kind) ? draft.sourceKinds.filter((k) => k !== kind) : [...draft.sourceKinds, kind] });

  const announcement = loading ? "Research in progress. Waiting for a research response." : active.kind === "ready" ? "Research brief ready." : "";

  return (
    <div className="page-wide">
      <PageHeader
        title="Research Workspace"
        subtitle="Search financial news, SEC filings, and historical market records through natural-language research."
        actions={
          <div className={`connection-chip tone-${connection.tone}`} data-testid="status-connection" title={connection.detail}>
            <span className="status-dot" aria-hidden="true" />{connection.label}
          </div>
        }
      />
      {connection.fixture && (
        <div className="notice notice-sample" role="note" data-testid="notice-fixture-mode">
          <FileText size={16} aria-hidden="true" />
          <p><strong>{FIXTURE_LABEL}</strong> The research service is running with illustrative responses. They show how a brief is structured and are not genuine research.</p>
        </div>
      )}

      <div className="workspace-grid">
        <section className="panel composer" aria-labelledby="composer-heading">
          <div className="panel-head"><h2 id="composer-heading">Research request</h2><span className="mono-meta">Ctrl / Cmd + Enter to run</span></div>
          <div className="panel-body">
            <label htmlFor="research-question" className="field-label">Research Question</label>
            <textarea
              id="research-question"
              data-testid="input-research-question"
              className="input textarea"
              aria-describedby={`question-help question-counter${tooLong || (touched && empty) ? " question-error" : ""}`}
              aria-invalid={tooLong || (touched && empty) || undefined}
              maxLength={max + 1}
              disabled={loading}
              placeholder="Enter a question about a company, market development, regulatory filing, or historical price trend."
              value={draft.question}
              onChange={(e) => setDraft({ question: e.target.value })}
              onKeyDown={onKeyDown}
              rows={5}
            />
            <div className="field-row-between">
              <p id="question-help" className="field-help">Include a company, topic, or date range to narrow your research.</p>
              <span id="question-counter" className={`mono-meta counter ${tooLong ? "is-error" : ""}`} data-testid="text-question-counter">
                {draft.question.length.toLocaleString()} / {max.toLocaleString()}<span className="sr-only"> characters</span>
              </span>
            </div>
            {tooLong && <p id="question-error" className="field-error" role="alert">Keep your question within {max.toLocaleString()} characters.</p>}
            {!tooLong && touched && empty && <p id="question-error" className="field-error" role="alert">Enter a research question before running research.</p>}

            <div className="filters">
              <div className="filters-head">
                <span className="field-label">Optional context</span>
                <span className="fine-print" id="filters-note">Recorded with the brief for your reference. Not sent to the research service, which receives the question only.</span>
              </div>
              <div className="filter-grid">
                <label className="field">
                  <span className="field-sub">Company or ticker</span>
                  <input className="input" value={draft.company} disabled={loading} onChange={(e) => setDraft({ company: e.target.value })} placeholder="e.g. AAPL" data-testid="input-company" aria-describedby="filters-note" />
                </label>
                <label className="field">
                  <span className="field-sub">From</span>
                  <input type="date" className="input" value={draft.dateFrom} disabled={loading} onChange={(e) => setDraft({ dateFrom: e.target.value })} data-testid="input-date-from" aria-invalid={dateInvalid || undefined} aria-describedby={dateInvalid ? "date-error" : undefined} />
                </label>
                <label className="field">
                  <span className="field-sub">To</span>
                  <input type="date" className="input" value={draft.dateTo} disabled={loading} onChange={(e) => setDraft({ dateTo: e.target.value })} data-testid="input-date-to" aria-invalid={dateInvalid || undefined} aria-describedby={dateInvalid ? "date-error" : undefined} />
                </label>
              </div>
              {dateInvalid && <p id="date-error" className="field-error" role="alert">The start date must be on or before the end date.</p>}
              <div className="source-toggles" role="group" aria-label="Source types">
                <span className="field-sub">Source types</span>
                {SOURCE_KINDS.map((kind) => {
                  const on = draft.sourceKinds.includes(kind);
                  return (
                    <button key={kind} type="button" className={`toggle-chip ${on ? "is-on" : ""}`} aria-pressed={on} disabled={loading}
                      onClick={() => toggleKind(kind)} data-testid={`toggle-source-${kind}`}>
                      <span className="check-box" aria-hidden="true">{on && <Check size={11} />}</span>
                      {sourceGroupLabel(kind).replace(" Records", "").replace("Historical Price", "Historical Prices")}
                    </button>
                  );
                })}
              </div>
              <p className="fine-print">Retrieval filtering requires a research connection that accepts filters. Briefs still show every source returned, grouped by type.</p>
            </div>
          </div>
          <div className="panel-foot">
            <button type="button" className="btn btn-ghost" disabled={loading || (empty && !draft.company && !draft.dateFrom && !draft.dateTo)}
              onClick={() => { setDraft({ question: "", company: "", dateFrom: "", dateTo: "" }); setTouched(false); }} data-testid="button-clear-question">
              Clear
            </button>
            <button type="button" className="btn btn-primary" data-testid="button-submit-question" onClick={run}
              disabled={loading || tooLong || connection.loading}>
              {loading ? <><LoaderCircle className="spin" size={15} aria-hidden="true" /> Researching</> : <>Run Research <ArrowRight size={15} aria-hidden="true" /></>}
            </button>
          </div>
        </section>

        <Panel title="Suggested Research Queries" id="templates-heading" flush aside={<span className="mono-meta">Edit before running</span>}>
          <ul className="template-list" role="group" aria-label="Suggested research queries">
            {SHORTCUTS.map((s) => (
              <li key={s.label}>
                <button type="button" className={`template-row ${selectedTemplate === s.label ? "is-selected" : ""}`}
                  aria-pressed={selectedTemplate === s.label} disabled={loading}
                  data-testid={`button-shortcut-${shortcutSlug(s.label)}`}
                  onClick={() => { setDraft({ question: s.prompt, company: TEMPLATE_META[s.label].symbol }); setTouched(false); document.getElementById("research-question")?.focus(); }}>
                  <span className="ticker">{TEMPLATE_META[s.label].symbol}</span>
                  <span className="template-text">
                    <span className="template-name">{s.label}</span>
                    <span className="template-prompt">{s.prompt}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <p className="sr-only" role="status" aria-atomic="true">{announcement}</p>

      {active.kind === "loading" && (
        <section className="panel state-panel" data-testid="state-loading" aria-label="Research in progress">
          <div className="state-head">
            <h2>Waiting for a research response</h2>
            <Elapsed startedAt={active.startedAt} />
          </div>
          <div className="skeleton w-86" /><div className="skeleton w-57" />
          <div className="skeleton-cols"><div className="skeleton block" /><div className="skeleton block" /><div className="skeleton block" /></div>
          <p className="preserved-question"><span>Question</span>{active.question}</p>
          <p className="fine-print">You can move to other pages; this request keeps running and its brief will be listed in Research History.</p>
        </section>
      )}

      {active.kind === "failure" && (
        <section className="panel state-panel is-failure" role="alert" data-testid={`state-${active.failure}`}>
          <div className="failure-row">
            <AlertCircle size={20} aria-hidden="true" className="failure-icon" />
            <div>
                            <h2>{active.sample ? (active.failure === "invalid" ? "Sample response error" : "Sample service error") : FAILURE_TITLES[active.failure]}</h2>
              <p>{active.sample && <strong>{FIXTURE_LABEL} </strong>}{active.message}</p>
              <p className="preserved-question"><span>Your question</span>{draft.question}</p>
              <p className="mono-meta">Research reference <code>{active.requestId || "Not sent"}</code></p>
              {active.failure !== "configuration" && (
                <button type="button" className="btn btn-secondary" onClick={run} disabled={connection.missingConfiguration || empty || tooLong} data-testid="button-retry">
                  <RotateCw size={14} aria-hidden="true" /> Retry this question
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {active.kind === "ready" && readyRecord && (
        <section className="panel state-panel is-ready" data-testid="state-brief-ready">
          <div className="failure-row">
            <Check size={20} aria-hidden="true" className="ready-icon" />
            <div>
                            <h2>Research brief ready</h2>
              <p className="clamp-2">{readyRecord.question}</p>
              <div className="btn-row">
                <Link href={`/brief/${readyRecord.id}`} className="btn btn-primary" data-testid="link-open-brief">Open Research Brief <ArrowRight size={15} aria-hidden="true" /></Link>
                <button type="button" className="btn btn-ghost" onClick={resetActive}>Dismiss</button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
