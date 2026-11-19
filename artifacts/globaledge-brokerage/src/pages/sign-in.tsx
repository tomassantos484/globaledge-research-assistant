import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, Info } from "lucide-react";
import { BrandLockup, usePageTitle } from "@/components/common";
import { ROLES, useAccess, type RoleId } from "@/lib/demo-access";

export default function SignInPage() {
  usePageTitle("Sign in");
  const { enter, role } = useAccess();
  const [, navigate] = useLocation();
  const [selected, setSelected] = useState<RoleId>(role?.id ?? "broker");

  return (
    <div className="signin">
      <aside className="signin-brand">
        <BrandLockup inverse />
        <div className="signin-brand-body">
          <p className="signin-statement">
            Historical evidence for client preparation: review financial news, SEC filings and price records alongside the sources returned with an answer.
          </p>
          <dl className="signin-facts">
            <div><dt>Coverage</dt><dd>Supplied historical datasets</dd></div>
            <div><dt>Output</dt><dd>Research briefs with citations</dd></div>
            <div><dt>Not provided</dt><dd>Live quotes or investment advice</dd></div>
          </dl>
        </div>
        <p className="mono-meta signin-foot">Internal use · GlobalEdge Brokerage</p>
      </aside>

      <main className="signin-main" id="main">
        <div className="signin-card">
          <h1 id="page-title" tabIndex={-1}>Welcome to GlobalEdge Research</h1>
          <p className="page-subtitle">
            Secure access to market intelligence, financial research, and internal resources.
          </p>

          <div className="notice notice-sample" role="note" data-testid="notice-demo-access">
            <Info size={16} aria-hidden="true" />
            <p>
              <strong>Demonstration access.</strong> No authentication service is connected to this
              application, so credentials can't be verified and this form doesn't accept them. Choose a
              sample role below to explore the interface. Roles change what you see; they don't enforce security.
            </p>
          </div>

          <fieldset className="signin-credentials" disabled aria-describedby="credentials-note">
            <label className="field">
              <span className="field-label">Work Email</span>
              <input type="email" className="input" placeholder="name@globaledge.example" autoComplete="off" data-testid="input-email" />
            </label>
            <label className="field">
              <span className="field-label">Password</span>
              <input type="password" className="input" autoComplete="off" data-testid="input-password" />
            </label>
            <button type="button" className="btn btn-primary btn-block" data-testid="button-sign-in">Sign In</button>
            <p id="credentials-note" className="field-help">Unavailable until an organizational sign-in service is connected.</p>
          </fieldset>

          <fieldset className="role-picker">
            <legend className="field-label">Continue with a sample role</legend>
            {Object.values(ROLES).map((r) => (
              <label key={r.id} className={`role-option ${selected === r.id ? "is-selected" : ""}`} data-testid={`option-role-${r.id}`}>
                <input type="radio" name="demo-role" value={r.id} checked={selected === r.id} onChange={() => setSelected(r.id)} />
                <span className="avatar" aria-hidden="true">{r.initials}</span>
                <span>
                  <span className="role-title">{r.label}</span>
                  <span className="role-person">{r.person} · sample identity</span>
                  <span className="role-summary">{r.summary}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <button type="button" className="btn btn-primary btn-block" data-testid="button-enter-demo"
            onClick={() => { enter(selected); navigate("/"); }}>
            Enter as {ROLES[selected].label} <ArrowRight size={15} aria-hidden="true" />
          </button>
          <p className="field-help signin-legal">Authorized GlobalEdge personnel only.</p>
        </div>
      </main>
    </div>
  );
}
