# Pilot preparation checks

Checked on November 28, 2026. These results cover the prepared source and local
services, not a new production publication.

## Result

Preparation passed its code and dependency checks. **Live pilot launch remains
pending:** an operator must restrict publishing access, apply and verify the
production configuration, publish the candidate, and approve one research
request. This task did none of those actions.

| Check | Observed result |
| --- | --- |
| Workspace dependency installation | Frozen-lockfile install passed |
| Full workspace type check | Passed after installing the actual Zod 4 runtime |
| Contract regeneration | Passed with Zod 4 and React Query 5 generator targets |
| Offline pilot/merge-hook tests | 10 passed |
| Validator compatibility checks | 4 passed |
| Existing chat contract checks | 20 passed with mocked upstream calls |
| Existing Markdown checks | 9 passed with synthetic text |
| Existing browser regression test type check | Passed; no browser suite launched |
| API production build | Passed |
| Frontend production build | Passed with the warnings below |
| Dependency security scanners | 0 critical, 0 high, 1 moderate, 0 low |
| Static-code scanner | Completed, no findings |
| Privacy scanner | Completed, no findings |
| Actual merge setup | Passed; frozen dependency installation only, no database push |
| Managed workflows after setup | API, frontend, and component preview running |
| Preview API health | HTTP 200 |
| Preview runtime status | HTTP 200; live, configured, reachability not verified |
| Invalid-input HTTP smoke checks | 4 requests rejected with HTTP 400 before research |
| Screenshot sanity check | Demonstration landing page rendered; no browser errors |

The automated checks total 43. No test submitted a paid question, contacted n8n,
or read credentials into tool output. Offline CLI tests supplied synthetic
credentials to a child process with network entry points blocked and verified
that the output omitted the URL, username, password, legacy key, and encoded
Basic Auth value.

The four local HTTP smoke checks exercised empty, non-string, too-long, and
invalid-ID inputs. They never reached the upstream workflow. The Preview status
check confirms that the existing configuration remained intact; it says nothing
about production's current settings.

## Dependency changes and verification

The initial audit reported 7 high, 8 moderate, and 2 low findings. Both the final
package-manager audit and Project Security Center dependency scan reported no
remaining high or critical findings.

| Package | Prepared version | Verification |
| --- | --- | --- |
| Zod, shared runtime | 4.6.6, exact catalog entry | Registry identity and MIT license checked; installed consumer version confirmed |
| Zod, generator dependencies | 4.6.7 in lockfile | Registry identity and MIT license checked |
| Orval | 8.49.0, exact direct dependency | Registry identity and MIT license checked |
| body-parser | 2.4.0 in lockfile | Registry identity and MIT license checked; actual Express dependency confirmed |
| undici | 7.30.1 and 8.13.1 in lockfile | Registry identities and MIT licenses checked |

The API still uses Express 5.3.0. Updating its permitted dependency resolution
installed the patched body parser without a forced override. The code-generator
upgrade pulled patched HTTP-client dependencies. No new runtime dependency was
needed for the offline CLI.

Orval 8.50.0 existed but had not met the project's one-day release-age rule.
Version 8.49.0 was the latest eligible release; the rule stayed enabled. The
unused Zod dependencies in the two frontends were removed rather than migrated
needlessly. The API and shared validation catalog moved to Zod 4, and contract
generation and compatibility checks passed against the installed runtime.

### Remaining moderate finding

`postcss-selector-parser` 6.0.10 has advisory `GHSA-rj75-hqrm-r3gf`, quadratic
parsing time for crafted flat CSS selectors. The installed dependency comes
through `@tailwindcss/typography`; a compatible patched version is available at
6.1.5 or newer.

This app uses that parser for trusted build-time CSS, not user-submitted selectors
in a request handler. The advisory's untrusted-selector request-path exposure was
not found in the current app. This is a recorded residual finding, **not a clean
audit claim or a finding that has been fixed**. Reassess it if the app begins
processing untrusted CSS.

## Build and runtime warnings

The frontend build logged source-map location warnings for the existing tooltip,
sheet, and dropdown components. Vite also reported chunks larger than 500 KB,
including CSV archive snapshots. The API bundle was about 1.5 MB. Neither build
failed, but these warnings remain.

Dependency installation still warns about the existing deprecated Recharts
2.15.4 package. This task did not replace the chart library or change its version.

The unauthenticated Preview screenshot showed the existing informational browser
message about the demonstration password field not being inside a form. No real
password submission or authentication service was added.

The merge reconciliation briefly encountered an occupied frontend development
port. Restarting the managed frontend workflow restored it on the original port;
no port or workflow configuration changed.

## Source changes and boundaries

The API and offline CLI now share the same configuration parser, while runtime
fixture/echo defaults, chat protocol, timeouts, and safe error messages remain
compatible. The extra pilot check requires live/chat mode and the standard
production Chat Trigger URL format without making a request. Its output still
labels reachability and access restrictions as not verified.

Existing structured request logs, credential redaction, request limits, and
lightweight health/status checks remain in place. The work added no collection
of personal or regulated data and no durable browser storage for live research.

No application authentication, database mutation, public live enablement,
production setting change, publication, paid request, or n8n workflow edit took
place. See `restricted-pilot-runbook.md` for the user-controlled launch gates and
rollback procedure.
