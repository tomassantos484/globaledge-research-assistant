# Restricted production pilot

This guide prepares GlobalEdge for a few invited testers. It does not authorize
publishing, changing access settings, or sending a model request.

The app's sample-role selector is not login or authorization. Every pilot tester
who passes the publishing gate can use the demonstration roles; don't treat them
as separate permission levels.

## Where preparation stops

The published URL verified on November 28, 2026 was
https://global-edge-brokerage.replit.app, with public visibility. Obtain current
deployment metadata before using it again. At the readiness check, the published
app still ran an older build in fixture mode with no configured research
connection. Workspace configuration and a successful historical publish do not
prove the current production connection.

Code preparation can finish before launch, but the pilot stays **not approved for
live testers** until an operator completes the access and publication checks
below. A passing offline check does not verify credentials, DNS, n8n availability,
access restrictions, or provider spending limits.

## 1. Agree on access before enabling live research

Use the access settings available in Replit's Publishing tool to restrict the
whole deployment to the intended testers. Confirm that the chosen setting covers
both the frontend and `/api`, and confirm how each invited tester signs in. A
disabled login form or hidden navigation does not protect API calls.

Replit's documentation currently requires unpublishing before changing an
existing public deployment's visibility. Get approval for the resulting downtime
before doing that; do not unpublish as part of an automated setup or merge.
Changing a setting without successfully republishing is not verification.

If the account cannot provide suitable restricted publishing access, stop.
Adding an application login system is a separate decision; don't substitute a
shared secret embedded in JavaScript or enable public paid research as a shortcut.

Before the first live publication, agree on the tester list, a test window, and
the owner responsible for pausing access. Don't send client names, portfolios,
account details, passwords, or other confidential information in the pilot.
Questions and answers can reach n8n and OpenAI and remain in n8n execution records
and Data Tables.

## 2. Prepare production configuration without changing Preview

Use the production settings and secure Secrets controls, not source files,
browser variables, command-line arguments, screenshots, or chat. Keep Preview's
existing configuration unchanged.

| Production setting | Required value or check |
| --- | --- |
| `APP_DATA_MODE` | `live` |
| `N8N_TRANSPORT` | `chat` |
| `N8N_FINAL_CHAT_URL` | The final Chat Trigger's production **POST** URL |
| `N8N_FINAL_CHAT_USERNAME` | Existing n8n Basic Auth username; it must not contain `:` |
| `N8N_FINAL_CHAT_PASSWORD` | Existing n8n Basic Auth password |
| `N8N_TIMEOUT_MS` | Optional; 1,000 to 60,000 ms, default 60,000 |
| `QUESTION_MAX_LENGTH` | Optional; 1 to 2,000 characters, default 2,000 |

The standard production chat endpoint ends in `/webhook/<id>/chat`, possibly
after an n8n reverse-proxy prefix. Use HTTPS with no embedded credentials, query,
or fragment. Don't use `/webhook-test/`, a form submission URL, a hosted chat page,
or a workflow editor URL. A published/active production Chat Trigger should not
need someone to click **Listen for test event**.

Keep `N8N_WEBHOOK_URL`, `N8N_AUTH_HEADER_NAME`, `N8N_AUTH_HEADER_VALUE`, and the
separate connection-test settings intact. They belong to the legacy echo path.
The final chat uses Basic Auth on the server; it does not use the echo header.
Never give any of these variables a `VITE_` prefix.

Configuration changes take effect in a new successful publication. Seeing a
secret listed in settings proves its existence, not its value or whether an
older running deployment uses it.

### Offline validation

With the intended configuration supplied through the secure environment:

```sh
pnpm --filter @workspace/api-server run check:pilot
```

This command validates mode, transport, credentials' presence, timeout, question
limit, and the standard production chat URL format. It never submits a request,
prints a URL or credential, or changes the environment. It reports:

```json
{
  "configurationValid": true,
  "validationOnly": true,
  "networkRequests": 0,
  "reachability": "not_verified",
  "accessRestriction": "not_verified"
}
```

