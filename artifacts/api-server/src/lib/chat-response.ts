import {
  AskGlobalEdgeResponse,
  type ResearchQuestion,
  type ResearchResult,
  type ResearchSource,
} from "@workspace/api-zod";

type RecordValue = Record<string, unknown>;
const record = (v: unknown): v is RecordValue =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): string | null => typeof v === "string" ? v : null;
const number = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const count = (v: unknown): number | null =>
  Number.isInteger(v) && (v as number) >= 0 ? v as number : null;
const date = (v: unknown): string | null =>
  typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null;
const identifier = (v: unknown): string | null =>
  typeof v === "string" || typeof v === "number" ? String(v) : null;

export class ChatResponseError extends Error {}

/** Validate only the observed, versioned final-workflow contract. No guessed envelopes. */
export function normalizeChatResponse(
  payload: unknown,
  request: ResearchQuestion,
  elapsedMs: number,
): ResearchResult {
  if (!record(payload) || !record(payload.integration)) {
    throw new ChatResponseError("The final workflow did not return its integration object.");
  }
  const i = payload.integration;
  if (i.schema_version !== 1 || i.session_id !== request.requestId ||
      i.question !== request.question) {
    throw new ChatResponseError("The final workflow response version or request correlation is invalid.");
  }
  if (typeof payload.output !== "string" || !payload.output.trim() ||
      payload.output !== i.answer) {
    throw new ChatResponseError("The final workflow returned inconsistent answer fields.");
  }
  if (!Array.isArray(i.retrieved_chunks) || !Array.isArray(i.price_records)) {
    throw new ChatResponseError("The final workflow omitted its structured evidence arrays.");
  }
  const warnings: string[] = [];
  const sources: ResearchSource[] = [];
  const ids = new Set<string>();
  for (const item of i.retrieved_chunks) {
    if (!record(item) || typeof item.chunk_id !== "string" ||
        !/^C[1-9]\d*$/.test(item.chunk_id) || ids.has(item.chunk_id) ||
        typeof item.content !== "string") {
      throw new ChatResponseError("The final workflow returned invalid or duplicate evidence chunks.");
    }
    ids.add(item.chunk_id);
    const m = record(item.metadata) ? item.metadata : {};
    const tool = `${text(item.tool) ?? ""} ${text(m.source_type) ?? ""}`.toLowerCase();
    const kind = /sec|filing/.test(tool) ? "filing" : /news/.test(tool) ? "news" : null;
    if (!kind) {
      warnings.push(`Retrieved chunk ${item.chunk_id} has an unrecognized source type and was not classified.`);
      continue;
    }
    let url: string | null = null;
    if (typeof m.url === "string" && m.url) {
      try {
        const parsed = new URL(m.url);
        if (["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password) url = parsed.href;
      } catch { /* Invalid links are displayed as unavailable. */ }
      if (!url) warnings.push(`An unsafe or invalid link was omitted for ${item.chunk_id}.`);
    }
    const page = count(m.page_start ?? m.page);
    sources.push({
      id: item.chunk_id, kind,
      title: text(m.title) ?? text(m.section_title),
      documentName: text(m.document_name) ?? text(m.source),
      publisher: text(m.publisher) ?? text(m.company),
      url,
      date: date(m.published_date ?? m.filing_date ?? m.date),
      dateMeaning: kind === "news" && m.published_date ? "Published" :
        m.filing_date ? "Filed" : null,
      page: page && page > 0 ? page : null,
      recordId: identifier(m.record_id),
      excerpt: item.content,
      // IDs are assigned after generation, so they do not establish citations.
      usage: "retrieved",
      company: text(m.company),
      ticker: text(m.ticker) ?? text(m.tickers),
      section: text(m.section_title),
      fiscalQuarter: text(m.fiscal_quarter),
      retrievalCount: count(item.retrieval_count),
    });
  }
  const prices = new Map<string, { ticker: string; date: string; close: number }>();
  for (const row of i.price_records) {
    if (!record(row) || typeof row.ticker !== "string" || !row.ticker ||
        typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
        !date(row.date) || new Date(row.date).toISOString().slice(0, 10) !== row.date ||
        number(row.close) === null) {
      warnings.push("An invalid price record was omitted.");
      continue;
    }
    const key = `${row.ticker}|${row.date}`;
    const previous = prices.get(key);
    if (previous && previous.close !== row.close) {
      throw new ChatResponseError("The workflow returned conflicting dated closing prices.");
    }
    prices.set(key, { ticker: row.ticker, date: row.date, close: row.close as number });
  }
  for (const row of prices.values()) {
    sources.push({
      id: `P${sources.filter(s => s.kind === "price").length + 1}`,
      kind: "price", title: `${row.ticker} closing price`,
      documentName: "GlobalEdge stock prices table",
      publisher: null, url: null, date: row.date, dateMeaning: "Observation",
      page: null, recordId: `${row.ticker}|${row.date}`,
      excerpt: `${row.ticker} closing price on ${row.date}: ${row.close}`,
      usage: "retrieved", ticker: row.ticker, close: row.close,
    });
  }
  if (!sources.length) warnings.push("No usable supporting evidence records were returned.");
  const e = record(i.evaluation) ? i.evaluation : {};
  const evaluationWarnings: string[] = [];
  function jsonArray(value: unknown, label: string): unknown[] | null {
    try {
      const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
      if (Array.isArray(parsed)) return parsed;
    } catch { /* Keep the answer and mark the evaluation as partial. */ }
    evaluationWarnings.push(`${label} was missing or malformed.`);
    return null;
  }
  const rawWarnings = jsonArray(e.evaluation_warnings, "Evaluation warnings");
  if (rawWarnings) {
    for (const w of rawWarnings) {
      if (typeof w === "string") evaluationWarnings.push(w);
      else evaluationWarnings.push("An evaluation warning had an invalid format.");
    }
  }
  const rawClaims = jsonArray(e.unsupported_claims_json, "Unsupported claims");
  const unsupportedClaims = (rawClaims ?? []).map(v =>
    typeof v === "string" ? v : JSON.stringify(v));
  if (count(e.unsupported_claim_count) === null ||
      (rawClaims && e.unsupported_claim_count !== rawClaims.length)) {
    evaluationWarnings.push("The unsupported-claim count was missing or inconsistent with its list.");
  }
  const rawAssessments = jsonArray(e.chunk_assessments_json, "Chunk assessments");
  const seenAssessments = new Set<string>();
  const assessments: { chunkId: string; relevant: boolean | null; reason: string | null }[] = [];
  for (const a of rawAssessments ?? []) {
    if (!record(a) || typeof a.chunk_id !== "string" || !ids.has(a.chunk_id) ||
        seenAssessments.has(a.chunk_id) || typeof a.relevant !== "boolean") {
      evaluationWarnings.push("An invalid, duplicate, or unknown chunk assessment was omitted.");
      continue;
    }
    seenAssessments.add(a.chunk_id);
    assessments.push({ chunkId: a.chunk_id, relevant: a.relevant, reason: text(a.reason) ?? text(a.explanation) });
  }
  if (ids.size && seenAssessments.size !== ids.size) {
    evaluationWarnings.push("Some retrieved chunks have no valid relevance assessment.");
  }
  let groundedness = number(e.groundedness);
  if (groundedness === null || !Number.isInteger(groundedness) || groundedness < 0 || groundedness > 5) {
    groundedness = null;
    evaluationWarnings.push("Groundedness was missing or invalid; no score was inferred.");
  }
  const relevant = count(e.relevant_chunks);
  const total = count(e.total_unique_chunks);
  let precision = number(e.context_precision);
  if (!ids.size) {
    if (precision !== null) evaluationWarnings.push("Context precision is unavailable without vector passages.");
    precision = null;
  } else if (precision === null || precision < 0 || precision > 1 ||
      total !== ids.size || relevant === null || relevant > total ||
      relevant !== assessments.filter(a => a.relevant === true).length ||
      Math.abs(precision - relevant / total) > 0.000001) {
    precision = null;
    evaluationWarnings.push("Context precision or its distinct-passage denominator was invalid.");
  }
  if (e.question !== request.question || e.answer !== payload.output) {
    groundedness = null;
    precision = null;
    evaluationWarnings.push("Evaluation did not match the returned question and answer; its scores were discarded.");
  }
  const rawStatus = text(e.evaluation_status);
  const evaluated = !!rawStatus?.startsWith("EVALUATED");
  const status: ResearchResult["evaluation"]["status"] =
    !Object.keys(e).length ? "unavailable" :
    evaluated && !evaluationWarnings.length ? "complete" :
    groundedness !== null || precision !== null ? "partial" : "failed";
  if (groundedness !== null && groundedness < 3) {
    warnings.push("The judge reported low groundedness. Review the evidence and unsupported claims before using this answer.");
  }
  warnings.push(...evaluationWarnings);
  const storage = record(i.storage) ? i.storage : {};
  const rowId = identifier(storage.row_id);
  const saved = storage.status === "saved" && rowId !== null;
  if (!saved) warnings.push("The response did not confirm a saved evaluation-row identifier.");
  const metric = (value: number | null, scaleMax: number, method: string, explanation: string | null) =>
    value === null ? null : { value, scaleMin: 0, scaleMax, method, explanation };
  return AskGlobalEdgeResponse.parse({
    schemaVersion: "1", mode: "live", requestId: request.requestId,
    runId: identifier(i.execution_id), question: request.question,
    status: "completed", answer: payload.output, sources, warnings,
    referencePeriod: null,
    evaluation: {
      status,
      groundedness: metric(groundedness, 5, "Workflow LLM judge", text(e.groundedness_reason)),
      contextPrecision: metric(precision, 1, "Relevant distinct passages / retrieved distinct passages",
        relevant !== null && total !== null ? `${relevant} / ${total} distinct passages. Unassessed passages count as not relevant in the workflow.` : null),
      answerRelevance: null, overall: null, verdict: null, judgeModel: null, rubricVersion: null,
      details: {
        rawStatus, evaluatedAt: date(e.evaluated_at),
        evidenceStatus: text(i.evidence_status),
        unsupportedClaims, chunkAssessments: assessments, warnings: evaluationWarnings,
        relevantChunks: relevant, totalUniqueChunks: total,
        relevantRetrievalHits: count(e.relevant_retrieval_hits),
        totalRetrievalHits: count(e.total_retrieval_hits),
        rawHitRelevanceRate: number(e.raw_hit_relevance_rate),
        unsupportedClaimCount: count(e.unsupported_claim_count),
        storageRowId: rowId,
      },
    },
    guardrails: { input: "not_reported", output: "not_reported", safeMessage: null },
    backendElapsedMs: elapsedMs,
    evaluationStorageStatus: saved ? "saved" : storage.status === "failed" ? "failed" : "unknown",
    error: null,
  }) as ResearchResult;
}
