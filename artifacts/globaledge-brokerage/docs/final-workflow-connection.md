# Final workflow connection

## Preview connection

The final pipeline uses its existing authenticated Chat Trigger, not the form
submission URL or the offline manual selector.

Server-only secrets:

- `N8N_FINAL_CHAT_URL`: production Chat URL copied from the Chat Trigger.
- `N8N_FINAL_CHAT_USERNAME`: dedicated Basic Auth username.
- `N8N_FINAL_CHAT_PASSWORD`: corresponding password.

`N8N_TRANSPORT=chat` selects the final transport. `APP_DATA_MODE=live` must also
be enabled. Fixture mode is deliberately still available and is never used as a
fallback after a live error. Preview enables the transport in the development
environment only; this does not publish the app or configure a deployment.

The backend posts one non-streaming request:

```json
{
  "action": "sendMessage",
  "chatInput": "<original question>",
  "sessionId": "<fresh request ID>"
}
```

Each research request gets a separate memory session. This is not a continuing
conversation across unrelated questions or demonstration roles.

The observed production response is a JSON object containing `output` and
`integration`. Schema version 1 includes the prepared answer, retrieved chunks,
price records, calculated evaluation, execution ID, matching session ID, and
storage row identifier. The adapter rejects mismatched versions, questions,
sessions, and answers. It does not guess an alternate response envelope.

## Verified connection

One protected production request completed in approximately 8.7 seconds on
2026-11-28. It returned price-only evidence, ten price records, groundedness
5/5, context precision null, matching session correlation, and a saved-row ID.
That confirms this endpoint's transport, not all source retrieval paths or the
independent accuracy of model judgments. The user separately confirmed native
workflow components, ingestion, tables, and credentials worked in n8n.

The offline contract checks make no network or model calls:

```bash
pnpm --filter @workspace/scripts exec tsx ../artifacts/api-server/scripts/check-chat-contract.ts
pnpm run typecheck
```

## Evidence and evaluation

- The prepared/evaluated answer is preserved; the app does not regenerate it.
- C1 and subsequent IDs are assigned after generation. Cards say retrieved,
  not cited. Their presence does not prove the generator cited them.
- Only returned metadata is displayed. Missing links, dates, and document names
  remain unavailable. URLs must be HTTP(S) without embedded credentials.
- Price evidence preserves dated closing prices. Do not treat it as a current
  market feed or reconstruct missing historical prices from answer prose.
- Groundedness uses the actual 0–5 scale. A low score warns, but does not become
  an invented safety block. Guardrails remain not reported.
- Context precision is a fraction from 0–1 with the distinct-passage numerator
  and denominator. Repeated retrieval hits are displayed separately.
  Price-only runs have no vector context precision.
- Partial or invalid judgments preserve the answer and valid scores, exposing
  warnings. No live answer-relevance or composite score is invented.
- Saved evaluation status requires a returned storage row identifier. The brief
  itself is not stored in the app's database.

## Archives and privacy

Research History includes read-only access to all eight supplied CSV snapshots.
Browsing them never invokes a workflow. Counts are checked against the actual
attachments, not copied from the larger totals described in the README.
Snapshots are not synchronized with the current n8n tables or attributed to
the current user.

Live briefs and arbitrary questions remain in browser memory only; a refresh or
sign-out clears them. n8n separately writes evaluation rows and may retain
execution data under its own settings. Deleting local history does not delete
those external rows. Keep credentials in server secrets, not frontend code or
chat. Logs include correlation IDs, timing, and outcome, not questions, answers,
authentication headers, or source contents.

## Limits and failures

- HTTPS required; upstream redirects are rejected.
- 16 KB inbound request limit; question maximum 2,000 characters.
- 2 MB upstream response limit; configured timeout remains 1–60 seconds.
- At most two concurrent requests, twenty per minute across this API process,
  and six per minute per observed client IP.
- Duplicate request IDs are refused for ten minutes in this API process.
- No automatic generation retries or duplicate evaluation writes.

In-memory limits and duplicate protection reset on process restart and are not
distributed across multiple instances. These controls are suitable for a
restricted pilot, not a substitute for organizational authentication, persistent
quotas, or provider-level spending limits.

A timeout does not cancel an already-running n8n execution. It may still save
an evaluation row. Check n8n before manually sending the question again.
An n8n judge or table-write failure may abort before Chat Reply; the API reports
the upstream failure rather than inventing a successful answer or saved row.

The workflow's SEC/news vector stores remain in-memory and can be lost when
n8n restarts. Do not blindly rerun form ingestion: it calls embeddings and
uses Clear Store. Re-ingest deliberately using the original files if needed.

## Switch back without deleting anything

Set `N8N_TRANSPORT=echo` in the same environment and restart the API server.
The existing `N8N_WEBHOOK_URL`, `N8N_AUTH_HEADER_NAME`, and
`N8N_AUTH_HEADER_VALUE` remain untouched. The separate echo-only connectivity
script still uses `N8N_CONNECTION_TEST_URL`; do not point it at paid research.

Alternatively, `APP_DATA_MODE=fixture` deliberately enables sample responses.
Neither option changes n8n workflows or stored rows.

## Before public publishing

This task does not publish the app. Sample roles are not server authorization.
Real organization login, per-user authorization, persistent shared quotas, and
provider spending limits must be addressed before opening paid research to the
public. Configure production transport/secrets explicitly only when ready.
