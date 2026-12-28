# iChit on Cloudflare Workers

iChit is being refactored from PHP/MySQL into a TypeScript application for
Cloudflare Workers and D1. The Worker uses Hono and server-rendered HTML; D1
stores monetary values as integer cents and applies related sale, payment, and
restock writes atomically. The interface is responsive and works without a
JavaScript-heavy client.

## Current implementation

The Worker currently provides the dashboard, member search/detail/create/edit,
payments, sales, product/category create/edit, restocking, stocktakes/write-offs,
fortnightly subscriptions, billing snapshots with paginated member statements,
balance/stock/journal and weighted-margin reports, settings, and admin-managed
user roles. The journal report filters by date, event, member, or product and
uses bounded result pages. Cloudflare Access authenticates users; D1 assigns
`admin` and `operator` roles. The first administrator is created on their first
verified Access login when their email matches `BOOTSTRAP_EMAIL`.

Sales, payments, restocks, stocktakes, write-offs, and subscription runs use D1
batches, idempotency keys, and journal history. Every state-changing form is
CSRF-protected. The migrations establish a new database and seed reference
data; no legacy records need to be imported.

The remaining legacy workflows are not yet ported, including a complete
dashboard of all legacy quick stats and historical report/PDF archive parity.
Docker packaging remains a later compatibility goal.

## Requirements

- Node.js 22 or later and npm
- A Cloudflare account with Workers and D1 enabled for deployment

Install dependencies and run the local checks:

```sh
npm ci
npm run check
npx wrangler deploy --dry-run
```

`npm run check` runs TypeScript checking and the Worker/D1 test suite.

## Local development

Create `.dev.vars` in the repository root (it is git-ignored):

```dotenv
APP_ENV=development
DEV_ACCESS_EMAIL=owner@example.com
BOOTSTRAP_EMAIL=owner@example.com
CSRF_SECRET=replace-with-a-random-value-at-least-32-bytes-long
```

Set `DEV_ACCESS_EMAIL` to the local user you want to sign in as. The development
identity shortcut is limited to requests served from `localhost` or
`127.0.0.1`; it is not used on deployed hosts. `.dev.vars` overrides the
production `APP_ENV` configured in `wrangler.jsonc`. Use a unique random secret
even for local development.

Apply the schema to the local D1 database and start the Worker:

```sh
npm run db:migrate:local
npm run dev
```

Open the URL printed by Wrangler (normally `http://localhost:8787`). The
configured bootstrap email becomes the first admin on its first request.

## Cloudflare setup and release

1. Create separate production and preview D1 databases, then replace both
   placeholder IDs in `wrangler.jsonc` with the corresponding IDs:

   ```sh
   npx wrangler d1 create ichit
   npx wrangler d1 create ichit-preview
   ```

2. Create Cloudflare Access applications protecting the production and preview
   Worker hostnames. Their policies should only allow intended users. Copy the
   team domain (for example, `team-name.cloudflareaccess.com`) and each
   application's audience tag.
3. Set the production Worker values:

   ```sh
   npx wrangler secret put ACCESS_TEAM_DOMAIN
   npx wrangler secret put ACCESS_AUD
   npx wrangler secret put BOOTSTRAP_EMAIL
   npx wrangler secret put CSRF_SECRET
   ```

   Set the preview values separately, including that Access application's
   audience tag:

   ```sh
   npx wrangler secret put ACCESS_TEAM_DOMAIN --env preview
   npx wrangler secret put ACCESS_AUD --env preview
   npx wrangler secret put BOOTSTRAP_EMAIL --env preview
   npx wrangler secret put CSRF_SECRET --env preview
   ```

   Use the exact Access team domain and audience tag. Set the bootstrap email
   to the first administrator's Access identity. Generate `CSRF_SECRET` as a
   cryptographically random value of at least 32 bytes. Do not commit secrets
   or `.dev.vars`.
4. Review and apply migrations to local D1, preview D1, then production D1:

   ```sh
   npm run db:migrate:local
   npm run db:migrate:preview
   npm run db:migrate:remote
   ```

   Back up production D1 before schema changes. Worker code rollbacks do not
   roll back D1 migrations; prefer backward-compatible migrations and recover
   with a forward fix or a rehearsed database restore.
5. Deploy preview first, verify it with the Access-protected smoke checks, then
   deploy production after checks pass:

   ```sh
   npm run check
   npx wrangler deploy --env preview --dry-run
   npx wrangler deploy --env="" --dry-run
   npm run deploy:preview
   npm run deploy
   ```

The included GitHub Actions workflow runs checks and Wrangler dry-runs for both
production and preview configurations on pull requests and pushes. Deployments
remain separate, operator-triggered release steps; preview uses its own D1
binding and cannot write to production data.

## Project layout

- `src/app.tsx`: Hono routes and server-rendered pages
- `src/domain/finance.ts`: transactional D1 finance operations
- `src/domain/inventory.ts`: atomic/idempotent stock adjustments
- `src/domain/billing.ts`: immutable balance snapshots and paginated statements
- `src/domain/reports.ts`: bounded weighted-cost and margin queries
- `src/domain/subscriptions.ts`: atomic/idempotent subscription runs
- `src/lib/security.ts`: Access JWT verification, role checks, and CSRF
- `migrations/`: ordered D1 schema and seed migrations
- `assets/`: static CSS and progressive-enhancement JavaScript
- `test/`: Worker-runtime tests using local D1
