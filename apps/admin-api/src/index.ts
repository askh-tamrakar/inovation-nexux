import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { project, administrator, photos, galleryLimit } from "@nexus/contracts";
import { bodyLimit } from "hono/body-limit";
import { wall } from "./wall.ts";
type Identity = { email: string; role: string };
type Row = {
  id: string;
  owner: string;
  data: string;
  version: number;
  stage: string;
  notes: string;
};
type Bindings = {
  PUBLIC_ORIGIN: string;
  PRIVATE_MEDIA: R2Bucket;
  PUBLIC_MEDIA: R2Bucket;
  PRIVATE: D1Database;
  PUBLIC: D1Database;
  ASSETS: Fetcher;
  ACCESS_ISSUER: string;
  ACCESS_AUDIENCE: string;
  ADMIN_ORIGIN: string;
};
const app = new Hono<{ Bindings: Bindings; Variables: { user: Identity } }>();
app.use("*", secureHeaders());
app.use("/api/*", bodyLimit({ maxSize: 3_000_000 }));
app.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  const token = c.req.header("Cf-Access-Jwt-Assertion");
  if (
    !token ||
    !c.env.ACCESS_AUDIENCE ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(c.env.ACCESS_ISSUER)
  )
    return c.json({ error: "Access identity required" }, 401);
  let email: unknown;
  try {
    const keys = createRemoteJWKSet(
      new URL("/cdn-cgi/access/certs", c.env.ACCESS_ISSUER),
    );
    const { payload } = await jwtVerify(token, keys, {
      issuer: c.env.ACCESS_ISSUER,
      audience: c.env.ACCESS_AUDIENCE,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub", "email"],
    });
    email = payload.email;
  } catch {
    return c.json({ error: "Invalid access token" }, 401);
  }
  if (typeof email !== "string")
    return c.json({ error: "Identity required" }, 403);
  const user = await c.env.PRIVATE.prepare(
    "SELECT email,role FROM admins WHERE email=? AND enabled=1",
  )
    .bind(email)
    .first<Identity>();
  if (!user) return c.json({ error: "Account unavailable" }, 403);
  if (
    c.req.method !== "GET" &&
    (c.req.header("Origin") !== c.env.ADMIN_ORIGIN ||
      !c.env.ADMIN_ORIGIN ||
      c.req.header("Content-Type") !== "application/json")
  )
    return c.json({ error: "Invalid request origin or content type" }, 403);
  c.set("user", user);
  await next();
  c.header("Cache-Control", "private, no-store");
});
const scope =
  "(?='SUPER_ADMIN' OR owner=? OR EXISTS(SELECT 1 FROM assignments WHERE project_id=projects.id AND email=?))";
