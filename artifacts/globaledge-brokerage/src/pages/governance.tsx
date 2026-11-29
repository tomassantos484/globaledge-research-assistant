import { useGetResearchRuntimeStatus } from "@workspace/api-client-react";
import { useEffect } from "react";
import { useRecordSelection } from "@/hooks/use-saved-evaluations";
import { Database, ShieldCheck } from "lucide-react";
import { SavedEvaluationBrowser } from "@/components/saved-evaluations";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { EmptyState, PageHeader, Panel } from "@/components/common";
import { ROLES, useAccess } from "@/lib/demo-access";

const SECTIONS = [
  { id: "coverage", label: "Data Scope", heading: "Research Data Coverage", body: [
    "GlobalEdge Research is designed to analyze financial news, regulatory filings, and historical market records supplied to its research system. Available coverage depends on the connected datasets and their respective reporting periods.",
    "Historical information should not be interpreted as real-time market data.",
  ] },
  { id: "verification", label: "Research Verification", heading: "Source Verification", body: [
    "Research outputs should be evaluated against their supporting records before being used in client communications. Source availability, publication dates, and document references should be considered when assessing the reliability of any finding.",
  ] },
  { id: "disclaimer", label: "Financial Disclosures", heading: "Investment Research Disclaimer", body: [
    "GlobalEdge Research is intended to support financial information retrieval and analysis. Generated content does not constitute personalized investment advice, an offer to buy or sell securities, or a guarantee of future market performance.",
  ] },
  { id: "limitations", label: "Information Limitations", heading: "Data and Analytical Limitations", body: [
    "Research quality depends on the completeness, relevance, and timeliness of available source information. Missing records, incomplete documents, and uncertain interpretations may affect generated responses.",
  ] },
  { id: "access", label: "Access and Governance", heading: "Authorized Use", body: [
    "Access to internal financial research tools should be governed by appropriate organizational permissions, audit procedures, and information security controls.",
  ] },
  { id: "quality", label: "Quality Review", heading: "Research Quality Assessment", body: [
    "Where available, automated evaluation results support the review of response relevance, evidence grounding, and retrieval quality. These assessments should supplement rather than replace human verification.",
  ] },
];

function flag(value: boolean | undefined) {
  return value === undefined ? "Unavailable" : value ? "Yes" : "No";
}

export default function GovernancePage() {
  const { can } = useAccess();
  const runtime = useGetResearchRuntimeStatus();
  const status = runtime.data;
  const connectionLabel = status?.researchReachability === "not_configured"
    ? "not configured"
    : "configured, not verified";
  const [selectedId, selectRecord] = useRecordSelection();

  useEffect(() => {
    const reveal = () => {
      const h = window.location.hash;
      if (!(h === "#saved-evaluations" || h === "#audit" || new URLSearchParams(window.location.search).get("record"))) return;
      const el = document.getElementById("saved-evaluations");
      if (!el) return;
      el.scrollIntoView({ block: "start" });
      el.focus({ preventScroll: true });
    };
    const t = window.setTimeout(reveal, 0);
    window.addEventListener("hashchange", reveal);
    return () => { window.clearTimeout(t); window.removeEventListener("hashchange", reveal); };
  }, []);

  return (
    <div className="page-wide">
      <PageHeader
        title="Compliance & Governance"
        subtitle="Research standards, data scope, and responsible use of financial information."
      />
      <div className="gov-grid">
        <section className="panel" aria-label="Research standards" data-testid="page-governance">
          <Accordion type="multiple" defaultValue={["coverage", "disclaimer"]} className="policy">
            {SECTIONS.map((s, i) => (
              <AccordionItem value={s.id} key={s.id} className="policy-item">
                <AccordionTrigger className="policy-trigger" data-testid={`accordion-${s.id}`}>
                  <span className="policy-ref mono-meta">GOV-{String(i + 1).padStart(2, "0")}</span>
                  <span className="policy-titles">
                    <span className="policy-label">{s.label}</span>
                    <span className="policy-heading">{s.heading}</span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="policy-body">
                  {s.body.map((p) => <p key={p}>{p}</p>)}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <aside className="gov-aside">
          <Panel title="Research Service Configuration" id="config-heading">
            <dl className="detail-list" data-testid="list-runtime-flags">
              <div><dt>Data mode</dt><dd>{runtime.isLoading ? "Checking" : status ? (status.dataMode === "fixture" ? "Sample (fixture)" : "Research service") : "Unavailable"}</dd></div>
              <div><dt>Research connection configured</dt><dd>{flag(status?.researchWebhookConfigured)}</dd></div>
              <div><dt>Reachability</dt><dd>{status ? (status.researchReachability === "not_configured" ? "Not configured" : "Configured, not verified") : "Unavailable"}</dd></div>
              <div><dt>Question length limit</dt><dd className="num">{status ? `${status.questionMaxLength.toLocaleString()} characters` : "Unavailable"}</dd></div>
            </dl>
            <p className="fine-print">Reported by the application server. It doesn't confirm that the external research workflow is reachable.</p>
          </Panel>
          <Panel title="Access Management" id="access-heading">
            <p className="body-sm">Access uses demonstration roles ({Object.values(ROLES).map((r) => r.label).join(", ")}). They change navigation only and enforce nothing. Managing users and permissions requires a real authentication service, which isn't connected.</p>
          </Panel>
        </aside>
      </div>

      <section className="panel" id="saved-evaluations" tabIndex={-1} aria-labelledby="saved-heading" data-testid="section-saved-evaluations">
        <div className="panel-head">
          <span id="audit" aria-hidden="true" />
          <h2 id="saved-heading">Saved Research Evaluations</h2>
          <span className="mono-meta">Shared record table, read only</span>
        </div>
        {!can("audit") ? (
          <EmptyState icon={<Database size={18} />} title="Available to the Compliance / Administrator demonstration role">
            Switch roles in Account &amp; Preferences to inspect saved evaluations.
          </EmptyState>
        ) : (
          <>
            <div className="notice notice-sample saved-disclosure" data-testid="notice-saved-demo">
              <ShieldCheck size={16} aria-hidden="true" />
              <p>Demonstration access to non-sensitive school-project data. The role selector is not authentication and the server enforces no permissions; records are visible to anyone who can reach this app. Scores are automated suggestions, not regulatory certification or human approval. Separately, the research connection is {status ? connectionLabel : "unavailable"}; saved-table access does not verify it.</p>
            </div>
            <SavedEvaluationBrowser selectedId={selectedId} onSelect={selectRecord} />
          </>
        )}
      </section>

    </div>
  );
}
