import { useEffect, type ReactNode } from "react";
import { Link } from "wouter";
import { useGetResearchRuntimeStatus } from "@workspace/api-client-react";
import { Lock } from "lucide-react";

export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="brand-mark">
      <rect x="0.5" y="0.5" width="31" height="31" rx="3" fill="currentColor" opacity="0.12" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="3" fill="none" stroke="currentColor" opacity="0.5" />
      <path d="M8 22.5V9.5h9.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8 16h7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M17 22.5l7-7.5M24 15v4.6M24 15h-4.6" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function BrandLockup({ inverse = false }: { inverse?: boolean }) {
  return (
    <div className={`brand-lockup ${inverse ? "is-inverse" : ""}`}>
      <BrandMark />
      <div>
        <div className="brand-name">GlobalEdge Brokerage</div>
        <div className="brand-sub">Market Intelligence &amp; Research</div>
      </div>
    </div>
  );
}

export function usePageTitle(title: string) {
  useEffect(() => {
    const pageTitle = `${title} | GlobalEdge Research`;
    const descriptions: Record<string, string> = {
      "Market Intelligence Dashboard": "Review recorded research activity, saved briefs, and available source information in GlobalEdge Research.",
      "Research Workspace": "Ask about supplied historical financial records and inspect returned evidence. Not a live market feed.",
      "Research Brief": "Review a research response, supporting evidence, and the limitations reported for this request.",
      "Research History": "Search research requests recorded on this device and reopen available briefs.",
      "Saved Briefs": "Organize locally saved sample briefs and session-only research.",
      "Source Library": "Inspect source records returned with research, including available excerpts and document references.",
      "Compliance & Governance": "Read research standards, financial disclosures, data scope, and access limitations.",
      "Account & Preferences": "Manage demonstration roles and local display and research preferences.",
      "Sign in": "Explore GlobalEdge Research with a clearly identified sample role. Organizational authentication is not connected.",
    };
    const description = descriptions[title] ?? `${title} on GlobalEdge Research. Historical research and source review.`;
    document.title = pageTitle;
    for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
      document.querySelector(selector)?.setAttribute("content", pageTitle);
    }
    for (const selector of ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']) {
      document.querySelector(selector)?.setAttribute("content", description);
    }
  }, [title]);
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  usePageTitle(title);
  return (
    <header className="page-header">
      <div className="page-header-text">
        <h1 id="page-title" tabIndex={-1} data-testid="text-page-title">
          {title}
        </h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Panel({
  title,
  id,
  aside,
  children,
  className = "",
  flush = false,
}: {
  title?: ReactNode;
  id?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={`panel ${className}`} aria-labelledby={title && id ? id : undefined}>
      {title && (
        <div className="panel-head">
          <h2 id={id}>{title}</h2>
          {aside && <div className="panel-aside">{aside}</div>}
        </div>
      )}
      <div className={flush ? "panel-body-flush" : "panel-body"}>{children}</div>
    </section>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  testId,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  testId?: string;
}) {
  return (
    <div className="empty" data-testid={testId}>
      <div className="empty-icon" aria-hidden="true">{icon}</div>
      <div>
        <p className="empty-title">{title}</p>
        {children && <p className="empty-copy">{children}</p>}
        {action && <div className="empty-action">{action}</div>}
      </div>
    </div>
  );
}

export function Tag({
  tone = "neutral",
  children,
  testId,
}: {
  tone?: "neutral" | "navy" | "sample" | "positive" | "negative" | "muted";
  children: ReactNode;
  testId?: string;
}) {
  return (
    <span className={`tag tag-${tone}`} data-testid={testId}>
      {children}
    </span>
  );
}

export type ConnectionState = {
  tone: "sample" | "positive" | "muted" | "negative";
  label: string;
  detail: string;
  fixture: boolean;
  missingConfiguration: boolean;
  loading: boolean;
  maxLength: number;
};

export function useConnectionState(verifiedLiveResponse = false): ConnectionState {
  const runtime = useGetResearchRuntimeStatus();
  const status = runtime.data;
  const fixture = status?.dataMode === "fixture";
  const configured = status?.researchWebhookConfigured ?? false;
  const missingConfiguration = !!status && !configured && !fixture;
  const base = { fixture, missingConfiguration, loading: runtime.isLoading, maxLength: status?.questionMaxLength ?? 2000 };
  if (runtime.isLoading)
    return { ...base, tone: "muted", label: "Checking research mode", detail: "Checking whether the app uses sample responses or the research service." };
  if (runtime.isError)
    return { ...base, tone: "negative", label: "Research service status unavailable", detail: "The app couldn't read its connection settings. The research service may or may not be available." };
  if (fixture)
    return { ...base, tone: "sample", label: "Demonstration content", detail: "Sample responses show how the interface works. They aren't actual company research." };
  if (verifiedLiveResponse)
    return { ...base, tone: "positive", label: "Connected research data", detail: "The research service returned a valid response during this session. Dataset coverage remains unverified. Not a live market feed." };
  if (configured)
    return { ...base, tone: "muted", label: "Connection set up, not verified", detail: "A research connection is configured. A valid response is needed to confirm it works." };
  return { ...base, tone: "negative", label: "Research service unavailable", detail: "The research service connection hasn't been set up." };
}

export function RuntimeStatusBadge({ verifiedLiveResponse = false }: { verifiedLiveResponse?: boolean }) {
  const state = useConnectionState(verifiedLiveResponse);
  return (
    <div className={`runtime-badge tone-${state.tone}`} data-testid="status-runtime" aria-live="polite" title={state.detail}>
      <span className="status-dot" aria-hidden="true" />
      <span>{state.label}</span>
    </div>
  );
}

export function RestrictedArea({ area }: { area: string }) {
  usePageTitle("Not available for this role");
  return (
    <div className="page-narrow">
      <h1 id="page-title" tabIndex={-1} className="sr-only">Not available for this role</h1>
      <EmptyState icon={<Lock size={18} />} title={`${area} isn't part of this demonstration role`} testId="state-restricted"
        action={<Link href="/settings" className="btn btn-secondary">Switch demonstration role</Link>}>
        Role-based views here are a frontend demonstration, not enforced permissions. Switch roles in Account &amp; Preferences to explore this area.
      </EmptyState>
    </div>
  );
}
