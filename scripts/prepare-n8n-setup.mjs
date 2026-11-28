import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

// Local documentation only. No network, credentials, or workflow mutations.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(
  root,
  "attached_assets/FINAL_GlobalEdge_Workflow_1795835579470.json",
);
const workflow = JSON.parse(readFileSync(source, "utf8"));
const output = resolve(root, "generated-artifacts/n8n-setup");
const tables = new Map();
const conflicts = [];

// The live writers precede the offline nodes in the supplied final export.
// Keep the first active field mapping and disclose later cached-type conflicts.
for (const node of workflow.nodes) {
  const ref = node.parameters?.dataTableId;
  if (!ref?.value) continue;
  if (!tables.has(ref.value)) {
    tables.set(ref.value, {
      name: ref.cachedResultName,
      nodes: [],
      fields: new Map(),
    });
  }
  const table = tables.get(ref.value);
  table.nodes.push(node.name);
  for (const field of node.parameters.columns?.schema ?? []) {
    if (field.removed || ["id", "createdAt", "updatedAt"].includes(field.id)) continue;
    const previous = table.fields.get(field.id);
    if (previous && previous.type !== field.type) {
      conflicts.push({
        table: table.name,
        field: field.id,
        chosen: previous.type,
        chosenNode: previous.node,
        cached: field.type,
        cachedNode: node.name,
      });
    } else if (!previous) {
      table.fields.set(field.id, { type: field.type, node: node.name });
    }
  }
}

const list = [...tables.values()];
const prices = list.find((table) => table.name === "stock prices");
const evaluations = list.find((table) => table.name === "globaledge rag evaluations");
assert.equal(list.length, 8, "Recheck table inventory before regenerating this guide.");
assert.equal(prices.fields.get("date").type, "string");
assert.equal(prices.fields.get("date").node, "Upsert row(s)");
assert.equal(evaluations.fields.size, 19);
assert.equal(evaluations.fields.get("context_precision").type, "number");
assert.equal(evaluations.fields.get("evaluated_at").type, "dateTime");
assert.ok(list.every((table) => table.fields.size > 0));

const escape = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
const typeLabels = { string: "String", number: "Number", dateTime: "Date/Time" };
const manifest = list.map((table) => ({
  name: table.name,
  bindings: table.nodes,
  columns: [...table.fields].map(([name, field]) => ({ name, type: field.type })),
}));
const sections = list.map((table, index) => {
  const csv = [...table.fields.keys()].join(",") + "\r\n";
  return `<section><h2>${index + 1}. ${escape(table.name)}</h2>
<p><strong>Reselect this table in:</strong> ${table.nodes.map(escape).join("; ")}.</p>
<table><caption>Custom columns for ${escape(table.name)}</caption>
<thead><tr><th scope="col">Column name</th><th scope="col">n8n type</th></tr></thead>
<tbody>${[...table.fields].map(([name, field]) =>
    `<tr><td><code>${escape(name)}</code></td><td>${escape(typeLabels[field.type] ?? field.type)}</td></tr>`
  ).join("")}</tbody></table>
<p><a download="${escape(table.name.replaceAll(" ", "_"))}_headers.csv"
href="data:text/csv;charset=utf-8,${encodeURIComponent(csv)}">Download column names as a header-only CSV</a>.
Check types explicitly; a header-only import cannot infer them from records.</p></section>`;
}).join("\n");

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlobalEdge: n8n table setup</title><style>
body{font:16px/1.6 system-ui,sans-serif;color:#172534;background:#fff;max-width:900px;margin:40px auto;padding:0 20px}
h1,h2{line-height:1.25}h2{margin-top:36px}section{break-inside:avoid}
table{border-collapse:collapse;width:100%;margin:16px 0}caption{text-align:left;font-weight:600}
th,td{border:1px solid #b7c2cc;padding:8px 12px;text-align:left;overflow-wrap:anywhere}
th{background:#edf2f6}code{font-size:.95em}a{color:#164e9b;text-underline-offset:3px}
.notice{border-left:4px solid #94611b;background:#fff7e8;padding:12px 18px}
@media(max-width:540px){body{margin:24px auto;padding:0 14px}th,td{padding:6px}}
@media print{a[href^="data:"]{display:none}body{margin:0;max-width:none}}
</style></head><body><main>
<h1>GlobalEdge: n8n table setup</h1>
<p>These schemas come from the supplied <strong>FINAL GlobalEdge Workflow</strong>.
They list the fields its writers use; no historical records or sample rows are included.</p>
<aside class="notice"><strong>Before you start:</strong> create these in the imported workflow's n8n project.
Keep existing populated tables if you find them. Don't overwrite them or run offline jobs.
n8n manages <code>id</code>, <code>createdAt</code>, and <code>updatedAt</code>; don't add custom copies.</aside>
<p>The first two tables support live research. The remaining tables belong to offline jobs:
create and reselect them if the imported nodes need valid local references, but don't execute those jobs.
Leave number columns nullable so missing context precision doesn't turn into zero.</p>
<h2>Resolve the cached stock-date mismatch</h2>
<p>The live writer <code>Upsert row(s)</code> maps <code>stock prices.date</code> as
<strong>String</strong>. The offline <code>QA · Insert row</code> retains an older Date/Time mapping.
Use String for this setup and keep the ISO date values unchanged.
Don't change the live code or run QA. If n8n flags the offline node, refresh its cached column mapping.</p>
${sections}
<h2>After the tables</h2>
<p>Select credentials for the generator, judge, and embedding node without changing their models.
Submit the original <code>stock_price_details.csv</code>, <code>sec_filings_10q.pdf</code>,
and <code>global_news.csv</code> through the form trigger once, after confirming that clearing
the shared SEC/news memory keys won't affect another workflow. This incurs embedding charges.</p>
<p>Don't submit the structured stock-table export to that form. The form expects
<code>price_summary</code> sentences. Keep archived evaluation CSVs separate from the new live log.</p>
<p>Then test native chat and inspect the prepared evidence, calculated metrics, saved row, and final reply.
Don't switch Replit's endpoint until the protected production chat response has been checked.
No script or link in this document contacts n8n.</p>
</main></body></html>`;

mkdirSync(output, { recursive: true });
writeFileSync(resolve(output, "globaledge-n8n-table-setup.html"), html);
writeFileSync(resolve(output, "table-schemas.json"), JSON.stringify({ tables: manifest, conflicts }, null, 2) + "\n");
console.log("Prepared local n8n setup guide: generated-artifacts/n8n-setup/globaledge-n8n-table-setup.html");
console.log(`Verified ${list.length} table schemas; retained the live stock-date mapping and disclosed ${conflicts.length} cached type conflict.`);
console.log("No network calls, credentials, historical imports, or workflow changes.");
