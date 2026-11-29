import { Link } from "wouter";
import { useGetResearchRuntimeStatus } from "@workspace/api-client-react";
import { Database, History, Library, ShieldCheck } from "lucide-react";
import { PageHeader, Panel } from "@/components/common";
import { SavedEvaluationsOverview } from "@/components/saved-evaluations-overview";

/** Compliance / Administrator demonstration dashboard, driven by shared saved evaluations. */
export function ComplianceDashboard() {
  const runtime = useGetResearchRuntimeStatus();
  const status = runtime.data;
  return (
    <div className="page-wide">
      <PageHeader
        title="Market Intelligence Dashboard"
        subtitle="Review saved research evaluations and the evidence behind them."
        actions={<Link href="/governance#saved-evaluations" className="btn btn-primary" data-testid="button-open-review"><ShieldCheck size={15} aria-hidden="true" /> Open review</Link>}
      />
      <div className="dash-grid">
        <div className="dash-column">
          <SavedEvaluationsOverview />
        </div>
        <div className="dash-column">
          <Panel title="Research Service Configuration" id="compliance-config-heading">
            <dl className="detail-list" data-testid="list-compliance-runtime">
              <div><dt>Data mode</dt><dd>{runtime.isLoading ? "Checking" : status ? (status.dataMode === "fixture" ? "Sample (fixture)" : "Research service") : "Unavailable"}</dd></div>
              <div><dt>Reachability</dt><dd>{status ? (status.researchReachability === "not_configured" ? "Not configured" : "Configured, not verified") : "Unavailable"}</dd></div>
            </dl>
            <p className="fine-print">Reading saved records does not verify that the research workflow itself is reachable. Dataset inventory and table totals aren't reported, so none are shown.</p>
          </Panel>
          <Panel title="Research Resources" id="compliance-resources-heading" flush>
            <ul className="resource-list">
              <li><Link href="/governance#saved-evaluations" className="resource-link"><Database size={15} aria-hidden="true" />Saved evaluations</Link></li>
              <li><Link href="/history" className="resource-link"><History size={15} aria-hidden="true" />Research History</Link></li>
              <li><Link href="/sources" className="resource-link"><Library size={15} aria-hidden="true" />Source Library</Link></li>
              <li><Link href="/governance" className="resource-link"><ShieldCheck size={15} aria-hidden="true" />Research Disclosures</Link></li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
