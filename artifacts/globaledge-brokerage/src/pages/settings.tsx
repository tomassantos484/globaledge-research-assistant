import { useLocation } from "wouter";
import { LogOut } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { PageHeader, Panel, Tag } from "@/components/common";
import { ROLES, useAccess, type RoleId } from "@/lib/demo-access";
import { usePrefs } from "@/lib/prefs";
import { SOURCE_KINDS, sourceGroupLabel } from "@/lib/research";

export default function SettingsPage() {
  const { role, enter, signOut } = useAccess();
  const { prefs, update, reset } = usePrefs();
  const [, navigate] = useLocation();
  if (!role) return null;

  return (
    <div className="page-wide">
      <PageHeader title="Account & Preferences" subtitle="Profile, demonstration role, and how GlobalEdge Research looks and behaves on this device." />
      <div className="settings-grid">
        <Panel title="User Profile" id="profile-heading">
          <div className="profile-card">
            <span className="avatar avatar-lg" aria-hidden="true">{role.initials}</span>
            <div>
              <p className="profile-big" data-testid="text-profile-name">{role.person}</p>
              <p className="body-sm">{role.team}</p>
              <Tag tone="sample">Sample identity</Tag>
            </div>
          </div>
        </Panel>

        <Panel title="Active Role" id="role-heading">
          <p className="body-sm"><strong>{role.label}</strong>: demonstration role, not a verified organizational permission.</p>
          <fieldset className="role-picker compact">
            <legend className="sr-only">Switch demonstration role</legend>
            {Object.values(ROLES).map((r) => (
              <label key={r.id} className={`role-option ${role.id === r.id ? "is-selected" : ""}`} data-testid={`option-settings-role-${r.id}`}>
                <input type="radio" name="settings-role" checked={role.id === r.id} onChange={() => enter(r.id as RoleId)} />
                <span><span className="role-title">{r.label}</span><span className="role-summary">{r.summary}</span></span>
              </label>
            ))}
          </fieldset>
        </Panel>

        <Panel title="Display Preferences" id="display-heading">
          <div className="setting-row">
            <div><p className="setting-name" id="density-label">Compact density</p><p className="body-sm">Tighter tables and panels for more rows on screen.</p></div>
            <Switch checked={prefs.density === "compact"} onCheckedChange={(on) => update({ density: on ? "compact" : "comfortable" })} aria-labelledby="density-label" data-testid="switch-density" />
          </div>
        </Panel>

        <Panel title="Research Preferences" id="research-prefs-heading">
          <div className="setting-row">
            <div><p className="setting-name" id="autoopen-label">Open brief when research completes</p><p className="body-sm">Applies while you remain in the Research Workspace.</p></div>
            <Switch checked={prefs.autoOpenBrief} onCheckedChange={(on) => update({ autoOpenBrief: on })} aria-labelledby="autoopen-label" data-testid="switch-auto-open" />
          </div>
          <div className="setting-row column">
            <p className="setting-name">Default source types</p>
            <div className="source-toggles">
              {SOURCE_KINDS.map((k) => {
                const on = prefs.defaultSources.includes(k);
                return (
                  <button key={k} type="button" className={`toggle-chip ${on ? "is-on" : ""}`} aria-pressed={on} data-testid={`toggle-default-${k}`}
                    onClick={() => update({ defaultSources: on ? prefs.defaultSources.filter((x) => x !== k) : [...prefs.defaultSources, k] })}>
                    {sourceGroupLabel(k).replace(" Records", "")}
                  </button>
                );
              })}
            </div>
            <p className="fine-print">Pre-selects workspace filters for new sessions. Filters are recorded with briefs and not sent to the research service.</p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={reset} data-testid="button-reset-prefs">Reset preferences</button>
        </Panel>

        <Panel title="Account Access" id="access-info-heading" className="span-2">
          <dl className="detail-list">
            <div><dt>Authentication</dt><dd>Not connected. Demonstration access only.</dd></div>
            <div><dt>Stored in this browser</dt><dd>Selected role, display and research preferences, illustrative sample briefs</dd></div>
            <div><dt>Kept in memory only</dt><dd>Custom questions, research service results, session-saved briefs</dd></div>
            <div><dt>Never stored</dt><dd>Passwords, tokens, email addresses</dd></div>
          </dl>
          <button type="button" className="btn btn-secondary" onClick={() => { signOut(); navigate("/sign-in"); }} data-testid="button-sign-out">
            <LogOut size={14} aria-hidden="true" /> Sign out
          </button>
        </Panel>
      </div>
    </div>
  );
}
