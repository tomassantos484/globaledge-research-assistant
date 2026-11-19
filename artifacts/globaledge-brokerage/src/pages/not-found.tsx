import { Link } from "wouter";
import { Compass } from "lucide-react";
import { EmptyState, usePageTitle } from "@/components/common";

export default function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="page-narrow">
      <h1 id="page-title" tabIndex={-1} className="page-title-plain">Page not found</h1>
      <EmptyState icon={<Compass size={18} />} title="This address doesn't match a GlobalEdge Research page" testId="state-not-found"
        action={<Link href="/" className="btn btn-secondary">Return to dashboard</Link>}>
        Check the address, or use the navigation to reach the dashboard, workspace or library.
      </EmptyState>
    </div>
  );
}
