import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { SOURCE_KINDS, type SourceKind } from "./research";

/** Benign display and workflow preferences, stored in this browser only. */
export type Prefs = {
  density: "comfortable" | "compact";
  defaultSources: SourceKind[];
  autoOpenBrief: boolean;
};

const KEY = "ge.prefs.v1";
const DEFAULTS: Prefs = {
  density: "comfortable",
  defaultSources: [...SOURCE_KINDS],
  autoOpenBrief: true,
};

function read(): Prefs {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "null");
    if (!raw || typeof raw !== "object") return DEFAULTS;
    return {
      density: raw.density === "compact" ? "compact" : "comfortable",
      defaultSources: Array.isArray(raw.defaultSources)
        ? SOURCE_KINDS.filter((kind) => raw.defaultSources.includes(kind))
        : DEFAULTS.defaultSources,
      autoOpenBrief: raw.autoOpenBrief !== false,
    };
  } catch {
    return DEFAULTS;
  }
}

type PrefsValue = {
  prefs: Prefs;
  update: (patch: Partial<Prefs>) => void;
  reset: () => void;
};
const PrefsContext = createContext<PrefsValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(read);
  const persist = (next: Prefs) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const update = useCallback((patch: Partial<Prefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      persist(next);
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    setPrefs(DEFAULTS);
    persist(DEFAULTS);
  }, []);
  const value = useMemo(() => ({ prefs, update, reset }), [prefs, update, reset]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const value = useContext(PrefsContext);
  if (!value) throw new Error("usePrefs must be used inside PrefsProvider");
  return value;
}
