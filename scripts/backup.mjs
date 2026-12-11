import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm, mkdir, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";

// Encrypt the complete staging directory before moving it to independent storage.
async function run(program, args, options = {}) {
  await new Promise((ok, fail) => {
    const child = spawn(program, args, { stdio: "inherit", ...options });
    child.once("error", fail);
    child.once("exit", (code) =>
      code === 0 ? ok() : fail(Error(program + " failed: " + code)),
    );
  });
}
const [action, path, exportDirectory] = process.argv.slice(2);
if (!path || !["backup", "seal", "restore"].includes(action))
  throw Error("Use backup|restore ARCHIVE or seal ARCHIVE EXPORT_DIRECTORY");
const stage = await mkdtemp(join(tmpdir(), "nexus-recovery-"));
try {
  if (action === "backup") {
    if (
      !process.env.AGE_RECIPIENT ||
      !process.env.NEXUS_ENV ||
      !process.env.PRIVATE_CONFIG ||
      !process.env.PUBLIC_CONFIG
    )
      throw Error("Configure recipient, environment and Worker configurations");
    for (const binding of ["PUBLIC", "PRIVATE"]) {
      await run("node", [
        process.env.WRANGLER_CLI || "node_modules/wrangler/bin/wrangler.js",
        "d1",
        "export",
        binding,
        "--remote",
        "--config",
        process.env[binding + "_CONFIG"],
        "--env",
        process.env.NEXUS_ENV,
        "--output",
        join(stage, binding + ".sql"),
      ]);
    }
    for (const scope of ["PUBLIC", "PRIVATE"]) {
      const source = process.env[scope + "_R2_REMOTE"];
      if (!source || !source.includes(":"))
        throw Error("Configure " + scope + "_R2_REMOTE");
      await mkdir(join(stage, scope));
      await run("rclone", ["copy", source, join(stage, scope)]);
    }
  }
  if(action==="backup" || action==="seal"){
    if(!process.env.AGE_RECIPIENT)throw Error("Configure AGE_RECIPIENT");
    if(action==="seal" && !exportDirectory)throw Error("Supply the consistent export directory");
    const source=action==="seal"?resolve(exportDirectory):stage;
    for(const binding of ["PUBLIC","PRIVATE"]){
      if(!(await stat(join(source,binding+".sql"))).size || !(await stat(join(source,binding))).isDirectory())throw Error("Incomplete export");
    }
    await run("tar", [
      "-cf",
      join(stage, "export.tar"),
      "-C",
      source,
      "PUBLIC.sql",
      "PRIVATE.sql",
      "PUBLIC",
      "PRIVATE",
    ]);
    await run("age", [
      "-r",
      process.env.AGE_RECIPIENT,
      "-o",
      join(stage, "export.age"),
      join(stage, "export.tar"),
    ]);
    await pipeline(
      createReadStream(join(stage, "export.age")),
      createWriteStream(resolve(path), { flags: "wx", mode: 0o600 }),
    );
  } else {
    if (!process.env.AGE_IDENTITY || !process.env.RESTORE_DIRECTORY)
      throw Error("Configure AGE_IDENTITY and a new RESTORE_DIRECTORY");
    const target = resolve(process.env.RESTORE_DIRECTORY);
    await run("age", [
      "-d",
      "-i",
      process.env.AGE_IDENTITY,
      "-o",
      join(stage, "export.tar"),
      resolve(path),
    ]);
    await mkdir(target, { mode: 0o700 });
    await run("tar", [
      "-xf",
      join(stage, "export.tar"),
      "-C",
      target,
      "PUBLIC.sql",
      "PRIVATE.sql",
      "PUBLIC",
      "PRIVATE",
    ]);
  }
} finally {
  await rm(stage, { recursive: true, force: true });
}
