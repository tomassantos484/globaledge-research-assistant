import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * Demonstration access only. No authentication service exists, so nothing
 * here verifies identity or enforces permissions server-side. Replace this
 * provider with a real session source when authentication is connected; the
 * `role` / `can()` interface is what the rest of the UI consumes.
 */
export type RoleId = "broker" | "lead" | "compliance";
export type Area =
  | "dashboard"
  | "research"
  | "history"
  | "saved"
  | "sources"
  | "governance"
  | "settings"
  | "audit"
  | "team";

export type DemoRole = {
  id: RoleId;
  label: string;
  person: string;
  initials: string;
  team: string;
  summary: string;
  areas: Area[];
};

export const ROLES: Record<RoleId, DemoRole> = {
  broker: {
    id: "broker",
    label: "Broker",
    person: "Dana Whitfield",
    initials: "DW",
    team: "Equity Sales (sample)",
    summary: "Runs research, reviews source-backed briefs, keeps personal history and saved briefs.",
    areas: ["dashboard", "research", "history", "saved", "sources", "governance", "settings"],
  },
  lead: {
    id: "lead",
    label: "Research Lead",
    person: "Marcus Oyelaran",
    initials: "MO",
    team: "Research Desk (sample)",
    summary: "Broker capabilities plus shared brief review and team activity, where a shared service exists.",
    areas: ["dashboard", "research", "history", "saved", "sources", "governance", "settings", "team"],
  },
  compliance: {
    id: "compliance",
    label: "Compliance / Administrator",
    person: "Priya Raman",
    initials: "PR",
    team: "Compliance (sample)",
    summary: "Reviews governance standards and research audit metadata recorded in this browser.",
    areas: ["dashboard", "history", "sources", "governance", "settings", "audit"],
  },
};

const ROLE_KEY = "ge.demo.role.v1";

type AccessValue = {
  role: DemoRole | null;
  enter: (id: RoleId) => void;
  signOut: () => void;
  can: (area: Area) => boolean;
};

const AccessContext = createContext<AccessValue | null>(null);

function readRole(): RoleId | null {
  try {
    const value = window.localStorage.getItem(ROLE_KEY);
    return value === "broker" || value === "lead" || value === "compliance"
      ? value
      : null;
  } catch {
    return null;
  }
}

export function AccessProvider({ children }: { children: ReactNode }) {
  const [roleId, setRoleId] = useState<RoleId | null>(readRole);
  const enter = useCallback((id: RoleId) => {
    setRoleId(id);
    try {
      window.localStorage.setItem(ROLE_KEY, id);
    } catch {
      /* storage unavailable: role stays for this tab only */
    }
  }, []);
  const signOut = useCallback(() => {
    setRoleId(null);
    try {
      window.localStorage.removeItem(ROLE_KEY);
    } catch {
      /* ignore */
    }
  }, []);
  const value = useMemo<AccessValue>(() => {
    const role = roleId ? ROLES[roleId] : null;
    return {
      role,
      enter,
      signOut,
      can: (area) => !!role && role.areas.includes(area),
    };
  }, [roleId, enter, signOut]);
  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

export function useAccess() {
  const value = useContext(AccessContext);
  if (!value) throw new Error("useAccess must be used inside AccessProvider");
  return value;
}
