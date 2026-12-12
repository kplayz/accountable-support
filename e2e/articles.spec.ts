import { expect, test } from "@playwright/test";

test("finds articles by search and category", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Knowledge base" }).click();
  await expect(page.getByRole("heading", { name: "Knowledge base" })).toBeVisible();
  await expect(page.locator(".article-list li")).toHaveCount(15);

  await page.getByLabel("Search articles").fill("authenticator");
  await expect(page.locator(".article-list li")).toHaveCount(1);
  await expect(page.locator(".article-list li")).toContainText("Two-factor codes not arriving");
  await page.getByRole("button", { name: "Clear search" }).click();

  await page.getByLabel("Category").selectOption("Printing");
  await expect(page.locator(".article-list li")).toHaveCount(1);
});

test("writes, edits and keeps an article", async ({ page }) => {
  await page.goto("/articles");
  await page.getByRole("link", { name: "New article" }).click();
  await page.getByRole("button", { name: "Add article" }).click();
  await expect(page.getByRole("alert")).toContainText("title");

  await page.getByLabel("Title").fill("Restarting the till");
  await page.getByLabel("Category").fill("Retail");
  await page.getByLabel("Text").fill("Hold the power key for five seconds.");
  await page.getByRole("button", { name: "Add article" }).click();
  await expect(page.getByRole("heading", { name: "Restarting the till" })).toBeVisible();
  await expect(page.getByText("No tickets use this article yet.")).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Text").fill("Hold the power key for ten seconds.");
  await page.getByRole("button", { name: "Save article" }).click();
  await expect(page.getByRole("status")).toContainText("saved");

  await page.reload();
  await expect(page.getByText("Hold the power key for ten seconds.")).toBeVisible();
});

test("an article shows the tickets linked to it", async ({ page }) => {
  await page.goto("/articles");
  await page.getByLabel("Search articles").fill("Wi-Fi");
  await page.getByRole("link", { name: /Wi-Fi keeps dropping/ }).click();
  await expect(page.getByRole("heading", { name: "Linked tickets" })).toBeVisible();
  await expect(page.locator(".linked-tickets li").first()).toContainText("#");
});
