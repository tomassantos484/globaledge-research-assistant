---
name: n8n table API query encoding
description: URL-encode values passed to n8n Data Table API query parameters.
---

Build n8n Data Table API query strings with `URLSearchParams`, including `sortBy`, `filter`, and pagination cursor values. A raw colon in `sortBy=id:desc` is rejected even when the rest of the URL is valid.

**Why:** The live API returned a parameter-encoding error for the raw reserved character; the URLSearchParams-encoded query succeeded.

**How to apply:** Encode each parameter value at the boundary rather than hand-concatenating JSON or sort syntax into the URL.
