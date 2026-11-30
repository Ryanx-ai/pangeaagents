import test from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  MAX_STORAGE_BYTES,
  EMPTY_STATE,
  readDemoState,
  mutateDemoState,
  settleTasks,
} from "../lib/demo-history.ts";

const agent = {
  id: "jenn",
  name: "Jenn",
  role: "Sort sample email.",
  outfit: "casual",
  gmail: true,
};
const task = (id, extra = {}) => ({
  id,
  agentId: "jenn",
  agentName: "Jenn",
  prompt: `Task ${id}`,
  output: `Saved result ${id}`,
  status: "running",
  createdAt: 1000,
  readyAt: 3200,
  doneAt: null,
  promptView: "expanded",
  ...extra,
});
function storage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return {
    values,
    writes: 0,
    fail: false,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      if (this.fail) throw new Error("QuotaExceededError");
      this.writes++;
      values.set(key, value);
    },
  };
}
function seeded(tasks) {
  return storage({
    [DEMO_STORAGE_KEY]: JSON.stringify({
      ...EMPTY_STATE(),
      agents: [agent],
      tasks,
    }),
  });
}

test("mount reads and migration preserve every surviving legacy output without writing", () => {
  const activity = Array.from({ length: 40 }, (_, i) => `Original output ${i}`);
  const legacy = JSON.stringify({
    agents: [agent],
    activity,
    xp: 75,
    done: ["jenn"],
  });
  const local = storage({ [LEGACY_STORAGE_KEY]: legacy });
  assert.deepEqual(readDemoState(local), {
    version: 2,
    agents: [agent],
    tasks: [],
    legacyActivity: activity,
    xp: 75,
  });
  assert.equal(local.writes, 0);
  mutateDemoState(local, (s) => ({ ...s, tasks: [task("new")] }));
  assert.deepEqual(readDemoState(local).legacyActivity, activity);
  assert.equal(local.values.get(LEGACY_STORAGE_KEY), legacy);
});

test("reloaded pending tasks finish once and never acknowledge their own outputs", () => {
  const local = seeded([task("one"), task("two", { readyAt: 5000 })]);
  mutateDemoState(local, (s) => settleTasks(s, 3200));
  let reloaded = readDemoState(local);
  assert.equal(reloaded.xp, 25);
  assert.equal(reloaded.tasks[0].status, "ready");
  assert.equal(reloaded.tasks[0].doneAt, null);
  assert.equal(reloaded.tasks[1].status, "running");
  assert.equal(reloaded.tasks[0].output, "Saved result one");
  const writes = local.writes;
  mutateDemoState(local, (s) => settleTasks(s, 4000));
  assert.equal(
    local.writes,
    writes,
    "No-op completion must not write on mount",
  );
  mutateDemoState(local, (s) => settleTasks(s, 9000));
  reloaded = readDemoState(local);
  assert.equal(reloaded.xp, 50);
  assert(
    reloaded.tasks.every((t) => t.status === "ready" && t.doneAt === null),
  );
});

test("one acknowledgement and new work do not clear older unfinished results", () => {
  const local = seeded([
    task("older", { status: "ready" }),
    task("newer", { status: "ready" }),
  ]);
  mutateDemoState(local, (s) => ({
    ...s,
    tasks: s.tasks.map((t) => (t.id === "newer" ? { ...t, doneAt: 4000 } : t)),
  }));
  mutateDemoState(local, (s) => ({
    ...s,
    tasks: [...s.tasks, task("latest")],
  }));
  const saved = readDemoState(local);
  assert.equal(saved.tasks[0].doneAt, null);
  assert.equal(saved.tasks[1].doneAt, 4000);
  assert.equal(saved.tasks[2].doneAt, null);
  assert.deepEqual(
    saved.tasks.map((t) => t.output),
    ["Saved result older", "Saved result newer", "Saved result latest"],
  );
});

test("hidden and collapsed prompts survive without changing output content", () => {
  const local = seeded([
    task("one", { status: "ready" }),
    task("two", { status: "ready" }),
  ]);
  mutateDemoState(local, (s) => ({
    ...s,
    tasks: s.tasks.map((t, i) => ({
      ...t,
      promptView: i ? "hidden" : "collapsed",
    })),
  }));
  const saved = readDemoState(local);
  assert.deepEqual(
    saved.tasks.map((t) => t.promptView),
    ["collapsed", "hidden"],
  );
  assert.deepEqual(
    saved.tasks.map((t) => t.prompt),
    ["Task one", "Task two"],
  );
  assert.deepEqual(
    saved.tasks.map((t) => t.output),
    ["Saved result one", "Saved result two"],
  );
});

