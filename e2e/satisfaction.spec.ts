import { expect, test } from "@playwright/test";

test("a customer rates a solved ticket and the rating shows in the ticket list", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByLabel("Status").selectOption("Solved");
  const link = page.getByRole("link", { name: "Satisfaction page" }).first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  const number = href!.split("/").pop()!;

  await page.goto(href!);
  await expect(page.getByRole("heading", { name: "How did we do?" })).toBeVisible();
  await page.getByLabel(/Good/).check({ force: true });
  await page.getByLabel(/Comment/).fill("Sorted quickly, thank you");
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your feedback" })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Sorted quickly, thank you")).toBeVisible();

  await page.goto("/tickets");
  await page.getByLabel("Search tickets").fill(`#${number}`);
  const row = page.locator("table.tickets tbody tr");
  await expect(row).toHaveCount(1);
  await expect(row.getByRole("img", { name: "4 out of 5" })).toBeVisible();
  await expect(row).toContainText("Sorted quickly, thank you");
});
