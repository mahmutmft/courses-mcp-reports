# Courses MCP Reports

A private feedback queue for Courses MCP, styled to match its documentation. Visitors can report bugs, suggest features, improve documentation, or offer contributions. Reports enter a private maintainer inbox. Only explicit approval publishes the title, description, and type; setup details and other context stay private.

## Local development

Use Node.js 24 or newer.

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4323/. `/admin/` is the moderation panel and `/updates/` lists only approved feedback. Configure a unique random `ADMIN_PASSWORD` of at least 24 characters in the process environment to enable administration. Missing configuration disables admin access. The browser holds the credential in memory until sign-out or reload.

`npm run dev` provides a visual-only Astro preview. `npm start` serves the complete local Node/SQLite application and stores data in the ignored `data/` directory.

## Free-plan production target

The target is `report.mahmutmft.dev` on Cloudflare Pages + D1. Pages Functions handle `/api/*` and D1 stores private reports. Static-only hosting such as GitHub Pages cannot run the submission API. See [deployment instructions](docs/DEPLOYMENT.md) for provider login, database provisioning, secret setup, local Cloudflare emulation, and DNS.

The production secret and database must be provisioned before intake is available. Free-plan quotas apply; do not automatically enable paid services. The existing parent-domain DNS can stay at Spaceship; only the report subdomain needs a CNAME from the Pages custom-domain setup.

## Validation

```sh
npm test
npm run build
npm run check:cloudflare
```

Tests cover private pending records, HTTP authorization, same-origin mutations, validation, explicit approval, restricted public fields, rejection, persistent Cloudflare intake limits, generic storage-failure responses, and plain-text report formatting.

## Privacy and operating limits

No GitHub issues are created. Visitors review the report before privately sending it. Admin approval displays an explicit publication confirmation. Rejection or returning to pending hides an approved report again. Review title and description for private information before publishing; technical fields remain private.

Cloudflare uses atomic D1 counters for five accepted reports per IP per UTC hour; only hourly HMAC bucket keys are stored. The optional Node runtime uses a basic in-memory per-connection-IP hourly limit. API payloads are bounded and queries use parameters. Credentials and databases are ignored by Git. Production administration requires HTTPS. Retention/deletion, editable sanitized drafts, retry deduplication, and notifications remain roadmap work; existing issues are not marked complete by this initial implementation.

## Dependencies

Astro provides static builds. Fontsource self-hosts Geist to match the documentation. Wrangler is a development-only dependency for Pages Functions bundling, D1 migrations, and deployment. The Cloudflare backend uses Web APIs and D1; the alternative Node backend uses built-in HTTP, crypto, and SQLite.
