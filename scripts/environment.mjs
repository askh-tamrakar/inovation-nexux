import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const env = process.env;
const stage = env.NEXUS_ENV;
if (!["staging", "production"].includes(stage))
  throw Error("Select staging or production");
const required = [
  "PRIVATE_D1_ID",
  "PUBLIC_D1_ID",
  "PRIVATE_BUCKET",
  "PUBLIC_BUCKET",
  "ADMIN_HOST",
  "PUBLIC_HOST",
  "ACCESS_ISSUER",
  "ACCESS_AUDIENCE",
];
for (const key of required)
  if (!env[key]?.trim()) throw Error("Missing " + key);
if (
  env.PRIVATE_D1_ID === env.PUBLIC_D1_ID ||
  env.PRIVATE_BUCKET === env.PUBLIC_BUCKET ||
  env.ADMIN_HOST === env.PUBLIC_HOST
)
  throw Error("Resources must be isolated");
for (const key of ["PRIVATE_D1_ID", "PUBLIC_D1_ID"])
  if (!/^[a-f0-9-]{36}$/i.test(env[key]) || env[key].startsWith("00000000-"))
    throw Error("Invalid " + key);
for (const key of ["ADMIN_HOST", "PUBLIC_HOST"])
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(env[key]))
    throw Error("Invalid hostname");
if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER))
  throw Error("Invalid Access issuer");
for (const service of ["public", "admin"]) {
  const dir = resolve("apps/" + service + "-api"),
    config = JSON.parse(await readFile(dir + "/wrangler.jsonc", "utf8"));
  const host = service === "admin" ? env.ADMIN_HOST : env.PUBLIC_HOST;
  const target = {
    name: "nexus-" + service + "-" + stage,
    workers_dev: false,
    preview_urls: false,
    routes: [{ pattern: host, custom_domain: true }],
    assets: config.assets,
    d1_databases: config.d1_databases.map((d) => ({
      ...d,
      database_id: env[d.binding + "_D1_ID"],
      database_name: "nexus-" + d.binding.toLowerCase() + "-" + stage,
    })),
    r2_buckets: config.r2_buckets.map((b) => ({
      ...b,
      bucket_name: env[b.binding.replace("_MEDIA", "_BUCKET")],
    })),
    ...(service === "admin"
      ? {
          vars: {
            ADMIN_ORIGIN: "https://" + host,
            PUBLIC_ORIGIN: "https://" + env.PUBLIC_HOST,
            ACCESS_ISSUER: env.ACCESS_ISSUER,
            ACCESS_AUDIENCE: env.ACCESS_AUDIENCE,
          },
        }
      : { ratelimits: config.ratelimits, triggers: config.triggers }),
  };
  await writeFile(
    dir + "/deployment.generated.json",
    JSON.stringify({ ...config, env: { [stage]: target } }, null, 2),
  );
}
