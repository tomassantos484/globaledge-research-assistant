import assert from "node:assert/strict";
import { GetAuditRecordResponse, ListAuditRecordsQueryParams, ListAuditRecordsResponse } from "@workspace/api-zod";
import { normalizeAuditDetail, normalizeAuditRecord } from "../src/lib/audit-normalize";
import { AuditServiceError, getSavedEvaluation, listSavedEvaluations } from "../src/lib/audit";

let passed = 0;
function check(name: string, action: () => void) {
  action(); passed++; console.info(`PASS ${name}`);
}
async function checkAsync(name: string, action: () => Promise<void>) {
  await action(); passed++; console.info(`PASS ${name}`);
}
const source = {
  chunk_id: "C1", tool: "SEC filings", content: "Synthetic passage.",
  metadata: { company: "Example Company", page_start: 2, url: "https://example.com/filing" },
};
const row = {
  id: 50, original_id: 100, question: "Synthetic question", answer: "Synthetic **answer**.",
  createdAt: "2026-11-28T12:00:00.000Z", evaluated_at: "2026-11-28T12:01:00.000Z",
  groundedness: 4, groundedness_reason: "Synthetic rationale.",
  context_precision: 0.5, relevant_chunks: 1, total_unique_chunks: 2,
  unsupported_claim_count: 1, evaluation_status: "EVALUATED_WITH_EVIDENCE",
  retrieved_chunks_json: JSON.stringify([source]),
  unsupported_claims_json: JSON.stringify([{ claim: "Synthetic unsupported claim", reason: "No matching passage." }]),
  chunk_assessments_json: JSON.stringify([{ chunk_id: "C1", relevant: true, reason: "Synthetic assessment." }]),
};
check("Stored scores, references, timestamps, and review reasons are preserved", () => {
  const result = normalizeAuditRecord(row);
  assert.equal(result.groundedness, 4);
  assert.equal(result.originalReference, "100");
  assert.equal(result.recordedAt, row.evaluated_at);
  assert.equal(result.contextPrecision, 0.5);
  assert.equal(result.needsAttention, true);
});
check("Price-only records do not invent precision or flag missing vector evidence", () => {
  const result = normalizeAuditRecord({
    ...row, groundedness: 5, evaluation_status: "EVALUATED_PRICE_ONLY",
    total_unique_chunks: 0, relevant_chunks: 0, context_precision: null,
    unsupported_claim_count: 0, retrieved_chunks_json: "[]",
  });
  assert.equal(result.contextPrecision, null);
  assert.equal(result.passageCount, 0);
  assert.equal(result.needsAttention, false);
});
check("Missing or out-of-range values remain unavailable rather than zero or perfect", () => {
  const result = normalizeAuditRecord({ id: 1, groundedness: 99, context_precision: -1 });
  assert.equal(result.groundedness, null);
  assert.equal(result.contextPrecision, null);
  assert.equal(result.passageCount, null);
  assert.equal(result.question, null);
  assert.equal(result.needsAttention, true);
});
check("An inconsistent distinct-passage denominator invalidates precision", () => {
  assert.equal(normalizeAuditRecord({ ...row, context_precision: 0.9 }).contextPrecision, null);
});
check("Stored details use the shared source schema and retain assessments", () => {
  const result = GetAuditRecordResponse.parse(normalizeAuditDetail(row));
  assert.equal(result.sources[0].usage, "retrieved");
  assert.equal(result.sources[0].page, 2);
  assert.equal(result.assessments[0].relevant, true);
  assert.equal(result.unsupportedClaims[0].claim, "Synthetic unsupported claim");
});
check("Unsafe links and duplicate passages are omitted explicitly", () => {
  const result = normalizeAuditDetail({
    ...row,
    retrieved_chunks_json: JSON.stringify([{ ...source, metadata: { url: "javascript:alert(1)" } }, source]),
  });
  assert.equal(result.sources.length, 1);
  assert.equal(result.sources[0].url, null);
  assert(result.notes.some(note => note.includes("unsafe")));
  assert(result.notes.some(note => note.includes("duplicate")));
});
check("Malformed stored JSON produces limitations rather than invented evidence", () => {
  const result = normalizeAuditDetail({ ...row, retrieved_chunks_json: "not JSON", chunk_assessments_json: "{}" });
  assert.equal(result.record.passageCount, null);
  assert.equal(result.sources.length, 0);
  assert.equal(result.assessments.length, 0);
  assert(result.notes.some(note => note.includes("malformed")));
});
check("Bounded display content reports truncation", () => {
  const result = normalizeAuditDetail({ ...row, answer: "x".repeat(100001) });
  assert.equal(result.answer?.length, 100000);
  assert(result.notes.some(note => note.includes("shortened")));
});
check("Invalid identifiers and invalid paging inputs are rejected", () => {
  assert.throws(() => normalizeAuditRecord({ id: "../other-table" }));
  for (const input of [{ limit: "26" }, { limit: "1.5" }, { cursor: "x".repeat(2049) }, { search: "x".repeat(201) }]) {
    assert.equal(ListAuditRecordsQueryParams.safeParse(input).success, false);
  }
  assert.equal(ListAuditRecordsQueryParams.safeParse({ limit: "10" }).success, true);
});

