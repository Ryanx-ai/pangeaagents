"use client";
import { useEffect, useState, type FormEvent } from "react";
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
} from "lucide-react";
import Brand from "./Brand";
import Sprite, { type Outfit } from "./Sprite";
import Modal from "./Modal";
import useDemoHistory from "./useDemoHistory";
import TaskHistory from "./TaskHistory";
import { EMPTY_STATE, type Agent, type Task } from "../lib/demo-history";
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
    body: "Choose Create agent. Give them a name, a job, and an outfit.",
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
  } = useDemoHistory();
  const { agents, tasks, xp } = state;
  const [selected, setSelected] = useState("ryan"),
    [creating, setCreating] = useState(false),
    [connecting, setConnecting] = useState(false),
    [tour, setTour] = useState<number | null>(null),
    [notice, setNotice] = useState(""),
    [resetting, setResetting] = useState(false),
    [prompt, setPrompt] = useState("");
  const running = tasks.find((t) => t.status === "running")?.agentId;
  const unfinished = (id: string) =>
    tasks.filter((t) => t.agentId === id && t.doneAt === null).length;
  const current =
    [manager, ...agents].find((a) => a.id === selected) || manager;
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
      setSelected(agent.id);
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
  function outputFor(who: Agent) {
    return who.gmail
      ? `Sample inbox review\n\n1. Priority: a sample meeting request needs a reply.\n2. Follow-up: a sample project update is ready to review.\n3. Reference: a sample newsletter is filed for later.\n\nSample reply: “Thanks for the update. I’ll review the details and get back to you.”\n\nThis is a canned demonstration. No inbox was read and nothing was sent.`
      : `Sample plan\n\n1. Review the request and choose one priority.\n2. Prepare a draft for your review.\n3. Check the result and decide the next step.\n\nThis is a canned demonstration, not AI-generated work. No external action was taken.`;
  }
  async function run(text?: string) {
    if (!loaded || busy || running) return;
    const who = current,
      content = (
        text ||
        (who.gmail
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
        output: outputFor(who),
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
      setPrompt("");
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
  async function reset() {
    const saved = await transact(() => EMPTY_STATE());
    if (saved) {
      setSelected("ryan");
      setPrompt("");
      setNotice("Demo reset.");
      setResetting(false);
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
    <div className="workspace">
      <header className="workspace-header">
        <Brand />
        <div className="workspace-title">
          My office <span className="pill">Free</span>
        </div>
        <div className="workspace-actions">
          <span className="demo-badge">
            <i /> Demo mode
          </span>
          <button
            className="icon-button"
            aria-label="Getting started"
            onClick={() => setTour(0)}
          >
            <HelpCircle size={20} />
          </button>
          <button
            className="icon-button"
            aria-label="Sign out"
            disabled={busy}
            onClick={logout}
          >
            <LogOut size={19} />
          </button>
        </div>
      </header>
      <main className="workspace-main">
        <div className="workspace-heading">
          <div>
            <div className="status-label">
              <i /> Your team is ready
            </div>
            <h1>A good day to build.</h1>
            <p>Give your next teammate a job.</p>
          </div>
          <button
            className="button dark"
            disabled={!loaded || busy || agents.length >= 2}
            onClick={() => setCreating(true)}
          >
            <Plus size={18} />
            {agents.length >= 2 ? "Free team complete" : "Create agent"}
          </button>
        </div>
        <div className="workspace-grid">
          <section className="office-panel" aria-label="Your visual office">
            <div className="office-toolbar">
              <span>
                <Users size={16} /> Pangea HQ
              </span>
              <span>{agents.length + 1} / 3 agents</span>
            </div>
            <div className="workspace-scene">
              <img
                src="/pangea-agents/office/pangea-office-day.webp"
                alt="Single-floor Pangea office with three desks"
              />
              <button
                className={`office-agent manager-position ${unfinished("ryan") ? "needs-review" : ""} ${selected === "ryan" ? "selected" : ""}`}
                onClick={() => setSelected("ryan")}
                aria-label="Select Ryan, your manager"
              >
                <Sprite size={140} working={running === "ryan"} />
                <span className="nameplate">
                  Ryan{" "}
                  <b>
                    {unfinished("ryan")
                      ? `${unfinished("ryan")} unfinished`
                      : "Manager"}
                  </b>
                </span>
              </button>
              {agents.map((agent, index) => (
                <button
                  key={agent.id}
                  className={`office-agent agent-position-${index} ${unfinished(agent.id) ? "needs-review" : ""} ${selected === agent.id ? "selected" : ""}`}
                  onClick={() => setSelected(agent.id)}
                  aria-label={`Select ${agent.name}`}
                >
                  <Sprite
                    outfit={agent.outfit}
                    size={140}
                    working={running === agent.id}
                  />
                  <span className="nameplate">
                    {agent.name}
                    <b>
                      {unfinished(agent.id)
                        ? `${unfinished(agent.id)} unfinished`
                        : "Ready"}
                    </b>
                  </span>
                </button>
              ))}
              {agents.length < 2 && (
                <button
                  className={`office-add slot-${agents.length}`}
                  onClick={() => setCreating(true)}
                  disabled={!loaded || busy}
                >
                  <Plus size={25} />
                  <span>Your next hire</span>
                </button>
              )}
              <span className="office-mode">
                Demo office. Real personality.
              </span>
            </div>
            <div className="office-progress">
              <span>Office level {1 + Math.floor(xp / 100)}</span>
              <div className="xp-track">
                <span style={{ width: `${xp % 100}%` }} />
              </div>
              <span>{xp % 100} / 100 XP</span>
            </div>
          </section>
          <aside className="agent-panel">
            <div className="agent-summary">
              <span className="pill">
                {current.id === "ryan" ? "Agent manager" : "Your agent"}
              </span>
              <Sprite
                outfit={current.outfit}
                size={126}
                working={running === current.id}
              />
              <h2>{current.name}</h2>
              <p>{current.role}</p>
            </div>
            <div className="agent-tools">
              <h3>Connections</h3>
              {current.id === "ryan" ? (
                <p className="muted">
                  Ryan manages your team. Add connections to the agents you
                  create.
                </p>
              ) : (
                <button
                  className="connection-row"
                  disabled={!loaded || busy}
                  onClick={() =>
                    current.gmail ? void connection(false) : setConnecting(true)
                  }
                >
                  <Mail size={21} />
                  <span>
                    Gmail
                    <small>
                      {current.gmail
                        ? "Demo connected • click to disconnect"
                        : "Try a demo connection"}
                    </small>
                  </span>
                  {current.gmail ? <Unplug size={17} /> : <Plus size={17} />}
                </button>
              )}
              <button
                className="button dark full"
                disabled={!loaded || busy || !!running}
                onClick={() => void run()}
              >
                <Play size={16} />
                {running === current.id
                  ? "Working on a sample…"
                  : running
                    ? "Another agent is working"
                    : "Run sample task"}
              </button>
              <p className="tiny">Simulated task. No messages sent.</p>
            </div>
          </aside>
        </div>
        {storageError && (
          <div role="alert" className="notice">
            {storageError}
            <button className="text-button" onClick={refresh}>
              Retry storage
            </button>
            <button className="text-button" onClick={backupSavedData}>
              Download saved data
            </button>
          </div>
        )}
        {notice && (
          <div role="status" className="notice">
            {notice}
          </div>
        )}
        <form
          className="demo-composer"
          onSubmit={(e) => {
            e.preventDefault();
            void run(prompt);
          }}
        >
          <div>
            <label htmlFor="demo-prompt">
              Send {current.name} a demo prompt
            </label>
            <span>Simulated response only</span>
          </div>
          <textarea
            id="demo-prompt"
            rows={3}
            maxLength={2000}
            placeholder="What would you like this agent to work on?"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={!loaded || busy}
          />
          <div>
            <span>{prompt.length} / 2,000</span>
            <button
              className="button dark small"
              disabled={!loaded || busy || !!running || !prompt.trim()}
            >
              {busy ? "Saving…" : "Send demo prompt"} <ArrowRight size={15} />
            </button>
          </div>
        </form>
        <TaskHistory
          state={state}
          loaded={loaded}
          busy={busy}
          changeTask={changeTask}
        />
        <div className="workspace-footer">
          <span>
            {storageError
              ? "Last change could not be saved."
              : loaded
                ? "History saved in this browser."
                : "Loading history…"}{" "}
            No live integrations.
          </span>
          <button
            className="text-button"
            disabled={!loaded || busy}
            onClick={() => setResetting(true)}
          >
            <RotateCcw size={14} /> Reset demo
          </button>
        </div>
      </main>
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
            keep a copy. An earlier-version backup, if present, is kept.
          </p>
          <div className="modal-actions">
            <button
              className="button outline"
              onClick={() => setResetting(false)}
            >
              Keep my team
            </button>
            <button
              className="button dark"
              disabled={busy}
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
