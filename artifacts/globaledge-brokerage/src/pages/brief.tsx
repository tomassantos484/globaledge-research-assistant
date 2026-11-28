import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import type { ResearchResult } from "@workspace/api-client-react";
import { BookMarked, Check, ChevronDown, Copy, FileSearch, Info, Plus, Printer, ShieldAlert } from "lucide-react";
import { EmptyState, PageHeader, Tag, usePageTitle } from "@/components/common";
import { CitationText, SourceCard } from "@/components/evidence";
import { useResearchStore, storageScopeLabel } from "@/lib/research-store";
import { useAccess } from "@/lib/demo-access";
import { useToast } from "@/hooks/use-toast";
import {
  FIXTURE_LABEL,
  SOURCE_KINDS,
  buildBriefText,
  citedIds,
  formatLocalTime,
  outcomeLabel,
  sourceGroupLabel,
  structureAnswer,
} from "@/lib/research";

type Metric = NonNullable<ResearchResult["evaluation"]["overall"]>;

function MetricRow({ label, value }: { label: string; value: Metric | null }) {
  const shown = value?.value ?? null;
  return (
    <div className="metric-row">
      <span>{label}</span>
      <strong className="num">
        {shown === null ? "Not reported" : `${shown}${value?.scaleMin !== null && value?.scaleMax !== null ? ` / ${value?.scaleMin}-${value?.scaleMax}` : ""}`}
      </strong>
      {value?.method && <small>Method: {value.method}</small>}
      {value?.explanation && <small>{value.explanation}</small>}
    </div>
  );
}

