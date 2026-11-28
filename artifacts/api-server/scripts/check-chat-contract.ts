import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { normalizeChatResponse, ChatResponseError } from "../src/lib/chat-response";
import { askResearch, normalizeN8nResearchResponse, ResearchServiceError } from "../src/lib/research";
import { parseArchiveCsv } from "../../globaledge-brokerage/src/lib/archive-csv";
import { isResearchResult, classifyResult } from "../../globaledge-brokerage/src/lib/research";

const request = { question: "Compare historical evidence", requestId: "ge-contract-0001" };
function response() {
  return {
    output: "Preserve this exact answer.\n\nDo not add citations.",
    integration: {
      schema_version: 1, session_id: request.requestId, question: request.question,
      answer: "Preserve this exact answer.\n\nDo not add citations.",
      execution_id: "test-execution", evidence_status: "VECTOR_AVAILABLE",
      retrieved_chunks: [
        { chunk_id: "C1", tool: "SEC_Store1", content: "Filing passage", retrieval_count: 2,
          metadata: { ticker: "AAPL", company: "Apple", page_start: 7, fiscal_quarter: "Q1", section_title: "Revenue" } },
        { chunk_id: "C2", tool: "News_Store1", content: "News passage", retrieval_count: 1,
          metadata: { title: "News title", published_date: "2026-04-20", url: "https://example.com/article" } },
      ],
      price_records: [{ ticker: "AAPL", date: "2026-04-20", close: 273.04998779296875 }],
      evaluation: {
        question: request.question, answer: "Preserve this exact answer.\n\nDo not add citations.",
        groundedness: 4, groundedness_reason: "Supported by the supplied records.",
        evaluated_at: "2026-11-28T12:00:00.000Z",
        context_precision: 0.5, relevant_chunks: 1, total_unique_chunks: 2,
        relevant_retrieval_hits: 2, total_retrieval_hits: 3, raw_hit_relevance_rate: 2 / 3,
        unsupported_claim_count: 1, unsupported_claims_json: '["A disputed claim"]',
        chunk_assessments_json: '[{"chunk_id":"C1","relevant":true,"reason":"Addresses question"},{"chunk_id":"C2","relevant":false,"reason":"Different topic"}]',
        evaluation_status: "EVALUATED", evaluation_warnings: "[]",
      },
      storage: { status: "saved", row_id: 42 },
    },
  };
}
let checks = 0;
function check(name: string, run: () => void) { run(); checks++; console.info(`PASS ${name}`); }
check("Exact answer, metadata, 0–5 score, fraction denominator, saved row, and client acceptance", () => {
  const p = response(), result = normalizeChatResponse(p, request, 8700);
  assert.equal(result.answer, p.output);
  assert.equal(result.evaluation.status, "complete");
  assert.equal(result.evaluation.groundedness?.scaleMax, 5);
  assert.equal(result.evaluation.contextPrecision?.value, 0.5);
  assert.equal(result.evaluation.details?.relevantRetrievalHits, 2);
  assert.equal(result.sources[0].page, 7);
  assert.equal(result.sources[0].fiscalQuarter, "Q1");
  assert(result.sources.every(s => s.usage === "retrieved"));
  assert.equal(result.sources[2].close, 273.04998779296875);
  assert.equal(result.evaluationStorageStatus, "saved");
  assert.equal(result.evaluation.details?.storageRowId, "42");
  assert(isResearchResult(result));
  assert.equal(classifyResult(result, request.requestId).kind, "result");
  assert(!result.warnings.some(w => w.includes("no implemented evaluator")));
});
check("Price-only has no invented context precision", () => {
  const p = response();
  p.integration.retrieved_chunks = [];
  Object.assign(p.integration.evaluation, {
    context_precision: null, total_unique_chunks: 0, relevant_chunks: 0,
    chunk_assessments_json: "[]", evaluation_status: "EVALUATED_PRICE_ONLY",
  });
  p.integration.evidence_status = "PRICE_ONLY";
  const result = normalizeChatResponse(p, request, 100);
  assert.equal(result.evaluation.contextPrecision, null);
  assert.equal(result.evaluation.status, "complete");
});
check("Bad judge preserves the answer and does not infer zero or perfect scores", () => {
  const p = response();
  Object.assign(p.integration.evaluation, { groundedness: 9, unsupported_claims_json: "broken JSON" });
  const r = normalizeChatResponse(p, request, 100);
  assert.equal(r.answer, p.output);
  assert.equal(r.evaluation.groundedness, null);
  assert.equal(r.evaluation.status, "partial");
  assert(isResearchResult(r));
});
check("Missing relevance labels and wrong denominators remain partial", () => {
  const p = response();
  p.integration.evaluation.chunk_assessments_json = "[]";
  p.integration.evaluation.total_unique_chunks = 99;
  const r = normalizeChatResponse(p, request, 100);
  assert.equal(r.evaluation.contextPrecision, null);
  assert.equal(r.evaluation.status, "partial");
});
check("Low groundedness warns but does not withhold", () => {
  const p = response(); p.integration.evaluation.groundedness = 1;
  const r = normalizeChatResponse(p, request, 100);
  assert.equal(r.status, "completed"); assert.equal(r.answer, p.output);
  assert(r.warnings.some(w => w.includes("low groundedness")));
});
check("No confirmed row ID is not reported as saved", () => {
  const p = response(); Object.assign(p.integration.storage, { row_id: null });
  assert.equal(normalizeChatResponse(p, request, 100).evaluationStorageStatus, "unknown");
});
check("Mismatched sessions, missing integration, and mismatched answer are rejected", () => {
  const p = response(); p.integration.session_id = "some-other-user";
  assert.throws(() => normalizeChatResponse(p, request, 100), ChatResponseError);
  assert.throws(() => normalizeChatResponse({ output: "only text" }, request, 100), ChatResponseError);
  const other = response(); other.output = "Changed after judging";
  assert.throws(() => normalizeChatResponse(other, request, 100), ChatResponseError);
});
check("Unsafe URLs are omitted and metadata is not invented", () => {
  const p = response(); p.integration.retrieved_chunks[1].metadata.url = "javascript:alert(1)";
  const r = normalizeChatResponse(p, request, 100);
  assert.equal(r.sources[1].url, null); assert.equal(r.referencePeriod, null);
  assert.equal(r.evaluation.answerRelevance, null); assert.equal(r.evaluation.overall, null);
});
check("Legacy echo transport still normalizes old answers", () => {
  const r = normalizeN8nResearchResponse({ status: "completed", answer: "Legacy answer", sources: [] }, request, 10);
  assert.equal(r.answer, "Legacy answer"); assert.equal(r.evaluation.status, "unavailable");
});
check("All snapshot counts are computed from the real CSVs", () => {
  const root = fileURLToPath(new URL("../../..", import.meta.url));
  const expected: Record<string, number> = {
    globaledge_rag_evaluations_1795835787098: 44,
    globaledge_groundedness_benchmark_results_1795835787093: 206,
    globaledge_judge_benchmark_cases_1795835787098: 7,
    globaledge_judge_benchmark_results_1795835787098: 63,
    globaledge_judge_results_1795835787098: 6,
    prompt_experiment_results_1795835787099: 9,
    prompt_experiment_errors_1795835787099: 0,
    stock_prices_1795835787099: 7480,
  };
  for (const [file, expectedCount] of Object.entries(expected)) {
    assert.equal(parseArchiveCsv(readFileSync(`${root}/attached_assets/${file}.csv`, "utf8")).length, expectedCount);
  }
  assert.equal(parseArchiveCsv('\uFEFFa,b\r\n"quoted,\nfield","escaped ""quote"""\r\n')[0].b, 'escaped "quote"');
});

