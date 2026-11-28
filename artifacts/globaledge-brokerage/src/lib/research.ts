import type {
  ResearchResult,
  ResearchSource,
} from "@workspace/api-client-react";

export const SHORTCUTS = [
  {
    label: "Amazon",
    prompt:
      "Based on this week's news sentiment around Amazon, would you classify the current signal as bullish or bearish, and does the price data support that?",
  },
  {
    label: "Apple",
    prompt:
      "Should I invest in Apple right now? I heard Tim Cook is stepping down - is that a red flag? How's the stock been doing, and is there anything I should be worried about with the company's financials or risks?",
  },
  {
    label: "Bitcoin",
    prompt:
      "Is now a good time to buy Bitcoin? News is saying it just crossed $78k - am I too late? What's the price trend looked like over the last few months, and what's driving the current rally?",
  },
  {
    label: "S&P 500",
    prompt:
      "J.P. Morgan is calling for the S&P 500 to hit 7,600 on AI earnings. Is that realistic? Should I buy in now or wait?",
  },
  {
    label: "Netflix",
    prompt:
      "How has Netflix stock performed this year compared to news sentiment?",
  },
];

/** Descriptive template metadata only. Symbols are identifiers, not market data. */
export const TEMPLATE_META: Record<string, { symbol: string; focus: string }> = {
  Amazon: { symbol: "AMZN", focus: "News sentiment against price behaviour" },
  Apple: { symbol: "AAPL", focus: "Leadership news, price history, filing risks" },
  Bitcoin: { symbol: "BTC", focus: "Price trend and drivers of the rally" },
  "S&P 500": { symbol: "SPX", focus: "Index target claims against earnings" },
  Netflix: { symbol: "NFLX", focus: "Year-to-date price against sentiment" },
};

export const shortcutSlug = (label: string) =>
  label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const templateForQuestion = (question: string) =>
  SHORTCUTS.find((item) => item.prompt === question.trim()) ?? null;

export const FIXTURE_LABEL = "Sample data - interface demonstration only.";

export type FailureKind = "configuration" | "invalid" | "timeout" | "upstream";
export type Outcome = "answered" | "insufficient" | "blocked" | "failure";
export type SourceKind = ResearchSource["kind"];
export const SOURCE_KINDS: SourceKind[] = ["news", "filing", "price"];