Exit code 0 means configuration validation passed; 1 means invalid settings, and
2 means invalid command flags. Read the fixed error messages without pasting
secret values into chat.

The command checks the environment of the process that runs it. Running it in
the workspace checks that workspace, **not a deployed production instance**.
Do not overwrite Preview's variables to simulate production. If a separate
production-configured execution context is unavailable, leave this gate pending
and verify the production settings through Publishing and the post-publish
status check. The committed automated tests use synthetic inputs and block
network access; they don't read the project's actual credentials.

The older command `check:n8n` **without flags makes a network POST** to the
separate connection-test webhook. Do not use it as an offline check or point its
test URL at the real research workflow. `check:n8n --offline --pilot` is the
explicit offline equivalent of `check:pilot`; misspelled flags fail without
falling back to a POST.

## 3. Verify the candidate before publishing

Use the committed lockfile and Node 24. Installation and the merge hook must not
run database pushes or migrations; this integration stores its evaluation rows
in n8n rather than application database tables.

```sh
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm --filter @workspace/api-server run test:pilot
pnpm --filter @workspace/scripts exec tsx ../artifacts/api-server/scripts/check-validation-compatibility.ts
pnpm --filter @workspace/scripts exec tsx ../artifacts/api-server/scripts/check-chat-contract.ts
pnpm --filter @workspace/scripts exec tsx ../artifacts/globaledge-brokerage/scripts/check-markdown.ts
pnpm audit
pnpm --filter @workspace/api-server run build
PORT=20114 BASE_PATH=/ pnpm --filter @workspace/globaledge-brokerage run build
```

The explicit frontend build variables match its artifact configuration; they
apply only to that command, not to saved Preview or production settings. If
regenerating contracts, run `pnpm --filter @workspace/api-spec run codegen` first.

High or critical dependency findings block release. Record any lower-severity
findings, build warnings, and their exposure rather than treating a successful
build as a clean security audit.

## 4. Publish only after the operator approves

Confirm restricted access, the intended production settings, and a suitable
spending limit before clicking Publish/Republish. The agent must not publish or
silently change visibility.

After the successful publication, use the actual published URL, not the
workspace's `.replit.dev` address. Verify the new **Research Response** panel and
rendered Markdown; an old **Executive Summary** layout is not evidence that the
new renderer shipped.

### Check an unauthenticated visitor first

In a fresh private/incognito session with no app cookies or publishing access
token, try the homepage, `/research`, and `/api/status`. The publishing gate must
deny access or require authentication before returning the actual app or research
status JSON. A public sample-role selector means the restriction failed.

Also verify the API POST path. An unauthenticated `POST /api/ask` with an empty
JSON object `{}` must hit the publishing gate, not the app's validation handler.
An application `400 INVALID_QUESTION` response means that path is exposed, even
though this empty request cannot invoke research. Never send a real question to
an unauthenticated endpoint as an access-control test.

Once an operator approves these access-only checks, they can run:

```sh
read -r -p 'Verified published app URL: ' APP_URL
case "$APP_URL" in https://*) ;; *) echo 'Use the published HTTPS URL'; exit 1 ;; esac
curl --max-time 15 --silent --show-error --output /dev/null \
  --write-out 'Status check: HTTP %{http_code}; %{content_type}\n' \
  --url "${APP_URL%/}/api/status"
curl --max-time 15 --silent --show-error --output /dev/null --request POST \
  --header 'Content-Type: application/json' --data '{}' \
  --write-out 'POST check: HTTP %{http_code}; %{content_type}\n' \
  --url "${APP_URL%/}/api/ask"
```

These calls print only status and content type; they don't follow redirects or
supply cookies or tokens. A redirect or sign-in HTML can be the gate working; a
200 status alone is not a pass. Inspect the response in the unauthenticated
browser session to verify it doesn't expose the application's JSON. Don't paste
full headers or bodies containing cookies or tokens into chat.

### Check an invited tester next

Use normal authorized browser access. Pages and assets must load, while
`/api/status` should now report:

