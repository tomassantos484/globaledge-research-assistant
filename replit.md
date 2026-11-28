# GlobalEdge Brokerage

An internal-style financial research platform for brokers, research analysts, and compliance reviewers. Research covers supplied historical news, SEC filings, and price records, with source citations and explicit limitations. Demonstration access is not authentication or server-side authorization.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the shared API server
- `pnpm --filter @workspace/globaledge-brokerage run dev` — run the research workspace
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/api-server run check:n8n` — test only the separate n8n connection-test webhook
- `pnpm --filter @workspace/api-server run check:pilot` — offline configuration validation only; no network requests
- `pnpm --filter @workspace/api-server run test:pilot` — synthetic offline-check and merge-hook regression tests
- Fixture mode needs no secrets. Final live research requires server-side `APP_DATA_MODE=live`, `N8N_TRANSPORT=chat`, and `N8N_FINAL_CHAT_URL`, `N8N_FINAL_CHAT_USERNAME`, `N8N_FINAL_CHAT_PASSWORD`. The echo and isolated connection-test settings remain supported separately.
- Follow `artifacts/globaledge-brokerage/docs/restricted-pilot-runbook.md` before any production publication; the next release is a restricted pilot, not public paid research.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Web: React, Vite, Tailwind CSS
- API: Express 5
- Validation/contracts: OpenAPI, Orval, Zod
- API build: esbuild
- No database or separate LLM service is used by this proof of concept.

## Where things live

- `artifacts/globaledge-brokerage/src/` — research platform UI and shared presentation tokens
- `artifacts/globaledge-brokerage/docs/n8n-integration.md` — workflow handoff and live-mode requirements
- `artifacts/api-server/src/routes/research.ts` — `/api/status` and `/api/ask`
- `artifacts/api-server/src/lib/research.ts` — fixture transport, server-only n8n adapter, and normalized result validation
- `artifacts/api-server/scripts/check-n8n.mjs` — connection-test diagnostic
- `lib/api-spec/openapi.yaml` — source of truth for API contracts

## Architecture decisions

- The browser calls only the same-origin API. Only the server calls n8n, using server-side configuration and credentials.
- `APP_DATA_MODE` defaults to `fixture`; setting `live` is explicit. Live failures never fall back to sample data.
- The connection-test webhook is separate from the research webhook and cannot be parsed as a research answer.
- The final chat adapter preserves returned source metadata, evaluation scales and denominators, and the reported n8n saved-row status. Missing evaluation remains unavailable; do not infer a successful judge or guardrail check.

## Product

The platform includes a dashboard, research workspace, briefs, history, saved briefs, source library, governance, and preferences. Preserve the five original non-submitting sample queries, normalized research contract, source references, failure handling, and explicit unavailable-quality states. Included fixtures demonstrate results without representing real project evidence.

The frontend role selector is demonstration access only. It must not accept passwords or imply verified organizational permissions. Browser persistence is limited to non-sensitive sample content and preferences; arbitrary user questions and live research must not be durably saved in browser storage. Clearly label local versus session-only storage. Never expose blocked answer text through saved views, copy, or print.

## User preferences

The institutional redesign brief supersedes the original seven-color palette and decorative serif typography. Use a restrained navy/graphite/blue-gray system, Inter for the interface, and IBM Plex Mono for financial metadata. Keep the product framed as historical research, not a live market feed or trading recommendation tool.

## Gotchas

- The original integration handoff describes an older topology. Prefer `artifacts/globaledge-brokerage/docs/final-workflow-connection.md` and the current export; preserve tested workflow logic. A successful Preview integration does not verify the current published build.
- Final chat mapping requires its versioned integration payload with matching session and answer. The separate legacy echo adapter requires explicit `status` and `answer` fields; neither path guesses arbitrary response shapes.
- Request limits are per process: six per IP/minute, twenty overall/minute, and two concurrent research calls. They reset on restart and do not enforce a shared Autoscale spending quota.
- Do not expose live mode publicly until access restrictions and suitable rate limiting are configured.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
