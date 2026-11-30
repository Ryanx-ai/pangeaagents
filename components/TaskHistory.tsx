"use client";
import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Download,
} from "lucide-react";
import {
  recentTaskIds,
  reviewableTaskIds,
  type DemoState,
  type Task,
} from "../lib/demo-history";
type Props = {
  state: DemoState;
  globalState?: DemoState;
  loaded: boolean;
  busy: boolean;
  archiveReview?: { agentId: string; onMarkAllDone: () => Promise<boolean> };
  changeTask: (
    id: string,
    change: Partial<Pick<Task, "doneAt" | "promptView">>,
  ) => Promise<boolean>;
};
export default function TaskHistory({
  state,
  globalState = state,
  loaded,
  busy,
  archiveReview,
  changeTask,
}: Props) {
  const [open, setOpen] = useState(true),
    [view, setView] = useState<"recent" | "archive">("recent");
  const recentIds = recentTaskIds(globalState);
  const visibleTasks = state.tasks.filter((t) =>
    view === "recent" ? recentIds.has(t.id) : !recentIds.has(t.id),
  );
  const archivedUnfinished = state.tasks.filter(
    (t) => !recentIds.has(t.id) && t.doneAt === null,
  ).length;
  const unresolved = state.tasks.filter((t) => t.doneAt === null).length;
  const archiveReadyCount = archiveReview
    ? reviewableTaskIds(globalState, {
        mode: "archive",
        agentId: archiveReview.agentId,
      }).length
    : 0;
  function download() {
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(globalState, null, 2)], {
        type: "application/json",
      }),
    );
    a.href = url;
    a.download = "pangea-demo-history.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return (
    <section className="task-history" aria-label="Task history">
      <div className="history-heading">
        <div>
          <h2>
            Task history <span className="pill">{unresolved} unfinished</span>
          </h2>
          <p>
            20 recent messages across the office. Older tasks stay in Archive.
          </p>
        </div>
        <div className="history-actions">
          <button className="text-button" disabled={!loaded} onClick={download}>
            <Download size={14} />
            Download history
          </button>
          <button
            className="button outline small"
            aria-expanded={open}
            aria-controls="task-history-content"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Close history" : `Open history (${state.tasks.length})`}
            {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>
      {open && (
        <div id="task-history-content">
          <div className="history-view-tabs">
            <button
              aria-label="Recent"
              aria-pressed={view === "recent"}
              onClick={() => setView("recent")}
            >
              Recent
            </button>
            <button
              aria-label="Archive"
              aria-pressed={view === "archive"}
              onClick={() => setView("archive")}
            >
              Archive
              {archivedUnfinished > 0 && <b>{archivedUnfinished} unfinished</b>}
            </button>
          </div>
          {view === "archive" && (
            <div className="archive-tools">
              {archiveReview && (
                <button
                  type="button"
                  className="button outline small history-bulk-action"
                  disabled={!loaded || busy || archiveReadyCount === 0}
                  aria-label={busy ? "Saving reviewed tasks" : `Mark all ${archiveReadyCount} finished archived tasks for this agent done`}
                  aria-busy={busy}
                  onClick={() => void archiveReview.onMarkAllDone()}
                >
                  <Check size={15} aria-hidden="true" />
                  {busy ? "Saving…" : <>Mark all done <span>({archiveReadyCount})</span></>}
                </button>
              )}
              <p className="archive-policy">
                Archived tasks expire after 30 days only when marked done.
                Unfinished tasks are kept.
              </p>
            </div>
          )}
          {!loaded ? (
            <p className="history-empty">
              History is unavailable. Check the storage notice above.
            </p>
          ) : !visibleTasks.length ? (
            <p className="history-empty">
              {view === "archive"
                ? "No archived tasks for this view."
                : "No recent tasks. Send a demo prompt or check Archive."}
            </p>
          ) : (
            <ol className="task-list">
              {[...visibleTasks]
                .sort((a, b) => b.createdAt - a.createdAt)
                .map((task) => (
                  <li key={task.id}>
                    <article
                      className={`task-record ${task.doneAt === null ? "unfinished" : "acknowledged"}`}
                      aria-label={`Task for ${task.agentName}`}
                      data-task-id={task.id}
                    >
                      <header>
                        <div>
                          <strong>{task.agentName}</strong>
                          <span>
                            {task.status === "running"
                              ? "Simulating"
                              : task.doneAt === null
                                ? "Ready for review"
                                : "Marked done"}
                          </span>
                        </div>
                        <time dateTime={new Date(task.createdAt).toISOString()}>
                          {new Date(task.createdAt).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </time>
                      </header>
                      <div className={`task-prompt ${task.promptView}`}>
                        <div className="prompt-toolbar">
                          <strong>
                            Your prompt
                            {task.promptView === "hidden" ? " is hidden" : ""}
                          </strong>
                          <div>
                            {task.promptView !== "hidden" && (
                              <button
                                type="button"
                                className="text-button"
                                onClick={() =>
                                  void changeTask(task.id, {
                                    promptView:
                                      task.promptView === "collapsed"
                                        ? "expanded"
                                        : "collapsed",
                                  })
                                }
                                disabled={busy}
                                aria-expanded={task.promptView === "expanded"}
                              >
                                {task.promptView === "collapsed" ? (
                                  <>
                                    <ChevronDown size={13} />
                                    Expand prompt
                                  </>
                                ) : (
                                  <>
                                    <ChevronUp size={13} />
                                    Collapse prompt
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              className="text-button"
                              disabled={busy}
                              onClick={() =>
                                void changeTask(task.id, {
                                  promptView:
                                    task.promptView === "hidden"
                                      ? "expanded"
                                      : "hidden",
                                })
                              }
                            >
                              {task.promptView === "hidden" ? (
                                <>
                                  <Eye size={13} />
                                  Show prompt
                                </>
                              ) : (
                                <>
                                  <EyeOff size={13} />
                                  Hide prompt
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                        {task.promptView !== "hidden" && (
                          <p
                            className={
                              task.promptView === "collapsed"
                                ? "prompt-excerpt"
                                : ""
                            }
                          >
                            {task.promptView === "collapsed" &&
                            task.prompt.length > 140
                              ? `${task.prompt.slice(0, 140)}…`
                              : task.prompt}
                          </p>
                        )}
                      </div>
                      <div className="task-output">
                        <span className="output-label">
                          {task.agentName} / simulated output
                        </span>
                        {task.status === "running" ? (
                          <p role="status">
                            Preparing a sample response. You can leave and
                            return; this task is saved.
                          </p>
                        ) : (
                          <p>{task.output}</p>
                        )}
                      </div>
                      <footer>
                        <span>
                          {task.doneAt === null
                            ? view === "archive" &&
                              Date.now() - task.createdAt >= 30 * 86400000
                              ? "Over 30 days old. Marking done expires this archived task."
                              : "Highlighted until you mark this task done."
                            : "Output kept in your history."}
                        </span>
                        <button
                          className={`button small ${task.doneAt === null ? "dark" : "outline"}`}
                          disabled={busy || task.status === "running"}
                          onClick={() =>
                            void changeTask(task.id, {
                              doneAt: task.doneAt === null ? Date.now() : null,
                            })
                          }
                        >
                          {task.doneAt === null ? (
                            <>
                              <Check size={14} />
                              Mark done
                            </>
                          ) : (
                            "Reopen task"
                          )}
                        </button>
                      </footer>
                    </article>
                  </li>
                ))}
            </ol>
          )}
          {view === "archive" && !!state.legacyActivity.length && (
            <section
              className="legacy-history"
              aria-label="Earlier demo activity"
            >
              <h3>Earlier demo activity</h3>
              <p>
                Preserved from the previous version. It did not save task
                prompts or per-task review status. Older entries already removed
                by its eight-entry limit cannot be recovered.
              </p>
              <ol>
                {state.legacyActivity.map((entry, i) => (
                  <li key={i}>{entry}</li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </section>
  );
}
