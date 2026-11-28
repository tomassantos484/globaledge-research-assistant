# Set up the imported final workflow

Status: the final workflow is imported, its credentials and Data Tables need configuration, and the original ingestion files are available. Don't change the Replit connection yet.

## Configure credentials inside n8n

Open `FINAL GlobalEdge Workflow`. Select a local OpenAI/provider credential on `OpenAI Chat Model1` (the answer generator), `OpenAI Chat Model` (the live judge), and `Embeddings OpenAI`. Keep the configured model IDs, `gpt-4o-mini` and `gpt-6-luna`.

Use the original lab's provider and base URL if it supplied the judge. An account that supports the generator doesn't necessarily support the lab's judge alias. If the judge model is unavailable, stop and report the error without sharing the credential. Don't replace the model to get past the error.

Enter keys directly in n8n's credential editor. No provider key belongs in Replit for this connection, the frontend, or a chat message.

## Create empty tables before ingestion

Run `node scripts/prepare-n8n-setup.mjs` in this repository to produce a downloadable setup guide with field names, types, node bindings, and optional header-only CSVs. It reads the supplied final workflow; it doesn't contact n8n or modify the workflow.

The live path needs `stock prices` and `globaledge rag evaluations`. Creating the remaining six empty tables also lets you rebind the imported offline nodes without running them. Create tables in the same n8n project as the workflow and reselect each table in the nodes listed in the guide.

Use the types in the guide. For the live price branch, `date` is **String**, matching `Upsert row(s)`. The offline `QA · Insert row` has an older cached Date/Time mapping for that field. Don't let it override the live schema, and don't run QA during setup. Refresh its mapping only if n8n flags it as a validation issue; this doesn't require changing the live ingestion code.

n8n manages `id`, `createdAt`, and `updatedAt`; don't add those as custom columns. Keep numeric fields nullable, because price-only evaluations have no context-precision value. A header-only CSV may help create column names, but it cannot establish numeric or date types from data: explicitly check every type before saving.

Keep these tables empty for the first native test. Don't import historical evaluation rows into the fresh live log yet. Don't use the structured price-table export in the ingestion form: that form expects the original `price_summary` sentences.

## Ingest the original source files once

The form starts price, SEC, and news processing together. Its SEC/news insertion nodes have **Clear Store enabled**: a submission replaces content at the shared `sec_filing` and `Global_News` memory keys and incurs embedding charges. If another workflow uses these keys, coordinate that replacement first.

After checking the credentials and table bindings, open the form trigger's test URL and submit:

| Form field | Original file |
| --- | --- |
| Stock Price details | `stock_price_details.csv` |
| SEC Filings | `sec_filings_10q.pdf` |
| Global News | `global_news.csv` |

Start the form trigger only. Don't click a generic whole-workflow execution button that could start `Offline Jobs — Manual Start`.

Inspect the same ingestion execution. `Validate Prices` requires 400–600 valid, unique dated price records; the SEC validator expects 100–200 chunks covering GOOGL, AMZN, AAPL, and TSLA; news validation requires at least 400 records with valid dates and URLs. Check that both vector-store insertions and the price upsert finish. Don't weaken these validators if the wrong file or a partial upload fails.

Memory-store contents don't travel with a workflow export. They can disappear after an n8n restart; reingestion requires the originals and repeats embedding charges.

## Test native chat before exposing an endpoint

Open the existing chat trigger and send:

> How much did Apple report in R&D expense for the quarter ended March 28, 2026?

The supplied README's acceptance example reports $11,419 million, supported by the filing on page 76. Check the actual evidence, not just whether the answer contains the expected number.

Then send:

> Using the two most recent AAPL closing-price records available, what was the percentage change from the earlier close to the later close? Show both dates, both prices, and the calculation.

For the supplied original dataset, the README's expected comparison is April 17 to April 20, 2026, approximately +1.04%. A different dataset can have different latest dates; don't force this result if its records differ.

For each test, inspect `Prepare Retrieved Evidence`, `Calculate Evaluation Metrics`, `Insert row1`, and `Chat Reply`. Check that the final reply matches the prepared answer and a new evaluation row exists. A price-only run should preserve null context precision and report `EVALUATED_PRICE_ONLY`.

## Next checkpoint

After both native tests work, configure the protected production Chat Trigger and expose the evidence/evaluation fields in `Chat Reply`. Confirm its real HTTP response before changing the Replit adapter. The existing echo endpoint remains the fallback.

Don't run the offline manual trigger: the current selector is `JUDGE` and can issue 150 model calls. Archived CSVs already contain experiment results.