```json
{
  "dataMode": "live",
  "researchWebhookConfigured": true,
  "researchReachability": "configured_not_verified"
}
```

`configured_not_verified` is intentional. Neither this status nor `/api/healthz`
contacts n8n. The separate `connectionTestConfigured` field need not be true for
the final chat integration to work.

## 5. Approve and submit exactly one research question

Only after the previous gates pass, get explicit permission for one normal
billable workflow execution. Use an agreed historical question that the supplied
corpus supports, without real client information. Submit it once from the
production frontend and retain its research reference.

Review the answer's original wording and order, Markdown, publisher links, and
source buttons. Match the execution/session reference against n8n and check the
returned filing, news, or price evidence rather than today's market prices.

Evaluation values must keep their reported scale and denominator. Groundedness
uses a 0–5 scale; do not relabel it as a percentage. Context precision may be
unavailable on a price-only answer, and that is not a failed connection. An
unavailable judge or partial evaluation must remain visibly unavailable/partial.

Confirm `evaluationStorageStatus=saved` and the reported storage row ID against
the actual n8n Data Table. Bundled CSV archive pages are historical snapshots;
they don't automatically show the newly created live row.

On a timeout or unclear result, inspect n8n before retrying. A timed-out request
can still finish and incur charges. The app does not automatically retry; request
IDs and duplicate protection help only within their server instance and time
window. A new ID or another Autoscale instance can still run the question again.

Live briefs remain session-only. Review or intentionally copy the result before
refreshing or signing out; this task does not add durable storage for them.

## Spending, logs, and rollback

The current API limits each process to six requests per IP per minute, twenty
overall per minute, and two in-flight research requests. It caps questions at
2,000 characters, request bodies at 16 KB, and upstream responses at 2 MB. The
upstream timeout is at most 60 seconds. These are safeguards, not a cross-instance
or per-user spending quota. Autoscale replicas and restarts reset independent
in-memory counters.

Keep the tester group small and supervise initial use. Confirm which provider
limits enforce a hard stop; a budget alert alone does not cap spending. Never
enable unrestricted public research on the strength of the sample roles or these
in-memory limits.

Use Publishing's logs and monitoring to check startup, failed requests, latency,
and resource use. Application logs record request references, status, and elapsed
time rather than questions, answers, or credentials. Review n8n's own execution
and Data Table retention separately.

If the access restriction fails, stop testing and do not submit a question.
With the owner's approval, remove access or unpublish while correcting it.
Unpublishing causes downtime and does not cancel an n8n execution already running.

To disable new live submissions without deleting credentials, change only
production `APP_DATA_MODE` to `fixture` and republish after approval. Confirm
`/api/status` reports fixture mode; existing in-flight n8n work may still finish.
Don't revert production visibility to public as part of rollback.

Keep all final-chat and echo secrets intact. Do not switch to `echo` while live
as an unapproved fallback, because that is a different workflow with different
evaluation support. A code rollback also does not restore or delete n8n rows.

## Launch acceptance record

Record the operator and date for each gate without including personal details in
application logs:

| Gate | Current preparation status |
| --- | --- |
| Restricted publishing access confirmed, including API paths | Pending operator action |
| Production configuration checked in its actual execution context | Pending operator action |
| Updated candidate published successfully | Pending operator action |
| Anonymous access denied; invited tester can load app and status | Pending post-publish check |
| One paid research request approved and completed | Pending separate approval |
| Sources, evaluation fields, and saved n8n row matched | Pending the approved request |

Preparation checks and dependency results are recorded separately in
`pilot-preparation-checks.md`. Do not mark these launch gates passed just because
the local tests succeed.

## Replit references

- [Publishing access settings](https://docs.replit.com/features/publishing/private-deployments)
- [Secrets](https://docs.replit.com/core-concepts/project-editor/app-setup/secrets)
- [Publishing](https://docs.replit.com/learn/projects-and-artifacts/replit-deployments)
- [Monitoring a deployment](https://docs.replit.com/features/publishing/monitoring-a-deployment)
