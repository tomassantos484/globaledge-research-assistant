# Evidence review: assistive-technology verification

## Verification boundary

This is **not screen-reader certification or a WCAG conformance claim**.
The development environment is Linux with Chromium available, but no usable
actual screen reader was found: `orca`, `speech-dispatcher`, `spd-say`,
`espeak-ng`, and Firefox were not on PATH, and no running screen-reader process
was observed. Windows NVDA and macOS VoiceOver are not available here.
An accessibility tree, ARIA attributes, and keyboard tests cannot establish what
a screen reader actually speaks, whether it repeats content, or how its virtual
cursor behaves.

- Actual browser/screen-reader combination tested: **none**.
- Local browser available: Chromium **155.0.8059.79**, Linux.
- Interactive browser check: Chromium **157.0.8103.38**, Linux x86_64,
  1280 × 900. This browser runner differs from the local shell executable.
- Browser-only observations are recorded separately below; all listening
  acceptance checks remain **NOT RUN** until the guided session is completed.
- Use only labeled demonstration data. No live research, external workflow,
  real evaluator, or historical-corpus validation is implied.

This supplements the visual audit in
`.impeccable/audit/2026-11-17T23-49-42Z__artifacts-globaledge-brokerage.md`.
It does not raise that audit's accessibility score.

## Narrow implementation changes

1. Removed the live region around the entire result and the nested loading
   live region. A persistent, atomic `role="status"` now carries only a short
   loading/completed/insufficient/blocked message. Sample completion explicitly
   identifies demonstration data. Timer ticks, source focus, disclosure changes,
   and answer text do not update that message. Failures retain their separate
   `role="alert"` rather than announcing through two overlapping regions.
2. The question's existing label/help/counter relationship remains; a visually
   hidden “characters” suffix clarifies the count without a per-keystroke live
   region. Over-limit input retains `aria-invalid` and an alert; that alert is
   also conditionally included in the textarea's accessible description.
3. Focusable source articles are named by their title and described by source
   ID and usage. Existing definition-list metadata, excerpts, missing-detail
   messages, and safe external links remain unchanged.
4. The quality disclosure exposes its mounted content through `aria-controls`
   and retains `aria-expanded`; unavailable evaluation is not presented as a
   passing score.
5. Research and Disclaimers headings accept programmatic focus. Route changes,
   including browser history, focus the destination heading and scroll to top;
   initial page load does not steal focus. The existing hidden research subtree
   preserves state while excluding it from the Disclaimers accessibility tree.
   Header links already identify the current page; they needed no change.

Factual product copy, research fixtures, API requests/contracts, URL filtering,
and the browser-to-same-origin-API boundary were preserved.

## Guided listening session

### Setup (about 25 minutes)

Use a desktop with **NVDA + Firefox on Windows** for the first session.
Optionally repeat with **VoiceOver + Safari on macOS** to check another platform.
These are planned combinations, not tested combinations or required versions.
Record exact OS, browser, screen-reader versions, verbosity/punctuation settings,
and date before starting. Enable NVDA Speech Viewer or VoiceOver's caption panel
to retain a speech transcript with the tester's consent; do not record private
questions or credentials.

Open the app's development preview as a full page outside the editor iframe
(also note whether the iframe was tested). Start the existing web/API workflows
if necessary. Verify the visible runtime label says **Sample mode**; do not
change a connected instance or send these triggers to a real service.
Use only fixture prompts below. Restart at `/` for a clean session.

Use normal reading/browse mode to navigate headings and content, Tab/Shift+Tab
for controls, and the reader's standard forms interaction mode for the textarea.
NVDA typically uses NVDA+Space to switch modes; VoiceOver uses VO+Shift+Down
to interact. Use the tester's familiar commands rather than forcing defaults.

### Acceptance script

Every row's **spoken-output result is NOT RUN**. Record actual speech, not just
“pass”; differences in wording/order are acceptable when meaning is retained.

