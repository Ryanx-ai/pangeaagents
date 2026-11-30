/** Browser-local demo data. No server account, OAuth, or live task execution. */
export type Agent = {
  id: string;
  name: string;
  role: string;
  outfit: "manager" | "casual" | "creative";
  gmail: boolean;
};
export type Task = {
  id: string;
  agentId: string;
  agentName: string;
  prompt: string;
  output: string;
  status: "running" | "ready";
  createdAt: number;
  readyAt: number;
  doneAt: number | null;
  promptView: "expanded" | "collapsed" | "hidden";
};
export type DemoState = {
  version: 2;
  agents: Agent[];
  tasks: Task[];
  legacyActivity: string[];
  xp: number;
};
export type DemoStorage = Pick<Storage, "getItem" | "setItem">;
export type DemoSnapshot = { current: string | null; previous: string | null };
export type BulkReviewScope =
  | { mode: "archive"; agentId: string }
  | { mode: "reviews" };
export const DEMO_STORAGE_KEY = "pangea-demo-v2";
export const STORAGE_KEY = DEMO_STORAGE_KEY;
export const LEGACY_STORAGE_KEY = "pangea-demo-v1";
export const RECENT_TASK_LIMIT = 10;
export const ARCHIVE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
// Conservative UTF-16 estimate. No size-based eviction; archive expiry is explicit below.
export const MAX_STORAGE_BYTES = 3 * 1024 * 1024;
export const EMPTY_STATE = (): DemoState => ({
  version: 2,
  agents: [],
  tasks: [],
  legacyActivity: [],
  xp: 0,
});

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, maximum = Infinity): value is string =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.length <= maximum;
const timestamp = (value: unknown): value is number =>
  Number.isSafeInteger(value) &&
  (value as number) >= 0 &&
  (value as number) <= 8_640_000_000_000_000;
const oneOf = (value: unknown, choices: string[]) =>
  typeof value === "string" && choices.includes(value);
function invalid(): never {
  throw new Error(
    "Saved demo history could not be read safely. It has not been overwritten. Export or back up this browser’s data before resetting the demo.",
  );
}
function validAgent(value: unknown): value is Agent {
  return (
    record(value) &&
    text(value.id, 128) &&
    value.id !== "ryan" &&
    text(value.name, 32) &&
    text(value.role, 300) &&
    oneOf(value.outfit, ["manager", "casual", "creative"]) &&
    typeof value.gmail === "boolean"
  );
}
function validTask(value: unknown): value is Task {
  return (
    record(value) &&
    text(value.id, 128) &&
    text(value.agentId, 128) &&
    text(value.agentName, 32) &&
    text(value.prompt, 2000) &&
    text(value.output) &&
    oneOf(value.status, ["running", "ready"]) &&
    timestamp(value.createdAt) &&
    timestamp(value.readyAt) &&
    value.readyAt >= value.createdAt &&
    (value.doneAt === null ||
      (timestamp(value.doneAt) && value.doneAt >= value.readyAt)) &&
    (value.status !== "running" || value.doneAt === null) &&
    oneOf(value.promptView, ["expanded", "collapsed", "hidden"])
  );
}
function uniqueIds(values: { id: string }[]) {
  return new Set(values.map((value) => value.id)).size === values.length;
}
function validAgents(value: unknown): value is Agent[] {
  return (
    Array.isArray(value) &&
    value.length <= 2 &&
    value.every(validAgent) &&
    uniqueIds(value)
  );
}
function stringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}
function validate(value: unknown): asserts value is DemoState {
  if (
    !record(value) ||
    value.version !== 2 ||
    !validAgents(value.agents) ||
    !Array.isArray(value.tasks) ||
    !value.tasks.every(validTask) ||
    !uniqueIds(value.tasks) ||
    !stringList(value.legacyActivity) ||
    !timestamp(value.xp)
  )
    invalid();
}
function read(storage: DemoStorage, key: string) {
  try {
    return storage.getItem(key);
  } catch {
    throw new Error(
      "Browser storage is unavailable. No changes were saved. Enable browser storage and try again.",
    );
  }
}
function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return invalid();
  }
}

/** Capture raw values for an explicit reset confirmation without parsing them. */
export function readDemoSnapshot(storage: DemoStorage): DemoSnapshot {
  return {
    current: read(storage, DEMO_STORAGE_KEY),
    previous: read(storage, LEGACY_STORAGE_KEY),
  };
}

/**
 * Explicit reset only. The caller holds the same cross-tab lock as mutations
 * and supplies the exact raw snapshot shown when opening the confirmation.
 * A single atomic setItem replaces the active history, including corrupt data;
 * no automatic repair, eviction, or deletion of the legacy backup occurs.
 */
export function resetDemoState(
  storage: DemoStorage,
  confirmed: DemoSnapshot,
): DemoState {
  const latest = readDemoSnapshot(storage);
  if (
    !confirmed ||
    latest.current !== confirmed.current ||
    latest.previous !== confirmed.previous
  ) {
    throw new Error(
      "Saved history changed while this confirmation was open. Close it and choose Reset demo again to review the latest data.",
    );
  }
  const next = EMPTY_STATE();
  try {
    storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
  } catch {
    throw new Error(
      "The demo could not be reset. Existing saved data was kept.",
    );
  }
  return next;
}

