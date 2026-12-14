# Cloudflare Deployment Checklist

This guide walks through deploying **Innovation Nexus** (`public-api` + `public-web` and `admin-api` + `admin-web`) to Cloudflare using the GitHub Actions workflow in [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml).

## 1. Prerequisites
- A Cloudflare account with your domain active on Cloudflare DNS (keep **at least 2 free DNS record slots** below Cloudflare's 200-record limit so custom domain routing can be created).
- A GitHub repository pushed to `origin` (`askh-tamrakar/inovation-nexux`).
- Separate hostnames for public and admin (for example: `nexus.humorphichlabs.club` and `admin.humorphichlabs.club`). Do **not** reuse `admin-dev.humorphichlabs.club` if it is already mapped to your local tunnel.

## 2. Provision Cloudflare Resources (once per environment)

Log in with Wrangler locally:

```sh
pnpm exec wrangler login
```

Create **isolated** D1 databases and R2 buckets for your environment (replace `staging` with `production` when creating production):

```sh
pnpm exec wrangler d1 create nexus-public-staging
pnpm exec wrangler d1 create nexus-private-staging

pnpm exec wrangler r2 bucket create nexus-public-media-staging
pnpm exec wrangler r2 bucket create nexus-private-media-staging
```

Save the returned **UUID** (`database_id`) for each D1 database. Keep direct public access and `r2.dev` **disabled** on both R2 buckets.

## 3. Create a Cloudflare API Token
In **Cloudflare Dashboard → My Profile → API Tokens → Create Token** (Custom token), grant:
- **Account → Workers Scripts → Edit**
- **Account → D1 → Edit**
- **Account → Workers R2 Storage → Edit**
- **Zone → Workers Routes → Edit** (scoped to your domain)
- **Zone → DNS → Edit** (scoped to your domain, for custom domain attachment)

Copy the token value and your **Account ID** (found on the right sidebar of the domain overview page).

## 4. Configure Cloudflare Access for `ADMIN_HOST`
In **Cloudflare Zero Trust → Access → Applications → Add an application → Self-hosted**:
- Protect the entire admin hostname (e.g. `admin.humorphichlabs.club`).
- Add a policy allowing your authorized admin email(s).
- Copy:
  - **Team Domain** (`https://<your-team>.cloudflareaccess.com`) → `ACCESS_ISSUER`
  - **Application Audience (AUD) Tag** → `ACCESS_AUDIENCE`

## 5. Configure GitHub Environment Variables & Secrets
Go to **GitHub Repo → Settings → Environments → New environment**: create `staging` (and `production`).

### Environment Secrets
| Secret Name | Value |
| :--- | :--- |
| `CLOUDFLARE_API_TOKEN` | Scoped API token from Step 3 |

### Environment Variables
| Variable Name | Example / Description |
| :--- | :--- |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare Account ID |
| `PUBLIC_D1_ID` | UUID of `nexus-public-staging` (not `00000000-...`) |
| `PRIVATE_D1_ID` | UUID of `nexus-private-staging` (must differ from `PUBLIC_D1_ID`) |
| `PUBLIC_BUCKET` | `nexus-public-media-staging` |
| `PRIVATE_BUCKET` | `nexus-private-media-staging` (must differ from `PUBLIC_BUCKET`) |
| `PUBLIC_HOST` | `nexus.humorphichlabs.club` (hostname only, **no** `https://`) |
| `ADMIN_HOST` | `admin.humorphichlabs.club` (hostname only, **no** `https://`) |
| `ACCESS_ISSUER` | `https://<your-team>.cloudflareaccess.com` |
| `ACCESS_AUDIENCE` | Access Application AUD tag |

*(Optional for encrypted backups in [`.github/workflows/backup.yml`](../.github/workflows/backup.yml): add `AGE_RECIPIENT` variable and `BACKUP_API_TOKEN`, `R2_BACKUP_KEY_ID`, `R2_BACKUP_SECRET` secrets.)*

## 6. Commit, Push & Run Deployment
1. Commit and push your latest changes (including `.github/workflows/deploy.yml` and your `apps/public-web` redesign) to GitHub.
2. Go to **GitHub Repo → Actions → Deploy selected environment → Run workflow**.
3. Choose `staging` (or `production`) and click **Run workflow**.

The workflow will automatically:
1. Validate all required secrets/variables and generate Wrangler configs via `scripts/environment.mjs`.
2. Run `pnpm install --frozen-lockfile`, `pnpm test`, and `pnpm build`.
3. Dry-run both Worker bundles.
4. Apply remote D1 migrations (`PUBLIC` and `PRIVATE`).
5. Deploy `nexus-public-<env>` and `nexus-admin-<env>` with custom domains.
6. Smoke-test `/api/health`, `/q/20`, and verify `/api/projects` rejects anonymous requests.

## 7. Bootstrap the First Super Admin (once per environment)
After the first deploy applies migrations, add your Access login email to the **remote** `PRIVATE` D1 database:

```sh
pnpm exec wrangler d1 execute PRIVATE --config apps/admin-api/deployment.generated.json --env staging --remote --command "INSERT INTO admins (email, role, enabled) VALUES ('you@example.com', 'SUPER_ADMIN', 1);"
```

*(Replace `staging` with `production` for production, and `you@example.com` with your exact Cloudflare Access email. You can also run this query directly inside the Cloudflare Dashboard → D1 → `nexus-private-<env>` → Console.)*
