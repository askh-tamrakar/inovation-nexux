import QRCode from "qrcode";
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
export function destination(origin, id) {
  const url = new URL(origin);
  if (
    url.protocol !== "https:" ||
    url.origin !== origin ||
    !/^IN-[A-Z0-9-]{1,64}$/.test(id)
  )
    throw Error("Supply an HTTPS origin and a permanent innovation ID");
  return origin + "/p/" + id + "?via=qr";
}
export function qrOptions(level = "Q") {
  if (!["L", "M", "Q", "H"].includes(level))
    throw Error("Unsupported error correction");
  return {
    margin: 4,
    errorCorrectionLevel: level,
    color: { dark: "#000000", light: "#ffffff" },
  };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [origin, id, file, level] = process.argv.slice(2);
  await writeFile(
    file,
    await QRCode.toString(destination(origin, id), {
      ...qrOptions(level),
      type: "svg",
    }),
    { flag: "wx" },
  );
}
