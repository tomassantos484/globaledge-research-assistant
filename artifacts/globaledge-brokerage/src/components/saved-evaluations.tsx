import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AuditRecord, ResearchSource } from "@workspace/api-client-react";
import { AlertTriangle, ChevronLeft, ChevronRight, Database, RefreshCw, Search, X } from "lucide-react";
import { EmptyState, Tag } from "@/components/common";
import { ResearchMarkdown } from "@/components/research-markdown";
import { describeSavedError, useSavedEvaluationDetail, useSavedEvaluationPage } from "@/hooks/use-saved-evaluations";

export function formatStoredTime(value: string | null) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
}

const NA = <span className="is-unavailable">Not recorded</span>;

function score(value: number | null, max: number, digits: number) {
  return value === null ? NA : <span className="num">{value.toFixed(digits)}<span className="mono-meta"> / {max}</span></span>;
}

export function StatusTag({ record }: { record: AuditRecord }) {
  const s = record.evaluationStatus;
  const tone = s === "EVALUATED_WITH_EVIDENCE" || s === "EVALUATED_PRICE_ONLY" ? "positive"
    : s && /fail|error|invalid|rejected/i.test(s) ? "negative"
      : s ? "neutral" : "muted";
  return <Tag tone={tone}>{s ?? "Status not recorded"}</Tag>;
}

export function AttentionTag({ record }: { record: AuditRecord }) {
  return record.needsAttention
    ? <Tag tone="sample"><AlertTriangle size={11} aria-hidden="true" /> Review suggested</Tag>
    : null;
}

function ErrorBlock({ error, onRetry, testId }: { error: unknown; onRetry: () => void; testId: string }) {
  const info = describeSavedError(error);
  return (
    <div className="state-panel is-failure" role="alert" data-testid={testId}>
      <div className="failure-row">
        <AlertTriangle size={18} className="failure-icon" aria-hidden="true" />
        <div>
          <h2>{info.title}</h2>
          <p>{info.message}{info.status ? <span className="mono-meta"> (HTTP {info.status})</span> : null}</p>
          {info.status !== 503 && info.status !== 404 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry} data-testid={`${testId}-retry`}>
              <RefreshCw size={13} aria-hidden="true" /> Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="panel-body" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => <div key={i}><div className="skeleton w-86" /><div className="skeleton w-57" /></div>)}
    </div>
  );
}

