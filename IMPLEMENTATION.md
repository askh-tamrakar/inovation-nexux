# Implementation report

## Permanent wall slots and cloud deployment setup

The public D1 migration creates 20 permanent slots. Super administrators can assign, replace or clear a published project, allocate additional slots, and download the SVG for each permanent public URL. Archived projects yield an empty-slot notice. Assignment changes use revision checks, and repeated slot-creation requests reuse the same number. Printed QR codes remain valid across assignment changes while the public hostname is maintained.

Local verification passed all four build targets, ten Node tests and ten Chromium tests. The browser suite downloaded an SVG through the admin panel and independently decoded its rendered pixels to the public slot URL. API tests exercised assignment, replacement, clearing, archival, authorization, stale writes, expansion and retry behavior. Wrangler applied the migration to local D1.

The release workflow derives the QR origin from each environment's public hostname, bundles both Workers before migration and checks the wall route after deployment. Staging and production dry runs succeeded with fixture bindings. A live release remains pending: the checkout has no Git remote configured, and the institutional hostnames, Cloudflare account and resource bindings, deployment credential, and Access settings were unavailable. See the [cloud release and wall operations guide](docs/OPERATIONS.md).

The repository implements the editorial-to-exhibition workflow. It is a partial delivery of the departmental platform.

| Path | Delivered capability |
| --- | --- |
| apps/public-web | React exhibition homepage, searchable catalogue, category filter and permanent detail route |
| apps/admin-web | Draft editor, project list, review and publishing controls |
| apps/public-api | Published collection, detail and health endpoints |
| apps/admin-api | Access assertion verification, enabled identity lookup, assignment checks and revision transitions |
| packages/contracts | Strict Zod project schema and shared TypeScript types |
| database | Independent private and public migrations and an optional local public fixture |
| scripts | Offline SVG QR generation, deployment configuration, encrypted backup and recovery drill |
| tests | SQLite migration, binding isolation, signed identity, editorial workflow and QR decoding checks |
| .github/workflows | Build, browser accessibility and recovery checks, manually triggered environment releases and encrypted backups |
| Dockerfile and compose.yaml | Shared build image and separate local Worker services |

## Verification

Executed pnpm install, pnpm build, pnpm test, pnpm audit --prod, both local Wrangler D1 migrations and Docker Compose configuration inspection. Both Vite builds and both API type checks passed. Four automated tests passed. The signed-identity test used a generated signing key and local databases. It covered anonymous access, origin checks, object scoping, student approval denial, faculty approval/publication, and preservation of the published record during subsequent edits. The dependency audit reported no known production advisories. Docker Desktop's Linux engine was unavailable. Container execution, hosted sign-in, printed poster readability and deployment require verification.

## Remaining delivery scope

Published projects support multi-image galleries, technical documentation and dated milestones. The workspace also supports private review feedback, team and achievement directories, archive and restore, administrator account management, aggregate daily view and QR counts, release automation and encrypted backups. See [Exhibition operations](docs/OPERATIONS.md).

All four Node tests passed with expanded assertions covering image isolation, archive visibility, restoration, administrator permissions and rate-limited analytics. Five Chromium accessibility tests passed against built interfaces with fixture API responses. Both generated staging configurations passed Wrangler deployment dry runs. The encrypted local recovery drill recovered two fixture SQL exports and two media directories. Live Access policy verification, remote exports, GitHub environment execution and cloud recovery require institutional configuration. The latest dependency audit reported no known production advisories.

### Editorial workflows verified locally on 12 December 2026

| Workflow | Implemented and tested |
| --- | --- |
| Gallery | Editors can add up to 12 described WebP images and remove individual images. Existing single-image records keep their cover. Assigned reviewers can inspect private images. Publication exposes only current approved keys. Removing the cover promotes the next photo when the revision is published. |
| Technical documentation | Editors can add, edit and remove up to 12 headed plain-text sections. Validation rejects blank sections. Draft changes stay private until publication. The project page preserves paragraph breaks. |
| Project timeline | Editors can record up to 40 dated milestones with descriptions. The API rejects invalid calendar dates and orders milestones chronologically before publication. |
| Review feedback | Assigned reviewers can comment, request changes or approve with a note. The private database records feedback and the revision transition atomically. Stale decisions are rejected. Editors can read the feedback history after a return. Public snapshots exclude reviewer messages. |

`pnpm build` passed for all four applications. `pnpm test` passed all nine tests, including five workflow subtests using signed identities, SQLite databases and in-memory bucket adapters. `pnpm exec playwright test --workers=1` passed nine Chromium tests using fixture API responses, including authoring, gallery attachment, change requests and published display. The private migration and a review-history query succeeded in local Wrangler D1. Apply the private migration before deploying the updated admin Worker.

Remaining broader scope includes customizable permissions, catalogue pagination, OpenAPI, manual accessibility assessment, performance measurement, comprehensive security scanning and Terraform provisioning. Downloadable reports, video and 3D media remain outside the current plain-text and WebP workflows.

## Operating conditions

See SETUP.md for native and Docker commands, configuration placeholders and staging prerequisites. Real institutional projects, approved imagery, administrator identities, Access policy, domain and deployment bindings must come from the institution. The public collection currently reads every exhibit per request. Repeated traffic can consume database read allowance. Review query plans, implement pagination and measure realistic traffic before opening the service. Cloudflare currently lists five million daily rows read, 100,000 daily rows written and five GB of total database storage on Workers Free. Domain registration, backup storage and identity-provider charges depend on institutional arrangements. [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

Remaining security work includes full image decoding and re-encoding, production-edge policy verification, role-revocation race testing, broader request rate limits, administrative audit coverage and a hosted restore drill. The current publish operation uses two database writes and preserves version order on retries. Operational reconciliation and failure alerts still require implementation. No cloud resources were deployed.
