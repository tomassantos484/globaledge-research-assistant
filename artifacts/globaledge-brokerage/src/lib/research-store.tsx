import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "wouter";
import { useAskGlobalEdge } from "@workspace/api-client-react";
import type { ResearchResult } from "@workspace/api-client-react";
import { useAccess, type RoleId } from "./demo-access";
import { usePrefs } from "./prefs";
import {
  classifyResult,
  getApiFailure,
  isResearchResult,
  templateForQuestion,
  TEMPLATE_META,
  type FailureKind,
  type Outcome,
  type SourceKind,
} from "./research";

/**
 * Storage policy
 * - "local": only fixture-mode results for an exact built-in template prompt.
 *   Non-sensitive sample content, kept in this browser's localStorage.
 * - "session": everything else (arbitrary questions, live results, failures).
 *   Memory only; gone on reload or sign-out. Never written to storage.
 */
export type Persistence = "local" | "session";

export type BriefRecord = {
  id: string;
  roleId: RoleId;
  question: string;
  company: string | null;
  dateFrom: string | null;
  dateTo: string | null;
  sourceKinds: SourceKind[];
  templateLabel: string | null;
  recordedAt: number;
  outcome: Outcome;
  failure: { kind: FailureKind; message: string; sample: boolean } | null;
  result: ResearchResult | null;
  saved: boolean;
  savedTitle: string | null;
  savedAt: number | null;
  persistence: Persistence;
};

export type Draft = {
  question: string;
  company: string;
  dateFrom: string;
  dateTo: string;
  sourceKinds: SourceKind[];
};

export type ActiveState =
  | { kind: "idle" }
  | { kind: "loading"; requestId: string; startedAt: number; question: string }
  | {
      kind: "failure";
      failure: FailureKind;
      message: string;
      requestId: string | null;
      sample: boolean;
    }
  | { kind: "ready"; recordId: string };

const STORAGE_KEY = "ge.demo.sample-briefs.v1";

function loadLocal(): BriefRecord[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (item: BriefRecord) =>
        item &&
        typeof item.id === "string" &&
        ["broker", "lead", "compliance"].includes(item.roleId) &&
        templateForQuestion(item.question)?.prompt === item.question &&
        isResearchResult(item.result) &&
        item.result.mode === "fixture" &&
        item.result.question === item.question &&
        item.result.status !== "blocked" &&
        typeof item.recordedAt === "number",
    ).map((item: BriefRecord) => ({ ...item, persistence: "local" as const }));
  } catch {
    return [];
  }
}

function writeLocal(records: BriefRecord[]): boolean {
  try {
    const safe = records
      .filter((record) => record.persistence === "local")
      .map((record) => ({ ...record, company: record.templateLabel, dateFrom: null, dateTo: null }));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
    return true;
  } catch {
    return false;
  }
}

type StoreValue = {
  draft: Draft;
  setDraft: (patch: Partial<Draft>) => void;
  loadQuestion: (question: string) => void;
  active: ActiveState;
  resetActive: () => void;
  submit: (options: { missingConfiguration: boolean }) => void;
  records: BriefRecord[];
  getRecord: (id: string) => BriefRecord | undefined;
  save: (id: string) => void;
  unsave: (id: string) => void;
  rename: (id: string, title: string) => void;
  remove: (id: string) => void;
  clearHistory: () => void;
  /** Sample-template records only, across roles. Arbitrary/live records never cross roles. */
  sampleAuditRecords: BriefRecord[];
  storageFailed: boolean;
};

const StoreContext = createContext<StoreValue | null>(null);

