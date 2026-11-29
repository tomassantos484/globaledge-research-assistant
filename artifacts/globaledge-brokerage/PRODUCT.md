# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Brokers are the primary audience, with research leads, analysts, and compliance personnel as additional users. They ask financial research questions about past events or price movements and need to inspect the records behind an answer before relying on it. Demonstration roles illustrate their workflows without claiming verified organizational access.

## Product Purpose

GlobalEdge Brokerage provides a financial research workspace using supplied historical financial news, SEC filings, and price records. A successful session lets the broker understand the answer, inspect supporting sources, recognize insufficient evidence, and organize research briefs.

## Positioning

Answers are bounded by the supplied records and link back to returned sources. The app is not a live market feed, a prediction service, or an investment recommendation tool.

## Operating Context

- A dashboard provides access to research, recent activity, saved briefs, source records, and the five original suggested queries.
- On the research page, users enter a question or start with a suggested query that does not submit automatically. Results expose available source details and warnings alongside the answer.
- Compliance & Governance explains research scope, verification standards, financial disclosures, and limitations. The research workspace stays focused on asking questions and reviewing results.
- History, saved briefs, source records, and preferences must state whether information exists only for the session or in local demonstration storage. They are not shared organizational repositories.

## Capabilities and Constraints

- Fixture mode demonstrates sourced, insufficient-evidence, blocked, and error states. Sample output is labeled “Sample data - interface demonstration only.” It is not real research evidence.
- Live mode means the server is configured to use an external research workflow, not that the datasets are live. The browser calls the app’s own API; workflow configuration and credentials stay on the server. Live failures do not fall back to fixtures.
- Report evaluation or guardrail results only when explicitly provided. Do not imply successful evaluation or screening from a missing result.
- Keep the scope to research and evidence review, organization of briefs, and related governance. Trading, payments, customer portfolios, and ingestion administration are outside scope.
- Without a real authentication service, use clearly labeled sample roles. Do not collect passwords or imply server-side access enforcement.
- Persist only non-sensitive sample records and display preferences locally. Keep arbitrary questions and live research in memory rather than browser persistence.

## Brand Commitments

Use “GlobalEdge Brokerage” with “Market Intelligence & Research,” or the shorter “GlobalEdge Research.” The user supplied a replacement institutional visual direction: restrained navy, graphite, muted blue-gray, Inter, and IBM Plex Mono; it supersedes the previous serif/palette identity. Describe historical scope plainly without presenting illustrative records as actual market research.

## Evidence on Hand

The app includes labeled demonstration fixtures and five supplied questions. The earlier [workflow handoff](docs/n8n-integration.md) predates the final export and describes a different topology. A production research request was verified on 2026-11-28, returning structured evaluation, 14 retrieved records, and a saved evaluation row. The application now reads saved evaluations through a separately configured, read-only n8n API endpoint; that endpoint does not run research. Retrieved records are not a substitute for independently validating underlying sources. The published app uses demonstration roles only: they do not authenticate visitors or restrict saved-record access. Only opt in to shared saved records when they are appropriate for anyone who can reach the public demonstration.

## Product Principles

- Make evidence easy to inspect alongside the claim it supports.
- State missing evidence, unavailable checks, and failures plainly rather than guessing.
- Keep demonstration output clearly distinct from actual research results.
- Keep the primary workflow focused, with detailed disclosures one step away.
