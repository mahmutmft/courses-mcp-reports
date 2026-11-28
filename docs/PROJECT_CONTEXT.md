# Project context

## Product goal
Private feedback queue for Courses MCP. Reports require explicit maintainer approval before public visibility.

## Stack and architecture
Astro and self-hosted Geist frontend; Cloudflare Pages Functions and D1 for production. Node.js 24 built-in HTTP/SQLite server is an alternative local runtime.
- src/pages/index.astro: form and private submission
- src/pages/admin.astro: authenticated moderation
- src/pages/updates.astro: approved feedback
- functions/api/[[path]].js: Cloudflare API routing
- server/worker.mjs: Web Crypto authorization, D1 persistence and persistent rate limits
- migrations/: versioned production schema
- server/index.mjs and server/store.mjs: alternative Node server
- server/validation.mjs: shared validation
- data/ and .wrangler/: ignored local state

## Setup
npm ci; npm run build; npm start
Set ADMIN_PASSWORD (24+ random characters) in the process environment to enable local administration. Cloudflare local emulation is documented in docs/DEPLOYMENT.md.

## Validation commands
- Build: npm run build
- Tests: npm test
- Cloudflare bundle: npm run check:cloudflare
- Lint: not configured

## Security
Pending records are admin-only. Approval publishes only title, description, and type. Other fields remain private. Queries are parameterized; content renders as textContent. Mutations require exact APP_ORIGIN and JSON. Admin bearer password is held only in browser memory. APIs use no-store. Cloudflare intake fails closed without the admin secret; storage failures return generic messages. Raw IP addresses are not persisted in D1; hourly intake counters use HMAC keys. No database or secrets in Git.

## Deployment
Target: https://report.mahmutmft.dev on Cloudflare Pages + D1 free plans. Wrangler config contains non-secret metadata and a placeholder database UUID until provisioning. Provider login, D1 provisioning, ADMIN_PASSWORD, deployment, and DNS must be verified before declaring production live. HTTPS and backups are required for operation. Keep the existing parent DNS and add only the Pages-supplied report CNAME.

## Remaining roadmap scope
The initial portal does not complete all acceptance criteria of existing issues #2-#6: retention/deletion controls, sanitized draft editing, idempotency, MK translations, stronger session identity, and GitHub publication are separate future work. This task follows the user's explicit direct approval-to-public-portal model. No automatic GitHub publication.
