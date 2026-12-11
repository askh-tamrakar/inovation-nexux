import { Hono } from "hono";
type WallEnv = {
  Bindings: { PUBLIC: D1Database; PUBLIC_ORIGIN: string };
  Variables: { user: { email: string; role: string } };
};
export const wall = new Hono<WallEnv>();
wall.use("*", async (c, next) => {
  if (c.get("user").role !== "SUPER_ADMIN")
    return c.json({ error: "Super administrator access required" }, 403);
  await next();
});
wall.get("/", async (c) => {
  const [slots, projects] = await Promise.all([
    c.env.PUBLIC.prepare(
      "SELECT s.number,s.version,s.project_id,e.archived FROM wall_slots s LEFT JOIN exhibits e ON e.id=s.project_id ORDER BY s.number",
    ).all(),
    c.env.PUBLIC.prepare(
      "SELECT id,json_extract(data,'$.title') title FROM exhibits WHERE archived=0 ORDER BY title,id",
    ).all(),
  ]);
  return c.json({
    slots: slots.results,
    projects: projects.results,
    origin: c.env.PUBLIC_ORIGIN,
  });
});
wall.post("/", async (c) => {
  const body = await c.req.json<{ requestId?: string }>().catch(() => null);
  if (
    typeof body?.requestId !== "string" ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.requestId)
  )
    return c.json({ error: "Invalid creation request" }, 400);
  // The same request can be retried after a lost response.
  await c.env.PUBLIC.prepare(
    "INSERT INTO wall_slots(creation_key) SELECT ? WHERE NOT EXISTS(SELECT 1 FROM wall_slots WHERE creation_key=?)",
  )
    .bind(body.requestId, body.requestId)
    .run();
  const slot = await c.env.PUBLIC.prepare(
    "SELECT number FROM wall_slots WHERE creation_key=?",
  )
    .bind(body.requestId)
    .first();
  return c.json(slot);
});
wall.post("/:number", async (c) => {
  const number = Number(c.req.param("number"));
  const body = await c.req
    .json<{ version?: number; projectId?: string | null }>()
    .catch(() => null);
  if (
    !Number.isSafeInteger(number) ||
    number < 1 ||
    !body ||
    !Number.isSafeInteger(body.version) ||
    (body.projectId !== null && typeof body.projectId !== "string")
  )
    return c.json({ error: "Invalid assignment" }, 400);
  const changed = await c.env.PUBLIC.prepare(
    "UPDATE wall_slots SET project_id=?,version=version+1 WHERE number=? AND version=? AND (? IS NULL OR EXISTS(SELECT 1 FROM exhibits WHERE id=? AND archived=0))",
  )
    .bind(body.projectId, number, body.version, body.projectId, body.projectId)
    .run();
  return changed.meta.changes
    ? c.json({ number })
    : c.json(
        {
          error:
            "The slot or project changed. Refresh the wall slots and try again.",
        },
        409,
      );
});
