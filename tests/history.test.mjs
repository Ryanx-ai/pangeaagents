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
  recentTaskIds,
  archiveTasks,
  maintainHistory,
  ARCHIVE_RETENTION_MS,
  readDemoSnapshot,
  resetDemoState,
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

test("reloaded pending tasks finish once and never acknowledge their own outputs", (t) => {
  const clock = t.mock.method(Date, "now", () => 3200);
  const local = seeded([task("one"), task("two", { readyAt: 5000 })]);
  mutateDemoState(local, (s) => settleTasks(s, 3200));
  let reloaded = readDemoState(local);
  assert.equal(reloaded.xp, 25);
  assert.equal(reloaded.tasks[0].status, "ready");
  assert.equal(reloaded.tasks[0].doneAt, null);
  assert.equal(reloaded.tasks[1].status, "running");
  assert.equal(reloaded.tasks[0].output, "Saved result one");
  const writes = local.writes;
  clock.mock.mockImplementation(() => 4000);
  mutateDemoState(local, (s) => settleTasks(s, 4000));
  assert.equal(
    local.writes,
    writes,
    "No-op completion must not write on mount",
  );
  clock.mock.mockImplementation(() => 9000);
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

test("explicit confirmed reset recovers malformed history in one write and keeps its legacy backup", () => {
  const legacy = "raw legacy data";
  const local = storage({
    [DEMO_STORAGE_KEY]: "{broken",
    [LEGACY_STORAGE_KEY]: legacy,
  });
  const confirmed = readDemoSnapshot(local);
  assert.equal(local.writes, 0, "Opening confirmation must not write");
  assert.equal(
    confirmed.current,
    "{broken",
    "Raw history remains available for download",
  );
  assert.throws(() => readDemoState(local));
  assert.deepEqual(resetDemoState(local, confirmed), EMPTY_STATE());
  assert.deepEqual(readDemoState(local), EMPTY_STATE());
  assert.equal(
    local.writes,
    1,
    "Reset uses one atomic replacement of the active history",
  );
  assert.equal(local.getItem(LEGACY_STORAGE_KEY), legacy);
});

test("reset refuses stale confirmations and storage failures without removing saved data", () => {
  const local = seeded([task("first")]);
  const confirmed = readDemoSnapshot(local);
  mutateDemoState(local, (s) => ({
    ...s,
    tasks: [...s.tasks, task("other-tab")],
  }));
  const changed = local.getItem(DEMO_STORAGE_KEY);
  const writes = local.writes;
  assert.throws(
    () => resetDemoState(local, confirmed),
    /changed while this confirmation was open/,
  );
  assert.equal(local.getItem(DEMO_STORAGE_KEY), changed);
  assert.equal(local.writes, writes);
  const fresh = readDemoSnapshot(local);
  local.fail = true;
  assert.throws(
    () => resetDemoState(local, fresh),
    /Existing saved data was kept/,
  );
  assert.equal(local.getItem(DEMO_STORAGE_KEY), changed);
  assert.equal(local.writes, writes);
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

const POLICY_NOW = Date.UTC(2026, 10, 30, 4);
const datedTask = (id, createdAt, extra = {}) =>
  task(id, {
    createdAt,
    readyAt: createdAt + 2200,
    status: "ready",
    ...extra,
  });
const currentTen = () =>
  Array.from({ length: 10 }, (_, i) =>
    datedTask(`recent-${i}`, POLICY_NOW - 100000 + i * 1000, {
      agentId: i % 2 ? "ryan" : "jenn",
      agentName: i % 2 ? "Ryan" : "Jenn",
    }),
  );

test("recent history uses ten whole pairs globally across agents, including an inflight reserved output", () => {
  const tasks = [datedTask("oldest", POLICY_NOW - 200000), ...currentTen()];
  tasks[tasks.length - 1] = {
    ...tasks.at(-1),
    status: "running",
    readyAt: POLICY_NOW + 1000,
  };
  const state = { ...EMPTY_STATE(), tasks };
  // 21 visible messages: 10 completed pairs + one in-flight prompt. The pending
  // output reserves its second slot, preventing a split pair at the cutoff.
  const recent = recentTaskIds(state);
  assert.equal(recent.size, 10);
  assert(!recent.has("oldest"));
  assert(recent.has("recent-9"));
  assert.deepEqual(
    archiveTasks(state).map((t) => t.id),
    ["oldest"],
  );
  assert.equal(
    state.tasks.length,
    11,
    "Viewing does not remove archived records",
  );
  assert(
    state.tasks
      .filter((t) => recent.has(t.id))
      .some((t) => t.agentId === "ryan"),
  );
  assert(
    state.tasks
      .filter((t) => recent.has(t.id))
      .some((t) => t.agentId === "jenn"),
  );
});

test("only archived explicitly done tasks expire at 30 days from creation", () => {
  const boundary = POLICY_NOW - ARCHIVE_RETENTION_MS;
  const tasks = [
    datedTask("expires", boundary, { doneAt: boundary + 5000 }),
    datedTask("not-yet", boundary + 1, { doneAt: boundary + 5000 }),
    datedTask("unfinished", boundary - 100000),
    datedTask("inflight", boundary - 200000, {
      status: "running",
      readyAt: POLICY_NOW + 5000,
    }),
    ...currentTen(),
  ];
  const state = {
    ...EMPTY_STATE(),
    tasks,
    legacyActivity: ["Undated historical output"],
    xp: 200,
  };
  const maintained = maintainHistory(state, POLICY_NOW);
  assert(!maintained.tasks.some((t) => t.id === "expires"));
  assert(maintained.tasks.some((t) => t.id === "not-yet"));
  assert(maintained.tasks.some((t) => t.id === "unfinished"));
  assert.equal(
    maintained.tasks.find((t) => t.id === "inflight").status,
    "running",
  );
  assert.deepEqual(maintained.legacyActivity, state.legacyActivity);
  assert.equal(maintained.xp, 200, "Expiry never rewrites earned XP");
  const oldRecent = {
    ...EMPTY_STATE(),
    tasks: [
      datedTask("recent-but-old", boundary - 1000, { doneAt: boundary + 4000 }),
    ],
  };
  assert.strictEqual(
    maintainHistory(oldRecent, POLICY_NOW),
    oldRecent,
    "Age alone does not expire a recent task",
  );
});

test("marking overdue archived work done expires only that task within its saved transaction", (t) => {
  t.mock.method(Date, "now", () => POLICY_NOW);
  const old = POLICY_NOW - ARCHIVE_RETENTION_MS - 1;
  const local = seeded([
    datedTask("review-me", old),
    datedTask("keep-me", old - 1),
    ...currentTen(),
  ]);
  mutateDemoState(local, (state) => ({
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === "review-me" ? { ...t, doneAt: POLICY_NOW } : t,
    ),
  }));
  const saved = readDemoState(local);
  assert(!saved.tasks.some((t) => t.id === "review-me"));
  assert.equal(saved.tasks.find((t) => t.id === "keep-me").doneAt, null);
  assert.equal(saved.tasks.length, 11);
});

test("maintenance runs before and after reducers and settled old work gets XP only once", (t) => {
  t.mock.method(Date, "now", () => POLICY_NOW);
  const old = POLICY_NOW - ARCHIVE_RETENTION_MS - 1;
  const local = seeded([
    datedTask("expired-done", old, { doneAt: old + 5000 }),
    datedTask("returning", old - 1000, { status: "running" }),
    ...currentTen(),
  ]);
  mutateDemoState(local, (state) => {
    assert(
      !state.tasks.some((t) => t.id === "expired-done"),
      "Reducer must see pre-maintained state",
    );
    assert.equal(state.tasks.find((t) => t.id === "returning").status, "ready");
    assert.equal(state.xp, 25);
    return state;
  });
  const first = readDemoState(local);
  assert.equal(first.tasks.find((t) => t.id === "returning").doneAt, null);
  const writes = local.writes;
  mutateDemoState(local, (state) => state);
  assert.equal(local.writes, writes, "Repeated maintenance is a no-op");
  assert.equal(readDemoState(local).xp, 25);
});

test("history reads do not expire data; tied timestamps preserve latest append ordering", () => {
  const old = POLICY_NOW - ARCHIVE_RETENTION_MS - 1;
  const tasks = Array.from({ length: 11 }, (_, i) =>
    datedTask(`tie-${i}`, old, { doneAt: old + 5000 }),
  );
  const local = seeded(tasks);
  const state = readDemoState(local);
  assert.equal(state.tasks.length, 11);
  assert.equal(local.writes, 0);
  assert(!recentTaskIds(state).has("tie-0"));
  assert(recentTaskIds(state).has("tie-10"));
  assert.deepEqual(
    maintainHistory(state, POLICY_NOW).tasks.map((t) => t.id),
    tasks.slice(1).map((t) => t.id),
  );
});
