import React, { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ResearchSource } from "@workspace/api-client-react";
import {
  CITATION_LINK_PREFIX,
  remarkBriefHeadings,
  remarkResearchCitations,
  safeMarkdownUrl,
} from "../lib/markdown-citations";

/** Render the original answer in order; raw HTML and remote images are disabled. */
export function ResearchMarkdown({
  text,
  sources,
  onSelect,
}: {
  text: string;
  sources: ResearchSource[];
  onSelect: (id: string) => void;
}) {
  const sourceIds = useMemo(() => new Set(sources.map(source => source.id)), [sources]);
  return (
    <ReactMarkdown
      skipHtml
      remarkPlugins={[remarkGfm, remarkBriefHeadings, [remarkResearchCitations, { sourceIds }]]}
      urlTransform={value => value.startsWith(CITATION_LINK_PREFIX) ? value : safeMarkdownUrl(value)}
      components={{
        a: ({ href, children }) => {
          if (href?.startsWith(CITATION_LINK_PREFIX)) {
            let id: string;
            try { id = decodeURIComponent(href.slice(CITATION_LINK_PREFIX.length)); }
            catch { return <span>{children}</span>; }
            return sourceIds.has(id) ? (
              <button type="button" className="citation-link" data-testid={`citation-${id}`}
                aria-label={`View source ${id}`} onClick={() => onSelect(id)}>
                {children}
              </button>
            ) : (
              <span className="citation-unavailable">
                <code>[{id}]</code><span>Source details unavailable</span>
              </span>
            );
          }
          const safeUrl = href ? safeMarkdownUrl(href) : undefined;
          return safeUrl ? <a href={safeUrl} target="_blank" rel="noopener noreferrer">{children}</a>
            : <span>{children}</span>;
        },
        img: ({ alt }) => <span className="fine-print">{alt ? `[Image omitted: ${alt}]` : "[Image omitted]"}</span>,
        table: ({ children }) => <div className="markdown-table-scroll" role="region" aria-label="Answer table" tabIndex={0}><table>{children}</table></div>,
        input: ({ checked }) => <input type="checkbox" checked={checked} disabled aria-label={checked ? "Completed item" : "Incomplete item"} />,
      }}
    >{text}</ReactMarkdown>
  );
}
