# Saved research evaluations

The Compliance / Administrator role reads saved rows from the existing
`globaledge rag evaluations` n8n Data Table (`EGRUiV4y5mqDAfG5`). It makes
read-only calls to n8n's Public API. Opening, refreshing, searching, or
pagination reads never executes the research workflow and never sends a model
request.

## Enabling in the development preview

The development environment opts into this school-project demonstration. The
API needs:

- `N8N_AUDIT_DEMO_ENABLED=true` (opt-in flag)
- `N8N_API_KEY` (secret with `dataTableRow:read` access)
- The existing `N8N_FINAL_CHAT_URL` to locate the same n8n host and optional
  reverse-proxy path

The API key remains server-side and is sent only to the n8n server. The API reads
one fixed table ID; neither the browser nor request parameters choose a table or
host. The endpoint returns question, answer, evidence passage and evaluation
content from the table, so do not populate the table with sensitive personal
or client data.

## Published app limitation

The published app is public and its role selector is only a front-end
demonstration. There is no signed-in identity or server-side role authorization.
If saved-record access is enabled for a public deployment, anyone able to reach
the app can access these returned records and filters. The production flag
`N8N_AUDIT_DEMO_ENABLED` is deliberately not enabled by this implementation.
Keep it disabled unless the user has decided that all stored school-demo
records are safe to show publicly. An API key with read-only scopes helps limit
damage if exposed, but it does not authenticate users of the app; the key itself
is never returned to the browser.

## Displayed limitations

- The app displays only the current page; it does not claim a whole-table total.
- The table's `id` is a saved row identifier. `original_id` is the workflow's
  original reference and is not guaranteed to be the app's request ID.
- Record timestamps prefer `evaluated_at`, falling back to n8n's `createdAt`.
- Context precision stays unavailable for price-only runs or inconsistent
  denominators. No missing metric is converted into zero or a passing score.
- "Review suggested" is a simple signal derived from recorded data, not a human
  compliance decision, a guardrail, or regulatory certification.
- The table does not store user identity, application request IDs, guardrail
  outcomes, response time, or price rows. Retrieved passages are not necessarily
  citations; a price-only row can have no retrieved passages.
- The view uses a 15-second server cache and server-side bounded pagination,
  search, rate limits, and timeouts. It has no read/write/clear operation.