// All following network calls are mocked. They never contact n8n or a model.
process.env.APP_DATA_MODE = "live";
process.env.N8N_TRANSPORT = "chat";
process.env.N8N_FINAL_CHAT_URL = "https://workflow.example.test/chat";
process.env.N8N_FINAL_CHAT_USERNAME = "test-user";
process.env.N8N_FINAL_CHAT_PASSWORD = "test-password";
let calls = 0;
globalThis.fetch = async (_url, options) => {
  calls++;
  const input = JSON.parse(String(options?.body));
  assert.deepEqual(input, { action: "sendMessage", chatInput: request.question, sessionId: request.requestId });
  assert(!String(options?.body).includes("test-password"));
  assert.equal(options?.redirect, "manual");
  return new Response(JSON.stringify(response()), { headers: { "content-type": "application/json" } });
};
assert.equal((await askResearch(request)).evaluation.status, "complete");
assert.equal(calls, 1); checks++; console.info("PASS chat request protocol through actual API adapter");
for (const [status, code] of [[401, "UPSTREAM_AUTH_FAILED"], [403, "UPSTREAM_AUTH_FAILED"], [404, "N8N_WEBHOOK_NOT_REGISTERED"], [500, "UPSTREAM_HTTP_ERROR"], [302, "UPSTREAM_REDIRECT_BLOCKED"]] as const) {
  calls = 0;
  globalThis.fetch = async () => { calls++; return new Response("", { status }); };
  await assert.rejects(askResearch(request), (e: unknown) => e instanceof ResearchServiceError && e.code === code);
  assert.equal(calls, 1); checks++;
}
globalThis.fetch = async () => { throw new DOMException("timed out", "TimeoutError"); };
await assert.rejects(askResearch(request), (e: unknown) => e instanceof ResearchServiceError && e.code === "UPSTREAM_TIMEOUT");
checks++;
globalThis.fetch = async () => new Response("not JSON", { headers: { "content-type": "application/json" } });
await assert.rejects(askResearch(request), (e: unknown) => e instanceof ResearchServiceError && e.code === "UPSTREAM_INVALID_JSON");
checks++;
globalThis.fetch = async () => new Response("x".repeat(2_000_001), { headers: { "content-type": "application/json" } });
await assert.rejects(askResearch(request), (e: unknown) => e instanceof ResearchServiceError && e.code === "UPSTREAM_RESPONSE_TOO_LARGE");
checks++;
globalThis.fetch = async () => new Response(new ReadableStream({
  start(controller) { controller.error(new DOMException("timed out", "TimeoutError")); },
}), { headers: { "content-type": "application/json" } });
await assert.rejects(askResearch(request), (e: unknown) => e instanceof ResearchServiceError && e.code === "UPSTREAM_TIMEOUT");
checks++;
console.info(`${checks} checks passed. No paid calls made by this test suite.`);