test("each mutation uses latest persisted state, preserving another tab’s prior append", () => {
  const local = seeded([task("first")]);
  const stale = readDemoState(local);
  mutateDemoState(local, (s) => ({
    ...s,
    tasks: [...s.tasks, task("other-tab")],
  }));
  mutateDemoState(local, (s) => ({
    ...s,
    tasks: s.tasks.map((t) =>
      t.id === stale.tasks[0].id ? { ...t, promptView: "hidden" } : t,
    ),
  }));
  assert.deepEqual(
    readDemoState(local).tasks.map((t) => t.id),
    ["first", "other-tab"],
  );
});

test("malformed or future data is never silently replaced", () => {
  for (const raw of [
    "{",
    "null",
    JSON.stringify({ ...EMPTY_STATE(), version: 3 }),
    JSON.stringify({
      ...EMPTY_STATE(),
      tasks: [task("bad", { promptView: "unknown" })],
    }),
  ]) {
    const local = storage({ [DEMO_STORAGE_KEY]: raw });
    assert.throws(() => readDemoState(local), /not been overwritten/);
    assert.throws(
      () => mutateDemoState(local, () => EMPTY_STATE()),
      /not been overwritten/,
    );
    assert.equal(local.values.get(DEMO_STORAGE_KEY), raw);
    assert.equal(local.writes, 0);
  }
});

test("quota or explicit size limit rejects the change without evicting old outputs", () => {
  const local = seeded([task("kept")]);
  const before = local.values.get(DEMO_STORAGE_KEY);
  local.fail = true;
  assert.throws(
    () =>
      mutateDemoState(local, (s) => ({
        ...s,
        tasks: [...s.tasks, task("new")],
      })),
    /not saved/,
  );
  assert.equal(local.values.get(DEMO_STORAGE_KEY), before);
  local.fail = false;
  assert.throws(
    () =>
      mutateDemoState(local, (s) => ({
        ...s,
        tasks: [
          ...s.tasks,
          task("huge", { output: "x".repeat(MAX_STORAGE_BYTES) }),
        ],
      })),
    /No history was removed/,
  );
  assert.equal(local.values.get(DEMO_STORAGE_KEY), before);
});

test("no history-count truncation and invalid duplicate IDs are rejected", () => {
  const tasks = Array.from({ length: 120 }, (_, i) =>
    task(`t${i}`, { status: "ready" }),
  );
  const local = seeded(tasks);
  mutateDemoState(local, (s) => ({ ...s, tasks: [...s.tasks, task("last")] }));
  assert.equal(readDemoState(local).tasks.length, 121);
  const before = local.values.get(DEMO_STORAGE_KEY);
  assert.throws(
    () =>
      mutateDemoState(local, (s) => ({
        ...s,
        tasks: [...s.tasks, task("last")],
      })),
    /not been overwritten/,
  );
  assert.equal(local.values.get(DEMO_STORAGE_KEY), before);
});

test("unavailable storage and out-of-Date-range timestamps fail closed", () => {
  const unavailable = {
    getItem() {
      throw new Error("SecurityError");
    },
    setItem() {
      assert.fail("must not write");
    },
  };
  assert.throws(() => readDemoState(unavailable), /storage is unavailable/);
  const local = seeded([
    task("bad-date", {
      createdAt: Number.MAX_SAFE_INTEGER,
      readyAt: Number.MAX_SAFE_INTEGER,
    }),
  ]);
  const raw = local.values.get(DEMO_STORAGE_KEY);
  assert.throws(() => readDemoState(local), /not been overwritten/);
  assert.equal(local.values.get(DEMO_STORAGE_KEY), raw);
});

test("new empty mount does not write and mutable reducers still persist their change", () => {
  const local = storage();
  readDemoState(local);
  mutateDemoState(local, (s) => settleTasks(s, 1000));
  assert.equal(local.writes, 0);
  mutateDemoState(local, (s) => {
    s.tasks.push(task("one"));
    return s;
  });
  assert.equal(readDemoState(local).tasks.length, 1);
});
