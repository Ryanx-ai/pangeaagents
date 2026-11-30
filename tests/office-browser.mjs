import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://127.0.0.1:3100/pangea-agents";
const b = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : {}),
});
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const dock = () => p.getByRole("navigation", { name: "Office tools" });
try {
  await p.goto(base);
  await expect(
    p.getByRole("heading", { name: "Gamify your workflow." }),
  ).toBeVisible();
  await p.screenshot({
    path: "test-results/public-bold-final.png",
    fullPage: true,
  });
  await p.goto(base + "/access");
  await p
    .getByLabel("Test ID", { exact: true })
    .fill(process.env.DEMO_ACCESS_ID);
  await p.getByRole("button", { name: "Continue", exact: true }).click();
  await p
    .getByLabel("Test code", { exact: true })
    .fill(process.env.DEMO_ACCESS_CODE);
  await p
    .getByRole("button", { name: "Enter your office", exact: true })
    .click();
  await p.waitForURL("**/workspace");
  await p.getByRole("button", { name: "Skip tour", exact: true }).click();
  await p.getByRole("button", { name: "Dress Ryan", exact: true }).click();
  await p
    .getByRole("dialog", { name: "Ryan profile" })
    .getByRole("button", { name: "Creative", exact: true })
    .click();
  await p.getByRole("button", { name: "Close dialog", exact: true }).click();
  await p.reload();
  assert.equal(
    await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("pangea-office-preferences"))
          .managerOutfit,
    ),
    "creative",
  );
  await dock().getByRole("button", { name: "Settings", exact: true }).click();
  await p
    .getByRole("group", { name: "Office lighting", exact: true })
    .getByRole("button", { name: "Day", exact: true })
    .click();
  await p
    .getByRole("dialog", { name: "settings panel" })
    .getByRole("button", { name: "Pause", exact: true })
    .click();
  await p.reload();
  await expect(p.locator(".hq-background")).toHaveAttribute(
    "src",
    "/pangea-agents/office/pangea-office-day.webp",
  );
  await expect(p.locator(".hq-shell")).toHaveClass(/is-paused/);
  await dock().getByRole("button", { name: "Workflows", exact: true }).click();
  await p.getByRole("button", { name: "Daily plan", exact: true }).click();
  await p.getByRole("button", { name: "Run sample task", exact: true }).click();
  await dock().getByRole("button", { name: "Activity", exact: true }).click();
  await expect(p.locator(".task-record")).toHaveCount(0);
  await expect(p.locator(".task-record")).toHaveCount(1, { timeout: 8000 });
  await expect(
    p.locator(".task-record").getByText("Ryan", { exact: true }),
  ).toBeVisible();
  await expect(
    p.locator(".task-record").getByText("Ready for review", { exact: true }),
  ).toBeVisible();
  await p.getByLabel("Search activity").fill("unmatched");
  await expect(p.locator(".task-record")).toHaveCount(0);
  await p.getByLabel("Search activity").fill("Ryan");
  await expect(p.locator(".task-record")).toHaveCount(1);
  await dock().getByRole("button", { name: "Reviews", exact: true }).click();
  await p.getByRole("button", { name: "Mark done", exact: true }).click();
  await p.getByRole("button", { name: "To review", exact: true }).click();
  await expect(p.locator(".task-record")).toHaveCount(0);
  await p.getByRole("button", { name: "Done", exact: true }).click();
  await expect(p.locator(".task-record")).toHaveCount(1);
  await expect(p.locator(".task-record")).toHaveClass(/acknowledged/);
  await dock().getByRole("button", { name: "Blackboard", exact: true }).click();
  await p.getByLabel("Note title", { exact: true }).fill("First public launch");
  await p
    .getByLabel("Details", { exact: true })
    .fill("Keep the office playful.");
  await p.getByLabel("Date", { exact: true }).fill("2026-11-30");
  await p.getByRole("button", { name: "Add note", exact: true }).click();
  await expect(
    p.getByText("First public launch", { exact: true }),
  ).toBeVisible();
  await p.reload();
  await dock().getByRole("button", { name: "Blackboard", exact: true }).click();
  await expect(
    p.getByText("First public launch", { exact: true }),
  ).toBeVisible();
  await p.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(p.getByRole("button", { name: /2026-11-30/ })).toBeVisible();
  await p.getByRole("button", { name: "Close panel", exact: true }).click();
  await p.getByRole("button", { name: "Open Ryan chat", exact: true }).click();
  await p.screenshot({ path: "test-results/hq-final-desktop.png" });
  await p.getByRole("button", { name: "Close chat", exact: true }).click();
  await p.screenshot({ path: "test-results/hq-final-room.png" });
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p
      .getByRole("button", { name: "Open Ryan chat", exact: true })
      .click();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: `test-results/hq-final-${width}.png` });
    await dock()
      .getByRole("button", { name: "Workflows", exact: true })
      .click();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.getByRole("button", { name: "Close panel", exact: true }).click();
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: bold landing, full HQ shell, wardrobe persistence, lighting/pause, workflow run, actionable-only Activity/search, exact review filters, Blackboard/calendar persistence, desktop/390/320 layout.",
  );
} finally {
  await b.close();
}
