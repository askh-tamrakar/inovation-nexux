import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";
import jsQR from "jsqr";
test("super administrator manages a wall slot and downloads its scannable permanent SVG", async ({
  page,
}) => {
  const slots = Array.from({ length: 20 }, (_, i) => ({
    number: i + 1,
    version: 1,
    project_id: null as string | null,
    archived: 0,
  }));
  const projects = [
    { id: "IN-A", title: "Sensor" },
    { id: "IN-B", title: "Robot" },
  ];
  await page.route("**/api/projects", (r) =>
    r.fulfill({ json: { user: { role: "SUPER_ADMIN" }, projects: [] } }),
  );
  await page.route(/\/api\/(admins|analytics)$/, (r) =>
    r.fulfill({ json: [] }),
  );
  await page.route("**/api/wall", (r) => {
    if (r.request().method() === "POST") {
      slots.push({ number: 21, version: 1, project_id: null, archived: 0 });
      return r.fulfill({ json: { number: 21 } });
    }
    return r.fulfill({
      json: { origin: "https://wall.example", slots, projects },
    });
  });
  await page.route("**/api/wall/1", (r) => {
    const body = r.request().postDataJSON();
    expect(body.version).toBe(slots[0].version);
    slots[0].project_id = body.projectId;
    slots[0].version++;
    return r.fulfill({ json: { number: 1 } });
  });
  await page.goto("http://127.0.0.1:4274");
  await page.getByText("Wall QR management").click();
  const form = page
    .locator("form")
    .filter({
      has: page.getByRole("heading", { name: "Wall slot 01", exact: true }),
    });
  for (const id of ["IN-A", "IN-B", ""]) {
    await form.getByRole("combobox").selectOption(id);
    const saved = page.waitForResponse("**/api/wall/1");
    await form.getByText("Save assignment").click();
    await saved;
    await expect(form.getByRole("combobox")).toHaveValue(id);
  }
  const download = page.waitForEvent("download");
  await form.getByText("Download SVG").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("innovation-wall-01.svg");
  const svg = await readFile((await file.path())!, "utf8");
  const pixels = await page.evaluate(async (text) => {
    const image = new Image();
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    canvas.getContext("2d")!.drawImage(image, 0, 0, 512, 512);
    return canvas.toDataURL("image/png").split(",")[1];
  }, svg);
  const png = PNG.sync.read(Buffer.from(pixels, "base64"));
  expect(
    jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data,
  ).toBe("https://wall.example/q/01");
  await page.getByText("Add wall slot").click();
  await expect(
    page.getByRole("heading", { name: "Wall slot 21" }),
  ).toBeVisible();
});
