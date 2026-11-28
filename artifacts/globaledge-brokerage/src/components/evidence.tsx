import { useMemo, type ReactNode } from "react";
import type { ResearchSource } from "@workspace/api-client-react";
import { ArrowUpRight, Info } from "lucide-react";
import { safeExternalUrl, sourceKindLabel } from "@/lib/research";

export function CitationText({
  text,
  sources,
  onSelect,
}: {
  text: string;
  sources: ResearchSource[];
  onSelect: (id: string) => void;
}) {
  const sourceIds = useMemo(() => new Set(sources.map((s) => s.id)), [sources]);
  const parts = text.split(/(\[[^\]]{1,80}\])/g);
  return (
    <>
      {parts.map((part, index) => {
        const candidate = part.startsWith("[") ? part.slice(1, -1) : "";
        if (candidate && sourceIds.has(candidate)) {
          return (
            <button
              className="citation-link"
              data-testid={`citation-${candidate}`}
              key={`${candidate}-${index}`}
              onClick={() => onSelect(candidate)}
              type="button"
              aria-label={`View source ${candidate}`}
            >
              {candidate}
            </button>
          );
        }
        if (candidate) {
          return (
            <span className="citation-unavailable" key={`missing-${candidate}-${index}`}>
              <code>{part}</code>
              <span>Source details unavailable</span>
            </span>
          );
        }
        return <span key={`fragment-${index}`}>{part}</span>;
      })}
    </>
  );
}

const UNAVAILABLE = "Unavailable";

function fieldsFor(source: ResearchSource): [string, string][] {
  const date = source.date
    ? `${source.date}${source.dateMeaning ? ` (${source.dateMeaning})` : ""}`
    : UNAVAILABLE;
  if (source.kind === "news")
    return [
      ["Publication", source.publisher || UNAVAILABLE],
      ["Published", date],
      ["Document", source.documentName || UNAVAILABLE],
    ];
  if (source.kind === "filing")
    return [
      ["Company / filer", source.publisher || UNAVAILABLE],
      ["Filing document", source.documentName || UNAVAILABLE],
      ["Date", date],
      ["Page", source.page !== null ? String(source.page) : UNAVAILABLE],
    ];
  return [
    ["Record ID", source.recordId || UNAVAILABLE],
    ["Observation date", date],
    ["Dataset", source.documentName || source.publisher || UNAVAILABLE],
  ];
}

export function SourceCard({
  source,
  index,
  isSelected,
  sample,
  footer,
  idPrefix = "source",
}: {
  source: ResearchSource;
  index: number;
  isSelected?: boolean;
  sample: boolean;
  footer?: ReactNode;
  idPrefix?: string;
}) {
  const url = safeExternalUrl(source.url);
  const title = source.title || source.documentName || source.publisher || "Untitled source";
  const domId = `${idPrefix}-${source.id}`;
  return (
    <article
      className={`source-card ${isSelected ? "is-selected" : ""}`}
      id={domId}
      data-testid={`card-source-${source.id}`}
      tabIndex={-1}
      aria-labelledby={`${domId}-title`}
    >
      <div className="source-top">
        <span className={`source-kind kind-${source.kind}`}>{sourceKindLabel(source.kind)}</span>
        <span className="mono-meta">
          E{String(index + 1).padStart(2, "0")} · <code>{source.id}</code> · {source.usage}
        </span>
      </div>
      <h4 id={`${domId}-title`}>{title}</h4>
      {sample && <p className="sample-line">Illustrative sample record, not a real financial document.</p>}
      <dl className="source-fields">
        {fieldsFor(source).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={value === UNAVAILABLE ? "is-unavailable" : ""}>{value}</dd>
          </div>
        ))}
      </dl>
      {(source.company || source.ticker || source.section || source.fiscalQuarter || source.close != null) && (
        <dl className="source-fields">
          {source.company && <div><dt>Company</dt><dd>{source.company}</dd></div>}
          {source.ticker && <div><dt>Ticker</dt><dd>{source.ticker}</dd></div>}
          {source.section && <div><dt>Section</dt><dd>{source.section}</dd></div>}
          {source.fiscalQuarter && <div><dt>Fiscal quarter</dt><dd>{source.fiscalQuarter}</dd></div>}
          {source.close != null && <div><dt>Closing price</dt><dd className="num">{source.close}</dd></div>}
        </dl>
      )}
      {source.retrievalCount != null && <p className="fine-print">Retrieved {source.retrievalCount} time{source.retrievalCount === 1 ? "" : "s"}. Retrieved evidence does not establish that the answer cited this passage.</p>}
      {source.excerpt ? (
        <blockquote>{source.excerpt}</blockquote>
      ) : (
        <p className="missing-meta"><Info size={13} aria-hidden="true" /> Excerpt unavailable.</p>
      )}
      <div className="source-foot">
        {url ? (
          <a className="source-url" href={url} target="_blank" rel="noopener noreferrer">
            View original source <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        ) : (
          <span className="missing-meta">
            {source.url ? "Link is not a valid HTTP or HTTPS address." : "Original source link unavailable."}
          </span>
        )}
        {footer}
      </div>
    </article>
  );
}
