import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ResearchMarkdown } from "../src/components/research-markdown";
import { markdownCitationIds, safeMarkdownUrl } from "../src/lib/markdown-citations";
import type { ResearchSource } from "@workspace/api-client-react";

const sources: ResearchSource[] = [{
  id: "F1", kind: "filing", title: "Synthetic filing",
  documentName: null, publisher: null, url: null, date: null,
  dateMeaning: null, page: null, recordId: null, excerpt: "Synthetic evidence.",
  usage: "retrieved",
}];
const markdown = `### Current Situation — Formatting Test

#### Leadership Transition

- **Example finding:** This is synthetic test content, not financial research.
  - **Supporting detail:** Keep this item below its parent.
  - See the supplied filing [F1].

#### Stock Performance

The example changed by **1%**. Ordinary publisher link: [24/7 Wall St.](https://247wallst.com/example).

### Financial Performance Overview

1. First ordered finding.
2. Second ordered finding with *emphasis* and ~~removed wording~~.

| Observation | Example value |
| --- | ---: |
| Earlier | 270.23 |
| Later | 273.05 |

### Summary of Risks

> Example quotation, with **bold text** intact.

Missing research citation: [F99]. Ordinary bracketed text: [not a citation].

Code is literal: \`**not bold** [F88]\`.

\`\`\`text
### Code is not a heading
[F77] stays literal inside code.
\`\`\`

### Conclusion

**Recommendation:** Preserve the original paragraph and list order.
`;
function render(text: string) {
  return renderToStaticMarkup(createElement(ResearchMarkdown, {
    text, sources, onSelect: () => {},
  }));
}
const html = render(markdown);
let checks = 0;
const check = (name: string, verify: () => void) => {
  verify(); checks++; console.info(`PASS ${name}`);
};
check("Headings and bold text render without literal Markdown markers", () => {
  assert(html.includes("<h3>Current Situation"));
  assert(html.includes("<h4>Leadership Transition</h4>"));
  assert(html.includes("<strong>Example finding:</strong>"));
  assert(!html.includes("**Example finding:**"));
});
check("Nested and ordered lists stay below their original headings", () => {
  assert(/<ul>\s*<li><strong>Example finding:[\s\S]*<ul>/.test(html));
  assert(html.includes("<ol>"));
  assert(html.indexOf("Leadership Transition") < html.indexOf("Supporting detail"));
  assert(html.indexOf("Supporting detail") < html.indexOf("Stock Performance"));
});
check("Publisher links are real external links, not missing research citations", () => {
  assert(html.includes('href="https://247wallst.com/example"'));
  assert(html.includes('rel="noopener noreferrer"'));
  assert(html.includes('target="_blank"'));
  assert.equal((html.match(/Source details unavailable/g) ?? []).length, 1);
});
check("Known source citations are focusable buttons; only unknown source IDs warn", () => {
  assert(html.includes('data-testid="citation-F1"'));
  assert(html.includes('aria-label="View source F1"'));
  assert(html.includes("<code>[F99]</code>"));
  assert.deepEqual(markdownCitationIds(markdown, new Set(["F1"])), ["F1", "F99"]);
});
check("Links, reference links, ordinary brackets, and code are not counted as citations", () => {
  const text = '[F99](https://example.com) [Publisher][ref] [ordinary note] `code [F88]`\n\n[ref]: https://example.com\n\n~~~\n[F77]\n~~~';
  assert.deepEqual(markdownCitationIds(text, new Set()), []);
});
check("Headings remain nested even when the workflow uses h1 or h2", () => {
  const levels = render("# Main\n\n## Subsection\n\n### Detail");
  assert(levels.includes("<h3>Main</h3>"));
  assert(levels.includes("<h4>Subsection</h4>"));
  assert(levels.includes("<h5>Detail</h5>"));
  assert(!/<h[12]>/.test(levels));
});
check("GFM tables, emphasis, quotations, and fenced code render safely", () => {
  assert(html.includes('<div class="markdown-table-scroll"'));
  assert(html.includes("<table>")); assert(html.includes("<th>Observation</th>"));
  assert(html.includes("<em>emphasis</em>")); assert(html.includes("<del>removed wording</del>"));
  assert(html.includes("<blockquote>")); assert(html.includes("<pre><code"));
  assert(html.includes("### Code is not a heading"));
});
check("Raw HTML, script links, credentials in URLs, and remote images cannot execute or load", () => {
  const unsafe = render('<script>alert(1)</script>\n\n<img src="https://example.com/pixel" onerror="alert(1)">\n\n[bad](javascript:alert%281%29) [credential](https://user:password@example.com)\n\n![Tracking image](https://example.com/pixel)');
  assert(!unsafe.includes("<script")); assert(!unsafe.includes("<img"));
  assert(!unsafe.includes("javascript:")); assert(!unsafe.includes("onerror"));
  assert(!unsafe.includes("user:password"));
  assert(unsafe.includes("Image omitted: Tracking image"));
  assert.equal(safeMarkdownUrl("data:text/html,<script>alert(1)</script>"), undefined);
});
check("Escaped Markdown remains literal and plain answers still render", () => {
  assert(render("\\*\\*literal text\\*\\*").includes("**literal text**"));
  assert.equal(render("A plain answer."), "<p>A plain answer.</p>");
});

// Ignored, synthetic visual fixture: no API access and no workflow execution.
const outputDir = fileURLToPath(new URL("../../../generated-artifacts/", import.meta.url));
mkdirSync(outputDir, { recursive: true });
writeFileSync(`${outputDir}/markdown-render-check.html`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Markdown rendering check — synthetic data</title>
<link rel="stylesheet" href="/src/index.css?direct">
<style>body{padding:24px}.panel{max-width:880px;margin:auto}.answer-body{max-width:76ch}button:focus-visible,a:focus-visible{outline:2px solid #365a78;outline-offset:3px}</style>
</head><body><main><section class="panel"><header class="panel-head"><h2>Research Response — synthetic formatting check</h2></header><div class="panel-body"><div class="answer-body markdown-answer">${html}</div></div></section></main></body></html>`);
console.info(`${checks} Markdown checks passed. No network or paid model calls.`);
