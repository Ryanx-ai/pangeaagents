import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://127.0.0.1:3100/pangea-agents";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : {}),
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(base);
  await page.getByRole("heading", { name: "Gamify your workflow." }).waitFor();
  await page.screenshot({
    path: "test-results/landing-desktop.png",
    fullPage: true,
  });
  await page.goto(base + "/workspace");
  await page.waitForURL("**/access");
  await page.getByLabel("Test ID", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByText("Check your test ID and try again.", { exact: true })
    .waitFor();
  await page
    .getByLabel("Test ID", { exact: true })
    .fill(process.env.DEMO_ACCESS_ID);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Test code", { exact: true })
    .fill(process.env.DEMO_ACCESS_CODE);
  await page.getByRole("button", { name: "Enter your office" }).click();
  await page.waitForURL("**/workspace");
  await page.getByRole("button", { name: "Skip tour" }).click();
  await page.getByRole("button", { name: "Create agent", exact: true }).click();
  await page.getByLabel("Agent name", { exact: true }).fill("Jenn");
  await page
    .getByRole("button", { name: "Inbox assistant", exact: true })
    .click();
  await page.getByRole("button", { name: "Choose an outfit" }).click();
  await page.getByRole("button", { name: "Creative", exact: true }).click();
  await page
    .getByRole("button", { name: "Try a connection", exact: true })
    .click();
  await page.getByRole("button", { name: "Allow demo connection" }).click();
  await page.getByRole("heading", { name: "Jenn", exact: true }).waitFor();
  await page.getByRole("button", { name: "Run sample task" }).click();
  await page
    .getByRole("button", { name: "Select Ryan, your manager", exact: true })
    .click();
  assert(
    await page
      .getByRole("button", { name: "Another agent is working", exact: true })
      .isDisabled(),
  );
  await page
    .getByRole("button", { name: "Open Jenn chat", exact: true })
    .click();
  await page.getByText("Ready for review", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Select Jenn", exact: true }).click();
  await page.screenshot({
    path: "test-results/workspace-desktop.png",
    fullPage: true,
  });
  await page.reload();
  await page.getByText("25 / 100 XP", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Select Jenn", exact: true }).click();
  await page
    .getByText("Demo connected • click to disconnect", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Create agent", exact: true }).click();
  await page.getByLabel("Agent name", { exact: true }).fill("Planner");
  await page.getByRole("button", { name: "Planner", exact: true }).click();
  await page.getByRole("button", { name: "Choose an outfit" }).click();
  await page
    .getByRole("button", { name: "Try a connection", exact: true })
    .click();
  await page.getByRole("button", { name: "Not now", exact: true }).click();
  assert(
    await page
      .getByRole("button", { name: "Free team complete", exact: true })
      .isDisabled(),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/workspace-mobile.png",
    fullPage: true,
  });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "workspace overflow",
  );
  await page
    .getByRole("navigation", { name: "Office tools" })
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Reset demo", exact: true })
    .getByRole("button", { name: "Reset demo", exact: true })
    .click();
  assert(
    await page
      .getByRole("button", { name: "Create agent", exact: true })
      .isEnabled(),
  );
  await page.getByText("0 / 100 XP", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL(base);
  await page.screenshot({
    path: "test-results/landing-mobile.png",
    fullPage: true,
  });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "landing overflow",
  );
  await page.goto(base + "/workspace");
  await page.waitForURL("**/access");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: gate, wrong ID, tour, create/dress/connect, sample task, reload persistence, free limit, mobile overflow, reset, sign-out and protected route.",
  );
} finally {
  await browser.close();
}
