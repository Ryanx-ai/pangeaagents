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
} from "lucide-react";
import Brand from "./Brand";
import Sprite, { type Outfit } from "./Sprite";
import Modal from "./Modal";
type Agent = {
  id: string;
  name: string;
  role: string;
  outfit: Outfit;
  gmail: boolean;
};
const manager: Agent = {
  id: "ryan",
  name: "Ryan",
  role: "Your manager. Assigns work, checks progress, and keeps your team moving.",
  outfit: "manager",
  gmail: false,
};
const KEY = "pangea-demo-v1";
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
function readAgents(): Agent[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}").agents;
    if (!Array.isArray(v)) return [];
    return v
      .filter(
        (a) =>
          a &&
          typeof a.id === "string" &&
          a.id !== "ryan" &&
          typeof a.name === "string" &&
          a.name.length <= 32 &&
          typeof a.role === "string" &&
          a.role.length <= 300 &&
          ["manager", "casual", "creative"].includes(a.outfit) &&
          typeof a.gmail === "boolean",
      )
      .slice(0, 2);
  } catch {
    return [];
  }
}
export default function Workspace() {
  const [agents, setAgents] = useState<Agent[]>([]),
    [loaded, setLoaded] = useState(false),
    [selected, setSelected] = useState("ryan"),
    [creating, setCreating] = useState(false),
    [connecting, setConnecting] = useState(false),
    [tour, setTour] = useState<number | null>(null),
    [notice, setNotice] = useState(""),
    [running, setRunning] = useState<string | null>(null),
    [activity, setActivity] = useState<string[]>([
      "Ryan is ready. Create an agent to begin.",
    ]),
    [done, setDone] = useState<string[]>([]),
    [resetting, setResetting] = useState(false),
    [xp, setXp] = useState(0),
    [storageError, setStorageError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const savedAgents = readAgents();
    setAgents(savedAgents);
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (Number.isSafeInteger(data.xp) && data.xp >= 0) setXp(data.xp);
      if (Array.isArray(data.done))
        setDone(
          data.done.filter((v: unknown) => typeof v === "string").slice(0, 3),
        );
      if (
        Array.isArray(data.activity) &&
        data.activity.every(
          (v: unknown) => typeof v === "string" && v.length < 600,
        )
      )
        setActivity(data.activity.slice(0, 8));
      else if (savedAgents.length)
        setActivity([
          "Your team is ready. Select an agent to run a sample task.",
        ]);
    } catch {}
    setLoaded(true);
    try {
      if (!localStorage.getItem("pangea-tour-seen")) setTour(0);
    } catch {
      setTour(0);
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const current =
    [manager, ...agents].find((a) => a.id === selected) || manager;
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ agents, done, xp, activity }));
      setStorageError("");
    } catch {
      setStorageError(
        "Browser storage is unavailable. Changes will last for this visit.",
      );
    }
  }, [agents, done, xp, activity, loaded]);
  function save(next: Agent[]) {
    setAgents(next);
  }
  function dismissTour() {
    setTour(null);
    try {
      localStorage.setItem("pangea-tour-seen", "1");
    } catch {}
  }
  function create(agent: Agent) {
    if (agents.length >= 2) return;
    save([...agents, agent]);
    setSelected(agent.id);
    setCreating(false);
    setActivity((v) => [`${agent.name} joined your office.`, ...v]);
    setNotice(`${agent.name} is ready. Try a sample task.`);
  }
  function connect() {
    save(agents.map((a) => (a.id === current.id ? { ...a, gmail: true } : a)));
    setConnecting(false);
    setNotice("Gmail demo connected. No account was accessed.");
  }
  function run() {
    if (running) return;
    const who = current;
    setRunning(who.id);
    setNotice("");
    setActivity((v) => [
      `${who.name}: ${who.gmail ? "sorting sample messages" : "planning a sample task"}…`,
      ...v,
    ]);
    timer.current = setTimeout(() => {
      setRunning(null);
      setDone((v) => (v.includes(who.id) ? v : [...v, who.id]));
      setActivity((v) =>
        [
          `${who.name}: ${who.gmail ? "3 sample emails sorted. 1 reply drafted. Nothing sent." : "sample plan ready: review priorities, draft an update, check progress."}`,
          ...v,
        ].slice(0, 8),
      );
      setXp((v) => v + 25);
      setNotice("Sample task complete. +25 demo XP");
    }, 2200);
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
            disabled={!loaded || agents.length >= 2}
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
                className={`office-agent manager-position ${selected === "ryan" ? "selected" : ""}`}
                onClick={() => setSelected("ryan")}
                aria-label="Select Ryan, your manager"
              >
                <Sprite size={140} working={running === "ryan"} />
                <span className="nameplate">
                  Ryan <b>Manager</b>
                </span>
              </button>
              {agents.map((agent, index) => (
                <button
                  key={agent.id}
                  className={`office-agent agent-position-${index} ${selected === agent.id ? "selected" : ""}`}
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
                    <b>{done.includes(agent.id) ? "Task complete" : "Ready"}</b>
                  </span>
                </button>
              ))}
              {agents.length < 2 && (
                <button
                  className={`office-add slot-${agents.length}`}
                  onClick={() => setCreating(true)}
                  disabled={!loaded}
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
                  onClick={() =>
                    current.gmail
                      ? save(
                          agents.map((a) =>
                            a.id === current.id ? { ...a, gmail: false } : a,
                          ),
                        )
                      : setConnecting(true)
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
                disabled={!!running}
                onClick={run}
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
          </div>
        )}
        {notice && (
          <div role="status" className="notice">
            {notice}
          </div>
        )}
        <section className="activity">
          <div>
            <h2>Office activity</h2>
            <span>Sample actions only</span>
          </div>
          <ol aria-live="polite">
            {activity.map((item, i) => (
              <li key={`${i}-${item}`}>
                <span className="activity-dot" />
                {item}
                <span>{i === 0 ? "Just now" : "Earlier"}</span>
              </li>
            ))}
          </ol>
        </section>
        <div className="workspace-footer">
          <span>
            {storageError ? "Changes are not saved." : "Saved in this browser."}{" "}
            No live integrations.
          </span>
          <button className="text-button" onClick={() => setResetting(true)}>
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
            onAllow={connect}
            onSkip={() => setConnecting(false)}
          />
        </Modal>
      )}
      {resetting && (
        <Modal title="Reset demo" onClose={() => setResetting(false)}>
          <h2>Start fresh?</h2>
          <p>
            This removes your created agents and sample activity from this
            browser.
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
              onClick={() => {
                if (timer.current) clearTimeout(timer.current);
                setRunning(null);
                save([]);
                setSelected("ryan");
                setDone([]);
                setXp(0);
                setActivity(["Ryan is ready. Create an agent to begin."]);
                setNotice("Demo reset.");
                setResetting(false);
              }}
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
