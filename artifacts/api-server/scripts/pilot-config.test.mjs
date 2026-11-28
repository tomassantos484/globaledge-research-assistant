import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  getDataMode, getQuestionMaxLength, getResearchConfig, getTransport, validatePilotConfiguration,
} from "../src/lib/research-config.ts";

// All inputs are synthetic. Child processes receive none of the workspace's
// actual n8n credentials, URLs, Node preload options, or database configuration.
const synthetic = {
  APP_DATA_MODE: "live",
  N8N_TRANSPORT: "chat",
  N8N_FINAL_CHAT_URL: "https://n8n.example.invalid/webhook/synthetic-pilot/chat",
  N8N_FINAL_CHAT_USERNAME: "synthetic-pilot-user",
  N8N_FINAL_CHAT_PASSWORD: "synthetic-pilot-password",
  N8N_CONNECTION_TEST_URL: "https://legacy.example.invalid/webhook/isolated-test",
  N8N_AUTH_HEADER_VALUE: "synthetic-legacy-key",
};
const cli = fileURLToPath(new URL("./check-n8n.mjs", import.meta.url));
const networkGuard = `const deny=()=>{throw new Error("NETWORK_FORBIDDEN_IN_OFFLINE_CHECK")};
globalThis.fetch=deny;
for(const name of ["node:http","node:https"]){const {default:m}=await import(name);m.request=deny;m.get=deny;}
const {default:net}=await import("node:net");net.connect=deny;net.createConnection=deny;
const {default:dns}=await import("node:dns");dns.lookup=deny;dns.resolve=deny;`;
function runCli(overrides = {}, args = ["--offline", "--pilot"]) {
  return spawnSync(process.execPath, [
    "--import", `data:text/javascript,${encodeURIComponent(networkGuard)}`, cli, ...args,
  ], { env: { ...synthetic, ...overrides }, encoding: "utf8", timeout: 10_000 });
}

test("offline validation accepts production Chat Trigger paths, including a proxy prefix", () => {
  for (const pathname of ["/webhook/synthetic-pilot/chat", "/n8n/webhook/synthetic-pilot/chat/"]) {
    const result = validatePilotConfiguration({
      ...synthetic, N8N_FINAL_CHAT_URL: `https://n8n.example.invalid${pathname}`,
    });
    assert.equal(result.configurationValid, true);
    assert.equal(result.validationOnly, true);
    assert.equal(result.networkRequests, 0);
    assert.equal(result.reachability, "not_verified");
    assert.equal(result.accessRestriction, "not_verified");
  }
});

test("fixture mode, missing mode, and legacy or missing transport cannot pass the pilot check", () => {
  for (const overrides of [
    { APP_DATA_MODE: undefined }, { APP_DATA_MODE: "fixture" }, { APP_DATA_MODE: "typo" },
    { N8N_TRANSPORT: undefined }, { N8N_TRANSPORT: "echo" }, { N8N_TRANSPORT: "typo" },
  ]) assert.equal(validatePilotConfiguration({ ...synthetic, ...overrides }).configurationValid, false);
});

test("credentials must exist and the Basic Auth username cannot contain a colon", () => {
  for (const overrides of [
    { N8N_FINAL_CHAT_USERNAME: "" }, { N8N_FINAL_CHAT_PASSWORD: undefined },
    { N8N_FINAL_CHAT_USERNAME: " " }, { N8N_FINAL_CHAT_PASSWORD: " " },
    { N8N_FINAL_CHAT_USERNAME: "synthetic:invalid" },
  ]) assert.equal(validatePilotConfiguration({ ...synthetic, ...overrides }).configurationValid, false);
  assert.equal(validatePilotConfiguration({
    ...synthetic, N8N_FINAL_CHAT_PASSWORD: "synthetic:valid:password",
  }).configurationValid, true);
});

test("a test webhook, form endpoint, hosted chat page, or unsafe URL fails before any request", () => {
  for (const url of [
    "https://n8n.example.invalid/webhook-test/synthetic-pilot/chat",
    "https://n8n.example.invalid/form/synthetic-pilot",
    "https://n8n.example.invalid/form-test/synthetic-pilot",
    "https://n8n.example.invalid/chat/synthetic-pilot",
    "https://n8n.example.invalid/webhook/synthetic-pilot",
    "http://n8n.example.invalid/webhook/synthetic-pilot/chat",
    "https://user:password@n8n.example.invalid/webhook/synthetic-pilot/chat",
    "https://n8n.example.invalid/webhook/synthetic-pilot/chat?token=synthetic",
    "https://n8n.example.invalid/webhook/synthetic-pilot/chat#synthetic",
    "https://n8n.example.invalid/webhook-test/prefix/webhook/synthetic-pilot/chat",
    "javascript:synthetic", "not a URL", "",
  ]) {
    const result = validatePilotConfiguration({ ...synthetic, N8N_FINAL_CHAT_URL: url });
    assert.equal(result.configurationValid, false);
    assert(!JSON.stringify(result).includes("n8n.example.invalid"));
  }
});

