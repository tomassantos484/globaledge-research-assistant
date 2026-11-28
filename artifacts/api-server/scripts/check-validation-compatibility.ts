import assert from "node:assert/strict";
import { AskGlobalEdgeBody, AskGlobalEdgeResponse, GetResearchRuntimeStatusResponse } from "@workspace/api-zod";
import { normalizeN8nResearchResponse } from "../src/lib/research";

let checks = 0;
function check(name: string, verify: () => void) {
  verify(); checks++; console.info(`PASS ${name}`);
}
const request = { question: "Synthetic validation fixture", requestId: "ge-validation-001" };

check("Patched validation accepts the existing question and request-ID boundaries", () => {
  assert.deepEqual(AskGlobalEdgeBody.parse(request), request);
  for (const length of [1, 2000]) {
    assert.equal(AskGlobalEdgeBody.parse({ ...request, question: "x".repeat(length) }).question.length, length);
  }
  for (const length of [8, 80]) {
    assert.equal(AskGlobalEdgeBody.parse({ ...request, requestId: "x".repeat(length) }).requestId.length, length);
  }
});
check("Malformed requests still fail without coercing user input into a valid question", () => {
  for (const invalid of [
    null, [], { ...request, question: "" }, { ...request, question: 42 },
    { ...request, question: "x".repeat(2001) }, { ...request, requestId: "short" },
    { ...request, requestId: "x".repeat(81) }, { ...request, requestId: "../bad/id" },
  ]) assert.equal(AskGlobalEdgeBody.safeParse(invalid).success, false);
});
check("Runtime status remains explicit about configuration rather than reachability", () => {
  const status = {
    dataMode: "live", researchWebhookConfigured: true, connectionTestConfigured: false,
    questionMaxLength: 2000, researchReachability: "configured_not_verified",
  };
  assert.deepEqual(GetResearchRuntimeStatusResponse.parse(status), status);
  for (const invalid of [
    { ...status, dataMode: "unknown" }, { ...status, questionMaxLength: 2001 },
    { ...status, questionMaxLength: 1.5 }, { ...status, researchWebhookConfigured: "true" },
  ]) assert.equal(GetResearchRuntimeStatusResponse.safeParse(invalid).success, false);
});
check("Valid responses and nullable limitations survive, while malformed numeric metadata fails", () => {
  const response = normalizeN8nResearchResponse({
    status: "completed", answer: "Synthetic legacy answer.", sources: [],
  }, request, 5);
  assert.deepEqual(AskGlobalEdgeResponse.parse(response), response);
  assert.equal(response.evaluation.groundedness, null);
  assert.equal(response.evaluation.status, "unavailable");
  assert.equal(AskGlobalEdgeResponse.safeParse({ ...response, backendElapsedMs: -1 }).success, false);
  assert.equal(AskGlobalEdgeResponse.safeParse({ ...response, backendElapsedMs: 1.5 }).success, false);
  assert.equal(AskGlobalEdgeResponse.safeParse({ ...response, answer: {} }).success, false);
});
console.info(`${checks} Zod compatibility checks passed. No network or paid model calls.`);