| Step | Action | Expected listening/keyboard behavior |
|---|---|---|
| 1. Question | Tab to the textarea; read its description. Type a short question, leave and return. | Name is “Research question”; help includes company/topic/date range and Ctrl/Command+Enter. Current count has a character unit. Count changes do not produce unsolicited speech on every keystroke. |
| 2. Limit | Paste 2,001 characters in Sample mode (limit 2,000). Then delete one. | Invalid state and “Keep your question within 2,000 characters” are discoverable/announced. Submit cannot send over-limit text. Invalid state clears after correction, and the question remains editable. |
| 3. Sample | Activate Amazon with keyboard. Return to the question. | Button is pressed/selected; exact sample is in the textarea; selecting alone does not submit. No unexpected focus move or answer announcement. |
| 4. Loading | Submit with Ctrl+Enter or Command+Enter; then repeat later with the submit button. | A short research-in-progress announcement occurs. No question/result dump. Disabled controls are understandable. Listen across several elapsed-time ticks: no recurring timer announcements. If fixture response is too fast, use the delay procedure below. |
| 5. Completion | Let the response finish; do not navigate immediately. | One concise response-ready transition, explicitly labeled sample data. No automatic reading of the full summary, all evidence, or run details. Completion does not force focus to an unrelated control. Find “Research output” and “Sources” using heading navigation. |
| 6. Citation | Read the summary; Tab to a citation and press Enter. Repeat from the citation with Space. | “View source [ID]” identifies the button. Both keys move actual focus to the matching named source article, not just scroll/highlight. Title and ID/usage are discoverable; reading proceeds through that source. Tab can reach its source link; Shift+Tab can leave it. No keyboard trap. |
| 7. Metadata | Read each source and use heading/link navigation. | Source kind, title, publisher, ID/usage, date and its meaning, page/document/record (where returned), excerpt, and missing details read in sensible order. Absent values are not invented. Open-source link is usable; external page content is outside this check. |
| 8. Evaluation | Tab to Quality review, toggle with Enter, then Space. Read revealed content. | Collapsed/expanded state is announced. Content follows the control; unavailable review remains explicitly unavailable. Toggling does not re-announce the whole research response. Close and reopen without losing focus. For returned metrics use the optional synthetic fixture below. |
| 9. Disclaimers | Activate the header Disclaimers link, then read headings/main landmark. Return using footer Back to research. Repeat using browser Back/Forward and the research footer link. | Focus lands on the destination H1; current-page link is correct; title changes. Only one visible main/navigation is exposed. No hidden research results while on Disclaimers. On return, the question and response are intact, and heading focus is restored without submitting again. Read historical scope, missing-evidence, evaluation/guardrail, and financial limitations. |
| 10. Failure | Enter `Demo scenario: show an upstream error` and submit. | One alert describes the sample failure; question and run reference remain available. No stale success announcement. Find Retry this question by keyboard; retry sends the same question with a new request ID. Repeated failure is still announced. Edit to the Amazon sample and successfully resubmit. |
| 11. Other outcomes | Submit `Demo scenario: show insufficient evidence`, then `Demo scenario: show a blocked answer`. | Each has its own concise status, still labeled sample. Evidence gaps/no sources are readable. Blocked answer text and copy action are absent; no hidden answer is spoken. No false passing-evaluation announcement. |
| 12. Long wait / background route | During a held request, navigate to Disclaimers, release the response, then return. | Hidden research region stays silent on Disclaimers. On return the completed response is available through headings. Verify the reader's actual focus/virtual-cursor position and that navigation works throughout. |

### Slow loading and optional returned evaluation

For timer listening, use the browser's network throttling (for example Slow 3G)
to keep `/api/ask` pending for at least five seconds, then restore normal
networking. If loopback traffic is not throttled, use a local browser-only
interception that holds that request for five seconds. Do not modify server
credentials, use a real webhook, or claim timer listening was tested if the
loading state was too short.

Default fixtures intentionally have no completed evaluator. For the optional
“Evaluation available” case, reuse the explicitly synthetic completed metric
and source record in `tests/fixtures.ts` through browser-local `/api/**`
interception. Preserve `mode: "fixture"` and echo the submitted request ID.
Read Groundedness (1 on a 0–1 scale), method/explanation, and the unreported
metrics. Never describe these synthetic values as actual evaluation.
For metadata not present in the default fixture, use that same synthetic
record; omit publisher/date/URL in a separate local response to hear the
explicit missing-detail fallbacks. No test hooks belong in production code.

### Session record to fill in

