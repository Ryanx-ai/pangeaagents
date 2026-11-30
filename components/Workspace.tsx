"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Plus,
  ArrowRight,
  ArrowLeft,
  Check,
  Mail,
  Play,
  LogOut,
  HelpCircle,
  Users,
  ChevronRight,
  RotateCcw,
  Unplug,
  Activity,
  GitBranch,
  ClipboardList,
  Settings,
  Star,
  Sun,
  Moon,
  Maximize,
  Minimize,
  Pause,
  X,
  Shirt,
  Info,
  MessageCircle,
  ArrowUpRight,
  Search,
} from "lucide-react";
import Brand from "./Brand";
import Sprite, { type Outfit } from "./Sprite";
import Modal from "./Modal";
import useDemoHistory from "./useDemoHistory";
import TaskHistory from "./TaskHistory";
import {
  WorkflowPanel,
  BlackboardPanel,
  SettingsPanel,
  type WorkflowScenario,
} from "./OfficeTools";
import useOfficePreferences from "./useOfficePreferences";
import "./office-hq.css";
import {
  readDemoSnapshot,
  reviewableTaskIds,
  markCapturedTasksDone,
  type BulkReviewScope,
  type DemoSnapshot,
  type Agent,
  type Task,
} from "../lib/demo-history";
const manager: Agent = {
  id: "ryan",
  name: "Ryan",
  role: "Your manager. Assigns work, checks progress, and keeps your team moving.",
  outfit: "manager",
  gmail: false,
};
const tourSteps = [
  {
    title: "Meet your manager",
    body: "Ryan keeps your team moving. Select him in the office to see his role.",
  },
  {
    title: "Make your first hire",
    body: "Choose Hire in the dock. Give your agent a name, a job, and an outfit.",
  },
  {
    title: "Try a connection",
    body: "Preview the Gmail permission flow, then run a sample task. Everything stays in this demo.",
  },
];
export default function Workspace() {
  const {
    state,
    loaded,
    error: storageError,
    busy,
    transact,
    refresh,
    resetConfirmed,
  } = useDemoHistory();
  const { agents, tasks, xp } = state;
  const {
    preferences,
    update: updatePreferences,
    error: preferenceError,
    refresh: refreshPreferences,
  } = useOfficePreferences();
  const [chatOpen, setChatOpen] = useState(true),
    [panel, setPanel] = useState<
      "activity" | "workflows" | "reviews" | "blackboard" | "settings" | null
    >(null),
    [profileOpen, setProfileOpen] = useState(false),
    [wideChat, setWideChat] = useState(false),
    [fullscreen, setFullscreen] = useState(false),
    [reviewFilter, setReviewFilter] = useState("all"),
    [activityQuery, setActivityQuery] = useState("");
  const shell = useRef<HTMLDivElement>(null);
  const chatScroll = useRef<HTMLDivElement>(null);
  const bulkReviewPending = useRef(false);
  const reviewReadyCount = reviewableTaskIds(state, { mode: "reviews" }).length;
  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (panel) setPanel(null);
      else setChatOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [panel]);
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shell.current?.requestFullscreen();
    } catch {
      setNotice("Fullscreen is unavailable in this browser.");
    }
  }
  function choose(id: string) {
    setSelected(id);
    setChatOpen(true);
    setPanel(null);
  }
  function openPanel(next: typeof panel) {
    setPanel((p) => (p === next ? null : next));
    setChatOpen(false);
  }
  function exportHistory() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "pangea-demo-history.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  const [selected, setSelected] = useState("ryan"),
    [creating, setCreating] = useState(false),
    [connecting, setConnecting] = useState(false),
    [tour, setTour] = useState<number | null>(null),
    [notice, setNotice] = useState(""),
    [resetting, setResetting] = useState(false),
    [resetSnapshot, setResetSnapshot] = useState<DemoSnapshot | null>(null),
    [resetError, setResetError] = useState(""),
    [drafts, setDrafts] = useState<Record<string, string>>({});
  const running = tasks.find((t) => t.status === "running")?.agentId;
  const unfinished = (id: string) =>
    tasks.filter((t) => t.agentId === id && t.doneAt === null).length;
  const current =
    [manager, ...agents].find((a) => a.id === selected) || manager;
  useEffect(() => {
    if (!chatOpen) return;
    const frame = requestAnimationFrame(() => {
      const scroller = chatScroll.current;
      const history = scroller?.querySelector<HTMLElement>(".task-history");
      if (scroller && history)
        scroller.scrollTop = Math.max(0, history.offsetTop - 12);
    });
    return () => cancelAnimationFrame(frame);
  }, [selected, tasks.length, chatOpen]);
  const prompt = drafts[current.id] || "";
  function setPrompt(value: string) {
    setDrafts((v) => ({ ...v, [current.id]: value }));
  }
  useEffect(() => {
    try {
      if (!localStorage.getItem("pangea-tour-seen")) setTour(0);
    } catch {
      setTour(0);
    }
  }, []);
  function dismissTour() {
    setTour(null);
    try {
      localStorage.setItem("pangea-tour-seen", "1");
    } catch {}
  }
  async function create(agent: Agent) {
    const saved = await transact((s) => {
      if (s.agents.length >= 2) throw new Error("Your free team is full.");
      return { ...s, agents: [...s.agents, agent] };
    });
    if (saved) {
      choose(agent.id);
      setCreating(false);
      setNotice(`${agent.name} is ready. Try a demo prompt.`);
    }
  }
  async function connection(gmail: boolean) {
    const id = current.id;
    const saved = await transact((s) => ({
      ...s,
      agents: s.agents.map((a) => (a.id === id ? { ...a, gmail } : a)),
    }));
    if (saved) {
      setConnecting(false);
      setNotice(
        gmail
          ? "Gmail demo connected. No account was accessed."
          : "Gmail demo disconnected.",
      );
    }
  }
  function outputFor(scenario: WorkflowScenario) {
    return scenario === "inbox"
      ? `Sample inbox review\n\n1. Priority: a sample meeting request needs a reply.\n2. Follow-up: a sample project update is ready to review.\n3. Reference: a sample newsletter is filed for later.\n\nSample reply: “Thanks for the update. I’ll review the details and get back to you.”\n\nThis is a canned demonstration. No inbox was read and nothing was sent.`
      : `Sample plan\n\n1. Review the request and choose one priority.\n2. Prepare a draft for your review.\n3. Check the result and decide the next step.\n\nThis is a canned demonstration, not AI-generated work. No external action was taken.`;
  }
  async function run(
    text?: string,
    workflow?: { agentId: string; scenario: WorkflowScenario },
  ) {
    if (!loaded || busy || running) return;
    const who = workflow
      ? [manager, ...agents].find((a) => a.id === workflow.agentId)
      : current;
    if (!who) return;
    const scenario = workflow?.scenario ?? (who.gmail ? "inbox" : "plan"),
      content = (
        text ||
        (scenario === "inbox"
          ? "Sort sample emails and prepare a reply."
          : "Plan a sample task and list the next steps.")
      ).trim();
    if (!content) return;
    const now = Date.now(),
      task: Task = {
        id: crypto.randomUUID(),
        agentId: who.id,
        agentName: who.name,
        prompt: content,
        output: outputFor(scenario),
        status: "running",
        createdAt: now,
        readyAt: now + 2200,
        doneAt: null,
        promptView: "expanded",
      };
    const saved = await transact((s) => {
      if (s.tasks.some((t) => t.status === "running"))
        throw new Error("A sample task is still running. Try again shortly.");
      if (who.id !== "ryan" && !s.agents.some((a) => a.id === who.id))
        throw new Error("This agent is no longer in the office.");
      return { ...s, tasks: [...s.tasks, task] };
    });
    if (saved) {
      setDrafts((v) => ({ ...v, [who.id]: "" }));
      setNotice(
        "Demo task saved. Its output will stay highlighted until you mark it done.",
      );
    }
  }
  async function changeTask(
    id: string,
    change: Partial<Pick<Task, "doneAt" | "promptView">>,
  ) {
    return transact((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...change } : t)),
    }));
  }
  async function markAllDone(scope: BulkReviewScope) {
    if (!loaded || busy || bulkReviewPending.current) return false;
    const capturedIds = reviewableTaskIds(state, scope);
    if (!capturedIds.length) return false;
    bulkReviewPending.current = true;
    let markedCount = 0;
    try {
      const saved = await transact((latest) => {
        const result = markCapturedTasksDone(
          latest,
          capturedIds,
          scope,
          Date.now(),
        );
        markedCount = result.markedCount;
        return result.state;
      });
      if (saved)
        setNotice(
          markedCount
            ? `${markedCount} ${scope.mode === "archive" ? "archived " : ""}task${markedCount === 1 ? "" : "s"} marked done.`
            : "No finished tasks remain eligible for this review.",
        );
      return saved;
    } finally {
      bulkReviewPending.current = false;
    }
  }
  function requestReset() {
    setResetError("");
    try {
      setResetSnapshot(readDemoSnapshot(localStorage));
    } catch (error) {
      setResetSnapshot(null);
      setResetError(
        error instanceof Error
          ? error.message
          : "Saved data cannot be accessed. Enable browser storage and try again.",
      );
    }
    setResetting(true);
  }
  async function reset() {
    if (!resetSnapshot) return;
    const saved = await resetConfirmed(resetSnapshot);
    if (saved) {
      setSelected("ryan");
      setDrafts({});
      setNotice("Demo reset.");
      setResetting(false);
      setResetSnapshot(null);
    }
  }
  function backupSavedData() {
    try {
      const data = {
        current: localStorage.getItem("pangea-demo-v2"),
        previous: localStorage.getItem("pangea-demo-v1"),
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "pangea-saved-data-backup.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      setNotice(
        "This browser is blocking access to saved data. Enable storage access to download a backup.",
      );
    }
  }
  async function logout() {
    try {
      const res = await fetch("/pangea-agents/api/access", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!res.ok) throw new Error();
      window.location.assign("/pangea-agents");
    } catch {
      setNotice("Could not sign out. Try again.");
    }
  }
  return (
    <div
      ref={shell}
      className={`workspace hq-shell ${preferences.paused ? "is-paused" : ""}`}
    >
      <header className="hq-topbar">
        <Brand />
        <div className="hq-office-title">
          <span>Pangea HQ</span>
          <span className="pill">Public test</span>
        </div>
        <div className="hq-top-actions">
          <span className="hq-status">
            <i />
            Simulation online
          </span>
          <button
            className="icon-button"
            aria-label={
              preferences.lighting === "night"
                ? "Switch to daylight"
                : "Switch to night"
            }
            onClick={() =>
              void updatePreferences({
                lighting: preferences.lighting === "night" ? "day" : "night",
              })
            }
          >
            {preferences.lighting === "night" ? (
              <Moon size={18} />
            ) : (
              <Sun size={18} />
            )}
          </button>
          <button
            className="icon-button"
            aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            onClick={() => void toggleFullscreen()}
          >
            {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
          <button
            className="icon-button"
            aria-label="Getting started"
            onClick={() => setTour(0)}
          >
            <HelpCircle size={19} />
          </button>
          <button
            className="icon-button"
            disabled={busy}
            aria-label="Sign out"
            onClick={logout}
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <main className="hq-stage">
        <div
          className="hq-world"
          onClick={(e) => {
            if (
              e.target === e.currentTarget ||
              e.target instanceof HTMLImageElement
            ) {
              setChatOpen(false);
              setPanel(null);
            }
          }}
        >
          <img
            className="hq-background"
            src={`/pangea-agents/office/pangea-office-${preferences.lighting}.webp`}
            alt="Single-floor Pangea office with three desks"
          />
          {[manager, ...agents].map((agent, index) => (
            <button
              key={agent.id}
              className={`office-agent hq-actor hq-seat-${index} ${selected === agent.id && chatOpen ? "selected" : ""} ${unfinished(agent.id) ? "needs-review" : ""}`}
              onClick={() => choose(agent.id)}
              aria-label={
                agent.id === "ryan"
                  ? "Select Ryan, your manager"
                  : `Select ${agent.name}`
              }
            >
              <Sprite
                outfit={
                  agent.id === "ryan" ? preferences.managerOutfit : agent.outfit
                }
                working={running === agent.id}
              />
              <span className="nameplate">
                {agent.name}
                <b>
                  {running === agent.id
                    ? "Simulating…"
                    : unfinished(agent.id)
                      ? `${unfinished(agent.id)} unfinished`
                      : agent.id === "ryan"
                        ? "Manager"
                        : "Ready"}
                </b>
              </span>
            </button>
          ))}
          {agents.length < 2 && (
            <button
              className={`hq-add-seat empty-${agents.length}`}
              aria-label="Hire your next agent"
              disabled={!loaded || busy}
              onClick={() => setCreating(true)}
            >
              <Plus size={25} />
              <span>Your next hire</span>
            </button>
          )}
        </div>
        <div className="hq-level">
          <Star size={17} />
          <div>
            <b>LEVEL {1 + Math.floor(xp / 100)}</b>
            <span>{xp % 100} / 100 XP</span>
          </div>
          <div className="hq-xp">
            <span style={{ width: `${xp % 100}%` }} />
          </div>
        </div>
        <div className="hq-demo-note">Demo office. No live integrations.</div>
        {chatOpen && (
          <section
            className={`hq-window hq-chat ${tasks.some((t) => t.agentId === current.id) ? "has-tasks" : ""} ${wideChat ? "wide" : ""}`}
            aria-label={`${current.name} chat`}
          >
            <header className="hq-window-header">
              <button
                className="hq-profile-button"
                aria-label={`View ${current.name} profile`}
                onClick={() => setProfileOpen(true)}
              >
                <Sprite
                  outfit={
                    current.id === "ryan"
                      ? preferences.managerOutfit
                      : current.outfit
                  }
                  size={48}
                  still
                />
                <div>
                  <h2>{current.name}</h2>
                  <span>
                    {running === current.id
                      ? "Simulating"
                      : unfinished(current.id)
                        ? `${unfinished(current.id)} to review`
                        : current.id === "ryan"
                          ? "Agent manager"
                          : "Ready for work"}
                  </span>
                </div>
              </button>
              <div>
                <button
                  className="icon-button"
                  aria-label={`Dress ${current.name}`}
                  onClick={() => setProfileOpen(true)}
                >
                  <Shirt size={17} />
                </button>
                <button
                  className="icon-button"
                  aria-label={wideChat ? "Compact chat" : "Expand chat"}
                  onClick={() => setWideChat((v) => !v)}
                >
                  {wideChat ? <Minimize size={16} /> : <Maximize size={16} />}
                </button>
                <button
                  className="icon-button"
                  aria-label="Close chat"
                  onClick={() => setChatOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
            </header>
            <div ref={chatScroll} className="hq-chat-scroll">
              <div className="hq-agent-about">
                <p>{current.role}</p>
                {current.id === "ryan" ? (
                  <div className="hq-resource-row">
                    <button onClick={() => openPanel("workflows")}>
                      <GitBranch size={14} />
                      Workflows
                    </button>
                    <button onClick={() => openPanel("blackboard")}>
                      <ClipboardList size={14} />
                      Blackboard
                    </button>
                    <button onClick={() => openPanel("reviews")}>
                      <Star size={14} />
                      Review queue
                    </button>
                  </div>
                ) : (
                  <button
                    className="connection-row"
                    disabled={!loaded || busy}
                    onClick={() =>
                      current.gmail
                        ? void connection(false)
                        : setConnecting(true)
                    }
                  >
                    <Mail size={18} />
                    <span>
                      Gmail
                      <small>
                        {current.gmail
                          ? "Demo connected • click to disconnect"
                          : "Try a demo connection"}
                      </small>
                    </span>
                    {current.gmail ? <Unplug size={15} /> : <Plus size={15} />}
                  </button>
                )}
              </div>
              <TaskHistory
                globalState={state}
                state={{
                  ...state,
                  tasks: tasks.filter((t) => t.agentId === current.id),
                  legacyActivity: [],
                }}
                loaded={loaded}
                busy={busy}
                changeTask={changeTask}
                archiveReview={{
                  agentId: current.id,
                  onMarkAllDone: () =>
                    markAllDone({ mode: "archive", agentId: current.id }),
                }}
              />
              <button
                className="hq-sample-button"
                disabled={!loaded || busy || !!running}
                onClick={() => void run()}
              >
                <Play size={14} />
                {running === current.id
                  ? "Working on a sample…"
                  : running
                    ? "Another agent is working"
                    : "Run sample task"}
              </button>
            </div>
            <form
              className="demo-composer hq-composer"
              onSubmit={(e) => {
                e.preventDefault();
                void run(prompt);
              }}
            >
              <label className="sr-only" htmlFor="demo-prompt">
                Send {current.name} a demo prompt
              </label>
              <textarea
                id="demo-prompt"
                rows={2}
                maxLength={2000}
                placeholder={`Message ${current.name}…`}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={!loaded || busy}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <div>
                <span>
                  <i />
                  Mock response only
                </span>
                <button
                  className="button dark small"
                  disabled={!loaded || busy || !!running || !prompt.trim()}
                >
                  {busy ? "Saving…" : "Send demo prompt"}
                  <ArrowRight size={15} />
                </button>
              </div>
            </form>
          </section>
        )}
        {panel && (
          <section
            className={`hq-window hq-utility hq-${panel}`}
            role="dialog"
            aria-label={`${panel} panel`}
          >
            <header className="hq-window-header">
              <h2>
                {panel === "reviews"
                  ? "Reviews & outputs"
                  : panel === "blackboard"
                    ? "Blackboard"
                    : panel === "workflows"
                      ? "Workflows"
                      : panel === "settings"
                        ? "Office settings"
                        : "Office activity"}
              </h2>
              <button
                className="icon-button"
                aria-label="Close panel"
                onClick={() => setPanel(null)}
              >
                <X size={19} />
              </button>
            </header>
            <div className="hq-utility-scroll">
              {panel === "workflows" && (
                <WorkflowPanel
                  agents={agents}
                  running={running}
                  onSelect={(id) => setSelected(id)}
                  onRun={(agentId, scenario) =>
                    void run(undefined, { agentId, scenario })
                  }
                  busy={busy || !loaded || !!running}
                />
              )}
              {panel === "blackboard" && <BlackboardPanel />}
              {panel === "settings" && (
                <SettingsPanel
                  lighting={preferences.lighting}
                  onLighting={(v) => void updatePreferences({ lighting: v })}
                  paused={preferences.paused}
                  onPaused={() =>
                    void updatePreferences({ paused: !preferences.paused })
                  }
                  onReset={requestReset}
                  onExport={exportHistory}
                />
              )}
              {panel === "reviews" && (
                <>
                  <div className="review-bulk-actions">
                    <button
                      type="button"
                      className="button outline small history-bulk-action"
                      disabled={!loaded || busy || reviewReadyCount === 0}
                      aria-label={busy ? "Saving reviewed tasks" : `Mark all ${reviewReadyCount} finished tasks across all agents done`}
                      aria-busy={busy}
                      onClick={() => void markAllDone({ mode: "reviews" })}
                    >
                      <Check size={15} aria-hidden="true" />
                      {busy ? "Saving…" : <>Mark all done <span>({reviewReadyCount})</span></>}
                    </button>
                    <p>All agents · Recent and Archive</p>
                    <p className="review-retention">Reviewed archives over 30 days old can expire.</p>
                  </div>
                  <div className="hq-filter-tabs">
                    {["all", "unfinished", "done"].map((f) => (
                      <button
                        key={f}
                        aria-pressed={reviewFilter === f}
                        onClick={() => setReviewFilter(f)}
                      >
                        {f === "all"
                          ? "All outputs"
                          : f === "unfinished"
                            ? "To review"
                            : "Done"}
                      </button>
                    ))}
                  </div>
                  <TaskHistory
                    globalState={state}
                    state={{
                      ...state,
                      tasks: tasks.filter(
                        (t) =>
                          reviewFilter === "all" ||
                          (reviewFilter === "done"
                            ? t.doneAt !== null
                            : t.doneAt === null),
                      ),
                    }}
                    loaded={loaded}
                    busy={busy}
                    changeTask={changeTask}
                  />
                </>
              )}
              {panel === "activity" && (
                <>
                  <label className="hq-search">
                    <Search size={16} />
                    <input
                      aria-label="Search activity"
                      placeholder="Search prompts, outputs, or teammates"
                      value={activityQuery}
                      onChange={(e) => setActivityQuery(e.target.value)}
                    />
                  </label>
                  <TaskHistory
                    globalState={state}
                    state={{
                      ...state,
                      legacyActivity: [],
                      tasks: tasks.filter(
                        (t) =>
                          t.status === "ready" &&
                          `${t.agentName} ${t.prompt} ${t.output}`
                            .toLowerCase()
                            .includes(activityQuery.toLowerCase()),
                      ),
                    }}
                    loaded={loaded}
                    busy={busy}
                    changeTask={changeTask}
                  />
                </>
              )}
            </div>
          </section>
        )}
      </main>
      <footer className="hq-bottom">
        <div className="hq-agent-dock">
          {[manager, ...agents].map((a) => (
            <button
              key={a.id}
              className={`hq-avatar ${selected === a.id && chatOpen ? "active" : ""}`}
              aria-label={`Open ${a.name} chat`}
              onClick={() => choose(a.id)}
            >
              <Sprite
                outfit={a.id === "ryan" ? preferences.managerOutfit : a.outfit}
                size={54}
                still
              />
              <span>{a.name}</span>
              {unfinished(a.id) > 0 && <b>{unfinished(a.id)}</b>}
            </button>
          ))}
          <button
            className="hq-avatar hq-hire"
            aria-label={
              agents.length >= 2 ? "Free team complete" : "Create agent"
            }
            disabled={!loaded || busy || agents.length >= 2}
            onClick={() => setCreating(true)}
          >
            <Plus size={22} />
            <span>Hire</span>
          </button>
          <span className="hq-team-count">{agents.length + 1} / 3 agents</span>
        </div>
        <nav className="hq-dock" aria-label="Office tools">
          <button
            aria-label="Activity"
            aria-pressed={panel === "activity"}
            onClick={() => openPanel("activity")}
          >
            <Activity />
            <span>Activity</span>
          </button>
          <button
            aria-label="Workflows"
            aria-pressed={panel === "workflows"}
            onClick={() => openPanel("workflows")}
          >
            <GitBranch />
            <span>Workflows</span>
          </button>
          <button
            aria-label="Reviews"
            aria-pressed={panel === "reviews"}
            onClick={() => openPanel("reviews")}
          >
            <Star />
            <span>Reviews</span>
            {tasks.filter((t) => t.doneAt === null).length > 0 && (
              <b>{tasks.filter((t) => t.doneAt === null).length}</b>
            )}
          </button>
          <button
            aria-label="Blackboard"
            aria-pressed={panel === "blackboard"}
            onClick={() => openPanel("blackboard")}
          >
            <ClipboardList />
            <span>Blackboard</span>
          </button>
          <button
            aria-label={
              preferences.paused ? "Resume animations" : "Pause animations"
            }
            onClick={() =>
              void updatePreferences({ paused: !preferences.paused })
            }
          >
            {preferences.paused ? <Play /> : <Pause />}
            <span>{preferences.paused ? "Resume" : "Pause"}</span>
          </button>
          <button
            aria-label="Settings"
            aria-pressed={panel === "settings"}
            onClick={() => openPanel("settings")}
          >
            <Settings />
            <span>Settings</span>
          </button>
        </nav>
      </footer>
      {(storageError || preferenceError) && (
        <aside className="hq-error" role="alert">
          {storageError || preferenceError}
          <button
            className="text-button"
            onClick={() => {
              refresh();
              refreshPreferences();
            }}
          >
            Retry storage
          </button>
          <button className="text-button" onClick={backupSavedData}>
            Download saved data
          </button>
        </aside>
      )}
      {notice && !storageError && (
        <button
          className="hq-notice"
          role="status"
          onClick={() => setNotice("")}
        >
          {notice}
          <X size={14} />
        </button>
      )}
      {profileOpen && (
        <Modal
          title={`${current.name} profile`}
          onClose={() => setProfileOpen(false)}
        >
          <div className="hq-character-card">
            <span className="pill">
              {current.id === "ryan" ? "Your manager" : "Your agent"}
            </span>
            <Sprite
              outfit={
                current.id === "ryan"
                  ? preferences.managerOutfit
                  : current.outfit
              }
              size={200}
            />
            <h2>{current.name}</h2>
            <p>{current.role}</p>
            <h3>Wardrobe</h3>
            <div className="hq-outfits">
              {(["manager", "casual", "creative"] as Outfit[]).map((o) => (
                <button
                  key={o}
                  aria-pressed={
                    (current.id === "ryan"
                      ? preferences.managerOutfit
                      : current.outfit) === o
                  }
                  disabled={busy}
                  onClick={() =>
                    current.id === "ryan"
                      ? void updatePreferences({ managerOutfit: o })
                      : void transact((s) => ({
                          ...s,
                          agents: s.agents.map((a) =>
                            a.id === current.id ? { ...a, outfit: o } : a,
                          ),
                        }))
                  }
                >
                  {o === "manager"
                    ? "Suit"
                    : o === "casual"
                      ? "Casual"
                      : "Creative"}
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}
      {tour !== null && (
        <aside className="tour" aria-label="Getting started">
          <div className="tour-count">
            GETTING STARTED <span>{tour + 1} / 3</span>
          </div>
          <h2>{tourSteps[tour].title}</h2>
          <p>{tourSteps[tour].body}</p>
          <div>
            <button className="text-button" onClick={dismissTour}>
              Skip tour
            </button>
            <button
              className="button small dark"
              onClick={() => (tour === 2 ? dismissTour() : setTour(tour + 1))}
            >
              {tour === 2 ? "Got it" : "Next"}
              <ChevronRight size={16} />
            </button>
          </div>
        </aside>
      )}
      {creating && (
        <Creator onClose={() => setCreating(false)} onCreate={create} />
      )}
      {connecting && (
        <Modal
          title="Gmail demo connection"
          onClose={() => setConnecting(false)}
        >
          <ConnectionPrompt
            onAllow={() => void connection(true)}
            onSkip={() => setConnecting(false)}
          />
        </Modal>
      )}
      {resetting && (
        <Modal title="Reset demo" onClose={() => setResetting(false)}>
          <h2>Start fresh?</h2>
          <p>
            This clears your created agents, prompts, outputs and unfinished
            tasks from this demo. Download your history first if you want to
            keep a copy. Unreadable history is also replaced. An earlier-version
            backup, if present, is kept. Blackboard notes and office settings
            stay.
          </p>
          {(resetError || storageError) && (
            <p className="error" role="alert">
              {resetError || storageError}
            </p>
          )}
          <button className="text-button" onClick={backupSavedData}>
            Download saved data
          </button>
          <div className="modal-actions">
            <button
              className="button outline"
              onClick={() => setResetting(false)}
            >
              Keep my team
            </button>
            <button
              className="button dark"
              disabled={busy || !resetSnapshot}
              onClick={() => void reset()}
            >
              Reset demo
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function ConnectionPrompt({
  onAllow,
  onSkip,
}: {
  onAllow: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="connection-prompt">
      <div className="connect-icons">
        <span className="pangea-icon">p.</span>
        <span>+</span>
        <Mail size={34} />
      </div>
      <span className="pill">Mock integration</span>
      <h2>Pangea would like to connect to your Gmail.</h2>
      <p>Preview how your agent would help with email.</p>
      <ul>
        <li>
          <Check size={17} /> Sort sample messages
        </li>
        <li>
          <Check size={17} /> Prepare sample replies
        </li>
      </ul>
      <div className="demo-disclosure">
        No Google sign-in. No inbox access. No emails sent.
      </div>
      <button className="button dark full" type="button" onClick={onAllow}>
        Allow demo connection
      </button>
      <button className="text-button" type="button" onClick={onSkip}>
        Not now
      </button>
    </div>
  );
}
function Creator({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (a: Agent) => void;
}) {
  const [step, setStep] = useState(0),
    [name, setName] = useState(""),
    [role, setRole] = useState(""),
    [outfit, setOutfit] = useState<Outfit>("casual");
  function finish(gmail: boolean) {
    onCreate({
      id: crypto.randomUUID(),
      name: name.trim(),
      role: role.trim(),
      outfit,
      gmail,
    });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim() && role.trim()) setStep(1);
  }
  return (
    <Modal title="Create agent" onClose={onClose}>
      <div className="creator-progress">
        {["Describe", "Dress", "Connect"].map((item, i) => (
          <span key={item} className={i <= step ? "active" : ""}>
            <b>{i < step ? <Check size={13} /> : i + 1}</b>
            {item}
          </span>
        ))}
      </div>
      {step === 0 ? (
        <form onSubmit={submit}>
          <h2>Who’s joining your team?</h2>
          <p>A name and a clear job. That’s your starting point.</p>
          <label htmlFor="agent-name">Agent name</label>
          <input
            autoFocus
            id="agent-name"
            placeholder="e.g. Jenn"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <label htmlFor="agent-role">What should they do?</label>
          <textarea
            id="agent-role"
            placeholder="e.g. Sort my inbox and draft replies for review."
            value={role}
            onChange={(e) => setRole(e.target.value)}
            maxLength={300}
            required
            rows={3}
          />
          <div className="role-presets">
            {[
              "Sort my inbox and draft replies.",
              "Plan my day and track tasks.",
              "Write content and brainstorm ideas.",
            ].map((r, i) => (
              <button key={r} type="button" onClick={() => setRole(r)}>
                {["Inbox assistant", "Planner", "Creative"][i]}
              </button>
            ))}
          </div>
          <button
            className="button dark full"
            disabled={!name.trim() || !role.trim()}
          >
            Choose an outfit <ArrowRight size={17} />
          </button>
        </form>
      ) : step === 1 ? (
        <>
          <h2>Dress for the role.</h2>
          <p>A little character goes a long way.</p>
          <div className="outfit-options">
            {(["casual", "manager", "creative"] as Outfit[]).map((o) => (
              <button
                key={o}
                className={outfit === o ? "chosen" : ""}
                onClick={() => setOutfit(o)}
                aria-pressed={outfit === o}
              >
                <Sprite outfit={o} size={116} />
                <span>
                  {o === "casual"
                    ? "Casual"
                    : o === "manager"
                      ? "Suit"
                      : "Creative"}
                  {outfit === o && <Check size={15} />}
                </span>
              </button>
            ))}
          </div>
          <div className="modal-actions">
            <button className="text-button" onClick={() => setStep(0)}>
              <ArrowLeft size={16} /> Back
            </button>
            <button className="button dark" onClick={() => setStep(2)}>
              Try a connection <ArrowRight size={17} />
            </button>
          </div>
        </>
      ) : (
        <>
          <ConnectionPrompt
            onAllow={() => finish(true)}
            onSkip={() => finish(false)}
          />
          <button className="text-button" onClick={() => setStep(1)}>
            <ArrowLeft size={15} /> Back to outfit
          </button>
        </>
      )}
    </Modal>
  );
}
