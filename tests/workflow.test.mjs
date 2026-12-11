import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import admin from "../apps/admin-api/src/index.ts";
import portal from "../apps/public-api/src/index.ts";
const require = createRequire(
  new URL("../apps/admin-api/package.json", import.meta.url),
);
const { generateKeyPair, exportJWK, SignJWT } = require("jose");
function binding(schema) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(schema, "utf8"));
  return {
    db,
    prepare(sql) {
      const statement = db.prepare(sql);
      function query(args) {
        return {
          bind: (...values) => query(values),
          first: () => statement.get(...args),
          all: () => ({ results: statement.all(...args) }),
          run: () => ({ meta: statement.run(...args) }),
        };
      }
      return query([]);
    },
  };
}
test("Access, assignment, approval and publication operate together", async (t) => {
  const env = {
    PRIVATE: binding("database/private/migrations/0001_editorial.sql"),
    PUBLIC: binding("database/public/migrations/0001_catalogue.sql"),
    ACCESS_ISSUER: "https://nexus-test.cloudflareaccess.com",
    ACCESS_AUDIENCE: "integration",
    ADMIN_ORIGIN: "https://admin.example",
  };
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  env.PRIVATE.db.exec(
    readFileSync("database/private/migrations/0002_review_notes.sql", "utf8"),
  );
  env.PUBLIC.db.exec(
    readFileSync("database/public/migrations/0002_exhibition.sql", "utf8"),
  );
  const key = { ...(await exportJWK(publicKey)), alg: "RS256", kid: "test" };
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), env.ACCESS_ISSUER + "/cdn-cgi/access/certs");
    return Response.json({ keys: [key] });
  });
  const identities = {};
  for (const [email, role] of [
    ["student", "STUDENT_EDITOR"],
    ["faculty", "FACULTY_ADMIN"],
    ["outsider", "REVIEWER"],
    ["head@example.org", "SUPER_ADMIN"],
  ]) {
    env.PRIVATE.db
      .prepare("INSERT INTO admins(email,role) VALUES(?,?)")
      .run(email, role);
    identities[email] = await new SignJWT({ email })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(env.ACCESS_ISSUER)
      .setAudience(env.ACCESS_AUDIENCE)
      .setSubject(email)
      .setExpirationTime("5m")
      .sign(privateKey);
  }
  function call(path, user, data, origin = env.ADMIN_ORIGIN) {
    const headers = { "Content-Type": "application/json", Origin: origin };
    if (user) headers["Cf-Access-Jwt-Assertion"] = identities[user];
    return admin.fetch(
      new Request(env.ADMIN_ORIGIN + "/api/projects" + path, {
        method: data ? "POST" : "GET",
        headers,
        body: data && JSON.stringify(data),
      }),
      env,
    );
  }
  assert.equal((await call("")).status, 401);
  const project = {
    title: "Sensor",
    category: "IoT",
    summary: "Local fixture",
    year: 2026,
    status: "Completed",
    technology: "Telemetry",
  };
  assert.equal(
    (await call("", "student", project, "https://other.example")).status,
    403,
  );
  const created = await call("", "student", project);
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const detail = () =>
    portal.fetch(new Request("https://public.example/api/innovations/" + id), {
      PUBLIC: env.PUBLIC,
    });
  assert.equal((await detail()).status, 404);
  assert.equal(
    (await call("/" + id + "/submit", "student", { version: 1 })).status,
    200,
  );
  assert.equal(
    (await call("/" + id + "/approve", "student", { version: 2 })).status,
    403,
  );
  assert.equal(
    (await call("/" + id + "/approve", "outsider", { version: 2 })).status,
    404,
  );
  env.PRIVATE.db
    .prepare("INSERT INTO assignments VALUES(?,?)")
    .run(id, "faculty");
  assert.equal(
    (await call("/" + id + "/approve", "faculty", { version: 2 })).status,
    200,
  );
  assert.equal((await detail()).status, 404);
  assert.equal(
    (await call("/" + id + "/publish", "faculty", { version: 3 })).status,
    200,
  );
  assert.equal((await (await detail()).json()).title, "Sensor");
  assert.equal(
    (
      await call("/" + id + "/edit", "student", {
        version: 4,
        data: { ...project, title: "Unreleased" },
      })
    ).status,
    200,
  );
  assert.equal((await (await detail()).json()).title, "Sensor");
  function bucket() {
    const objects = new Map();
    return {
      put: (key, bytes) => objects.set(key, bytes),
      get: (key) => (objects.has(key) ? { body: objects.get(key) } : null),
    };
  }
  env.PRIVATE_MEDIA = bucket();
  env.PUBLIC_MEDIA = bucket();
  const upload = { version: 5, alt: "Sensor image", content: "aGVsbG8=" };
  assert.equal(
    (await call("/" + id + "/image", "student", upload)).status,
    400,
  );
  upload.content = "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
  const bytes = Buffer.from(upload.content, "base64");
  bytes.writeUInt32LE(bytes.length - 8, 4);
  upload.content = bytes.toString("base64");
  assert.equal(
    (await call("/" + id + "/image", "student", upload)).status,
    200,
  );
  const imageKey = JSON.parse(
    env.PRIVATE.db.prepare("SELECT data FROM projects WHERE id=?").get(id).data,
  ).image;
  const image = () =>
    portal.fetch(
      new Request("https://public.example/api/images/" + imageKey),
      env,
    );
  assert.equal((await image()).status, 404);
  for (const [action, user, version] of [
    ["submit", "student", 6],
    ["approve", "faculty", 7],
    ["publish", "faculty", 8],
  ])
    assert.equal(
      (await call("/" + id + "/" + action, user, { version })).status,
      200,
    );
  assert.equal((await image()).status, 200);
  function manage(path, user, data) {
    return admin.fetch(
      new Request(env.ADMIN_ORIGIN + "/api/" + path, {
        method: data ? "POST" : "GET",
        headers: {
          Origin: env.ADMIN_ORIGIN,
          "Content-Type": "application/json",
          "Cf-Access-Jwt-Assertion": identities[user],
        },
        body: data && JSON.stringify(data),
      }),
      env,
    );
  }
  const head = "head@example.org",
    visibility = "exhibits/" + id + "/";
  assert.equal(
    (await manage(visibility + "archive", "student", {})).status,
    403,
  );
  assert.equal((await manage(visibility + "archive", head, {})).status, 200);
  assert.equal((await (await detail()).json()).archived, true);
  assert.equal((await image()).status, 404);
  assert.equal((await manage(visibility + "restore", head, {})).status, 200);
  assert.equal((await image()).status, 200);
  assert.equal(
    (
      await manage("admins", head, {
        email: head,
        role: "REVIEWER",
        enabled: false,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await manage("admins", head, {
        email: "new@example.org",
        role: "REVIEWER",
        enabled: true,
      })
    ).status,
    200,
  );
  const view = () =>
    portal.fetch(
      new Request("https://public.example/api/views/" + id + "?via=qr", {
        method: "POST",
        headers: { Origin: "https://public.example" },
      }),
      env,
    );
  env.VIEW_LIMIT = { limit: () => ({ success: true }) };
  assert.equal((await view()).status, 204);
  env.VIEW_LIMIT = { limit: () => ({ success: false }) };
  assert.equal((await view()).status, 429);
  const metrics = await (await manage("analytics", head)).json();
  await t.test(
    "permanent wall slots support controlled reassignment, clearing and expansion",
    async () => {
      env.PUBLIC.db.exec(
        readFileSync("database/public/migrations/0003_wall_slots.sql", "utf8"),
      );
      const scan = (slot) =>
        portal.fetch(new Request("https://public.example/q/" + slot), env);
      const assign = (projectId, version) =>
        manage("wall/1", head, { projectId, version });
      assert.equal((await manage("wall", "student")).status, 403);
      assert.equal(
        (await manage("wall/1", "faculty", { projectId: id, version: 1 }))
          .status,
        403,
      );
      const { slots } = await (await manage("wall", head)).json();
      assert.deepEqual(
        slots.map((s) => s.number),
        Array.from({ length: 20 }, (_, i) => i + 1),
      );
      assert.match(await (await scan("01")).text(), /No project/);
      assert.equal((await assign("unpublished", 1)).status, 409);
      assert.equal((await assign(id, 1)).status, 200);
      const redirect = await scan("01");
      assert.equal(redirect.status, 302);
      assert.match(redirect.headers.get("Cache-Control"), /no-store/);
      assert.equal(redirect.headers.get("Location"), "/p/" + id + "?via=qr");
      await manage(visibility + "archive", head, {});
      assert.match(await (await scan("01")).text(), /No project/);
      await manage(visibility + "restore", head, {});
      env.PUBLIC.db
        .prepare("INSERT INTO exhibits(id,version,data) VALUES(?,?,?)")
        .run("IN-SECOND", 1, JSON.stringify(project));
      assert.equal((await assign("IN-SECOND", 2)).status, 200);
      assert.equal(
        (await scan("01")).headers.get("Location"),
        "/p/IN-SECOND?via=qr",
      );
      assert.equal((await assign(null, 2)).status, 409);
      assert.equal((await assign(null, 3)).status, 200);
      assert.match(await (await scan("01")).text(), /No project/);
      assert.equal((await scan("21")).status, 404);
      const addition = { requestId: crypto.randomUUID() };
      for (let retry = 0; retry < 2; retry++)
        assert.equal(
          (await (await manage("wall", head, addition)).json()).number,
          21,
        );
      assert.equal((await scan("21")).status, 200);
      assert.throws(() =>
        env.PUBLIC.db.exec("DELETE FROM wall_slots WHERE number=21"),
      );
    },
  );
  assert.equal(metrics[0].qr, 1);
  assert.equal(metrics[0].views, 1);
  const act = (action, user, version, extra = {}) =>
    call("/" + id + "/" + action, user, { version, ...extra });
  const draft = {
    ...project,
    documentation: [
      {
        heading: "Signal path",
        body: "Samples pass through a median filter.\nWindow: five readings.",
      },
    ],
    timeline: [
      {
        date: "2026-08-08",
        title: "Field trial",
        description: "Tested outdoors.",
      },
      {
        date: "2026-01-05",
        title: "Prototype",
        description: "Bench assembly.",
      },
    ],
  };
  await t.test(
    "technical documentation is validated and staged in a new revision",
    async () => {
      assert.equal(
        (
          await act("edit", "student", 9, {
            data: {
              ...draft,
              documentation: [{ heading: "", body: "Empty heading" }],
            },
          })
        ).status,
        400,
      );
      assert.equal(
        (await act("edit", "student", 9, { data: draft })).status,
        200,
      );
      assert.equal((await (await detail()).json()).documentation, undefined);
    },
  );
  await t.test(
    "milestone dates are validated and returned chronologically",
    async () => {
      assert.equal(
        (
          await act("edit", "student", 10, {
            data: {
              ...draft,
              timeline: [
                { date: "2026-02-30", title: "Invalid", description: "" },
              ],
            },
          })
        ).status,
        400,
      );
      const { projects } = await (await call("", "student")).json();
      assert.deepEqual(
        projects[0].data.timeline.map((m) => m.title),
        ["Prototype", "Field trial"],
      );
    },
  );
  let secondKey;
  await t.test(
    "a second private gallery image remains scoped before approval",
    async () => {
      assert.equal(
        (
          await act("add-image", "student", 10, {
            content: upload.content,
            alt: "Field trial",
          })
        ).status,
        200,
      );
      const { projects } = await (await call("", "student")).json();
      assert.equal(projects[0].data.image, imageKey);
      secondKey = projects[0].data.gallery[0].key;
      assert.equal(
        (await manage("images/" + secondKey, "faculty")).status,
        200,
      );
      assert.equal(
        (await manage("images/" + secondKey, "outsider")).status,
        404,
      );
      assert.equal(
        (
          await portal.fetch(
            new Request("https://public.example/api/images/" + secondKey),
            env,
          )
        ).status,
        404,
      );
    },
  );
  await t.test(
    "review comments and change requests stay with the reviewed revision",
    async () => {
      assert.equal((await act("submit", "student", 11)).status, 200);
      assert.equal(
        (await act("feedback", "outsider", 12, { message: "Unassigned" }))
          .status,
        404,
      );
      assert.equal(
        (await act("feedback", "student", 12, { message: "Disallowed" }))
          .status,
        403,
      );
      assert.equal(
        (await act("feedback", "faculty", 12, { message: "Check units" }))
          .status,
        200,
      );
      assert.equal(
        (await act("return", "faculty", 12, { message: "Stale" })).status,
        409,
      );
      assert.equal(
        (await act("return", "faculty", 13, { message: "Clarify calibration" }))
          .status,
        200,
      );
      const { projects } = await (await call("", "student")).json();
      assert.deepEqual(
        projects[0].notes.map((n) => [n.version, n.message]),
        [
          [12, "Check units"],
          [13, "Clarify calibration"],
        ],
      );
      assert.equal((await act("submit", "student", 14)).status, 200);
      assert.equal(
        (
          await act("approve", "faculty", 15, {
            message: "Calibration verified",
          })
        ).status,
        200,
      );
      assert.equal((await act("publish", "faculty", 16)).status, 200);
      const published = await (await detail()).json();
      assert.deepEqual(published.documentation, draft.documentation);
      assert.equal(published.timeline[0].title, "Prototype");
      assert.equal(published.gallery[0].key, secondKey);
      assert.ok(!JSON.stringify(published).includes("Calibration verified"));
    },
  );
  await t.test(
    "gallery removal takes effect on publication and promotes the next cover",
    async () => {
      assert.equal(
        (await act("edit", "student", 17, { data: draft })).status,
        200,
      );
      assert.equal(
        (await act("remove-image", "student", 18, { key: imageKey })).status,
        200,
      );
      assert.equal((await image()).status, 200);
      assert.equal((await act("submit", "student", 19)).status, 200);
      assert.equal((await act("approve", "faculty", 20)).status, 200);
      assert.equal((await act("publish", "faculty", 21)).status, 200);
      assert.equal((await image()).status, 404);
      assert.equal((await (await detail()).json()).image, secondKey);
    },
  );
});
