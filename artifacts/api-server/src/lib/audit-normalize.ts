import type { AuditRecord, AuditRecordDetail, ResearchSource } from "@workspace/api-zod";

type Row = Record<string, unknown>;
const object = (value: unknown): value is Row =>
  !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max = 2000) =>
  typeof value === "string" && value.trim() ? value.slice(0, max) : null;
const number = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const count = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
const date = (value: unknown) => {
  const raw = text(value, 100);
  return raw && Number.isFinite(Date.parse(raw)) ? new Date(raw).toISOString() : null;
};
const score = (value: unknown, max: number) => {
  const n = number(value);
  return n !== null && n >= 0 && n <= max ? n : null;
};

function array(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || value.length > 1_500_000) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function normalizeAuditRecord(value: unknown): AuditRecord {
  if (!object(value) || !/^[1-9]\d{0,15}$/.test(String(value.id)) ||
      !Number.isSafeInteger(Number(value.id))) {
    throw new Error("Invalid saved evaluation identifier.");
  }
  const chunks = array(value.retrieved_chunks_json);
  const groundedness = score(value.groundedness, 5);
  const relevantChunks = count(value.relevant_chunks);
  const totalUniqueChunks = count(value.total_unique_chunks);
  let contextPrecision = score(value.context_precision, 1);
  const evaluationStatus = text(value.evaluation_status, 120);
  const unsupportedClaimCount = count(value.unsupported_claim_count);
  const reviewReasons: string[] = [];
  if (groundedness === null) reviewReasons.push("Groundedness was not recorded or was invalid.");
  else if (groundedness < 4) reviewReasons.push("Groundedness is below 4 out of 5.");
  if (unsupportedClaimCount !== null && unsupportedClaimCount > 0) {
    reviewReasons.push("The evaluator identified unsupported claims.");
  }
  if (unsupportedClaimCount === null) {
    reviewReasons.push("The unsupported-claim count was not recorded.");
  }
  if (!evaluationStatus || !["EVALUATED_WITH_EVIDENCE", "EVALUATED_PRICE_ONLY"].includes(evaluationStatus)) {
    reviewReasons.push("The stored evaluation is incomplete or has an unrecognized status.");
  }
  if (totalUniqueChunks === 0 || evaluationStatus === "EVALUATED_PRICE_ONLY") contextPrecision = null;
  if (contextPrecision !== null && relevantChunks !== null && totalUniqueChunks !== null &&
      (totalUniqueChunks === 0 || relevantChunks > totalUniqueChunks ||
       Math.abs(contextPrecision - relevantChunks / totalUniqueChunks) > 0.000001)) {
    contextPrecision = null;
    reviewReasons.push("Stored context precision does not match the distinct-passage counts.");
  }
  if (evaluationStatus === "EVALUATED_WITH_EVIDENCE" && contextPrecision === null) {
    reviewReasons.push("Context precision was not recorded or could not be validated.");
  }
  if (chunks === null) reviewReasons.push("Stored retrieved passages could not be read.");
  if (chunks && chunks.some(item =>
    !object(item) ||
    typeof item.chunk_id !== "string" ||
    !/^C[1-9]\d*$/.test(item.chunk_id) ||
    typeof item.content !== "string",
  )) {
    reviewReasons.push("Some stored passage records are incomplete or invalid.");
  }
  const original = value.original_id;
  return {
    id: String(value.id),
    originalReference: typeof original === "number" && Number.isSafeInteger(original)
      ? String(original) : text(original, 100),
    question: text(value.question),
    recordedAt: date(value.evaluated_at) ?? date(value.createdAt),
    evaluationStatus,
    groundedness,
    contextPrecision,
    relevantChunks,
    totalUniqueChunks,
    unsupportedClaimCount,
    passageCount: chunks === null ? null : chunks.length,
    needsAttention: reviewReasons.length > 0,
    reviewReasons,
  };
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      ? url.href : null;
  } catch {
    return null;
  }
}

