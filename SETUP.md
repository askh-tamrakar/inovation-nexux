# Local setup

The cloud release workflow applies public migration `0003_wall_slots.sql`, derives the QR origin from the environment's PUBLIC_HOST, validates both Worker bundles and checks that slot 20 responds after deployment. Configure the institution's GitHub remote and environment settings described in [Exhibition operations](docs/OPERATIONS.md) to activate the workflow.

See [Exhibition operations](docs/OPERATIONS.md) for media storage, deployment environments, backup credentials, recovery and browser verification.

Use Node 24 and pnpm 11.25.0. Run the following from the repository root in PowerShell or a POSIX shell.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
pnpm exec wrangler d1 migrations apply PUBLIC --config apps/public-api/wrangler.jsonc --local --persist-to .wrangler/state
pnpm exec wrangler d1 migrations apply PRIVATE --config apps/admin-api/wrangler.jsonc --local --persist-to .wrangler/state
pnpm exec wrangler d1 execute PUBLIC --config apps/public-api/wrangler.jsonc --local --persist-to .wrangler/state --file database/public/seeds/local.sql
pnpm dev
```

Open the public Worker at http://localhost:8787. The private Worker listens on port 8788. Vite runs on 5173 and 5174 for frontend development. Administrative requests require a signed Access assertion and an enabled matching email in the private database. Configure ACCESS_ISSUER, ACCESS_AUDIENCE and ADMIN_ORIGIN in apps/admin-api/.dev.vars for a protected development hostname. Never commit this file. Use institution-controlled identity and MFA policies. Bootstrap an explicitly authorized super administrator directly in private D1 through an account administrator. Assign faculty and reviewers using the assignments table.

Docker users can run `docker compose up --build`, inspect `docker compose logs`, and stop with `docker compose down`. Local D1 state stays in the local-data volume.

Generate a poster SVG using an approved institution-controlled origin and an existing project ID:

```sh
node scripts/generate-qr.mjs https://exhibition.example IN-001 poster.svg Q
```

The example domain is a placeholder. Confirm the final printed code resolves at exhibition viewing distance.

## Cloud configuration

Both Wrangler configurations contain local placeholder database identifiers. Before staging, provision separate D1 databases, replace IDs in environment-specific configuration, configure each custom hostname, and protect the entire private hostname with Access. Record the exact Access issuer, audience and administrative origin. Keep preview URLs and workers.dev disabled. Verify unauthorized access, publication retries and backup restoration in staging before authorizing a release.
