import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import {
  ListAuditRecordsQueryParams, ListAuditRecordsResponse,
  GetAuditRecordParams, GetAuditRecordResponse,
} from "@workspace/api-zod";
import { AuditServiceError, getSavedEvaluation, listSavedEvaluations } from "../lib/audit";

const router: IRouter = Router();
const clients = new Map<string, { until: number; count: number }>();
let windowUntil = 0;
let windowCount = 0;

router.use("/audit", (req: Request, res: Response, next: NextFunction) => {
  res.setHeader("Cache-Control", "private, no-store");
  const now = Date.now();
  if (now >= windowUntil) { windowUntil = now + 60000; windowCount = 0; }
  for (const [ip, item] of clients) if (item.until <= now) clients.delete(ip);
  const ip = req.ip ?? "unknown";
  const item = clients.get(ip) ?? { until: now + 60000, count: 0 };
  if (windowCount >= 120 || item.count >= 30 || (!clients.has(ip) && clients.size >= 1000)) {
    res.setHeader("Retry-After", "60");
    res.status(429).json({ code: "AUDIT_RATE_LIMITED", message: "Too many saved-record reads. Please wait a minute." });
    return;
  }
  windowCount++;
  item.count++;
  clients.set(ip, item);
  next();
});

function failure(error: unknown, req: Request, res: Response) {
  const known = error instanceof AuditServiceError;
  const status = known ? error.httpStatus : 502;
  const code = known ? error.code : "AUDIT_INVALID_RESPONSE";
  req.log.warn({ auditErrorCode: code, statusCode: status }, "Saved-record read failed");
  if (status === 429) res.setHeader("Retry-After", "5");
  res.status(status).json({
    code,
    message: known ? error.message : "The saved-record service returned data that could not be displayed.",
  });
}

router.get("/audit/records", async (req, res): Promise<void> => {
  if (Object.keys(req.query).some(key => !["limit", "cursor", "search"].includes(key))) {
    res.status(400).json({ code: "AUDIT_INVALID_QUERY", message: "Unsupported saved-record filter." });
    return;
  }
  const query = ListAuditRecordsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ code: "AUDIT_INVALID_QUERY", message: "Use a page size from 1 to 25, a valid cursor, and at most 200 search characters." });
    return;
  }
  try {
    const result = await listSavedEvaluations({ ...query.data, limit: query.data.limit ?? 10 });
    res.json(ListAuditRecordsResponse.parse(result));
  } catch (error) { failure(error, req, res); }
});

router.get("/audit/records/:id", async (req, res): Promise<void> => {
  const params = GetAuditRecordParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ code: "AUDIT_INVALID_ID", message: "Choose a valid saved-record identifier." });
    return;
  }
  try {
    res.json(GetAuditRecordResponse.parse(await getSavedEvaluation(params.data.id)));
  } catch (error) { failure(error, req, res); }
});

export default router;
