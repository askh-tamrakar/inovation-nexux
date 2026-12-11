import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { destination, qrOptions } from "../scripts/generate-qr.mjs";
function database(name, file) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("database/" + name + "/migrations/" + file, "utf8"));
  return db;
}
test("edits retain previous revisions and project identifiers", () => {
  const db = database("private", "0001_editorial.sql");
  db.exec(
    "INSERT INTO admins VALUES('example@invalid.test','STUDENT_EDITOR',1); INSERT INTO projects(id,owner,data,actor) VALUES('IN-1','example@invalid.test','{}','example@invalid.test'); UPDATE projects SET stage='Review',version=2",
  );
  assert.deepEqual(
    db
      .prepare("SELECT stage FROM history ORDER BY version")
      .all()
      .map((r) => r.stage),
    ["Draft", "Review"],
  );
  assert.throws(() => db.exec("UPDATE projects SET id='IN-2'"));
  assert.throws(() => db.exec("DELETE FROM projects"));
});
test("public migration and bindings isolate editorial records", () => {
  const db = database("public", "0001_catalogue.sql");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM exhibits").get().n, 0);
  assert.throws(() => db.prepare("SELECT * FROM admins"));
  const config = JSON.parse(readFileSync("apps/public-api/wrangler.jsonc"));
  assert.deepEqual(
    config.d1_databases.map((b) => b.binding),
    ["PUBLIC"],
  );
});
test("poster QR decodes to the configured permanent URL", async () => {
  const url = destination("https://exhibition.example", "IN-001");
  const image = PNG.sync.read(await QRCode.toBuffer(url, qrOptions()));
  assert.equal(
    jsQR(new Uint8ClampedArray(image.data), image.width, image.height).data,
    url,
  );
  assert.throws(() => destination("https://exhibition.example", "../other"));
});
