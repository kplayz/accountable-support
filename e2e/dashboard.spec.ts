import { expect, test } from "@playwright/test";

test("dashboard shows the charts", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  for (const name of ["Ticket volume by week", "Median response times", "SLA breaches"]) {
    const card = page.getByRole("region", { name });
    await expect(card).toBeVisible();
    await expect(card.locator("svg.recharts-surface").first()).toBeVisible();
  }
  await expect(page.getByText("All tickets")).toBeVisible();
});
