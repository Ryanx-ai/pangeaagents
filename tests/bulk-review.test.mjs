import test from "node:test";
import assert from "node:assert/strict";
import {
  ARCHIVE_RETENTION_MS,
  DEMO_STORAGE_KEY,
  EMPTY_STATE,
  markCapturedTasksDone,
  mutateDemoState,
  readDemoState,
  recentTaskIds,
  reviewableTaskIds,
} from "../lib/demo-history.ts";

const NOW = 2_000_000_000_000;
const archiveScope = { mode: "archive", agentId: "jenn" };
const reviewsScope = { mode: "reviews" };
const task = (id, extra = {}) => ({
  id,
  agentId: "jenn",
  agentName: "Jenn",
  prompt: `Prompt ${id}`,
  output: `Output ${id}`,
  status: "ready",
  createdAt: NOW - 10_000,
  readyAt: NOW - 9_000,
  doneAt: null,
  promptView: "expanded",
  ...extra,
});
const state = (tasks) => ({ ...EMPTY_STATE(), tasks });
const recent = () => Array.from({ length: 10 }, (_, i) => task(`recent-${i}`, {
  agentId: i % 2 ? "jenn" : "ryan",
  createdAt: NOW - 100 + i,
  readyAt: NOW - 50 + i,
}));
function storage(initial) {
  let raw = JSON.stringify(initial);
  return {
    writes: 0,
    fail: false,
    get raw() { return raw; },
    replace(value) { raw = typeof value === "string" ? value : JSON.stringify(value); },
    getItem(key) { return key === DEMO_STORAGE_KEY ? raw : null; },
    setItem(key, value) {
      assert.equal(key, DEMO_STORAGE_KEY);
      if (this.fail) throw new Error("QuotaExceededError");
      this.writes++;
      raw = value;
    },
  };
}

test("Archive captures only the current agent's older finished, unmarked tasks", () => {
  const before = state([
    task("eligible"),
    task("other-agent", { agentId: "ryan" }),
    task("already-done", { doneAt: NOW - 1000 }),
    task("running", { status: "running", readyAt: NOW + 1000 }),
    task("not-ready-yet", { readyAt: NOW + 1000 }),
    ...recent(),
  ]);
  const captured = reviewableTaskIds(before, archiveScope, NOW);
  assert.deepEqual(captured, ["eligible"]);
  const result = markCapturedTasksDone(
    before,
    [...captured, "other-agent", "recent-0", "running"],
    archiveScope,
    NOW,
  );
  assert.equal(result.markedCount, 1);
  assert.equal(before.tasks[0].doneAt, null, "The reducer must not mutate its input");
  assert.deepEqual(result.state.tasks[0], { ...before.tasks[0], doneAt: NOW });
  assert.deepEqual(result.state.tasks.slice(1), before.tasks.slice(1));
});

test("Archive rechecks latest scope and preserves concurrent edits and newly archived arrivals", (t) => {
  t.mock.method(Date, "now", () => NOW);
  const local = storage(state([task("older"), ...recent()]));
  const captured = reviewableTaskIds(readDemoState(local), archiveScope, NOW);
  // Another tab changes a prompt preference and adds a task while this click waits for the lock.
  const concurrent = readDemoState(local);
  concurrent.tasks[0].promptView = "hidden";
  concurrent.tasks.push(task("new-arrival", {
    createdAt: NOW - 1,
    readyAt: NOW,
  }));
  local.replace(concurrent);
  mutateDemoState(local, (latest) =>
    markCapturedTasksDone(latest, captured, archiveScope, NOW).state,
  );
  const saved = readDemoState(local);
  assert.equal(local.writes, 1);
  assert.equal(saved.tasks.find((t) => t.id === "older").doneAt, NOW);
  assert.equal(saved.tasks.find((t) => t.id === "older").promptView, "hidden");
  assert.equal(saved.tasks.find((t) => t.id === "recent-0").doneAt, null);
  assert.equal(saved.tasks.find((t) => t.id === "new-arrival").doneAt, null);
  assert(!recentTaskIds(saved).has("recent-0"), "The new arrival pushed a task into Archive");

  const promoted = state([task("older")]);
  const skipped = markCapturedTasksDone(promoted, captured, archiveScope, NOW);
  assert.equal(skipped.markedCount, 0, "A captured task now in Recent is protected");
  assert.equal(skipped.state, promoted);
});