export function isResearchResult(value: unknown): value is ResearchResult {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<ResearchResult>;
  const nullableString = (field: unknown) =>
    field === null || typeof field === "string";
  const nullableNumber = (field: unknown) =>
    field === null || typeof field === "number";
  const validMetric = (metric: unknown) => {
    if (metric === null) return true;
    if (!metric || typeof metric !== "object") return false;
    const candidate = metric as ResearchResult["evaluation"]["overall"];
    if (candidate === null) return true;
    const validRange =
      candidate.value === null ||
      (typeof candidate.value === "number" &&
        typeof candidate.scaleMin === "number" &&
        typeof candidate.scaleMax === "number" &&
        candidate.scaleMin <= candidate.scaleMax &&
        candidate.value >= candidate.scaleMin &&
        candidate.value <= candidate.scaleMax);
    return (
      validRange &&
      nullableNumber(candidate.value) &&
      nullableNumber(candidate.scaleMin) &&
      nullableNumber(candidate.scaleMax) &&
      nullableString(candidate.method) &&
      nullableString(candidate.explanation)
    );
  };
  const sourceKind = ["filing", "news", "price"];
  const validSource = (source: unknown) => {
    if (!source || typeof source !== "object") return false;
    const candidate = source as ResearchSource;
    return (
      typeof candidate.id === "string" &&
      sourceKind.includes(candidate.kind) &&
      ["cited", "retrieved", "unknown"].includes(candidate.usage) &&
      nullableString(candidate.title) &&
      nullableString(candidate.documentName) &&
      nullableString(candidate.publisher) &&
      nullableString(candidate.url) &&
      nullableString(candidate.date) &&
      nullableString(candidate.dateMeaning) &&
      nullableNumber(candidate.page) &&
      nullableString(candidate.recordId) &&
      nullableString(candidate.excerpt)
    );
  };
  const evaluation = item.evaluation;
  const guardrails = item.guardrails;
  return (
    item.schemaVersion === "1" &&
    (item.mode === "fixture" || item.mode === "live") &&
    typeof item.requestId === "string" &&
    typeof item.question === "string" &&
    ["completed", "insufficient_evidence", "blocked", "error"].includes(
      String(item.status),
    ) &&
    nullableString(item.answer) &&
    nullableString(item.runId) &&
    nullableString(item.referencePeriod) &&
    nullableNumber(item.backendElapsedMs) &&
    Array.isArray(item.sources) &&
    item.sources.every(validSource) &&
    Array.isArray(item.warnings) &&
    item.warnings.every((warning) => typeof warning === "string") &&
    ["saved", "failed", "not_implemented", "unknown"].includes(
      String(item.evaluationStorageStatus),
    ) &&
    (item.error === null ||
      (!!item.error &&
        typeof item.error === "object" &&
        typeof item.error.code === "string" &&
        typeof item.error.safeMessage === "string" &&
        typeof item.error.retryable === "boolean")) &&
    !!evaluation &&
    ["complete", "partial", "pending", "unavailable", "failed"].includes(
      evaluation.status,
    ) &&
    validMetric(evaluation.groundedness) &&
    validMetric(evaluation.answerRelevance) &&
    validMetric(evaluation.contextPrecision) &&
    validMetric(evaluation.overall) &&
    nullableString(evaluation.verdict) &&
    nullableString(evaluation.judgeModel) &&
    nullableString(evaluation.rubricVersion) &&
    !!guardrails &&
    ["passed", "blocked", "not_reported"].includes(guardrails.input) &&
    ["passed", "blocked", "not_reported"].includes(guardrails.output) &&
    nullableString(guardrails.safeMessage)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getApiFailure(error: unknown) {
  const record = isRecord(error) ? error : {};
  const payload = isRecord(record.data) ? record.data : {};
  const code = typeof payload.code === "string" ? payload.code : "";
  const status = typeof record.status === "number" ? record.status : null;
  const payloadMessage =
    typeof payload.message === "string" ? payload.message : "";
  const rawMessage = typeof record.message === "string" ? record.message : "";
  const sample =
    code.startsWith("FIXTURE_") || payloadMessage.startsWith(FIXTURE_LABEL);

  let failure: FailureKind = "upstream";
  if (code === "MISSING_CONFIGURATION") failure = "configuration";
  else if (status === 504 || code === "UPSTREAM_TIMEOUT") failure = "timeout";
  else if (
    record.name === "ResponseParseError" ||
    code.includes("INVALID_RESPONSE") ||
    code.includes("INVALID_JSON") ||
    code.includes("NON_JSON") ||
    code.includes("REDIRECT_BLOCKED")
  )
    failure = "invalid";

  return {
    failure,
    sample,
    message:
      payloadMessage ||
      rawMessage ||
      "Could not reach the research service. Your question is still in the text box. Try again.",
  };
}

export type Classified =
  | { kind: "result"; outcome: Exclude<Outcome, "failure">; result: ResearchResult }
  | { kind: "failure"; failure: FailureKind; message: string; sample: boolean };

/** Applies the original validation and status rules. Blocked answers are stripped. */
export function classifyResult(value: unknown, requestId: string): Classified {
  if (!isResearchResult(value) || value.requestId !== requestId) {
    return {
      kind: "failure",
      failure: "invalid",
      sample: false,
      message:
        "The research service returned a response that did not match this question. Your question is still in the text box. Try again.",
    };
  }
  if (
    value.status === "blocked" ||
    value.guardrails.input === "blocked" ||
    value.guardrails.output === "blocked"
  ) {
    return { kind: "result", outcome: "blocked", result: { ...value, answer: null } };
  }
  if (value.status === "insufficient_evidence") {
    return { kind: "result", outcome: "insufficient", result: value };
  }
  if (value.status === "completed" && value.answer?.trim()) {
    return { kind: "result", outcome: "answered", result: value };
  }
  return {
    kind: "failure",
    failure: "upstream",
    sample: value.mode === "fixture",
    message:
      value.error?.safeMessage ||
      "The research service could not answer this question. Your question is still in the text box. Try again.",
  };
}

export function safeExternalUrl(value: string | null) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

export function sourceKindLabel(kind: SourceKind) {
  if (kind === "filing") return "SEC filing";
  if (kind === "news") return "Financial news";
  return "Historical price record";
}

export function sourceGroupLabel(kind: SourceKind) {
  if (kind === "filing") return "SEC Filings";
  if (kind === "news") return "Financial News";
  return "Historical Price Records";
}

export function outcomeLabel(outcome: Outcome) {
  return {
    answered: "Completed",
    insufficient: "Insufficient evidence",
    blocked: "Withheld by guardrail",
    failure: "Not completed",
  }[outcome];
}

const BULLET = /^\s*(?:[-*\u2022]|\d+[.)])\s+(.+)$/;

/**
 * Splits an answer into readable paragraphs and any findings the service
 * itself itemised as list lines. Nothing is summarised or rewritten.
 */
export function structureAnswer(text: string) {
  const paragraphs: string[] = [];
  const findings: string[] = [];
  let buffer: string[] = [];
  const flush = () => {
    const joined = buffer.join(" ").trim();
    buffer = [];
    if (!joined) return;
    if (joined.length <= 640) {
      paragraphs.push(joined);
      return;
    }
    const sentences = joined.split(/(?<=[.!?])\s+(?=[A-Z[])/);
    for (let i = 0; i < sentences.length; i += 3) {
      paragraphs.push(sentences.slice(i, i + 3).join(" "));
    }
  };
  for (const line of text.split(/\r?\n/)) {
    const bullet = line.match(BULLET);
    if (bullet) {
      flush();
      findings.push(bullet[1].trim());
    } else if (!line.trim()) {
      flush();
    } else {
      buffer.push(line.trim());
    }
  }
  flush();
  return { paragraphs, findings };
}

export function citedIds(text: string) {
  return Array.from(text.matchAll(/\[([^\]]{1,80})\]/g), (match) => match[1]);
}

export function formatLocalTime(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(timestamp);
}

export function buildBriefText(
  result: ResearchResult,
  answerText: string,
  extras: { company: string | null; recordedAt: number },
) {
  const sourceLines = result.sources.map((source) => {
    const metadata = [
      source.title || source.documentName || "Title unavailable",
      source.publisher ? `Publisher: ${source.publisher}` : "Publisher unavailable",
      source.date
        ? `${source.date}${source.dateMeaning ? ` (${source.dateMeaning})` : ""}`
        : "Date unavailable",
      source.page !== null ? `Page: ${source.page}` : "",
      source.recordId ? `Record: ${source.recordId}` : "",
      source.usage ? `Usage: ${source.usage}` : "",
      safeExternalUrl(source.url) ?? "URL unavailable",
    ].filter(Boolean);
    return `[${source.id}] ${sourceKindLabel(source.kind)} - ${metadata.join(" | ")}\n${source.excerpt || "Excerpt unavailable"}`;
  });
  return [
    "GlobalEdge Research - Research Brief",
    result.mode === "fixture" ? FIXTURE_LABEL : "Research service response",
    "",
    "Research question",
    result.question,
    `Company or ticker: ${extras.company || "Not specified"}`,
    `Recorded locally: ${formatLocalTime(extras.recordedAt)}`,
    "",
    "Executive Summary",
    answerText,
    "",
    "Supporting Evidence",
    ...(sourceLines.length ? sourceLines : ["No source records returned."]),
    "",
    "Risks & Limitations",
    "Historical datasets only. No current prices, future outcomes, or investment recommendations are provided.",
    `Reference period: ${result.referencePeriod || "Not provided"}`,
    `Evaluation: ${result.evaluation.status}; storage: ${result.evaluationStorageStatus.replaceAll("_", " ")}`,
    ...(result.evaluation.details ? [
      `Workflow evaluation status: ${result.evaluation.details.rawStatus ?? "Not reported"}`,
      `Evaluated at: ${result.evaluation.details.evaluatedAt ?? "Not reported"}`,
      `Groundedness: ${result.evaluation.groundedness?.value ?? "Unavailable"} / 0–5`,
      `Groundedness reason: ${result.evaluation.groundedness?.explanation ?? "Not reported"}`,
      `Context precision: ${result.evaluation.contextPrecision?.value ?? "Unavailable"}; distinct passages: ${result.evaluation.details.relevantChunks ?? "?"} / ${result.evaluation.details.totalUniqueChunks ?? "?"}`,
      `Unsupported claims: ${result.evaluation.details.unsupportedClaims.join("; ") || "None listed"}`,
      `Evaluation row: ${result.evaluation.details.storageRowId ?? "Not confirmed"}`,
    ] : []),
    `Input guardrail: ${result.guardrails.input.replace("_", " ")}; output guardrail: ${result.guardrails.output.replace("_", " ")}`,
    `Research reference: ${result.runId || result.requestId}`,
    ...(result.warnings.length ? ["", "Warnings", ...result.warnings] : []),
  ].join("\n");
}
