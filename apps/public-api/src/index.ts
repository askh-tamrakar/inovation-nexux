import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
const app = new Hono<{
  Bindings: {
    PUBLIC: D1Database;
    PUBLIC_MEDIA: R2Bucket;
    VIEW_LIMIT: RateLimit;
    ASSETS: Fetcher;
  };
}>();
app.use("*", secureHeaders());
app.get("/q/:slot", async (c) => {
  c.header("Cache-Control", "no-store");
  const raw = c.req.param("slot"),
    number = Number(raw);
  if (
    !Number.isSafeInteger(number) ||
    number < 1 ||
    String(number).padStart(2, "0") !== raw
  )
    return c.notFound();
  const row = await c.env.PUBLIC.prepare(
    "SELECT e.id FROM wall_slots s LEFT JOIN exhibits e ON e.id=s.project_id AND e.archived=0 WHERE s.number=?",
  )
    .bind(number)
    .first<{ id: string | null }>();
  if (!row) return c.notFound();
  if (row.id)
    return c.redirect("/p/" + encodeURIComponent(row.id) + "?via=qr", 302);
  return c.html(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Innovation Wall</title><main><h1>Innovation Wall · Slot ' +
      raw +
      '</h1><p>No project is currently on display at this slot.</p><a href="/">Explore the exhibition</a></main></html>',
  );
});
app.get("/api/health", (c) => c.json({ service: "public", ok: true }));
app.get("/api/innovations", async (c) => {
  const rows = await c.env.PUBLIC.prepare(
    "SELECT id,data FROM exhibits WHERE archived=0 ORDER BY published_at DESC,id",
  ).all<{ id: string; data: string }>();
  return c.json(
    rows.results.map((row) => ({ ...JSON.parse(row.data), id: row.id })),
  );
});
app.get("/api/innovations/:id", async (c) => {
  const row = await c.env.PUBLIC.prepare(
    "SELECT id,data,archived FROM exhibits WHERE id=?",
  )
    .bind(c.req.param("id"))
    .first<{ id: string; data: string; archived: number }>();
  if (row?.archived)
    return c.json({
      id: row.id,
      archived: true,
      title: JSON.parse(row.data).title,
      summary: "This innovation is archived.",
    });
  return row
    ? c.json({ ...JSON.parse(row.data), id: row.id })
    : c.json({ error: "Unknown project" }, 404);
});
app.get("/api/images/:id/:file", async (c) => {
  const key = c.req.param("id") + "/" + c.req.param("file");
  const match = await c.env.PUBLIC.prepare(
    "SELECT 1 FROM exhibits WHERE id=? AND archived=0 AND (json_extract(data,'$.image')=? OR EXISTS(SELECT 1 FROM json_each(exhibits.data,'$.gallery') WHERE json_extract(value,'$.key')=?))",
  )
    .bind(c.req.param("id"), key, key)
    .first();
  if (!match) return c.notFound();
  const image = await c.env.PUBLIC_MEDIA.get(key);
  return image
    ? new Response(image.body, {
        headers: {
          "Content-Type": "image/webp",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      })
    : c.notFound();
});
app.post("/api/views/:id", async (c) => {
  if (c.req.header("Origin") !== new URL(c.req.url).origin)
    return c.json({ error: "Origin mismatch" }, 403);
  const id = c.req.param("id");
  const { success } = await c.env.VIEW_LIMIT.limit({
    key: c.req.header("CF-Connecting-IP") || "local",
  });
  if (!success) return c.body(null, 429);
  await c.env.PUBLIC.prepare(
    "INSERT INTO daily_views(day,project_id,views,qr) SELECT date('now'),id,1,? FROM exhibits WHERE id=? AND archived=0 ON CONFLICT(day,project_id) DO UPDATE SET views=views+1,qr=qr+excluded.qr",
  )
    .bind(Number(c.req.query("via") === "qr"), id)
    .run();
  return c.body(null, 204);
});
app.all("/api/*", (c) => c.notFound());
app.get("*", async (c) => {
  const asset = await c.env.ASSETS.fetch(c.req.raw);
  return new Response(asset.body, asset);
});
export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: { PUBLIC: D1Database }) {
    await env.PUBLIC.prepare(
      "DELETE FROM daily_views WHERE day<date('now','-29 days')",
    ).run();
  },
};