/** Reads only. Never replaces existing data during mount or when validation fails. */
export function readDemoState(storage: DemoStorage): DemoState {
  const current = read(storage, DEMO_STORAGE_KEY);
  if (current !== null) {
    const value = parse(current);
    validate(value);
    return value;
  }
  const legacy = read(storage, LEGACY_STORAGE_KEY);
  if (legacy === null) return EMPTY_STATE();
  const value = parse(legacy);
  if (
    !record(value) ||
    !validAgents(value.agents) ||
    (value.xp !== undefined && !timestamp(value.xp)) ||
    (value.activity !== undefined && !stringList(value.activity)) ||
    (value.done !== undefined && !stringList(value.done))
  )
    invalid();
  // V1 had no individual prompts or task IDs. Preserve surviving log entries;
  // never invent reconstructed prompts, outputs, or explicit acknowledgements.
  return {
    version: 2,
    agents: value.agents,
    tasks: [],
    legacyActivity: (value.activity as string[] | undefined) ?? [],
    xp: (value.xp as number | undefined) ?? 0,
  };
}

/**
 * Read latest -> reduce -> validate -> persist -> expose to UI.
 * The caller serializes cross-tab transactions with navigator.locks.
 * Throwing leaves storage untouched and prevents a false success in the UI.
 */
export function mutateDemoState(
  storage: DemoStorage,
  reducer: (latest: DemoState) => DemoState,
): DemoState {
  const current = readDemoState(storage);
  const previous = JSON.stringify(current);
  const now = Date.now();
  const changed = reducer(maintainHistory(current, now));
  validate(changed);
  const next = maintainHistory(changed, now);
  validate(next);
  let serialized: string;
  try {
    serialized = JSON.stringify(next);
  } catch {
    throw new Error(
      "Demo history could not be saved. Existing history is unchanged.",
    );
  }
  if (serialized === previous) return next;
  if ((serialized.length + DEMO_STORAGE_KEY.length) * 2 > MAX_STORAGE_BYTES) {
    throw new Error(
      "This demo’s 3 MiB local-history limit is reached. No history was removed and this change was not saved. Export your history before resetting the demo.",
    );
  }
  try {
    storage.setItem(DEMO_STORAGE_KEY, serialized);
  } catch {
    throw new Error(
      "Browser storage is full or unavailable. This change was not saved; existing history was kept. Export your history before clearing browser data.",
    );
  }
  return next;
}

/** Finish due simulations exactly once, including after reload or re-entry. */
export function settleTasks(state: DemoState, now: number): DemoState {
  if (!timestamp(now)) throw new Error("Invalid task completion time.");
  let completed = 0;
  const tasks = state.tasks.map((task) => {
    if (task.status !== "running" || task.readyAt > now) return task;
    completed++;
    return { ...task, status: "ready" as const };
  });
  if (!completed) return state;
  const xp = state.xp + completed * 25;
  if (!Number.isSafeInteger(xp))
    throw new Error("Demo XP limit reached. Existing history was kept.");
  return { ...state, tasks, xp };
}

/** Twenty message slots globally: each whole task reserves prompt + output. */
export function recentTaskIds(state: DemoState): Set<string> {
  return new Set(
    state.tasks
      .map((task, index) => ({ task, index }))
      .sort((a, b) => b.task.createdAt - a.task.createdAt || b.index - a.index)
      .slice(0, RECENT_TASK_LIMIT)
      .map(({ task }) => task.id),
  );
}

/** Archive order follows stored order; callers may reverse for newest first. */
export function archiveTasks(state: DemoState): Task[] {
  const recent = recentTaskIds(state);
  return state.tasks.filter((task) => !recent.has(task.id));
}

/** Capture only finished, unmarked tasks visible to the chosen review scope. */
export function reviewableTaskIds(
  state: DemoState,
  scope: BulkReviewScope,
  now = Date.now(),
): string[] {
  if (!timestamp(now)) throw new Error("Invalid task review time.");
  if (
    !scope ||
    (scope.mode !== "reviews" &&
      (scope.mode !== "archive" || !text(scope.agentId, 128)))
  )
    throw new Error("Choose a valid task review scope.");
  const recent = scope.mode === "archive" ? recentTaskIds(state) : null;
  return state.tasks
    .filter(
      (task) =>
        task.status === "ready" &&
        task.readyAt <= now &&
        task.doneAt === null &&
        (scope.mode === "reviews" ||
          (task.agentId === scope.agentId && !recent!.has(task.id))),
    )
    .map((task) => task.id);
}

/**
 * Recheck captured IDs against the latest state inside the shared storage lock.
 * Never broaden a click to newly arrived/finished tasks or a different scope.
 * The caller persists this result once; normal reviewed-history expiry applies.
 */
export function markCapturedTasksDone(
  state: DemoState,
  capturedIds: readonly string[],
  scope: BulkReviewScope,
  now: number,
): { state: DemoState; markedCount: number } {
  const captured = new Set(capturedIds);
  const eligible = new Set(
    reviewableTaskIds(state, scope, now).filter((id) => captured.has(id)),
  );
  if (!eligible.size) return { state, markedCount: 0 };
  return {
    state: {
      ...state,
      tasks: state.tasks.map((task) =>
        eligible.has(task.id) ? { ...task, doneAt: now } : task,
      ),
    },
    markedCount: eligible.size,
  };
}

/**
 * Local simulations settle on return. Only archived, explicitly acknowledged
 * outputs expire, at 30 days from creation. Recent, unfinished and in-flight
 * work cannot expire. Legacy entries lack dates and acknowledgements, so stay.
 */
export function maintainHistory(state: DemoState, now: number): DemoState {
  const settled = settleTasks(state, now);
  const recent = recentTaskIds(settled);
  const tasks = settled.tasks.filter(
    (task) =>
      recent.has(task.id) ||
      task.status !== "ready" ||
      task.doneAt === null ||
      now - task.createdAt < ARCHIVE_RETENTION_MS,
  );
  return tasks.length === settled.tasks.length
    ? settled
    : { ...settled, tasks };
}
