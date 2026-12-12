import { expect, test } from "@playwright/test";

test("lands on the ticket list with sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  await expect(page.locator("table.tickets tbody tr")).toHaveCount(50);
  await expect(page.getByText(/1[45]\d tickets/)).toBeVisible();
});

test("searches, filters and sorts", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByLabel("Search tickets").fill("Northlight");
  await expect(page.locator("table.tickets tbody tr").first()).toContainText("Northlight Dental");
  for (const row of await page.locator("table.tickets tbody tr").all()) {
    await expect(row).toContainText("Northlight Dental");
  }
  await page.getByRole("button", { name: "Clear filters" }).click();

  const rows = page.locator("table.tickets tbody tr");
  await page.getByLabel("Priority").selectOption("Urgent");
  await expect(page.getByText("match your filters")).toBeVisible();
  await expect(rows.first()).toContainText("Urgent");
  await expect(rows.filter({ hasNotText: "Urgent" })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear filters" }).click();

  await page.getByLabel("Assignee").selectOption("none");
  await expect(rows.first()).toContainText("Unassigned");
  await expect(rows.filter({ hasNotText: "Unassigned" })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear filters" }).click();

  await page.getByRole("button", { name: /^No\./ }).click();
  await expect(page.getByRole("columnheader", { name: /No\./ })).toHaveAttribute("aria-sort", "descending");
  await page.getByRole("button", { name: /^No\./ }).click();
  await expect(page.locator("table.tickets tbody tr").first()).toContainText("#1001");
});

test("adds a ticket that is still there after a refresh", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: "Add ticket" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Organization", { exact: true }).selectOption({ label: "Bluebird Bakery" });
  await dialog.getByLabel("Subject", { exact: true }).fill("Oven display shows an error code");
  await dialog.getByLabel("Priority").selectOption("High");
  await dialog.getByLabel("Assignee").selectOption({ label: "Tom Fischer" });
  await dialog.getByRole("button", { name: "Add ticket" }).click();
  await expect(page.getByRole("status")).toContainText("added");

  await page.reload();
  await page.getByLabel("Search tickets").fill("Oven display");
  const row = page.locator("table.tickets tbody tr");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Bluebird Bakery");
  await expect(row).toContainText("Ines Moreau");
  await expect(row).toContainText("Tom Fischer");
  await expect(row).toContainText("New");
});

test("asks for a subject when adding a ticket", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: "Add ticket" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add ticket" }).click();
  await expect(page.getByRole("alert")).toContainText("subject");
});

test("shows time left and filters to breached tickets", async ({ page }) => {
  await page.goto("/tickets");
  const rows = page.locator("table.tickets tbody tr");
  await expect(rows.first().locator(".sla")).toContainText("Reply");
  await page.getByLabel("Breached only").check();
  await expect(page.getByText("match your filters")).toBeVisible();
  await expect(rows.first()).toContainText("Breached");
  await expect(rows.filter({ hasNotText: "Breached" })).toHaveCount(0);
});
