import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";

export const CITATION_LINK_PREFIX = "#ge-source/";
const parser = unified().use(remarkParse).use(remarkGfm);

type MarkdownNode = {
  type: string;
  value?: string;
  depth?: number;
  url?: string;
  children?: MarkdownNode[];
};

// Unknown references must look like source identifiers, not ordinary [notes].
function isCitationId(id: string, sourceIds: ReadonlySet<string>) {
  return sourceIds.has(id) || /^(?=.*\d)[A-Z][A-Z0-9._:-]{0,79}$/.test(id);
}

/** Operate on parsed text only: never turn links, images, or code into citations. */
function visitCitations(
  node: MarkdownNode,
  sourceIds: ReadonlySet<string>,
  collected: Set<string>,
): MarkdownNode[] {
  if (["link", "linkReference", "image", "imageReference", "code", "inlineCode", "html"].includes(node.type)) {
    return [node];
  }
  if (node.type === "text" && node.value) {
    const parts: MarkdownNode[] = [];
    let start = 0;
    for (const match of node.value.matchAll(/\[([^\]\n]{1,80})\]/g)) {
      const id = match[1];
      if (!isCitationId(id, sourceIds)) continue;
      const index = match.index!;
      if (index > start) parts.push({ type: "text", value: node.value.slice(start, index) });
      parts.push({
        type: "link",
        url: `${CITATION_LINK_PREFIX}${encodeURIComponent(id)}`,
        children: [{ type: "text", value: id }],
      });
      collected.add(id);
      start = index + match[0].length;
    }
    if (!parts.length) return [node];
    if (start < node.value.length) parts.push({ type: "text", value: node.value.slice(start) });
    return parts;
  }
  if (node.children) {
    node.children = node.children.flatMap(child => visitCitations(child, sourceIds, collected));
  }
  return [node];
}

export function remarkResearchCitations(options: { sourceIds: ReadonlySet<string> }) {
  return (tree: MarkdownNode) => {
    visitCitations(tree, options.sourceIds, new Set());
  };
}

/** Preserve relative heading levels underneath the enclosing panel's h2. */
export function remarkBriefHeadings() {
  return (tree: MarkdownNode) => {
    const headings: MarkdownNode[] = [];
    const visit = (node: MarkdownNode) => {
      if (node.type === "heading" && typeof node.depth === "number") headings.push(node);
      node.children?.forEach(visit);
    };
    visit(tree);
    const firstLevel = Math.min(...headings.map(node => node.depth!));
    for (const heading of headings) heading.depth = Math.min(6, heading.depth! - firstLevel + 3);
  };
}

export function markdownCitationIds(markdown: string, sourceIds: ReadonlySet<string>) {
  const collected = new Set<string>();
  visitCitations(parser.parse(markdown), sourceIds, collected);
  return [...collected];
}

export function safeMarkdownUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      ? url.href : undefined;
  } catch {
    return undefined;
  }
}
