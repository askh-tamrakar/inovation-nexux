import { test, expect } from "@playwright/test";
const admin = "http://127.0.0.1:4274";
const data = {
  title: "Sensor assembly",
  summary: "A bench prototype",
  category: "Sensors",
  technology: "Telemetry",
  year: 2026,
  status: "Completed",
  documentation: [
    { heading: "Wiring", body: "Connect the sensor to the controller." },
  ],
  timeline: [
    {
      date: "2026-05-02",
      title: "Bench trial",
      description: "Power cycle verified.",
    },
  ],
  image: "IN-TEST/a.webp",
  imageAlt: "Sensor housing",
  gallery: [{ key: "IN-TEST/b.webp", alt: "Board assembly" }],
};
const webp = Buffer.from(
  "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",
  "base64",
);
test("visitors can read technical sections, dated milestones and both gallery images", async ({
  page,
}) => {
  await page.route("**/api/images/**", (route) =>
    route.fulfill({ body: webp, contentType: "image/webp" }),
  );
  await page.route("**/api/views/**", (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route("**/api/innovations/IN-TEST", (route) =>
    route.fulfill({ json: { id: "IN-TEST", ...data } }),
  );
  await page.goto("/p/IN-TEST");
  await expect(page.getByRole("heading", { name: "Wiring" })).toBeVisible();
  await expect(page.getByText("Bench trial")).toBeVisible();
  await expect(page.locator("time")).toHaveAttribute("datetime", "2026-05-02");
  await expect(page.getByRole("img", { name: "Sensor housing" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Board assembly" })).toBeVisible();
});
for (const action of ["edit", "add-image", "return"]) {
  test("editorial controls submit " + action, async ({ page }) => {
    const path = "/api/projects/IN-TEST/" + action;
    await page.route("**/api/projects", (route) =>
      route.fulfill({
        json: {
          user: { role: action === "return" ? "REVIEWER" : "STUDENT_EDITOR" },
          projects: [
            {
              id: "IN-TEST",
              stage: action === "return" ? "Review" : "Draft",
              version: 4,
              data,
              notes: [],
            },
          ],
        },
      }),
    );
    await page.route("**" + path, (route) =>
      route.fulfill({ json: { ok: true } }),
    );
    await page.goto(admin);
    const submission = page.waitForRequest(
      (r) => new URL(r.url()).pathname === path,
    );
    if (action === "edit") {
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await page
        .getByLabel("Technical details")
        .fill("Revised wiring instructions.");
      await page.getByRole("button", { name: "Add milestone" }).click();
      const milestone = page.getByRole("group", {
        name: "Milestone 2",
        exact: true,
      });
      await milestone.getByLabel("Milestone date").fill("2026-06-01");
      await milestone.getByLabel("Milestone title").fill("Field trial");
      await page.getByRole("button", { name: "Save draft" }).click();
    } else if (action === "add-image") {
      await page
        .getByLabel("Project image (WebP)")
        .setInputFiles({
          name: "fixture.webp",
          mimeType: "image/webp",
          buffer: webp,
        });
      await page.getByLabel("Image description").fill("New enclosure");
      await page.getByRole("button", { name: "Add to gallery" }).click();
    } else {
      await page
        .getByLabel("Review feedback")
        .fill("Include calibration values.");
      await page.getByRole("button", { name: "Request changes" }).click();
    }
    const payload = (await submission).postDataJSON();
    expect(payload.version).toBe(4);
    if (action === "edit") {
      expect(payload.data.documentation[0].body).toBe(
        "Revised wiring instructions.",
      );
      expect(
        payload.data.timeline.map((m: { title: string }) => m.title),
      ).toEqual(["Bench trial", "Field trial"]);
    } else if (action === "add-image")
      expect(payload.alt).toBe("New enclosure");
    else expect(payload.message).toBe("Include calibration values.");
  });
}
