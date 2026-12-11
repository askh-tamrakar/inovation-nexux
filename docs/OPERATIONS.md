# Exhibition operations

## Permanent Innovation Wall QR codes

Sign in as a super administrator and expand **Wall QR management**. The public database migration creates slots 01 through 20, initially unassigned. Select a published project and choose **Save assignment**. Select **Unassigned** to clear the slot. **Add wall slot** allocates the next permanent number. Multiple slots can point to one project.

Use **Download SVG** beside the desired slot. The SVG contains the public hostname and permanent slot path, such as `/q/07`. Each scan resolves the current assignment and redirects to the project with its QR referral marker. Empty slots and slots pointing to archived projects display a visitor notice. Restoring an archived project reactivates its existing assignment.

The generated admin Worker configuration derives PUBLIC_ORIGIN from PUBLIC_HOST for each GitHub environment. Local downloads use localhost and staging downloads use the staging hostname. Print exhibition posters from the **production** admin panel after confirming the public hostname and scanning a sample. Keep that hostname under institutional ownership. If existing Cloudflare Bulk Redirects match these paths, remove those conflicting rules during the authorized switch to app-managed slots. Existing posters containing direct project URLs retain their project-specific behavior.

Editors can record a team and an achievement on a draft. The public directories group these entries by published project. Use **Add to gallery** on a saved draft to attach up to 12 WebP images, each up to 2 MiB with alternative text. Open **Revision content** to inspect the images and remove an individual photo. The first image is the cover. Removing it promotes the next image. Publication copies the approved gallery from private to public R2 before updating D1. Older image keys remain in storage for revision history and recovery. The public endpoint serves only images referenced by a visible exhibit. Disable direct public access and r2.dev on both buckets. Review storage growth monthly.

Use **Add documentation section** to record architecture, implementation details or findings. Use **Add milestone** to enter a date, title and optional description. Save the draft to validate changes. The project timeline displays milestones in date order. Submit the project for review when its documentation and gallery are ready.

Assigned reviewers can inspect **Revision content**, leave a comment while review continues, request changes to reopen the draft, or approve it. Messages appear in the project's private review history with the reviewer and revision number. A conflicting revision requires refreshing the workspace before taking another action. Apply `database/private/migrations/0002_review_notes.sql` through the existing private migration command before upgrading the Worker.

Super administrators manage allowlisted identities in **Department administration**. Enter an existing email to change its role or enabled state. A second super administrator must change your own account. The external Access allowlist and MFA policy also need updating during onboarding and offboarding. Archive and restore change exhibition visibility independently of editing. An archived poster URL displays the project title and archival notice. Restoring it reveals the latest published snapshot.

The traffic table counts successful project-detail loads and the subset labeled with the QR referral parameter. These counts can include reloads or automated visits. The edge rate limiter uses the connecting IP transiently. D1 stores only UTC day, project ID and counts. A daily Worker trigger prunes entries older than the 30-day reporting window.

## Environment releases

Create separate GitHub environments named staging and production. Use institution-owned Cloudflare resources for each and restrict releases to approved branches. Configure required reviewers for production. In each environment set PUBLIC_D1_ID, PRIVATE_D1_ID, PUBLIC_BUCKET, PRIVATE_BUCKET, PUBLIC_HOST, ADMIN_HOST, ACCESS_ISSUER, ACCESS_AUDIENCE and CLOUDFLARE_ACCOUNT_ID. Set CLOUDFLARE_API_TOKEN as a scoped deployment secret. Protect the full admin hostname with Access before deployment. Pre-provision both D1 databases and R2 buckets. Keep production and staging identifiers distinct.

From Actions, run **Encrypted institutional backup** before a release. Then run **Deploy selected environment** for staging. The workflow builds and tests, applies migrations, deploys both Workers and checks public health and anonymous admin rejection. It configures custom domains, so triggering a release requires institutional DNS authorization. Inspect the Access redirect destination and verify an authorized publication in staging before releasing production. Record deployed versions. To roll back application code, select the previous compatible version in Workers deployments. A Worker rollback leaves D1 migrations in place.

## Encrypted backup and recovery

The backup workflow exports both D1 databases, copies both buckets using rclone and encrypts the tar archive using an age public recipient. It retains the ciphertext in GitHub Actions for 14 days. Set AGE_RECIPIENT as an environment variable, BACKUP_API_TOKEN as a D1 export credential, and R2_BACKUP_KEY_ID and R2_BACKUP_SECRET as read-only credentials scoped to the two buckets. Hold the age private key separately under institutional custody. Plaintext exists temporarily on the runner. Use an isolated runner with encrypted ephemeral storage when required by institutional policy.

Run backups daily and before schema changes. The workflow uses manual dispatch. Define the schedule and staffing with the departmental custodian. Preserve monthly encrypted copies outside both Cloudflare and the repository account. Check storage quotas and retention with the provider. Pause editorial mutations for a coordinated recovery point across databases and objects.

For a drill, retrieve an archive from the trusted backup account and verify its recorded artifact digest. On a protected workstation with Node, tar and age installed, set AGE_IDENTITY to the private key file and RESTORE_DIRECTORY to a new local directory on encrypted storage. Run:

```sh
node scripts/backup.mjs restore exhibition.age
```

Create isolated recovery databases and buckets. Configure the recovery environment with their IDs. Import PUBLIC.sql and PRIVATE.sql with Wrangler D1 execute using the matching binding, environment and file. Copy the corresponding PUBLIC and PRIVATE directories into the isolated buckets using rclone copy. Restrict the recovery admin domain with Access. Verify exhibit counts, archived URLs, a signed-in admin session, access rejection, and a published image. Record actual recovery duration and archive timestamp. Authorize a live cutover separately. Recovery objectives are one day of data loss with daily backups and restoration within one business day, pending a timed institutional drill.

## Browser checks

Run `node scripts/recovery-drill.mjs` on a workstation with age, age-keygen and tar to verify the encryption and local restoration paths with disposable fixtures. The drill checks restored SQL contents and media bytes. Use private filesystem permissions for real recovery identities, including restrictive Windows ACLs.

Run `pnpm build`, `pnpm exec playwright install chromium`, then `pnpm exec playwright test`. The suite uses fixture API responses on dedicated preview ports 4273 and 4274. It checks five rendered screens against axe rules and exercises keyboard focus. Manual screen-reader, zoom, and full keyboard workflow review remains necessary.
