# GlobalEdge interface regressions

Run the production-build Chromium suite:

```sh
pnpm --filter @workspace/globaledge-brokerage run test:regression
```

The configured server builds and serves the current frontend. It does not reuse
the development server. Chromium comes from the existing Nix installation or
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; no new browser dependency is required.

## Coverage

- Demonstration access, dashboard, research form, generated brief, source focus,
  quality details, and governance at 320, 390, 768, and 1280 pixels.
- Both default scrollbars and a verified 15px classic scrollbar gutter. Document
  and body width must fit the actual available content width.
- Rendered text contrast, minimum font sizes, placeholder readability, and
  unintended overflow. Metadata and tables use a 12px floor; primary prose and
  the research text area use a 14px floor.
- Inter and both IBM Plex Mono faces load from local production assets with
  `font-display: swap`; external requests fail the font test.
- Held research requests respect reduced motion immediately and after preference
  changes. Spinners, skeletons, and submit transitions stop; elapsed time and
  request completion continue.
- Keyboard citations focus the matching evidence article. Smooth scrolling
  changes to instant scrolling under reduced motion without a reload.
- A negative self-check deliberately animates a spinner under reduced motion
  and confirms the motion assertion fails. It changes browser memory only.
- Print media hides platform navigation while keeping the brief readable.
- Research completes after navigating away and opens from dashboard activity
  without submitting a second request.
- Density and source preferences survive reloads. Demonstration roles show the
  appropriate navigation and restrict direct research-page access in the UI.
- Populated dashboard activity shows its status and timestamp at 320px without
  horizontal scrolling. Desktop panels avoid an empty grid row, and closing
  mobile navigation returns focus to its opener or the destination heading.

## Isolation

Every `/api/**` request is intercepted before navigation. Only `/api/status` and
`/api/ask` receive responses; unexpected API requests fail rather than reaching
an external service. Synthetic records and evaluator data say `TEST FIXTURE ONLY`.
The fixture question is not a built-in template, so its history stays in memory
rather than entering local demonstration storage.

This suite does not verify real n8n executions, financial correctness, real
authentication, or secure authorization. It is not screen-reader or full WCAG
certification. Save/rename/remove, role isolation, and session/local persistence
also need a functional browser journey when those behaviors change.

Failure screenshots and traces go to the ignored
`generated-artifacts/globaledge-regression/` directory.
