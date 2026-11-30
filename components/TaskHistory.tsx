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
import type { DemoState, Task } from "../lib/demo-history";
type Props = {
  state: DemoState;
  loaded: boolean;
  busy: boolean;
  changeTask: (
    id: string,
    change: Partial<Pick<Task, "doneAt" | "promptView">>,
  ) => Promise<boolean>;
};
export default function TaskHistory({
  state,
  loaded,
  busy,
  changeTask,
}: Props) {
  const [open, setOpen] = useState(true);
  const unresolved = state.tasks.filter((t) => t.doneAt === null).length;
  function download() {
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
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
          <p>Simulated outputs stay here until you reset this demo.</p>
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
          {!loaded ? (
            <p className="history-empty">
              History is unavailable. Check the storage notice above.
            </p>
          ) : !state.tasks.length ? (
            <p className="history-empty">
              No tasks yet. Send a demo prompt or run a sample task.
            </p>
          ) : (
            <ol className="task-list">
              {[...state.tasks].reverse().map((task) => (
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
                          Preparing a sample response. You can leave and return;
                          this task is saved.
                        </p>
                      ) : (
                        <p>{task.output}</p>
                      )}
                    </div>
                    <footer>
                      <span>
                        {task.doneAt === null
                          ? "Highlighted until you mark this task done."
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
          {!!state.legacyActivity.length && (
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
