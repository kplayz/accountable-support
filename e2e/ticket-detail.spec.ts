import { expect, test } from "@playwright/test";

test("opens a ticket, replies, adds a note and changes it", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByLabel("Search tickets").fill("Wi-Fi");
  await page.locator("table.tickets tbody tr td.subject a").first().click();
  await expect(page).toHaveURL(/\/tickets\/\d+$/);
  const url = page.url();

  const conversation = page.getByRole("list", { name: "Conversation" });
  await expect(conversation.locator("li").first()).toContainText("Customer");

  // Give it an assignee so replies can be written.
  await page.getByLabel("Assignee").selectOption({ label: "Tom Fischer" });
  await expect(conversation).toContainText("Assignee changed");

  await page.getByLabel("Message", { exact: true }).fill("We have reset the access point.");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(conversation).toContainText("We have reset the access point.");

  await page.getByRole("tab", { name: "Internal note" }).click();
  await page.getByLabel("Message", { exact: true }).fill("Firmware is two versions behind.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(conversation.locator("li.note")).toContainText("Firmware is two versions behind.");

  await page.getByLabel("Priority").selectOption("Urgent");
  await expect(conversation).toContainText(/Priority changed from \w+ to Urgent/);
  await page.getByLabel("Status").selectOption("Solved");
  await expect(conversation).toContainText(/Status changed from .* to Solved/);

  await page.goto(url);
  await expect(page.getByLabel("Status")).toHaveValue("Solved");
  await expect(page.getByLabel("Priority")).toHaveValue("Urgent");
  await expect(page.getByRole("list", { name: "Conversation" })).toContainText("We have reset the access point.");
});

test("shows a message for an unknown ticket", async ({ page }) => {
  await page.goto("/tickets/999999");
  await expect(page.getByRole("alert")).toContainText("not found");
});
