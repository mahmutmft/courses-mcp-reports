# Cloudflare Pages + D1 deployment

Production hostname: report.mahmutmft.dev. Cloudflare Pages hosts Astro assets and /api/* Functions; D1 stores the private queue. No GitHub Issues API or paid service is required for the application. Cloudflare free-plan quotas apply; do not enable a paid plan automatically.

## First setup

1. npm ci
2. npx wrangler login
3. npx wrangler d1 create courses-mcp-reports
4. Replace the placeholder database_id in wrangler.jsonc with the returned UUID. Database identifiers are configuration, not credentials.
5. npx wrangler d1 migrations apply courses-mcp-reports --remote
6. npx wrangler pages project create courses-mcp-reports --production-branch master
7. npx wrangler pages secret put ADMIN_PASSWORD --project-name courses-mcp-reports
   Supply a unique random administrator password of at least 24 characters via the hidden prompt. Never put it in Git or a shell command.
8. npm run build
9. npm run check:cloudflare
10. npx wrangler pages deploy dist --project-name courses-mcp-reports --branch master
11. Add report.mahmutmft.dev under the Pages project's Custom domains. Use its returned CNAME target at the existing DNS provider. Do not move the parent zone or change unrelated DNS.
12. Verify HTTPS, /api/updates, unauthenticated admin denial, private test submission, approval/rejection, and remove synthetic records through a database maintenance session before accepting real reports.

APP_ORIGIN is the exact public origin in wrangler.jsonc. Mutations from the temporary pages.dev hostname intentionally fail while the production origin is selected. Configure a separate preview environment/origin before using real submissions on a preview URL. Admin access and submission intake fail closed until the password is set. Preview and production databases/secrets should be separate when adding preview deployments.

## Local Cloudflare runtime

Copy .dev.vars.example to .dev.vars and privately set a local test ADMIN_PASSWORD (24+ characters). This file is ignored by Git.

npm run build
npx wrangler d1 migrations apply courses-mcp-reports --local
npm run dev:cloudflare

Wrangler emulates D1 locally in .wrangler/. No production data is required. npm start remains an alternative Node.js/SQLite runtime with a separate data/reports.sqlite database; it is not used by Cloudflare.

## Privacy and abuse behavior

All accepted reports begin pending. Full records require the administrator bearer credential. Approval publishes only title, description and type; all technical fields remain private. Reject or return to pending to hide again. The public API is read-only and only queries approved records. Admin credentials stay in memory in the browser, not localStorage. No private report text is logged or included in error responses.

The Cloudflare backend permits five accepted reports per IP per UTC hour using atomic D1 counters shared across instances. Bucket keys are HMACs of IP and hour; raw IPs are not stored. Old counters expire and are removed on a later submission. Rejected validation does not write a report. Server-side payload limit is 64 KiB. Admin moderation does not create public GitHub issues. Automatic deduplication, retention deletion, notifications and sanitized-draft editing remain future work tracked in the existing roadmap.

## Costs and maintenance

Keep Workers/Pages and D1 on their free plans. Quotas are account-wide and may change; check official Cloudflare pricing before activation. Exceeding free D1 quotas can make submissions unavailable until reset. Set up backups and an explicit report-retention policy before accepting sensitive material. Rotate the admin secret in Cloudflare if access is suspected; this immediately invalidates the previous bearer credential.