// Synthetic process-local credentials and a mocked fetch: never contact n8n.
process.env.N8N_AUDIT_DEMO_ENABLED = "true";
process.env.N8N_API_KEY = "synthetic-api-key";
process.env.N8N_FINAL_CHAT_URL = "https://n8n.invalid/proxy/webhook/synthetic/chat";
const requests: { url: URL; init: RequestInit | undefined }[] = [];
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
globalThis.fetch = async (input, init) => {
  const url = new URL(String(input));
  requests.push({ url, init });
  const search = url.searchParams.get("search");
  if (search === "denied") return json({ message: "sensitive-upstream-error" }, 403);
  if (search === "malformed") return json({ data: "wrong", nextCursor: null });
  if (search === "timeout") throw new DOMException("synthetic", "TimeoutError");
  if (search === "oversized") return new Response(new Uint8Array(8 * 1024 * 1024 + 1), { headers: { "Content-Type": "application/json" } });
  const filter = url.searchParams.get("filter");
  if (filter && JSON.parse(filter).filters[0].value === 99) return json({ data: [], nextCursor: null });
  return json({ data: [row], nextCursor: filter ? null : "synthetic-cursor" });
};
await checkAsync("Listing uses GET, one fixed table, encoded parameters, and the API header", async () => {
  const result = ListAuditRecordsResponse.parse(await listSavedEvaluations({ limit: 10, search: "A&B: test?" }));
  const request = requests.at(-1)!;
  assert.equal(request.init?.method, "GET");
  assert.equal(request.init?.redirect, "error");
  assert.equal(request.url.pathname, "/proxy/api/v1/data-tables/EGRUiV4y5mqDAfG5/rows");
  assert.equal(request.url.searchParams.get("sortBy"), "id:desc");
  assert.equal(request.url.searchParams.get("search"), "A&B: test?");
  assert(request.url.search.includes("id%3Adesc"));
  assert.equal((request.init?.headers as Record<string, string>)["X-N8N-API-KEY"], "synthetic-api-key");
  assert(!JSON.stringify(result).includes("synthetic-api-key"));
  assert.equal(result.demonstrationAccess, true);
});
await checkAsync("Repeated reads use a bounded short-lived cache", async () => {
  const before = requests.length;
  await listSavedEvaluations({ limit: 10, search: "cached" });
  await listSavedEvaluations({ limit: 10, search: "cached" });
  assert.equal(requests.length, before + 1);
});
await checkAsync("Detail reads use an ID equality filter and preserve the answer", async () => {
  const result = await getSavedEvaluation(50);
  assert.equal(result.answer, row.answer);
  const filter = JSON.parse(requests.at(-1)!.url.searchParams.get("filter")!);
  assert.deepEqual(filter, { type: "and", filters: [{ columnName: "id", condition: "eq", value: 50 }] });
});
await checkAsync("A missing saved record returns 404 without a research request", async () => {
  await assert.rejects(getSavedEvaluation(99), error => error instanceof AuditServiceError && error.httpStatus === 404);
});
await checkAsync("Provider permission failures use safe errors without upstream text", async () => {
  await assert.rejects(listSavedEvaluations({ limit: 1, search: "denied" }), error =>
    error instanceof AuditServiceError && error.code === "AUDIT_ACCESS_DENIED" &&
    !error.message.includes("sensitive-upstream-error") && !error.message.includes("synthetic-api-key"));
});
await checkAsync("Unexpected upstream shapes fail explicitly", async () => {
  await assert.rejects(listSavedEvaluations({ limit: 1, search: "malformed" }), error =>
    error instanceof AuditServiceError && error.httpStatus === 502);
});
await checkAsync("Read timeouts are bounded and do not retry", async () => {
  const before = requests.length;
  await assert.rejects(listSavedEvaluations({ limit: 1, search: "timeout" }), error =>
    error instanceof AuditServiceError && error.httpStatus === 504);
  assert.equal(requests.length, before + 1);
});
await checkAsync("Oversized upstream bodies fail before JSON parsing", async () => {
  await assert.rejects(listSavedEvaluations({ limit: 1, search: "oversized" }), error =>
    error instanceof AuditServiceError && error.code === "AUDIT_RESPONSE_TOO_LARGE");
});
await checkAsync("Disabling demo access also blocks cached results", async () => {
  process.env.N8N_AUDIT_DEMO_ENABLED = "false";
  const before = requests.length;
  await assert.rejects(listSavedEvaluations({ limit: 10, search: "cached" }), error =>
    error instanceof AuditServiceError && error.code === "AUDIT_DISABLED");
  assert.equal(requests.length, before);
});
check("No mocked operation could trigger a generation or write endpoint", () => {
  assert(requests.every(request => request.init?.method === "GET" && request.url.pathname.endsWith("/rows")));
});
console.info(`${passed} saved-record checks passed. No network, model, workflow execution, or table-write calls.`);