export default function BriefPage() {
  const params = useParams<{ id: string }>();
  const { getRecord, save, unsave } = useResearchStore();
  const { can } = useAccess();
  const record = getRecord(params.id ?? "");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const result = record?.result ?? null;
  const evaluationDetails = result?.evaluation.details;
  const outcome = record?.outcome;
  const answerVisible = outcome === "answered" && !!result?.answer;
  const answerText = answerVisible ? result!.answer! : "";
  const structured = useMemo(() => structureAnswer(answerText), [answerText]);
  const insufficientText = outcome === "insufficient" ? result?.answer ?? null : null;

  if (!record || !result) {
    return (
      <div className="page-narrow">
        <PageHeaderMissing />
      </div>
    );
  }

  const sample = result.mode === "fixture";
  const unmatched = citedIds(answerText).filter((id) => !result.sources.some((s) => s.id === id));
  const missingDates = result.sources.filter((s) => !s.date).length;
  const missingUrls = result.sources.filter((s) => !s.url).length;
  const canSave = can("saved") && (outcome === "answered" || outcome === "insufficient");

  const focusSource = (id: string) => {
    setSelected(id);
    const el = document.getElementById(`source-${id}`);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  };

  const copy = async () => {
    if (!answerVisible) return;
    try {
      await navigator.clipboard.writeText(buildBriefText(result, answerText, { company: record.company, recordedAt: record.recordedAt }));
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 1800);
    } catch {
      setCopyState("failed");
    }
  };

  const toggleSave = () => {
    if (record.saved) {
      unsave(record.id);
      toast({ title: "Removed from Saved Briefs" });
    } else {
      save(record.id);
      toast({
        title: "Brief saved",
        description: record.persistence === "local"
          ? "Saved in this browser as sample content. Not organizational storage."
          : "Saved for this session only. It clears on reload or sign-out.",
      });
    }
  };

  const statusTone = outcome === "answered" ? "positive" : outcome === "blocked" ? "negative" : "muted";

  return (
    <div className="page-wide brief">
      <PageHeader
        title="Research Brief"
        actions={
          <div className="btn-row no-print">
            {answerVisible && (
              <button type="button" className="btn btn-secondary" data-testid="button-copy-answer" onClick={() => void copy()}>
                {copyState === "copied" ? <Check size={15} /> : <Copy size={15} />}
                {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy unavailable" : "Copy Brief"}
              </button>
            )}
            <button type="button" className="btn btn-secondary" data-testid="button-print" onClick={() => window.print()}>
              <Printer size={15} /> Print
            </button>
            {canSave && (
              <button type="button" className="btn btn-secondary" data-testid="button-save-brief" aria-pressed={record.saved} onClick={toggleSave}>
                <BookMarked size={15} /> {record.saved ? "Saved" : "Save Brief"}
              </button>
            )}
            {can("research") && (
              <button type="button" className="btn btn-primary" data-testid="button-new-research" onClick={() => navigate("/research")}>
                <Plus size={15} /> New Research
              </button>
            )}
          </div>
        }
      />

      {sample && (
        <div className="notice notice-sample" role="note" data-testid="notice-fixture-brief">
          <Info size={16} aria-hidden="true" />
          <p><strong>{FIXTURE_LABEL}</strong> This brief and its sources are illustrative. Don't use them as research.</p>
        </div>
      )}

      <section className="brief-meta panel" aria-label="Brief metadata">
        <p className="brief-question" data-testid="text-brief-question">{record.question}</p>
        <dl className="meta-grid">
          <div><dt>Company or ticker</dt><dd>{record.company || "Not specified"}</dd></div>
          <div><dt>Research reference</dt><dd className="mono"><code>{result.runId || result.requestId}</code></dd></div>
          <div><dt>Date generated</dt><dd className="is-unavailable">Not reported by service</dd></div>
          <div><dt>Recorded locally</dt><dd className="num">{formatLocalTime(record.recordedAt)}</dd></div>
          <div><dt>Data reference period</dt><dd className={result.referencePeriod ? "" : "is-unavailable"}>{result.referencePeriod || "Not provided"}</dd></div>
          <div><dt>Research status</dt><dd><Tag tone={statusTone} testId={`state-${outcome}`}>{outcomeLabel(record.outcome)}</Tag></dd></div>
        </dl>
        {(record.dateFrom || record.dateTo) && (
          <p className="fine-print">Your noted date range: {record.dateFrom || "open"} to {record.dateTo || "open"} (not sent to the research service).</p>
        )}
      </section>

      <div className="brief-grid">
        <div className="brief-main">
          <section className="panel" aria-labelledby="summary-heading">
            <div className="panel-head"><h2 id="summary-heading">Executive Summary</h2></div>
            <div className="panel-body">
              {outcome === "blocked" ? (
                <div className="withheld" data-testid="text-blocked-answer-hidden">
                  <ShieldAlert size={18} aria-hidden="true" />
                  <div>
                    <p><strong>This request was blocked by a guardrail.</strong> The answer is hidden and can't be copied or saved.</p>
                    {result.guardrails.safeMessage && <p>{result.guardrails.safeMessage}</p>}
                  </div>
                </div>
              ) : answerVisible ? (
                <div className="answer-body" data-testid="text-answer">
                  {structured.paragraphs.map((p, i) => (
                    <p key={i}><CitationText text={p} sources={result.sources} onSelect={focusSource} /></p>
                  ))}
                  {!structured.paragraphs.length && <p className="is-unavailable">The response contained only itemised findings, listed below.</p>}
                </div>
              ) : (
                <div data-testid="text-insufficient-answer" className="answer-body">
                  <p className="evidence-gap-lead">The records don't support a full answer.</p>
                  <p>{insufficientText || result.guardrails.safeMessage || "No answer was returned. Available evidence and limitations are listed below."}</p>
                </div>
              )}
            </div>
          </section>

          {answerVisible && (
            <section className="panel" aria-labelledby="findings-heading">
              <div className="panel-head"><h2 id="findings-heading">Key Findings</h2></div>
              <div className="panel-body">
                {structured.findings.length ? (
                  <ul className="findings">
                    {structured.findings.map((f, i) => (
                      <li key={i}><CitationText text={f} sources={result.sources} onSelect={focusSource} /></li>
                    ))}
                  </ul>
                ) : (
                  <p className="is-unavailable" data-testid="text-findings-unavailable">
                    The response didn't itemise findings. GlobalEdge doesn't extract or rewrite findings from the summary, so none are listed here.
                  </p>
                )}
              </div>
            </section>
          )}

          <section className="panel" aria-labelledby="sources-heading">
            <div className="panel-head">
              <h2 id="sources-heading">Supporting Evidence <span className="count">{result.sources.length}</span></h2>
              <span className="mono-meta">Select a citation to focus its record</span>
            </div>
            <div className="panel-body">
              {result.sources.length ? (
                SOURCE_KINDS.map((kind) => {
                  const group = result.sources.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === kind);
                  return (
                    <div className="evidence-group" key={kind}>
                      <h3>{sourceGroupLabel(kind)} <span className="count">{group.length}</span></h3>
                      {group.length ? (
                        <div className="source-stack">
                          {group.map(({ s, i }) => (
                            <SourceCard key={`${s.id}-${i}`} source={s} index={i} isSelected={selected === s.id} sample={sample} />
                          ))}
                        </div>
                      ) : (
                        <p className="fine-print">No {sourceGroupLabel(kind).toLowerCase()} returned for this request.</p>
                      )}
                    </div>
                  );
                })
              ) : (
                <EmptyState icon={<FileSearch size={18} />} title="No source records returned" testId="state-no-sources">
                  Source evidence wasn't included in this response. Treat any statement above as unsupported.
                </EmptyState>
              )}
            </div>
          </section>

          <section className="panel" aria-labelledby="risks-heading">
            <div className="panel-head"><h2 id="risks-heading">Risks &amp; Limitations</h2></div>
            <div className="panel-body risks">
              <div>
                <h3>Factual basis</h3>
                <p>Statements are only as reliable as the {result.sources.length} source record{result.sources.length === 1 ? "" : "s"} returned. Historical datasets only: no current prices, future outcomes, or investment recommendations.</p>
              </div>
              <div>
                <h3>Analytical interpretation</h3>
                <p>Sentiment classifications, causal explanations and comparisons in the summary are generated interpretation. Verify them against the cited records before client use.</p>
              </div>
              <div>
                <h3>Evidence gaps</h3>
                <ul>
                  {result.sources.length === 0 && <li>No supporting records were returned.</li>}
                  {missingDates > 0 && <li>{missingDates} source{missingDates === 1 ? " is" : "s are"} missing a date.</li>}
                  {missingUrls > 0 && <li>{missingUrls} source{missingUrls === 1 ? " has" : "s have"} no original link.</li>}
                  {unmatched.length > 0 && <li>Citations without a matching record: {unmatched.join(", ")}.</li>}
                  {!result.referencePeriod && <li>The service didn't report a reference period.</li>}
                  {result.evaluation.status !== "complete" && <li>No completed quality evaluation for this run.</li>}
                  {result.sources.length > 0 && missingDates === 0 && missingUrls === 0 && unmatched.length === 0 && result.referencePeriod && result.evaluation.status === "complete" && <li>No metadata gaps detected in returned records.</li>}
                </ul>
              </div>
              {result.warnings.length > 0 && (
                <div className="warnings">
                  <h3>Service warnings</h3>
                  <ul>{result.warnings.map((w, i) => <li key={`${i}-${w}`}>{w}</li>)}</ul>
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="brief-aside">
          <section className="panel" aria-labelledby="details-heading">
            <div className="panel-head"><h2 id="details-heading">Research Details</h2></div>
            <div className="panel-body">
              <dl className="detail-list">
                <div><dt>Research reference</dt><dd className="mono"><code>{result.runId || result.requestId}</code></dd></div>
                <div><dt>Mode</dt><dd>{sample ? "Sample (fixture)" : "Research service"}</dd></div>
                <div><dt>Date generated</dt><dd className="is-unavailable">Not reported</dd></div>
                <div><dt>Recorded locally</dt><dd className="num">{formatLocalTime(record.recordedAt)}</dd></div>
                <div><dt>Reference period</dt><dd>{result.referencePeriod || "Not provided"}</dd></div>
                <div><dt>Retrieved sources</dt><dd className="num">{result.sources.length}</dd></div>
                <div><dt>Response time</dt><dd className="num">{result.backendElapsedMs === null ? "Not reported" : `${result.backendElapsedMs.toLocaleString()} ms`}</dd></div>
                <div><dt>Evaluation status</dt><dd>{result.evaluation.status}</dd></div>
                {evaluationDetails?.rawStatus && <div><dt>Workflow status</dt><dd>{evaluationDetails.rawStatus}</dd></div>}
                {evaluationDetails?.evaluatedAt && <div><dt>Evaluated at</dt><dd>{new Date(evaluationDetails.evaluatedAt).toLocaleString()}</dd></div>}
                <div><dt>Input guardrail</dt><dd>{result.guardrails.input.replace("_", " ")}</dd></div>
                <div><dt>Output guardrail</dt><dd>{result.guardrails.output.replace("_", " ")}</dd></div>
                <div><dt>Quality score storage</dt><dd>{result.evaluationStorageStatus.replaceAll("_", " ")}</dd></div>
                {evaluationDetails?.storageRowId && <div><dt>Evaluation row</dt><dd className="mono">{evaluationDetails.storageRowId}</dd></div>}
                {result.evaluation.verdict && <div><dt>Evaluation verdict</dt><dd>{result.evaluation.verdict}</dd></div>}
                <div><dt>Stored</dt><dd>{storageScopeLabel(record.persistence)}</dd></div>
              </dl>
              <div className="quality no-print">
                <button type="button" className="quality-toggle" aria-expanded={qualityOpen} aria-controls={qualityOpen ? "quality-details" : undefined}
                  onClick={() => setQualityOpen((o) => !o)} data-testid="button-quality-accordion">
                  <span>Quality review: {result.evaluation.status === "complete" ? "evaluation available" : result.evaluation.status === "partial" ? "partial evaluation" : "unavailable for this run"}</span>
                  <ChevronDown size={15} className={qualityOpen ? "rot" : ""} aria-hidden="true" />
                </button>
                {qualityOpen && (
                  <div id="quality-details" data-testid="panel-quality" className="quality-content">
                    {result.evaluation.status !== "complete" && (
                      <p>The service didn't return a complete quality review. Any valid returned scores are shown below.</p>
                    )}
                      <>
                        <MetricRow label="Groundedness" value={result.evaluation.groundedness} />
                        {result.evaluation.answerRelevance && <MetricRow label="Answer relevance" value={result.evaluation.answerRelevance} />}
                        <MetricRow label="Context precision" value={result.evaluation.contextPrecision} />
                        {evaluationDetails && (
                          <>
                            <p className="fine-print">These are model judgments, not verification of accuracy or investment suitability.</p>
                            {evaluationDetails.evidenceStatus === "PRICE_ONLY" && <p>Context precision is not applicable to price-only evidence.</p>}
                            <p>Distinct relevant passages: {evaluationDetails.relevantChunks ?? "Not reported"} / {evaluationDetails.totalUniqueChunks ?? "Not reported"}</p>
                            <p>Relevant retrieval hits: {evaluationDetails.relevantRetrievalHits ?? "Not reported"} / {evaluationDetails.totalRetrievalHits ?? "Not reported"}. Repeated hits are separate from distinct-passage precision.</p>
                            <h3>Unsupported claims ({evaluationDetails.unsupportedClaimCount ?? "not reported"})</h3>
                            {evaluationDetails.unsupportedClaims.length ? (
                              <ul>{evaluationDetails.unsupportedClaims.map((claim, index) => <li key={index}>{claim}</li>)}</ul>
                            ) : <p>None listed by the workflow. This does not independently verify the answer.</p>}
                            {!!evaluationDetails.chunkAssessments.length && <>
                              <h3>Passage relevance</h3>
                              <ul>{evaluationDetails.chunkAssessments.map(a => <li key={a.chunkId}>
                                <button type="button" className="citation-link" onClick={() => focusSource(a.chunkId)} aria-label={`View retrieved passage ${a.chunkId}`}>{a.chunkId}</button>
                                {": "}{a.relevant === null ? "Not assessed" : a.relevant ? "Relevant" : "Not relevant"}{a.reason ? ` — ${a.reason}` : ""}
                              </li>)}</ul>
                            </>}
                            {!!evaluationDetails.warnings.length && <><h3>Evaluation warnings</h3><ul>{evaluationDetails.warnings.map((w, index) => <li key={index}>{w}</li>)}</ul></>}
                          </>
                        )}
                        {result.evaluation.judgeModel && (
                          <p className="fine-print">Judge: {result.evaluation.judgeModel}{result.evaluation.rubricVersion ? ` · Rubric ${result.evaluation.rubricVersion}` : ""}</p>
                        )}
                      </>
                  </div>
                )}
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function PageHeaderMissing() {
  usePageTitle("Research Brief");
  return (
    <>
      <h1 id="page-title" tabIndex={-1} className="page-title-plain">Research Brief</h1>
      <EmptyState icon={<FileSearch size={18} />} title="This brief isn't available" testId="state-brief-missing"
        action={<Link href="/history" className="btn btn-secondary">Open Research History</Link>}>
        Briefs from live or custom questions are kept in memory for this session only, so they clear on reload, sign-out, or under a different role. Failed and withheld requests don't produce a viewable brief.
      </EmptyState>
    </>
  );
}

