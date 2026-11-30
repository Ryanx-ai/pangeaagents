import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";

const base = process.env.BASE_URL || "http://127.0.0.1:3100/pangea-agents";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : {}),
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const dock = () => page.getByRole("navigation", { name: "Office tools" });
const history = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("pangea-demo-v2")));
try {
  await page.goto(base);
  await page.evaluate(() => {
    localStorage.setItem("pangea-tour-seen", "1");
    localStorage.setItem(
      "pangea-demo-v2",
      JSON.stringify({
        version: 2,
        agents: [
          {
            id: "email-agent",
            name: "Email agent",
            role: "Review sample messages.",
            outfit: "casual",
            gmail: true,
          },
        ],
        tasks: [],
        legacyActivity: [],
        xp: 0,
      }),
    );
  });
  await page.goto(base + "/access");
  await page
    .getByLabel("Test ID", { exact: true })
    .fill(process.env.DEMO_ACCESS_ID);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Test code", { exact: true })
    .fill(process.env.DEMO_ACCESS_CODE);
  await page
    .getByRole("button", { name: "Enter your office", exact: true })
    .click();
  await page.waitForURL("**/workspace");

  // The chosen scenario must override the selected agent's Gmail flag.
  await dock().getByRole("button", { name: "Workflows", exact: true }).click();
  await page.getByRole("button", { name: "Inbox triage", exact: true }).click();
  await page
    .getByRole("button", { name: "Run sample task", exact: true })
    .click();
  await expect
    .poll(async () => (await history()).tasks[0]?.status)
    .toBe("ready");
  let state = await history();
  assert.equal(state.tasks[0].agentId, "ryan");
  assert.equal(
    state.tasks[0].prompt,
    "Sort sample emails and prepare a reply.",
  );
  assert.match(state.tasks[0].output, /^Sample inbox review/);
  await page
    .getByRole("group", { name: "Workflow agent" })
    .getByRole("button", { name: "Email agent", exact: true })
    .click();
  await page.getByRole("button", { name: "Daily plan", exact: true }).click();
  await page
    .getByRole("button", { name: "Run sample task", exact: true })
    .click();
  await expect
    .poll(async () => (await history()).tasks[1]?.status)
    .toBe("ready");
  await page.reload();
  state = await history();
  assert.equal(state.tasks[1].agentId, "email-agent");
  assert.equal(
    state.tasks[1].prompt,
    "Plan a sample task and list the next steps.",
  );
  assert.match(state.tasks[1].output, /^Sample plan/);
  assert.equal(state.xp, 50);

  // Retry must reread preferences, including clearing the old error.
  await page.evaluate(() =>
    localStorage.setItem("pangea-office-preferences", "{broken"),
  );
  await page.reload();
  await expect(page.locator(".hq-error")).toContainText(
    "Saved office settings could not be read",
  );
  await page.evaluate(() =>
    localStorage.setItem(
      "pangea-office-preferences",
      JSON.stringify({
        lighting: "day",
        paused: true,
        managerOutfit: "creative",
      }),
    ),
  );
  await page
    .getByRole("button", { name: "Retry storage", exact: true })
    .click();
  await expect(page.locator(".hq-error")).toHaveCount(0);
  await expect(page.locator(".hq-background")).toHaveAttribute(
    "src",
    /pangea-office-day/,
  );
  await expect(page.locator(".hq-shell")).toHaveClass(/is-paused/);

  // Corrupt history remains untouched until explicit confirmation; raw data can be downloaded.
  await page.evaluate(() => {
    localStorage.setItem("pangea-demo-v2", "{corrupt saved history");
    localStorage.setItem("pangea-demo-v1", "legacy raw backup");
  });
  await page.reload();
  await dock().getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Reset demo", exact: true });
  await expect(dialog).toBeVisible();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("pangea-demo-v2")),
    "{corrupt saved history",
  );
  const downloadPromise = page.waitForEvent("download");
  await dialog
    .getByRole("button", { name: "Download saved data", exact: true })
    .click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const backup = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  assert.equal(backup.current, "{corrupt saved history");
  assert.equal(backup.previous, "legacy raw backup");
  await dialog
    .getByRole("button", { name: "Keep my team", exact: true })
    .click();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("pangea-demo-v2")),
    "{corrupt saved history",
  );
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await dialog.getByRole("button", { name: "Reset demo", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".hq-error")).toHaveCount(0);
  assert.deepEqual(await history(), {
    version: 2,
    agents: [],
    tasks: [],
    legacyActivity: [],
    xp: 0,
  });
  assert.equal(
    await page.evaluate(() => localStorage.getItem("pangea-demo-v1")),
    "legacy raw backup",
  );
  await page.reload();
  assert.equal((await history()).tasks.length, 0);
  await expect(
    page.getByRole("button", { name: "Create agent", exact: true }),
  ).toBeEnabled();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: explicit workflow scenario/agent persists; preference retry recovers; corrupt-history reset requires confirmation and preserves downloadable raw/legacy data.",
  );
} finally {
  await browser.close();
}