app.route("/api/wall", wall);
app.get("/api/admins", async (c) => {
  if (c.get("user").role !== "SUPER_ADMIN")
    return c.json({ error: "Forbidden" }, 403);
  return c.json(
    (
      await c.env.PRIVATE.prepare(
        "SELECT email,role,enabled FROM admins ORDER BY email",
      ).all()
    ).results,
  );
});
app.post("/api/admins", async (c) => {
  const actor = c.get("user");
  if (actor.role !== "SUPER_ADMIN") return c.json({ error: "Forbidden" }, 403);
  const parsed = administrator.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Invalid account" }, 400);
  const { email, role, enabled } = parsed.data;
  if (email === actor.email.toLowerCase())
    return c.json(
      { error: "Another super administrator must change your account" },
      409,
    );
  const result = await c.env.PRIVATE.prepare(
    "INSERT INTO admins(email,role,enabled) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM admins WHERE email=? AND enabled=1 AND role='SUPER_ADMIN') ON CONFLICT(email) DO UPDATE SET role=excluded.role,enabled=excluded.enabled",
  )
    .bind(email, role, Number(enabled), actor.email)
    .run();
  return result.meta.changes
    ? c.json({ email })
    : c.json({ error: "Permission changed" }, 403);
});
app.get("/api/analytics", async (c) => {
  if (c.get("user").role !== "SUPER_ADMIN")
    return c.json({ error: "Forbidden" }, 403);
  return c.json(
    (
      await c.env.PUBLIC.prepare(
        "SELECT day,project_id,views,qr FROM daily_views WHERE day>=date('now','-29 days') ORDER BY day DESC,views DESC",
      ).all()
    ).results,
  );
});
app.post("/api/exhibits/:id/:visibility", async (c) => {
  if (c.get("user").role !== "SUPER_ADMIN")
    return c.json({ error: "Forbidden" }, 403);
  const action = c.req.param("visibility");
  if (!["archive", "restore"].includes(action)) return c.notFound();
  const update = await c.env.PUBLIC.prepare(
    "UPDATE exhibits SET archived=? WHERE id=?",
  )
    .bind(Number(action === "archive"), c.req.param("id"))
    .run();
  return update.meta.changes
    ? c.json({ action })
    : c.json({ error: "Publish this project first" }, 404);
});
app.get("/api/projects", async (c) => {
  const u = c.get("user");
  const rows = await c.env.PRIVATE.prepare(
    "SELECT id,owner,data,stage,version,(SELECT json_group_array(json_object('version',version,'author',author,'decision',decision,'message',message) ORDER BY version) FROM review_notes WHERE project_id=projects.id) notes FROM projects WHERE " +
      scope +
      " ORDER BY rowid DESC",
  )
    .bind(u.role, u.email, u.email)
    .all<Row>();
  return c.json({
    user: u,
    projects: rows.results.map((r) => ({
      ...r,
      notes: JSON.parse(r.notes),
      data: JSON.parse(r.data),
    })),
  });
});
app.post("/api/projects", async (c) => {
  const u = c.get("user");
  if (u.role === "REVIEWER") return c.json({ error: "Forbidden" }, 403);
  const result = project.safeParse(await c.req.json().catch(() => null));
  if (!result.success) return c.json({ error: "Invalid project" }, 400);
  const id = "IN-" + crypto.randomUUID().toUpperCase();
  await c.env.PRIVATE.prepare(
    "INSERT INTO projects(id,owner,data,actor) VALUES(?,?,?,?)",
  )
    .bind(id, u.email, JSON.stringify(result.data), u.email)
    .run();
  return c.json({ id }, 201);
});
app.get("/api/images/:id/:file", async (c) => {
  const u = c.get("user"),
    id = c.req.param("id"),
    key = id + "/" + c.req.param("file");
  const row = await c.env.PRIVATE.prepare(
    "SELECT data FROM projects WHERE id=? AND " + scope,
  )
    .bind(id, u.role, u.email, u.email)
    .first<{ data: string }>();
  if (!row || !photos(JSON.parse(row.data)).some((photo) => photo.key === key))
    return c.notFound();
  const object = await c.env.PRIVATE_MEDIA.get(key);
  return object
    ? c.body(object.body, 200, { "Content-Type": "image/webp" })
    : c.notFound();
});
app.post("/api/projects/:id/:action", async (c) => {
  const u = c.get("user"),
    id = c.req.param("id"),
    action = c.req.param("action");
  const row = await c.env.PRIVATE.prepare(
    "SELECT * FROM projects WHERE id=? AND " + scope,
  )
    .bind(id, u.role, u.email, u.email)
    .first<Row>();
  if (!row) return c.notFound();
  const body = await c.req.json().catch(() => null);
  if (
    typeof body !== "object" ||
    !body ||
    !("version" in body) ||
    body.version !== row.version
  )
    return c.json({ error: "Refresh to load the latest revision" }, 409);
  const editor = u.role !== "REVIEWER",
    reviewer = u.role !== "STUDENT_EDITOR",
    publisher = ["SUPER_ADMIN", "FACULTY_ADMIN"].includes(u.role);
  let stage: string,
    data = row.data;
  let uploadedKey: string | undefined;
  const reviewing =
    reviewer &&
    row.stage === "Review" &&
    ["approve", "return", "feedback"].includes(action);
  const note =
    reviewing && "message" in body && typeof body.message === "string"
      ? body.message.trim()
      : "";
  if (reviewing && (note.length > 2000 || (action === "feedback" && !note)))
    return c.json({ error: "Enter feedback of up to 2000 characters" }, 400);
  if (
    action === "edit" &&
    editor &&
    ["Published", "Draft"].includes(row.stage)
  ) {
    const parsed = project.safeParse("data" in body ? body.data : null);
    if (!parsed.success) return c.json({ error: "Invalid project" }, 400);
    const { image, imageAlt, gallery } = JSON.parse(row.data);
    data = JSON.stringify({ ...parsed.data, image, imageAlt, gallery });
    stage = "Draft";
  } else if (
    ["image", "add-image"].includes(action) &&
    editor &&
    row.stage === "Draft"
  ) {
    const draft = JSON.parse(data),
      items = photos(draft);
    if (action === "add-image" && items.length >= galleryLimit)
      return c.json({ error: "Gallery is full" }, 400);
    if (
      !("content" in body) ||
      typeof body.content !== "string" ||
      body.content.length > 2_800_000 ||
      !("alt" in body) ||
      typeof body.alt !== "string" ||
      !body.alt.trim() ||
      body.alt.length > 300
    )
      return c.json({ error: "Provide a WebP image and description" }, 400);
    let bytes: Uint8Array;
    try {
      bytes = Uint8Array.from(atob(body.content), (v) => v.charCodeAt(0));
    } catch {
      return c.json({ error: "Invalid image encoding" }, 400);
    }
    const magic = new TextDecoder("ascii");
    if (
      bytes.length < 20 ||
      bytes.length > 2_097_152 ||
      magic.decode(bytes.slice(0, 4)) !== "RIFF" ||
      magic.decode(bytes.slice(8, 12)) !== "WEBP" ||
      !["VP8 ", "VP8L", "VP8X"].includes(magic.decode(bytes.slice(12, 16))) ||
      new DataView(bytes.buffer).getUint32(4, true) !== bytes.length - 8
    )
      return c.json({ error: "Expected a WebP file up to 2 MiB" }, 400);
    const image = id + "/" + crypto.randomUUID() + ".webp";
    await c.env.PRIVATE_MEDIA.put(image, bytes);
    uploadedKey = image;
    if (action === "add-image" && items.length)
      draft.gallery = [
        ...(draft.gallery ?? []),
        { key: image, alt: body.alt.trim() },
      ];
    else Object.assign(draft, { image, imageAlt: body.alt.trim() });
    data = JSON.stringify(draft);
    stage = "Draft";
  } else if (action === "remove-image" && editor && row.stage === "Draft") {
    const draft = JSON.parse(data);
    const items = photos(draft),
      key = "key" in body ? body.key : draft.image;
    if (!items.some((photo) => photo.key === key))
      return c.json({ error: "Image unavailable" }, 404);
    const [cover, ...gallery] = items.filter((photo) => photo.key !== key);
    Object.assign(draft, { image: cover?.key, imageAlt: cover?.alt, gallery });
    data = JSON.stringify(draft);
    stage = "Draft";
  } else if (action === "submit" && editor && row.stage === "Draft")
    stage = "Review";
  else if (action === "feedback" && reviewing) stage = "Review";
  else if (action === "approve" && reviewer && row.stage === "Review")
    stage = "Approved";
  else if (action === "return" && reviewer && row.stage === "Review")
    stage = "Draft";
  else if (action === "publish" && publisher && row.stage === "Approved") {
    for (const photo of photos(JSON.parse(data))) {
      const stored = await c.env.PRIVATE_MEDIA.get(photo.key);
      if (!stored) return c.json({ error: "Source image unavailable" }, 409);
      await c.env.PUBLIC_MEDIA.put(photo.key, stored.body);
    }
    await c.env.PUBLIC.prepare(
      "INSERT INTO exhibits(id,version,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,data=excluded.data,published_at=CURRENT_TIMESTAMP WHERE excluded.version>exhibits.version",
    )
      .bind(id, row.version, data)
      .run();
    stage = "Published";
  } else return c.json({ error: "Transition unavailable" }, 403);
  const update = await c.env.PRIVATE.prepare(
    "UPDATE projects SET stage=?,version=version+1,actor=?,data=?,review_note=? WHERE id=? AND version=?",
  )
    .bind(stage, u.email, data, note || null, id, row.version)
    .run();
  if (!update.meta.changes && uploadedKey)
    await c.env.PRIVATE_MEDIA.delete(uploadedKey);
  return update.meta.changes
    ? c.json({ stage })
    : c.json({ error: "Revision changed" }, 409);
});
app.all("/api/*", (c) => c.notFound());
app.get("*", async (c) => {
  const asset = await c.env.ASSETS.fetch(c.req.raw);
  return new Response(asset.body, asset);
});
export default app;
