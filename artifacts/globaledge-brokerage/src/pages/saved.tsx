import { useMemo, useState } from "react";
import { Link } from "wouter";
import { BookMarked, Pencil, Search, Trash2, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, PageHeader, Tag } from "@/components/common";
import { useAccess } from "@/lib/demo-access";
import { storageScopeLabel, useResearchStore, type BriefRecord } from "@/lib/research-store";
import { formatLocalTime, outcomeLabel } from "@/lib/research";

type Grouping = "date" | "company";

function groupKey(r: BriefRecord, by: Grouping) {
  if (by === "company") return r.company || "No company specified";
  return new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "long", year: "numeric" }).format(r.savedAt ?? r.recordedAt);
}

export default function SavedPage() {
  const { records, rename, unsave } = useResearchStore();
  const { can } = useAccess();
  const [query, setQuery] = useState("");
  const [by, setBy] = useState<Grouping>("date");
  const [editing, setEditing] = useState<BriefRecord | null>(null);
  const [title, setTitle] = useState("");
  const saved = records.filter((r) => r.saved);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = saved
      .filter((r) => !q || [r.savedTitle, r.question, r.company].some((v) => (v ?? "").toLowerCase().includes(q)))
      .sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
    const map = new Map<string, BriefRecord[]>();
    for (const r of list) {
      const key = groupKey(r, by);
      map.set(key, [...(map.get(key) ?? []), r]);
    }
    const entries = Array.from(map.entries());
    if (by === "company") entries.sort((a, b) => a[0].localeCompare(b[0]));
    return entries;
  }, [saved, query, by]);

  const submitRename = () => {
    if (editing && title.trim()) rename(editing.id, title.trim().slice(0, 120));
    setEditing(null);
  };

  return (
    <div className="page-wide">
      <PageHeader title="Saved Briefs" subtitle="Organize and revisit financial research for future reference." />
      <p className="scope-line">
        Saved briefs live on this device only, not in secure organizational storage. Standard sample queries without custom context stay in this browser. Custom questions, added company or date context, and live results stay in memory and clear on reload or sign-out.
      </p>

      <section className="panel" aria-label="Saved briefs">
        <div className="toolbar">
          <label className="search">
            <Search size={14} aria-hidden="true" />
            <span className="sr-only">Search saved briefs</span>
            <input className="input" placeholder="Search titles, questions, companies" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="input-search-saved" />
          </label>
          <div className="segmented" role="group" aria-label="Organize by">
            {(["date", "company"] as Grouping[]).map((g) => (
              <button key={g} type="button" aria-pressed={by === g} className={by === g ? "is-on" : ""} onClick={() => setBy(g)} data-testid={`button-group-${g}`}>
                By {g}
              </button>
            ))}
          </div>
        </div>
        {saved.length === 0 ? (
          <EmptyState icon={<BookMarked size={18} />} title="No saved briefs yet." testId="state-saved-empty"
            action={can("research") && <Link href="/research" className="btn btn-secondary">Open Research Workspace</Link>}>
            Save a research brief to keep it accessible from your workspace.
          </EmptyState>
        ) : groups.length === 0 ? (
          <EmptyState icon={<Search size={18} />} title="No matching saved briefs" action={<button type="button" className="btn btn-secondary" onClick={() => setQuery("")}>Clear search</button>}>
            Try a different title, company or keyword.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="data-table" data-testid="table-saved">
              <thead><tr><th>Title</th><th>Company</th><th>Status</th><th>Saved</th><th>Storage</th><th><span className="sr-only">Actions</span></th></tr></thead>
              {groups.map(([label, items]) => (
                <tbody key={label}>
                  <tr className="group-row"><th colSpan={6} scope="colgroup">{label} <span className="count">{items.length}</span></th></tr>
                  {items.map((r) => (
                    <tr key={r.id} data-testid={`row-saved-${r.id}`}>
                      <td className="cell-question">
                        <Link href={`/brief/${r.id}`} className="row-link">{r.savedTitle}</Link>
                        <span className="cell-sub clamp-1">{r.question}</span>
                      </td>
                      <td>{r.company || <span className="is-unavailable">Not specified</span>}</td>
                      <td><Tag tone={r.outcome === "answered" ? "positive" : "muted"}>{outcomeLabel(r.outcome)}</Tag></td>
                      <td className="num mono-meta nowrap">{formatLocalTime(r.savedAt ?? r.recordedAt)}</td>
                      <td><Tag tone={r.persistence === "local" ? "sample" : "neutral"}>{storageScopeLabel(r.persistence)}</Tag></td>
                      <td className="cell-actions">
                        <Link href={`/brief/${r.id}`} className="btn btn-sm btn-secondary">View</Link>
                        <button type="button" className="icon-btn" aria-label={`Rename ${r.savedTitle}`} onClick={() => { setEditing(r); setTitle(r.savedTitle ?? ""); }} data-testid={`button-rename-${r.id}`}><Pencil size={14} /></button>
                        <button type="button" className="icon-btn" aria-label={`Remove ${r.savedTitle} from saved`} onClick={() => unsave(r.id)} data-testid={`button-remove-${r.id}`}><Trash2 size={14} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </section>

      {can("team") && (
        <section className="panel" aria-labelledby="shared-heading">
          <div className="panel-head"><h2 id="shared-heading">Shared Briefs</h2></div>
          <EmptyState icon={<Users size={18} />} title="No shared briefs available" testId="state-shared-empty">
            Reviewing and organizing team briefs needs shared organizational storage and real authentication, neither of which is connected.
          </EmptyState>
        </section>
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogTitle>Rename saved brief</DialogTitle>
          <DialogDescription>Titles are for your reference and stay on this device.</DialogDescription>
          <form onSubmit={(e) => { e.preventDefault(); submitRename(); }}>
            <label className="field">
              <span className="field-label">Title</span>
              <input className="input" value={title} maxLength={120} autoFocus onChange={(e) => setTitle(e.target.value)} data-testid="input-rename" />
            </label>
            {!title.trim() && <p className="field-error" role="alert">Enter a title.</p>}
            <DialogFooter className="mt-4">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={!title.trim()} data-testid="button-confirm-rename">Save title</button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