export function normalizeAuditDetail(value: unknown): AuditRecordDetail {
  const record = normalizeAuditRecord(value);
  const row = value as Row;
  const notes = [
    "This is a saved evaluation, not a complete organizational audit log. User identity, application request ID, guardrail checks, and response time are not stored in this table.",
    "Retrieved passages are evidence returned by retrieval, not independently verified citations.",
  ];
  const rawChunks = array(row.retrieved_chunks_json);
  const sources: ResearchSource[] = [];
  const ids = new Set<string>();
  if (rawChunks === null) notes.push("Stored retrieved passages were missing, malformed, or too large to display.");
  for (const value of (rawChunks ?? []).slice(0, 100)) {
    if (!object(value) || typeof value.chunk_id !== "string" ||
        !/^C[1-9]\d*$/.test(value.chunk_id) || ids.has(value.chunk_id) ||
        typeof value.content !== "string") {
      notes.push("An invalid or duplicate stored passage was omitted.");
      continue;
    }
    ids.add(value.chunk_id);
    const metadata = object(value.metadata) ? value.metadata : {};
    const tool = `${text(value.tool) ?? ""} ${text(metadata.source_type) ?? ""}`.toLowerCase();
    const kind = /sec|filing/.test(tool) ? "filing" : /news/.test(tool) ? "news" : null;
    if (!kind) {
      notes.push("A passage with an unrecognized source type could not be displayed as a classified source.");
      continue;
    }
    const url = safeUrl(metadata.url);
    if (metadata.url && !url) notes.push("An unsafe or malformed stored source link was omitted.");
    const page = count(metadata.page_start ?? metadata.page);
    sources.push({
      id: value.chunk_id,
      kind,
      title: text(metadata.title, 500) ?? text(metadata.section_title, 500),
      documentName: text(metadata.document_name, 500) ?? text(metadata.source, 500),
      publisher: text(metadata.publisher, 500) ?? text(metadata.company, 500),
      url,
      date: date(metadata.published_date ?? metadata.filing_date ?? metadata.date),
      dateMeaning: kind === "news" && metadata.published_date ? "Published" :
        metadata.filing_date ? "Filed" : null,
      page: page && page > 0 ? page : null,
      recordId: typeof metadata.record_id === "number"
        ? String(metadata.record_id) : text(metadata.record_id, 100),
      excerpt: value.content.slice(0, 12000),
      usage: "retrieved",
      company: text(metadata.company, 500),
      ticker: text(metadata.ticker, 100) ?? text(metadata.tickers, 100),
      section: text(metadata.section_title, 500),
      fiscalQuarter: text(metadata.fiscal_quarter, 100),
      retrievalCount: count(value.retrieval_count),
    });
    if (value.content.length > 12000) notes.push("A long stored passage was shortened for display.");
  }
  if (rawChunks && rawChunks.length > 100) notes.push("Only the first 100 stored passages are displayed.");
  if (record.evaluationStatus === "EVALUATED_PRICE_ONLY") {
    notes.push("This was a price-only evaluation. Price records are not retained in this evaluation table; missing passages do not mean the answer had no evidence.");
  }
  const rawAssessments = array(row.chunk_assessments_json);
  const assessments = (rawAssessments ?? []).slice(0, 100).flatMap(item =>
    object(item) && typeof item.chunk_id === "string" && /^C[1-9]\d*$/.test(item.chunk_id)
      ? [{ chunkId: item.chunk_id, relevant: typeof item.relevant === "boolean" ? item.relevant : null, reason: text(item.reason, 8000) }]
      : [],
  );
  const rawClaims = array(row.unsupported_claims_json);
  const unsupportedClaims = (rawClaims ?? []).slice(0, 100).flatMap(item => {
    const claim = text(typeof item === "string" ? item : object(item) ? item.claim : null, 8000);
    return claim ? [{ claim, reason: object(item) ? text(item.reason, 8000) : null }] : [];
  });
  if (rawAssessments === null) notes.push("Passage relevance assessments were not recorded or could not be read.");
  if (rawClaims === null) notes.push("The unsupported-claim list was not recorded or could not be read.");
  if (typeof row.answer === "string" && row.answer.length > 100000) notes.push("The stored answer was shortened for display.");
  const storedWarnings = array(row.evaluation_warnings);
  for (const warning of (storedWarnings ?? []).slice(0, 30)) {
    const value = text(warning, 2000);
    if (value) notes.push(value);
  }
  return {
    record,
    answer: text(row.answer, 100000),
    groundednessReason: text(row.groundedness_reason, 10000),
    sources,
    assessments,
    unsupportedClaims,
    notes: [...new Set(notes)],
  };
}