test("Reviews marks a large all-agent backlog including Recent in one write, excluding uncaptured work", (t) => {
  t.mock.method(Date, "now", () => NOW);
  const ready = Array.from({ length: 240 }, (_, i) => task(`ready-${i}`, {
    agentId: i % 2 ? "jenn" : "ryan",
    createdAt: NOW - 2000 + i,
    readyAt: NOW - 1000 + i,
    promptView: i % 2 ? "hidden" : "collapsed",
  }));
  const local = storage(state([
    ...ready,
    task("running-at-click", { status: "running", readyAt: NOW + 100 }),
  ]));
  const captured = reviewableTaskIds(readDemoState(local), reviewsScope, NOW);
  assert.equal(captured.length, 240);
  const next = readDemoState(local);
  next.tasks.push(task("arrived-after-click", { createdAt: NOW, readyAt: NOW + 50 }));
  local.replace(next);
  t.mock.method(Date, "now", () => NOW + 200);
  let count;
  mutateDemoState(local, (latest) => {
    const result = markCapturedTasksDone(latest, captured, reviewsScope, NOW + 200);
    count = result.markedCount;
    return result.state;
  });
  const saved = readDemoState(local);
  assert.equal(local.writes, 1, "One full-state write, not one write per task");
  assert.equal(count, 240);
  assert.deepEqual(saved.tasks.slice(0, 240), ready.map((t) => ({ ...t, doneAt: NOW + 200 })));
  assert.equal(saved.tasks.find((t) => t.id === "running-at-click").status, "ready");
  assert.equal(saved.tasks.find((t) => t.id === "running-at-click").doneAt, null);
  assert.equal(saved.tasks.find((t) => t.id === "arrived-after-click").doneAt, null);
  assert.equal(saved.xp, 25, "Only the normal simulation settlement awards XP");

  mutateDemoState(local, (latest) =>
    markCapturedTasksDone(latest, captured, reviewsScope, NOW + 200).state,
  );
  assert.equal(local.writes, 1, "Repeating the same acknowledgement is a no-op");
});

test("Bulk acknowledgements survive reload and one task can be reopened independently", (t) => {
  t.mock.method(Date, "now", () => NOW);
  const local = storage(state([task("first"), task("second")]));
  const ids = reviewableTaskIds(readDemoState(local), reviewsScope, NOW);
  mutateDemoState(local, (latest) =>
    markCapturedTasksDone(latest, ids, reviewsScope, NOW).state,
  );
  assert.deepEqual(readDemoState(local).tasks.map((t) => t.doneAt), [NOW, NOW]);
  mutateDemoState(local, (latest) => ({
    ...latest,
    tasks: latest.tasks.map((t) => t.id === "first" ? { ...t, doneAt: null } : t),
  }));
  assert.deepEqual(readDemoState(local).tasks.map((t) => t.doneAt), [null, NOW]);
  assert.deepEqual(readDemoState(local).tasks.map((t) => t.output), ["Output first", "Output second"]);
});

test("A concurrent acknowledgement keeps its original review time", (t) => {
  t.mock.method(Date, "now", () => NOW + 2);
  const local = storage(state([task("first"), task("second")]));
  const ids = reviewableTaskIds(readDemoState(local), reviewsScope, NOW);
  const concurrent = readDemoState(local);
  concurrent.tasks[0].doneAt = NOW + 1;
  local.replace(concurrent);
  let markedCount;
  mutateDemoState(local, (latest) => {
    const result = markCapturedTasksDone(latest, ids, reviewsScope, NOW + 2);
    markedCount = result.markedCount;
    return result.state;
  });
  assert.equal(markedCount, 1);
  assert.deepEqual(readDemoState(local).tasks.map((t) => t.doneAt), [NOW + 1, NOW + 2]);
  assert.equal(local.writes, 1);
});

test("Quota and corrupt-storage failures never partially acknowledge or overwrite prior history", (t) => {
  t.mock.method(Date, "now", () => NOW);
  const local = storage(state([task("first"), task("second")]));
  const ids = reviewableTaskIds(readDemoState(local), reviewsScope, NOW);
  const original = local.raw;
  local.fail = true;
  assert.throws(() => mutateDemoState(local, (latest) =>
    markCapturedTasksDone(latest, ids, reviewsScope, NOW).state,
  ), /not saved/);
  assert.equal(local.raw, original);
  assert.equal(local.writes, 0);
  assert(readDemoState(local).tasks.every((t) => t.doneAt === null));
  local.fail = false;
  local.replace("{corrupt");
  assert.throws(() => mutateDemoState(local, (latest) =>
    markCapturedTasksDone(latest, ids, reviewsScope, NOW).state,
  ), /not been overwritten/);
  assert.equal(local.raw, "{corrupt");
  assert.equal(local.writes, 0);
});

test("Bulk review applies existing 30-day paired expiry only to acknowledged archive tasks", (t) => {
  t.mock.method(Date, "now", () => NOW);
  const old = { createdAt: NOW - ARCHIVE_RETENTION_MS - 1, readyAt: NOW - ARCHIVE_RETENTION_MS };
  const local = storage(state([
    task("expire-on-review", old),
    task("keep-other-agent", { ...old, agentId: "ryan" }),
    ...recent(),
  ]));
  const ids = reviewableTaskIds(readDemoState(local), archiveScope, NOW);
  mutateDemoState(local, (latest) =>
    markCapturedTasksDone(latest, ids, archiveScope, NOW).state,
  );
  const saved = readDemoState(local);
  assert.equal(local.writes, 1);
  assert(!saved.tasks.some((t) => t.id === "expire-on-review"));
  assert.equal(saved.tasks.find((t) => t.id === "keep-other-agent").doneAt, null);
  assert.deepEqual(saved.tasks.filter((t) => t.id.startsWith("recent-")), recent());
});
