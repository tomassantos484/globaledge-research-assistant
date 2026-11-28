#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm install --frozen-lockfile
# The research integration uses n8n storage, not application database tables.
# Schema changes require a separate, explicitly approved migration.