export function ResearchStoreProvider({ children }: { children: ReactNode }) {
  const { role } = useAccess();
  const { prefs } = usePrefs();
  const roleId = role?.id ?? null;
  const [location, navigate] = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const emptyDraft = useCallback(
    (): Draft => ({
      question: "",
      company: "",
      dateFrom: "",
      dateTo: "",
      sourceKinds: [...prefsRef.current.defaultSources],
    }),
    [],
  );
  const [draft, setDraftState] = useState<Draft>(emptyDraft);
  const [active, setActive] = useState<ActiveState>({ kind: "idle" });
  const [records, setRecords] = useState<BriefRecord[]>(loadLocal);
  const activeRequestRef = useRef<string | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  // A retry could repeat paid generation and insert another evaluation row.
  const ask = useAskGlobalEdge({ mutation: { retry: false } });
  const mutateRef = useRef(ask.mutate);
  mutateRef.current = ask.mutate;

  const [storageFailed, setStorageFailed] = useState(false);
  const storageFailedRef = useRef(false);
  useEffect(() => {
    if (storageFailedRef.current) return;
    if (!writeLocal(records)) {
      // Browser storage refused the write: downgrade everything to session-only
      // so no label claims durable retention.
      storageFailedRef.current = true;
      setStorageFailed(true);
      setRecords((list) =>
        list.map((r) => (r.persistence === "local" ? { ...r, persistence: "session" } : r)),
      );
    }
  }, [records]);

  // Role change or sign-out: drop in-flight work and drafts. Sign-out also
  // clears every role's memory-only records.
  const prevRole = useRef(roleId);
  useEffect(() => {
    const previous = prevRole.current;
    if (previous === roleId) return;
    prevRole.current = roleId;
    activeRequestRef.current = null;
    setActive({ kind: "idle" });
    setDraftState(emptyDraft());
    if (roleId === null && previous) {
      setRecords((list) => list.filter((r) => r.persistence !== "session"));
    }
  }, [roleId, emptyDraft]);

  const setDraft = useCallback((patch: Partial<Draft>) => {
    setDraftState((current) => ({ ...current, ...patch }));
    setActive((current) =>
      current.kind === "loading" ? current : { kind: "idle" },
    );
  }, []);

  const loadQuestion = useCallback(
    (question: string) => {
      setDraftState((current) => ({ ...current, question }));
      setActive((current) => (current.kind === "loading" ? current : { kind: "idle" }));
    },
    [],
  );

  const submit = useCallback(
    ({ missingConfiguration }: { missingConfiguration: boolean }) => {
      if (!roleId || activeRequestRef.current) return;
      const current = draftRef.current;
      const question = current.question.trim();
      if (!question) return;
      if (missingConfiguration) {
        setActive({
          kind: "failure",
          failure: "configuration",
          message:
            "The research connection has not been set up. Your question has not been sent.",
          requestId: null,
          sample: false,
        });
        return;
      }
      const requestId = `ge-${crypto.randomUUID()}`;
      const startedAt = Date.now();
      const template = templateForQuestion(question);
      activeRequestRef.current = requestId;
      setActive({ kind: "loading", requestId, startedAt, question });

      const base = {
        id: requestId,
        roleId,
        question,
        company: current.company.trim() || null,
        dateFrom: current.dateFrom || null,
        dateTo: current.dateTo || null,
        sourceKinds: current.sourceKinds,
        templateLabel: template?.label ?? null,
        recordedAt: startedAt,
        saved: false,
        savedTitle: null,
        savedAt: null,
      };

      mutateRef.current(
        { data: { question, requestId } },
        {
          onSuccess: (value) => {
            if (activeRequestRef.current !== requestId) return;
            activeRequestRef.current = null;
            const classified = classifyResult(value, requestId);
            if (classified.kind === "failure") {
              setRecords((list) => [
                {
                  ...base,
                  outcome: "failure",
                  failure: { kind: classified.failure, message: classified.message, sample: classified.sample },
                  result: null,
                  persistence: "session",
                },
                ...list,
              ]);
              setActive({
                kind: "failure",
                failure: classified.failure,
                message: classified.message,
                requestId,
                sample: classified.sample,
              });
              return;
            }
            const local =
              !storageFailedRef.current &&
              classified.result.mode === "fixture" &&
              !!template &&
              classified.result.question.trim() === template.prompt &&
              question === template.prompt &&
              (!base.company ||
                base.company === template.label ||
                base.company === TEMPLATE_META[template.label].symbol) &&
              !base.dateFrom &&
              !base.dateTo &&
              classified.outcome !== "blocked";
            setRecords((list) => [
              {
                ...base,
                company: local ? template.label : base.company,
                dateFrom: local ? null : base.dateFrom,
                dateTo: local ? null : base.dateTo,
                outcome: classified.outcome,
                failure: null,
                result: classified.result,
                persistence: local ? "local" : "session",
              },
              ...list,
            ]);
            setActive({ kind: "ready", recordId: requestId });
            if (
              prefsRef.current.autoOpenBrief &&
              locationRef.current.startsWith("/research")
            ) {
              navigate(`/brief/${requestId}`);
            }
          },
          onError: (error) => {
            if (activeRequestRef.current !== requestId) return;
            activeRequestRef.current = null;
            const details = getApiFailure(error);
            setRecords((list) => [
              {
                ...base,
                outcome: "failure",
                failure: { kind: details.failure, message: details.message, sample: details.sample },
                result: null,
                persistence: "session",
              },
              ...list,
            ]);
            setActive({ kind: "failure", ...details, requestId });
          },
        },
      );
    },
    [roleId, navigate],
  );

  const patch = useCallback((id: string, fn: (r: BriefRecord) => BriefRecord) => {
    setRecords((list) => list.map((r) => (r.id === id && r.roleId === prevRole.current ? fn(r) : r)));
  }, []);

  const value = useMemo<StoreValue>(() => {
    const mine = records.filter((r) => r.roleId === roleId);
    return {
      draft,
      setDraft,
      loadQuestion,
      active,
      resetActive: () => {
        if (!activeRequestRef.current) setActive({ kind: "idle" });
      },
      submit,
      records: mine,
      getRecord: (id) => mine.find((r) => r.id === id),
      save: (id) =>
        patch(id, (r) =>
          r.outcome === "answered" || r.outcome === "insufficient"
            ? {
                ...r,
                saved: true,
                savedAt: Date.now(),
                savedTitle:
                  r.savedTitle ||
                  (r.templateLabel
                    ? `${r.templateLabel} research brief`
                    : r.question.length > 72
                      ? `${r.question.slice(0, 72).trim()}...`
                      : r.question),
              }
            : r,
        ),
      unsave: (id) => patch(id, (r) => ({ ...r, saved: false, savedAt: null })),
      rename: (id, title) =>
        patch(id, (r) => ({ ...r, savedTitle: title.trim() || r.savedTitle })),
      remove: (id) =>
        setRecords((list) => list.filter((r) => !(r.id === id && r.roleId === roleId))),
      clearHistory: () =>
        setRecords((list) => list.filter((r) => r.roleId !== roleId || r.saved)),
      sampleAuditRecords: records.filter(
        (r) => r.persistence === "local" || r.roleId === roleId,
      ),
      storageFailed,
    };
  }, [records, roleId, draft, setDraft, loadQuestion, active, submit, patch, storageFailed]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useResearchStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useResearchStore must be used inside ResearchStoreProvider");
  return value;
}

export function storageScopeLabel(persistence: Persistence) {
  return persistence === "local"
    ? "Sample, this browser"
    : "This session only";
}
