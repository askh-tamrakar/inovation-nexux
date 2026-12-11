import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const exhibit = {
  id: "IN-TEST",
  title: "Sensor lab",
  summary: "Local browser fixture",
  category: "Sensors",
  technology: "Telemetry",
  status: "Completed",
  year: 2026,
  team: "Student team",
  achievement: "Prototype completed",
};
for (const path of [
  "/",
  "/teams",
  "/achievements",
  "/p/IN-TEST",
  "http://127.0.0.1:4274",
]) {
  test("accessible interface at " + path, async ({ page }) => {
    await page.route("**/api/**", (route) => {
      const url = new URL(route.request().url());
      const data =
        url.pathname === "/api/projects"
          ? {
              user: { role: "SUPER_ADMIN" },
              projects: [
                { id: exhibit.id, stage: "Draft", version: 1, data: exhibit },
              ],
            }
          : url.pathname === "/api/innovations"
            ? [exhibit]
            : url.pathname.endsWith("IN-TEST")
              ? exhibit
              : [];
      return route.fulfill({ json: data });
    });
    await page.goto(path);
    if (path.includes("4274"))
      await page.getByText("Department administration").click();
    else
      await expect(
        page
          .getByRole("heading", { name: "Sensor lab" })
          .or(page.getByRole("link", { name: /Sensor lab/ }))
          .first(),
      ).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => document.activeElement !== document.body),
    ).toBe(true);
  });
}