/** Full browser: search, cursor pagination, current-page filter, detail. */
export function SavedEvaluationBrowser({ selectedId, onSelect }: { selectedId: number | null; onSelect: (id: number | null) => void }) {
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [limit, setLimit] = useState(10);
  const cursor = cursors[cursors.length - 1];
  const page = useSavedEvaluationPage({ limit, cursor, search });
  const data = page.data;
  const records = data?.records ?? [];
  const shown = attentionOnly ? records.filter((r) => r.needsAttention) : records;
  const pageIndex = cursors.length;

  function submit(e: FormEvent) {
    e.preventDefault();
    setSearch(draft.trim().slice(0, 200));
    setCursors([undefined]);
  }
  function clearSearch() { setDraft(""); setSearch(""); setCursors([undefined]); }

  return (
    <div className="saved-eval">
      <div className="toolbar">
        <form className="saved-search" role="search" onSubmit={submit}>
          <label className="search">
            <Search size={14} aria-hidden="true" />
            <span className="sr-only">Search saved evaluations</span>
            <input className="input" maxLength={200} placeholder="Search stored questions and answers" value={draft}
              onChange={(e) => setDraft(e.target.value)} data-testid="input-search-saved" />
          </label>
          <button type="submit" className="btn btn-secondary" data-testid="button-search-saved">Search</button>
          {search && <button type="button" className="btn btn-ghost" onClick={clearSearch} data-testid="button-clear-saved-search"><X size={14} aria-hidden="true" /> Clear</button>}
        </form>
        <button type="button" className="btn btn-secondary" aria-pressed={attentionOnly} onClick={() => setAttentionOnly((v) => !v)} data-testid="button-filter-attention">
          Review suggested only <span className="sr-only">(this page)</span>
        </button>
        <label className="saved-limit">
          <span className="field-sub">Per page</span>
          <select className="input" value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setCursors([undefined]); }} data-testid="select-saved-limit">
            {[10, 25].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-ghost toolbar-count" onClick={() => page.refetch()} disabled={page.isFetching} data-testid="button-refresh-saved">
          <RefreshCw size={14} className={page.isFetching ? "spin" : undefined} aria-hidden="true" /> {page.isFetching ? "Refreshing" : "Refresh"}
        </button>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {page.isFetching ? "Loading saved evaluations" : data ? `${shown.length} saved evaluations shown on page ${pageIndex}` : ""}
      </p>

      <div className="saved-split">
        <div className="saved-list-col">
          {page.isLoading ? <TableSkeleton /> : page.isError ? (
            <ErrorBlock error={page.error} onRetry={() => page.refetch()} testId="state-saved-error" />
          ) : !records.length ? (
            search ? (
              <EmptyState icon={<Search size={18} />} title="No stored evaluation matches" testId="state-saved-search-empty"
                action={<button type="button" className="btn btn-secondary" onClick={clearSearch}>Clear search</button>}>
                Nothing in the stored text matches "{search}". Search covers the saved record table only.
              </EmptyState>
            ) : (
              <EmptyState icon={<Database size={18} />} title="No saved evaluations yet" testId="state-saved-empty">
                Evaluations appear here after the research workflow stores them.
              </EmptyState>
            )
          ) : !shown.length ? (
            <EmptyState icon={<AlertTriangle size={18} />} title="No review suggestions on this page" testId="state-saved-filter-empty"
              action={<button type="button" className="btn btn-secondary" onClick={() => setAttentionOnly(false)}>Show all on this page</button>}>
              The filter applies only to the {records.length} records loaded on this page. Other pages may still contain suggestions.
            </EmptyState>
          ) : (
            <ul className="saved-list" data-testid="list-saved-evaluations">
              {shown.map((r) => {
                const id = Number(r.id);
                const selectable = Number.isSafeInteger(id) && id > 0;
                const on = selectable && id === selectedId;
                return (
                  <li key={r.id}>
                    <button type="button" className={`saved-row${on ? " is-selected" : ""}`} aria-current={on ? "true" : undefined}
                      disabled={!selectable} onClick={() => onSelect(id)} data-testid={`row-saved-${r.id}`}>
                      <span className="saved-row-q clamp-2">{r.question ?? <span className="is-unavailable">Question not recorded</span>}</span>
                      <span className="saved-row-meta">
                        <StatusTag record={r} />
                        <AttentionTag record={r} />
                        <span className="mono-meta">Row {r.id}</span>
                        <span className="mono-meta num">{formatStoredTime(r.recordedAt) ?? "Time not recorded"}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {data && (
            <div className="saved-pager">
              <button type="button" className="btn btn-sm btn-secondary" disabled={cursors.length <= 1 || page.isFetching}
                onClick={() => setCursors((c) => c.slice(0, -1))} data-testid="button-saved-prev">
                <ChevronLeft size={14} aria-hidden="true" /> Newer
              </button>
              <span className="mono-meta">Page {pageIndex} · {records.length} loaded{attentionOnly ? `, ${shown.length} shown` : ""}</span>
              <button type="button" className="btn btn-sm btn-secondary" disabled={!data.nextCursor || page.isFetching}
                onClick={() => data.nextCursor && setCursors((c) => [...c, data.nextCursor ?? undefined])} data-testid="button-saved-next">
                Older <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          )}
          {data && <p className="fine-print table-note">Newest first. Read from the saved record table at {formatStoredTime(data.fetchedAt) ?? "an unreported time"}; reads may be cached for up to 15 seconds. Totals for the whole table are not reported.</p>}
        </div>

        <SavedEvaluationDetail id={selectedId} onClose={() => onSelect(null)} />
      </div>
    </div>
  );
}

function sourceLabel(s: ResearchSource) {
  return s.title ?? s.documentName ?? s.recordId ?? s.id;
}

export function SavedEvaluationDetail({ id, onClose }: { id: number | null; onClose: () => void }) {
  const detail = useSavedEvaluationDetail(id);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [activeSource, setActiveSource] = useState<string | null>(null);

  useEffect(() => { setActiveSource(null); }, [id]);
  useEffect(() => { if (detail.data && id) headingRef.current?.focus(); }, [detail.data, id]);
  useEffect(() => {
    if (!activeSource) return;
    document.getElementById(`saved-src-${activeSource}`)?.focus();
  }, [activeSource]);

  if (!id) {
    return (
      <aside className="saved-detail" aria-label="Saved evaluation detail">
        <EmptyState icon={<Database size={18} />} title="Select a saved evaluation" testId="state-saved-detail-idle">
          The stored answer, retrieved passages, and quality assessment appear here.
        </EmptyState>
      </aside>
    );
  }

  return (
    <aside className="saved-detail" aria-labelledby="saved-detail-heading" data-testid="panel-saved-detail">
      {detail.isLoading ? <TableSkeleton /> : detail.isError ? (
        <ErrorBlock error={detail.error} onRetry={() => detail.refetch()} testId="state-saved-detail-error" />
      ) : detail.data ? (() => {
        const d = detail.data;
        const r = d.record;
        return (
          <div className="saved-detail-body">
            <div className="saved-detail-head">
              <h2 id="saved-detail-heading" ref={headingRef} tabIndex={-1}>Saved evaluation <span className="mono">#{r.id}</span></h2>
              <button type="button" className="icon-btn" aria-label="Close detail" onClick={onClose} data-testid="button-close-saved-detail"><X size={15} /></button>
            </div>
            <p className="brief-question">{r.question ?? <span className="is-unavailable">Question not recorded</span>}</p>
            <div className="saved-tags"><StatusTag record={r} /><AttentionTag record={r} /></div>
            {r.needsAttention && r.reviewReasons.length > 0 && (
              <div className="notice notice-sample">
                <AlertTriangle size={15} aria-hidden="true" />
                <div><p><strong>Why review is suggested</strong> (derived from stored values, not a compliance verdict)</p>
                  <ul className="saved-reasons">{r.reviewReasons.map((x) => <li key={x}>{x}</li>)}</ul></div>
              </div>
            )}

            <dl className="detail-list saved-facts" data-testid="list-saved-quality">
              <div><dt>Recorded</dt><dd className="num">{formatStoredTime(r.recordedAt) ?? NA}</dd></div>
              <div><dt>Stored reference</dt><dd>{r.originalReference ? <code>{r.originalReference}</code> : NA}</dd></div>
              <div><dt>Groundedness</dt><dd>{score(r.groundedness, 5, 1)}</dd></div>
              <div><dt>Context precision</dt><dd>{score(r.contextPrecision, 1, 2)}</dd></div>
              <div><dt>Relevant chunks</dt><dd className="num">{r.relevantChunks === null || r.totalUniqueChunks === null ? (r.relevantChunks ?? NA) : `${r.relevantChunks} of ${r.totalUniqueChunks}`}</dd></div>
              <div><dt>Unsupported claims</dt><dd className="num">{r.unsupportedClaimCount ?? NA}</dd></div>
              <div><dt>Retrieved passages</dt><dd className="num">{r.passageCount ?? NA}</dd></div>
              <div><dt>Guardrails, role, response time</dt><dd>{NA}</dd></div>
            </dl>
            <p className="fine-print">The stored reference is the workflow's own value and may not match an app request ID.</p>

            <section className="saved-section" aria-labelledby="saved-answer-h">
              <h3 id="saved-answer-h">Stored answer</h3>
              {d.answer ? (
                <div className="answer-body markdown-answer" data-testid="text-saved-answer">
                  <ResearchMarkdown text={d.answer} sources={d.sources} onSelect={setActiveSource} />
                </div>
              ) : <p className="is-unavailable">No answer text was stored for this evaluation.</p>}
            </section>

            {d.groundednessReason && (
              <section className="saved-section" aria-labelledby="saved-reason-h">
                <h3 id="saved-reason-h">Groundedness reasoning</h3>
                <p className="body-sm">{d.groundednessReason}</p>
              </section>
            )}

            <section className="saved-section" aria-labelledby="saved-claims-h">
              <h3 id="saved-claims-h">Unsupported claims <span className="count">{d.unsupportedClaims.length}</span></h3>
              {d.unsupportedClaims.length ? (
                <ul className="saved-claims">{d.unsupportedClaims.map((c, i) => (
                  <li key={i}><strong>{c.claim}</strong>{c.reason && <span className="cell-sub">{c.reason}</span>}</li>
                ))}</ul>
              ) : <p className="body-sm">{r.unsupportedClaimCount === 0
                ? "The evaluator reported zero unsupported claims."
                : "Individual unsupported-claim details were not recorded or could not be read."}</p>}
            </section>

            <section className="saved-section" aria-labelledby="saved-src-h">
              <h3 id="saved-src-h">Retrieved passages <span className="count">{d.sources.length}</span></h3>
              <p className="fine-print">Retrieved passages are not necessarily citations. Price evidence is not kept in this table, so an empty list does not mean the answer had no evidence.</p>
              {d.sources.length ? (
                <ul className="saved-sources">{d.sources.map((s) => {
                  const a = d.assessments.find((x) => x.chunkId === s.id || x.chunkId === s.recordId);
                  return (
                    <li key={s.id} id={`saved-src-${s.id}`} tabIndex={-1} className={activeSource === s.id ? "is-active" : undefined} data-testid={`saved-source-${s.id}`}>
                      <div className="saved-src-top">
                        <code className="mono-meta">{s.id}</code>
                        <Tag tone="muted">{s.kind}</Tag>
                        {a && <Tag tone={a.relevant === true ? "positive" : a.relevant === false ? "negative" : "muted"}>{a.relevant === true ? "Judged relevant" : a.relevant === false ? "Judged not relevant" : "Relevance not recorded"}</Tag>}
                      </div>
                      <strong className="saved-src-title">{sourceLabel(s)}</strong>
                      {s.url && <a className="text-link saved-source-link" href={s.url} target="_blank" rel="noopener noreferrer">Open recorded source</a>}
                      <span className="cell-sub">{[s.company, s.publisher, s.fiscalQuarter, s.date, s.page != null ? `p. ${s.page}` : null].filter(Boolean).join(" · ") || "Source metadata not recorded"}</span>
                      {s.excerpt && <p className="saved-excerpt">{s.excerpt}</p>}
                      {a?.reason && <p className="fine-print">Assessment: {a.reason}</p>}
                    </li>
                  );
                })}</ul>
              ) : <p className="is-unavailable">No passages were stored with this record.</p>}
            </section>

            {d.notes.length > 0 && (
              <section className="saved-section" aria-labelledby="saved-notes-h">
                <h3 id="saved-notes-h">Storage notes</h3>
                <ul className="saved-reasons">{d.notes.map((n) => <li key={n}>{n}</li>)}</ul>
              </section>
            )}
          </div>
        );
      })() : null}
    </aside>
  );
}
