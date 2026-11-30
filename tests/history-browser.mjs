import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
const base = process.env.BASE_URL || "http://127.0.0.1:3100/pangea-agents";
const profile = await mkdtemp(path.join(tmpdir(), "pangea-history-"));
const opts = {
  headless: true,
  viewport: { width: 1440, height: 1100 },
  ...(process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : {}),
};
let context = await chromium.launchPersistentContext(profile, opts),
  page = context.pages()[0];
const key = "pangea-demo-v2";
const errors = [];
function watch(p) {
  p.on("pageerror", (e) => errors.push(e.message));
}
watch(page);
async function login(p) {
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
}
const read = () =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const record = (id) => page.locator(`[data-task-id="${id}"]`);
async function send(text) {
  await page.getByLabel(/Send Ryan a demo prompt/).fill(text);
  await page
    .getByRole("button", { name: "Send demo prompt", exact: true })
    .click();
  await expect
    .poll(async () =>
      ((await read())?.tasks || []).some((t) => t.prompt === text),
    )
    .toBe(true);
  return (await read()).tasks.find((t) => t.prompt === text).id;
}
async function ready(id) {
  await expect(
    record(id).getByText("Ready for review", { exact: true }),
  ).toBeVisible();
}
try {
  await page.goto(base);
  await page.evaluate(() => {
    localStorage.setItem("pangea-tour-seen", "1");
    localStorage.setItem(
      "pangea-demo-v1",
      JSON.stringify({
        agents: [],
        done: ["ryan"],
        xp: 25,
        activity: Array.from(
          { length: 12 },
          (_, i) => `Earlier sample output ${i + 1}`,
        ),
      }),
    );
  });
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Earlier demo activity" }),
  ).toBeVisible();
  assert.equal(await page.locator(".legacy-history li").count(), 12);
  assert.equal(
    await page.evaluate((k) => localStorage.getItem(k), key),
    null,
    "mount must not write empty or migrated state",
  );
  const first = await send("First unfinished task");
  await page.reload();
  await ready(first);
  assert.equal((await read()).xp, 50);
  await record(first)
    .getByRole("button", { name: "Collapse prompt", exact: true })
    .click();
  await expect(
    record(first).getByRole("button", { name: "Expand prompt", exact: true }),
  ).toBeVisible();
  const second = await send("Second unfinished task");
  await ready(second);
  await record(second)
    .getByRole("button", { name: "Hide prompt", exact: true })
    .click();
  await expect(
    record(second).getByRole("button", { name: "Show prompt", exact: true }),
  ).toBeVisible();
  await expect(record(second).locator(".task-output")).toContainText(
    "Sample plan",
  );
  await page
    .getByRole("button", { name: "Close history", exact: true })
    .click();
  await expect(page.locator(".task-record")).toHaveCount(0);
  await expect(
    page.getByText("2 unfinished", { exact: true }).first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Open history (2)", exact: true })
    .click();
  await record(first)
    .getByRole("button", { name: "Mark done", exact: true })
    .click();
  await expect(record(first)).toHaveClass(/acknowledged/);
  await expect(record(second)).toHaveClass(/unfinished/);
  // Close the whole browser profile, not just a React panel; reopen the same disk storage.
  await context.close();
  context = await chromium.launchPersistentContext(profile, opts);
  page = context.pages()[0];
  watch(page);
  await page.goto(base + "/workspace");
  if (page.url().endsWith("/access")) await login(page);
  await expect(record(first)).toHaveClass(/acknowledged/);
  await expect(
    record(first).getByRole("button", { name: "Expand prompt", exact: true }),
  ).toBeVisible();
  await expect(record(second)).toHaveClass(/unfinished/);
  await expect(
    record(second).getByRole("button", { name: "Show prompt", exact: true }),
  ).toBeVisible();
  // Concurrent changes in two tabs must merge into the latest stored state.
  const other = await context.newPage();
  watch(other);
  await other.goto(base + "/workspace");
  await expect(other.locator(`[data-task-id="${second}"]`)).toBeVisible();
  await Promise.all([
    record(first)
      .getByRole("button", { name: "Reopen task", exact: true })
      .click(),
    other
      .locator(`[data-task-id="${second}"]`)
      .getByRole("button", { name: "Show prompt", exact: true })
      .click(),
  ]);
  await expect
    .poll(async () => {
      const s = await read();
      return s.tasks[0].doneAt === null && s.tasks[1].promptView === "expanded";
    })
    .toBe(true);
  await other.close();
  // Ten complete task outputs survive the old eight-entry truncation boundary.
  for (let i = 3; i <= 10; i++) {
    const id = await send(`Retained sample task ${i}`);
    await ready(id);
  }
  assert.equal((await read()).tasks.length, 10);
  assert.equal((await read()).legacyActivity.length, 12);
  await page.reload();
  await expect(page.locator(".task-record")).toHaveCount(10);
  await expect(record(first)).toHaveClass(/unfinished/);
  await expect(record(second)).toHaveClass(/unfinished/);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL(base);
  await login(page);
  await expect(page.locator(".task-record")).toHaveCount(10);
  // Quota failure cannot destroy old output or pretend a new prompt was sent.
  const saved = await page.evaluate((k) => localStorage.getItem(k), key);
  await page.evaluate(() => {
    window.originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "pangea-demo-v2")
        throw new DOMException("Quota", "QuotaExceededError");
      return window.originalSetItem.call(this, k, v);
    };
  });
  await page
    .getByLabel(/Send Ryan a demo prompt/)
    .fill("Keep this unsent prompt");
  await page
    .getByRole("button", { name: "Send demo prompt", exact: true })
    .click();
  await expect(
    page.getByText(/Browser storage is full or unavailable/),
  ).toBeVisible();
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), saved);
  await expect(page.getByLabel(/Send Ryan a demo prompt/)).toHaveValue(
    "Keep this unsent prompt",
  );
  await page.evaluate(
    () => (Storage.prototype.setItem = window.originalSetItem),
  );
  await page
    .getByRole("button", { name: "Retry storage", exact: true })
    .click();
  await page.getByLabel(/Send Ryan a demo prompt/).fill("");
  await page.screenshot({
    path: "test-results/history-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await record(second)
    .getByRole("button", { name: "Hide prompt", exact: true })
    .click();
  await page.reload();
  await expect(
    record(second).getByRole("button", { name: "Show prompt", exact: true }),
  ).toBeVisible();
  await expect(
    record(first).getByRole("button", { name: "Expand prompt", exact: true }),
  ).toBeVisible();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: "test-results/history-mobile.png",
    fullPage: true,
  });
  // Malformed data is left intact rather than silently replaced on mount.
  await page.evaluate((k) => localStorage.setItem(k, "{invalid"), key);
  await page.reload();
  await expect(
    page.getByText(/Saved demo history could not be read safely/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Run sample task", exact: true }),
  ).toBeDisabled();
  assert.equal(
    await page.evaluate((k) => localStorage.getItem(k), key),
    "{invalid",
  );
  await page.evaluate(({ k, v }) => localStorage.setItem(k, v), {
    k: key,
    v: saved,
  });
  await page.reload();
  await expect(page.locator(".task-record")).toHaveCount(10);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: migration, no mount overwrite, interrupted simulation recovery, browser restart, per-task review, collapse/hide/reopen, two-tab merge, 10 retained outputs, sign-in persistence, quota/corruption preservation, phone layout.",
  );
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
}
