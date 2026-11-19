import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Library, Search } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/common";
import { SourceCard } from "@/components/evidence";
import { useAccess } from "@/lib/demo-access";
import { useResearchStore } from "@/lib/research-store";
import { SOURCE_KINDS, sourceGroupLabel, type SourceKind } from "@/lib/research";

export default function SourcesPage() {
  const { records } = useResearchStore();
  const { can } = useAccess();
  const [kind, setKind] = useState<SourceKind | "all">("all");
  const [query, setQuery] = useState("");

  const all = useMemo(
    () =>
      records.flatMap((r) =>
        (r.result?.sources ?? []).map((source, index) => ({
          source,
          index,
          briefId: r.id,
          sample: r.result?.mode === "fixture",
          key: `${r.id}-${source.id}-${index}`,
        })),
      ),
    [records],
  );
  const q = query.trim().toLowerCase();
  const filtered = all.filter(({ source }) =>
    (kind === "all" || source.kind === kind) &&
    (!q || [source.title, source.documentName, source.publisher, source.excerpt, source.id, source.recordId].some((v) => (v ?? "").toLowerCase().includes(q))),
  );

  return (
    <div className="page-wide">
      <PageHeader title="Source Library" subtitle="Review the documents and records supporting financial research." />
      <p className="scope-line">
        The library lists records returned with your briefs on this device. It isn't a catalogue of the full research datasets, whose coverage the service doesn't report.
      </p>
      <section className="panel" aria-label="Source records">
        <div className="toolbar">
          <div className="segmented" role="group" aria-label="Source category">
            {(["all", ...SOURCE_KINDS] as const).map((k) => {
              const count = k === "all" ? all.length : all.filter((s) => s.source.kind === k).length;
              return (
                <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? "is-on" : ""} onClick={() => setKind(k)} data-testid={`button-filter-${k}`}>
                  {k === "all" ? "All" : sourceGroupLabel(k).replace(" Records", "").replace("Historical Price", "Historical Prices")} <span className="count">{count}</span>
                </button>
              );
            })}
          </div>
          <label className="search">
            <Search size={14} aria-hidden="true" />
            <span className="sr-only">Search sources</span>
            <input className="input" placeholder="Search titles, publishers, excerpts, IDs" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="input-search-sources" />
          </label>
        </div>
        <div className="panel-body">
          {filtered.length ? (
            <div className="source-grid">
              {filtered.map(({ source, index, briefId, sample, key }) => (
                <SourceCard key={key} source={source} index={index} sample={sample} idPrefix={`lib-${briefId}`}
                  footer={<Link href={`/brief/${briefId}`} className="text-link">Open brief</Link>} />
              ))}
            </div>
          ) : all.length ? (
            <EmptyState icon={<Search size={18} />} title="No records match these filters" action={<button type="button" className="btn btn-secondary" onClick={() => { setQuery(""); setKind("all"); }}>Reset filters</button>} />
          ) : (
            <EmptyState icon={<Library size={18} />} title="No source records yet" testId="state-sources-empty"
              action={can("research") && <Link href="/research" className="btn btn-secondary">Run research</Link>}>
              Financial news, SEC filings and historical price records appear here once a brief returns them.
            </EmptyState>
          )}
        </div>
      </section>
    </div>
  );
}
