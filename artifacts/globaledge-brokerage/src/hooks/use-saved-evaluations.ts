import { useLocation, useSearch } from "wouter";
import {
  getGetAuditRecordQueryKey,
  getListAuditRecordsQueryKey,
  useGetAuditRecord,
  useListAuditRecords,
} from "@workspace/api-client-react";

const COMMON = { retry: false, staleTime: 15_000, refetchOnWindowFocus: false } as const;

export function useSavedEvaluationPage(params: { limit: number; cursor?: string; search?: string }, enabled = true) {
  const clean = {
    limit: Math.min(25, Math.max(1, params.limit)),
    ...(params.cursor ? { cursor: params.cursor } : {}),
    ...(params.search ? { search: params.search } : {}),
  };
  return useListAuditRecords(clean, { query: { ...COMMON, enabled, queryKey: getListAuditRecordsQueryKey(clean) } });
}

export function useSavedEvaluationDetail(id: number | null) {
  const valid = id !== null && Number.isInteger(id) && id > 0;
  const key = valid ? id : 0;
  return useGetAuditRecord(key, { query: { ...COMMON, enabled: valid, queryKey: getGetAuditRecordQueryKey(key) } });
}

export type SavedErrorInfo = { status: number | null; title: string; message: string };

/** Map a generated-client error to safe, human copy. Never surfaces raw payloads. */
export function describeSavedError(error: unknown): SavedErrorInfo {
  const e = error as { status?: number; data?: { message?: unknown } | null } | null;
  const status = typeof e?.status === "number" ? e.status : null;
  const serverMsg = typeof e?.data?.message === "string" && e.data.message.length < 300 ? e.data.message : null;
  if (status === 503) return { status, title: "Saved-record access is not enabled", message: serverMsg ?? "The server has not been configured to read saved evaluations. This view stays empty until demonstration access is turned on." };
  if (status === 401 || status === 403) return { status, title: "The record table refused the request", message: serverMsg ?? "The configured storage did not grant read access." };
  if (status === 404) return { status, title: "Record not found", message: serverMsg ?? "This saved evaluation no longer exists or the reference is wrong." };
  if (status === 400) return { status, title: "The request was not accepted", message: serverMsg ?? "Check the search text and try again." };
  if (status !== null && status >= 500) return { status, title: "Saved records could not be read", message: serverMsg ?? "The record storage did not respond as expected. Try again shortly." };
  return { status, title: "Saved records could not be read", message: serverMsg ?? "The application server could not be reached." };
}

/** Selected saved-record ID kept in the `?record=` query so links and reloads restore it. */
export function useRecordSelection() {
  const search = useSearch();
  const [location, navigate] = useLocation();
  const raw = Number(new URLSearchParams(search).get("record"));
  const selectedId = Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  const select = (id: number | null) => navigate(id ? `${location}?record=${id}` : location, { replace: true });
  return [selectedId, select] as const;
}
