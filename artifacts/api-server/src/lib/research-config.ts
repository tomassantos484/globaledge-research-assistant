// Pure configuration parsing shared by the adapter and the offline pilot check.
// Keep imports and network access out of this module.
type ResearchEnvironment = Readonly<Record<string, string | undefined>>;

const QUESTION_MAX_LENGTH = 2_000;
const DEFAULT_TIMEOUT_MS = 60_000;
const AUTH_HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

export class ResearchServiceError extends Error {
  readonly code: string;
  readonly httpStatus: number;

  constructor(code: string, httpStatus: number, message: string) {
    super(message);
    this.name = "ResearchServiceError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export function getDataMode(env: ResearchEnvironment = process.env): "fixture" | "live" {
  const mode = env.APP_DATA_MODE?.trim() || "fixture";
  if (mode !== "fixture" && mode !== "live") {
    throw new Error("APP_DATA_MODE must be either fixture or live.");
  }
  return mode;
}

export function getQuestionMaxLength(env: ResearchEnvironment = process.env): number {
  const value = Number(env.QUESTION_MAX_LENGTH?.trim() || "2000");
  if (!Number.isInteger(value) || value < 1 || value > QUESTION_MAX_LENGTH) {
    throw new Error("QUESTION_MAX_LENGTH must be an integer from 1 to 2000.");
  }
  return value;
}

export function getTransport(env: ResearchEnvironment = process.env): "echo" | "chat" {
  const value = env.N8N_TRANSPORT?.trim() || "echo";
  if (value !== "echo" && value !== "chat") {
    throw new ResearchServiceError("INVALID_CONFIGURATION", 503, "N8N_TRANSPORT must be echo or chat.");
  }
  return value;
}

export function getResearchConfig(env: ResearchEnvironment = process.env) {
  const transport = getTransport(env);
  const username = env.N8N_FINAL_CHAT_USERNAME;
  const password = env.N8N_FINAL_CHAT_PASSWORD;
  if (transport === "chat" && (!username || !password || username.includes(":"))) {
    throw new ResearchServiceError("MISSING_CONFIGURATION", 503, "The final chat requires a Basic Auth username without colons and a password.");
  }
  const urlValue = (transport === "chat" ? env.N8N_FINAL_CHAT_URL : env.N8N_WEBHOOK_URL)?.trim();
  const authHeaderName = transport === "chat" ? "Authorization" :
    env.N8N_AUTH_HEADER_NAME?.trim() || "X-GlobalEdge-Key";
  const authHeaderValue = transport === "chat"
    ? `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`
    : env.N8N_AUTH_HEADER_VALUE;

  if (!urlValue || !authHeaderValue?.trim()) {
    throw new ResearchServiceError("MISSING_CONFIGURATION", 503,
      "Live research is not configured. Add the research webhook URL and server-side authentication value.");
  }
  if (!AUTH_HEADER_NAME_PATTERN.test(authHeaderName)) {
    throw new ResearchServiceError("INVALID_CONFIGURATION", 503,
      "The configured authentication header name is invalid.");
  }
  if (/[\r\n]/.test(authHeaderValue)) {
    throw new ResearchServiceError("INVALID_CONFIGURATION", 503,
      "The configured authentication header value is invalid.");
  }
  let url: URL;
  try {
    url = new URL(urlValue);
  } catch {
    throw new ResearchServiceError("INVALID_CONFIGURATION", 503,
      "The configured research webhook URL is invalid.");
  }
  const isLocalHttp = url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(isLocalHttp && transport === "echo")) ||
      url.username || url.password) {
    throw new ResearchServiceError("INVALID_CONFIGURATION", 503,
      "The research webhook must use HTTPS and must not include URL credentials.");
  }
  const timeoutMs = Number(env.N8N_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 60_000) {
    throw new ResearchServiceError("INVALID_CONFIGURATION", 503,
      "N8N_TIMEOUT_MS must be an integer from 1000 to 60000.");
  }
  return { transport, url: url.toString(), authHeaderName, authHeaderValue, timeoutMs };
}

export function validatePilotConfiguration(env: ResearchEnvironment) {
  const issues: Array<{ code: string; message: string }> = [];
  const check = (code: string, validate: () => void) => {
    try {
      validate();
    } catch (error) {
      // Parser errors contain fixed messages, never the input or credential values.
      issues.push({ code, message: error instanceof Error ? error.message : "Invalid configuration." });
    }
  };
  check("PILOT_MODE", () => {
    if (getDataMode(env) !== "live") throw new Error("The pilot requires APP_DATA_MODE=live.");
  });
  check("PILOT_TRANSPORT", () => {
    if (getTransport(env) !== "chat") throw new Error("The pilot requires N8N_TRANSPORT=chat.");
  });
  check("QUESTION_LIMIT", () => { getQuestionMaxLength(env); });
  // Do not validate the legacy connection as if it were the final chat.
  if (env.N8N_TRANSPORT?.trim() === "chat") {
    check("FINAL_CHAT_CONFIGURATION", () => {
      if (!env.N8N_FINAL_CHAT_USERNAME?.trim() || !env.N8N_FINAL_CHAT_PASSWORD?.trim()) {
        throw new Error("The final chat requires non-empty Basic Auth credentials.");
      }
      const config = getResearchConfig(env);
      const url = new URL(config.url);
      // Standard production Chat Trigger URL; allow an n8n reverse-proxy prefix.
      if (!/\/webhook\/[^/%]+\/chat\/?$/.test(url.pathname) ||
          /\/(?:webhook-test|form|form-test|chat-test)\//.test(url.pathname) ||
          url.search || url.hash) {
        throw new Error("Use the production Chat Trigger POST URL ending /webhook/<id>/chat, without a query or fragment; not a form, hosted chat page, or test URL.");
      }
    });
  }
  return {
    check: "restricted_pilot_configuration",
    configurationValid: issues.length === 0,
    validationOnly: true,
    networkRequests: 0,
    reachability: "not_verified",
    accessRestriction: "not_verified",
    issues,
  };
}