```text
Date / tester:
OS / version:
Browser / version:
Screen reader / version:
Preview full page or editor iframe:
Speech settings / interaction mode:
Data mode and fixture/interception used:
Step | Pass / Fail / Not run | Actual speech / focus | Evidence
1–12:
Optional returned evaluation / missing metadata:
Unexpected repetitions / interruptions:
Recovery or workaround:
Narrow fixes needed and retest result:
Remaining limitations:
```

Stop if a keyboard trap, missing failure announcement, wrong citation target,
or leaked blocked content prevents completion. Record a reproducible finding
and retest the affected step after a narrow fix. A completed browser-only
check must never be substituted for this listening record.

## Browser-only verification

One focused browser pass used the real same-origin **fixture** API after
confirming `/api/status` returned `dataMode: "fixture"`. A browser-local route
held `/api/ask`, then forwarded it to the fixture server. No credentials, API
contract, or live workflow were changed. These observations are **not speech
observations**:

| Area | Observed result |
|---|---|
| Question | Tab reached the named textarea after the header links. Accessible description resolved to help and “0 / 2,000 characters”. At 2,001 characters, invalid state, alert, and disabled submission appeared; Backspace cleared invalid state at 2,000. |
| Loading | Held request showed disabled controls. Timer advanced through 13, 15, and 16 seconds while the short status remained unchanged. Timer and result/loading content had no live ancestors. |
| Completion | Short persistent status identified sample data and response ready. The answer, sources, run details, banner, and evaluation were outside live regions. Runtime badge remains an independent polite region; its real speech interaction remains untested. |
| Citations | Enter on F1 focused `article#source-F1`, named “Sample filing source”; Space on N1 focused its named matching article. |
| Evidence | Real fixture title/kind/ID/usage/document/excerpt/record fields and missing publisher/date/URL fallbacks were exposed. Date “Not provided”, publication/observation-date-unavailable meanings were present. These fixture sources have no external URLs, so onward Tab to an Open source link was **not exercised**. Full dated/page-number metadata requires the optional synthetic session. |
| Evaluation | Enter opened the disclosure; expanded state was true, controls target resolved, and unavailable-review content appeared. Returned metric speech, Space-to-toggle, and reader navigation within the panel remain guided checks. |
| Routes | Keyboard Disclaimers activation focused H1, updated title/current-page navigation, hid research from the accessibility tree, and exposed one visible main. Footer return and browser Back/Forward focused the matching heading and retained question, answer, and three sources. Hidden Research navigation retains its current-page attribute, but is absent from the tree. |
| Failure/recovery | Sample upstream failure exposed an alert, preserved question, run reference, and retry. Enter on the focused Retry control sent the same question with a new request ID. Editing to a valid question recovered to a ready response with three sources and no alert. Retry was focused programmatically before keyboard activation, so pure sequential reachability is still a guided-session check. |
| Other outcomes | Blocked and insufficient fixtures produced distinct concise statuses and no answer content; no-source state was present. |

### Observed limitation to carry into the listening session

**P2, focus recovery:** Ctrl+Enter submission and retry leave DOM focus on BODY
when the initiating textarea/button becomes disabled or unmounts. No focus is
forced into results; heading navigation remains available. This is not a
keyboard trap, but may require extra navigation. Do not infer that a screen
reader's reading cursor follows DOM focus. The guided session must establish
the practical impact before choosing a focus-management change that could
interrupt the user's reading or repeat announcements. This behavior was not
silently described as fixed.

The browser also found that the length-limit error was not in the textarea's
description. A narrow follow-up edit conditionally associates `question-error`
with `aria-describedby`. That association was checked in source/type checking,
not through a second browser pass or actual speech.

### Checks and retained evidence

- Passed workspace `pnpm run typecheck`.
- Passed production frontend build:
  `PORT=20114 BASE_PATH=/ pnpm --filter @workspace/globaledge-brokerage run build`.
  Existing tooltip sourcemap-location warning remains; build succeeded.
- Managed web/API workflows started cleanly; research screenshot showed the
  unchanged visible layout and no runtime console errors.
- Passed `git diff --check`.
- Browser report and screenshots are under the ignored
  `generated-artifacts/globaledge-screen-reader/` directory. This document
  retains the findings even when transient test outputs are unavailable.
- No actual reader speech, virtual-cursor behavior, OS-level assistive
  technology, cross-engine behavior, or hidden-route completion speech was
  verified. Listening checks remain **NOT RUN**, not “passed with caveats”.
