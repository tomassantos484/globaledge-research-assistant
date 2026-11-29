import type { AuditPage, AuditRecordDetail } from "@workspace/api-zod";
import { normalizeAuditDetail, normalizeAuditRecord } from "./audit-normalize";

const TABLE_ID = "EGRUiV4y5mqDAfG5";
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_CACHE_ENTRIES = 30;
type AuditValue = AuditPage | AuditRecordDetail;
const cache = new Map<string, { until: number; value: AuditValue }>();
const pending = new Map<string, Promise<AuditValue>>();
let inFlight = 0;

export class AuditServiceError extends Error {
  constructor(public code: string, message: string, public httpStatus: number) {
    super(message);
    this.name = "AuditServiceError";
  }
}

export function auditConnection() {
  if (process.env.N8N_AUDIT_DEMO_ENABLED !== "true") {
    throw new AuditServiceError("AUDIT_DISABLED", "Saved research records have not been enabled for this deployment. Enable only non-sensitive school-demo records.", 503);
  }
  const key = process.env.N8N_API_KEY?.trim();
  const chatUrl = process.env.N8N_FINAL_CHAT_URL?.trim();
  if (!key || !chatUrl) {
    throw new AuditServiceError("AUDIT_NOT_CONFIGURED", "The read-only saved-record connection is not configured.", 503);
  }
  try {
    const url = new URL(chatUrl);
    const prefix = url.pathname.indexOf("/webhook/");
    if (url.protocol !== "https:" || url.username || url.password || prefix < 0) throw new Error();
    url.pathname = url.pathname.slice(0, prefix) + `/api/v1/data-tables/${TABLE_ID}/rows`;
    url.search = "";
    url.hash = "";
    return { url, key };
  } catch {
    throw new AuditServiceError("AUDIT_INVALID_CONFIG", "The saved-record connection needs a valid production n8n Chat Trigger URL.", 503);
  }
}

async function readRows(params: Record<string, string>): Promise<{ data: unknown[]; nextCursor: string | null }> {
  const { url, key } = auditConnection();
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { "X-N8N-API-KEY": key, Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 401 || response.status === 403) {
        throw new AuditServiceError("AUDIT_ACCESS_DENIED", "n8n denied read access to the evaluation table. Check the API key's read permissions.", 503);
      }
      if (response.status === 429) throw new AuditServiceError("AUDIT_BUSY", "The saved-record service is busy. Please try again shortly.", 429);
      throw new AuditServiceError("AUDIT_UPSTREAM_ERROR", "The saved evaluation table could not be read. Check its availability and connection settings.", 502);
    }
    if (!response.headers.get("content-type")?.includes("application/json") || !response.body) {
      await response.body?.cancel();
      throw new AuditServiceError("AUDIT_INVALID_RESPONSE", "The saved-record service did not return valid record data.", 502);
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new AuditServiceError("AUDIT_RESPONSE_TOO_LARGE", "The stored records are too large to load. Try a smaller page.", 502);
      }
      chunks.push(value);
    }
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || !("data" in body) || !Array.isArray(body.data) ||
        body.data.length > Number(params.limit) || !("nextCursor" in body) ||
        (body.nextCursor !== null && (typeof body.nextCursor !== "string" || body.nextCursor.length > 2048))) {
      throw new AuditServiceError("AUDIT_INVALID_RESPONSE", "The saved-record service returned an unexpected record format.", 502);
    }
    return { data: body.data, nextCursor: body.nextCursor };
  } catch (error) {
    if (error instanceof AuditServiceError) throw error;
    if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)) {
      throw new AuditServiceError("AUDIT_TIMEOUT", "Loading saved records timed out. No research was generated.", 504);
    }
    throw new AuditServiceError("AUDIT_UNAVAILABLE", "The saved-record service could not be reached or returned unreadable data.", 502);
  }
}

async function cached<T extends AuditValue>(key: string, load: () => Promise<T>): Promise<T> {
  // Check opt-in and credentials even when a result was cached.
  auditConnection();
  const now = Date.now();
  for (const [id, entry] of cache) if (entry.until <= now) cache.delete(id);
  const hit = cache.get(key);
  if (hit) return hit.value as T;
  const underway = pending.get(key);
  if (underway) return underway as Promise<T>;
  if (inFlight >= 2) throw new AuditServiceError("AUDIT_BUSY", "Two saved-record reads are already running. Please try again shortly.", 429);
  const task = (async () => {
    inFlight++;
    try {
      const result = await load();
      if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
      cache.set(key, { until: Date.now() + 15000, value: result });
      return result;
    } finally {
      inFlight--;
      pending.delete(key);
    }
  })();
  pending.set(key, task);
  return task;
}

export function listSavedEvaluations(input: { limit: number; cursor?: string; search?: string }): Promise<AuditPage> {
  const params: Record<string, string> = { limit: String(input.limit), sortBy: "id:desc" };
  if (input.cursor) params.cursor = input.cursor;
  if (input.search) params.search = input.search;
  return cached(`list:${JSON.stringify(params)}`, async () => {
    const rows = await readRows(params);
    try {
      return {
        records: rows.data.map(normalizeAuditRecord),
        nextCursor: rows.nextCursor,
        fetchedAt: new Date().toISOString(),
        demonstrationAccess: true,
      };
    } catch {
      throw new AuditServiceError("AUDIT_INVALID_RECORD", "A saved evaluation has an invalid identifier and could not be displayed.", 502);
    }
  });
}

export function getSavedEvaluation(id: number): Promise<AuditRecordDetail> {
  return cached(`record:${id}`, async () => {
    const rows = await readRows({
      limit: "1",
      filter: JSON.stringify({ type: "and", filters: [{ columnName: "id", condition: "eq", value: id }] }),
    });
    if (!rows.data.length) throw new AuditServiceError("AUDIT_NOT_FOUND", "That saved evaluation was not found.", 404);
    try {
      const result = normalizeAuditDetail(rows.data[0]);
      if (result.record.id !== String(id)) throw new Error();
      return result;
    } catch {
      throw new AuditServiceError("AUDIT_INVALID_RECORD", "The saved evaluation could not be matched to the requested record.", 502);
    }
  });
}