test("question and timeout bounds match the runtime adapter", () => {
  for (const timeout of ["1000", "60000"]) {
    assert.equal(validatePilotConfiguration({ ...synthetic, N8N_TIMEOUT_MS: timeout }).configurationValid, true);
  }
  for (const timeout of ["999", "60001", "1.5", "NaN"]) {
    assert.equal(validatePilotConfiguration({ ...synthetic, N8N_TIMEOUT_MS: timeout }).configurationValid, false);
  }
  for (const limit of ["0", "2001", "1.5", "NaN"]) {
    assert.equal(validatePilotConfiguration({ ...synthetic, QUESTION_MAX_LENGTH: limit }).configurationValid, false);
  }
  assert.equal(getQuestionMaxLength({ QUESTION_MAX_LENGTH: "1200" }), 1200);
});

test("the runtime's fixture defaults and legacy echo settings remain compatible", () => {
  assert.equal(getDataMode({}), "fixture");
  assert.equal(getTransport({}), "echo");
  assert.equal(getQuestionMaxLength({}), 2000);
  const echo = getResearchConfig({
    N8N_WEBHOOK_URL: "http://127.0.0.1:9999/synthetic-echo",
    N8N_AUTH_HEADER_VALUE: "synthetic-legacy-key",
  });
  assert.equal(echo.transport, "echo");
  assert.equal(echo.authHeaderName, "X-GlobalEdge-Key");
  assert.equal(echo.authHeaderValue, "synthetic-legacy-key");
  assert.equal(echo.timeoutMs, 60_000);
  assert.throws(() => getResearchConfig({
    N8N_WEBHOOK_URL: echo.url, N8N_AUTH_HEADER_VALUE: "synthetic\ninvalid",
  }), /line|header value/);
});

test("offline CLI succeeds with all network entry points blocked and never prints credentials", () => {
  const result = runCli();
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.configurationValid, true);
  assert.equal(report.reachability, "not_verified");
  assert.equal(report.accessRestriction, "not_verified");
  const output = `${result.stdout}${result.stderr}`;
  for (const secret of [
    synthetic.N8N_FINAL_CHAT_URL, synthetic.N8N_FINAL_CHAT_USERNAME,
    synthetic.N8N_FINAL_CHAT_PASSWORD, synthetic.N8N_AUTH_HEADER_VALUE,
    Buffer.from(`${synthetic.N8N_FINAL_CHAT_USERNAME}:${synthetic.N8N_FINAL_CHAT_PASSWORD}`).toString("base64"),
  ]) assert(!output.includes(secret));
});

test("offline CLI reports invalid configuration without reaching the legacy connection test", () => {
  const result = runCli({ N8N_FINAL_CHAT_URL: "https://n8n.example.invalid/webhook-test/synthetic/chat" });
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).configurationValid, false);
  assert(!`${result.stdout}${result.stderr}`.includes("NETWORK_FORBIDDEN"));
});

test("misspelled, incomplete, and extra flags fail closed without a network request", () => {
  for (const args of [["--offline"], ["--pilot"], ["--offlne", "--pilot"], ["--offline", "--pilot", "--extra"]]) {
    const result = runCli({}, args);
    assert.equal(result.status, 2);
    assert(!`${result.stdout}${result.stderr}`.includes("NETWORK_FORBIDDEN"));
  }
});

test("merge setup installs the frozen lockfile without touching a database", () => {
  const temporary = mkdtempSync(path.join(tmpdir(), "globaledge-merge-check-"));
  try {
    const stub = path.join(temporary, "pnpm");
    const log = path.join(temporary, "calls");
    writeFileSync(stub, '#!/bin/sh\nprintf "%s|%s\\n" "$PWD" "$*" >> "$MERGE_LOG"\nexit "${MOCK_PNPM_EXIT:-0}"\n');
    chmodSync(stub, 0o700);
    const hook = fileURLToPath(new URL("../../../scripts/post-merge.sh", import.meta.url));
    const root = path.resolve(path.dirname(hook), "..");
    const env = { PATH: `${temporary}:${process.env.PATH}`, MERGE_LOG: log };
    const success = spawnSync("bash", [hook], { cwd: temporary, env, encoding: "utf8", timeout: 10_000 });
    assert.equal(success.status, 0, success.stderr);
    assert.equal(readFileSync(log, "utf8").trim(), `${root}|install --frozen-lockfile`);
    const failure = spawnSync("bash", [hook], {
      cwd: temporary, env: { ...env, MOCK_PNPM_EXIT: "7" }, encoding: "utf8", timeout: 10_000,
    });
    assert.equal(failure.status, 7);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
