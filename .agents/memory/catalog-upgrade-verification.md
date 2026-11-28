---
name: Catalog upgrade verification
description: Why workspace catalog migrations need installed-consumer checks as well as a lockfile audit.
---

Verify a catalog upgrade against the packages each consumer actually resolves, not only the lockfile or an initial passing type check.

**Why:** Filtered pnpm updates changed the shared validator version in the lockfile but left another workspace consumer linked to its old installation. Regenerating contracts exposed the mismatch; verification against stale installed packages had been misleading.

**How to apply:** Synchronize the whole workspace from the frozen lockfile before compatibility testing and check an affected consumer's resolved package version. Keep generator targets consistent with the installed runtime and rerun generated-contract checks when either changes.
