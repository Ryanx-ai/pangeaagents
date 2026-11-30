"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  GitBranch,
  List,
  Mail,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  StickyNote,
  Sun,
  Users,
} from "lucide-react";
import type { Agent } from "../lib/demo-history";
import styles from "./OfficeTools.module.css";

export type WorkflowScenario = "inbox" | "plan";
type WorkflowProps = {
  agents: Agent[];
  running: string | undefined;
  onSelect: (id: string) => void;
  onRun: (agentId: string, scenario: WorkflowScenario) => void;
  busy: boolean;
};

export function WorkflowPanel({
  agents,
  running,
  onSelect,
  onRun,
  busy,
}: WorkflowProps) {
  const [scenario, setScenario] = useState<WorkflowScenario>("inbox");
  const [selected, setSelected] = useState("ryan");
  const worker = agents.find((agent) => agent.id === selected);
  const workerId = worker?.id ?? "ryan";
  const select = (id: string) => {
    setSelected(id);
    onSelect(id);
  };
  const inbox = scenario === "inbox";
  return (
    <div className={styles.panel}>
      <div className={styles.intro}>
        <span className={styles.badge}>
          <GitBranch size={14} /> Demo workflow
        </span>
        <p>See how your team hands off a task.</p>
      </div>
      <div
        className={styles.segmented}
        role="group"
        aria-label="Workflow scenario"
      >
        <button
          type="button"
          aria-pressed={inbox}
          onClick={() => setScenario("inbox")}
        >
          <Mail size={15} />
          Inbox triage
        </button>
        <button
          type="button"
          aria-pressed={!inbox}
          onClick={() => setScenario("plan")}
        >
          <CalendarDays size={15} />
          Daily plan
        </button>
      </div>
      <div className={styles.agentPicker}>
        <span>Assign to</span>
        <div role="group" aria-label="Workflow agent">
          <button
            type="button"
            aria-pressed={workerId === "ryan"}
            onClick={() => select("ryan")}
          >
            Ryan
          </button>
          {agents.map((agent) => (
            <button
              key={agent.id}
              type="button"
              aria-pressed={workerId === agent.id}
              onClick={() => select(agent.id)}
            >
              {agent.name}
            </button>
          ))}
        </div>
      </div>
      <div
        className={styles.flow}
        aria-label={`${inbox ? "Inbox triage" : "Daily plan"} workflow`}
      >
        <button
          type="button"
          className={`${styles.node} ${styles.managerNode}`}
          onClick={() => select("ryan")}
        >
          <span className={styles.nodeIcon}>
            <Users size={22} />
          </span>
          <span>
            <strong>Manager Ryan</strong>
            <small>
              {inbox ? "Routes the inbox task" : "Sets the day's priority"}
            </small>
          </span>
          <span className={styles.nodeType}>Manager</span>
        </button>
        <div className={styles.connector}>
          <span /> <ArrowDown size={18} />
          <small>Assign</small>
        </div>
        <button
          type="button"
          className={`${styles.node} ${styles.workerNode}`}
          onClick={() => select(workerId)}
        >
          <span className={styles.nodeIcon}>
            <GitBranch size={22} />
          </span>
          <span>
            <strong>{worker?.name ?? "Ryan"}</strong>
            <small>
              {inbox ? "Sorts sample messages" : "Builds a sample plan"}
            </small>
          </span>
          <span className={styles.nodeType}>Agent</span>
        </button>
        <div className={styles.connector}>
          <span /> <ArrowDown size={18} />
          <small>{inbox ? "Preview connection" : "Prepare"}</small>
        </div>
        <div className={`${styles.node} ${styles.integrationNode}`}>
          <span className={styles.nodeIcon}>
            {inbox ? <Mail size={22} /> : <CalendarDays size={22} />}
          </span>
          <span>
            <strong>{inbox ? "Gmail" : "Daily planner"}</strong>
            <small>
              {inbox ? "Sample inbox only" : "Sample priorities only"}
            </small>
          </span>
          <span className={styles.mockLabel}>Mock</span>
        </div>
        <div className={styles.connector}>
          <span /> <ArrowDown size={18} />
          <small>Return output</small>
        </div>
        <div className={`${styles.node} ${styles.reviewNode}`}>
          <span className={styles.nodeIcon}>
            <CheckCheck size={22} />
          </span>
          <span>
            <strong>Your review</strong>
            <small>Stays highlighted until marked done</small>
          </span>
          <span className={styles.nodeType}>You</span>
        </div>
      </div>
      <div className={styles.workflowRun}>
        <button
          type="button"
          className={styles.primary}
          disabled={busy || !!running}
          onClick={() => {
            onSelect(workerId);
            onRun(workerId, scenario);
          }}
        >
          <Play size={16} />
          {running ? "Sample task running…" : "Run sample task"}
        </button>
        <p>
          No AI execution or live integrations. Sample output appears in your
          task history.
        </p>
      </div>
    </div>
  );
}

type Note = {
  id: string;
  title: string;
  body: string;
  date: string;
  completed: boolean;
};
const BOARD_KEY = "pangea-blackboard-v1";
const MAX_BOARD_BYTES = 1024 * 1024;
const dateKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
function readNotes(): Note[] {
  const raw = localStorage.getItem(BOARD_KEY);
  if (raw === null) return [];
  const data: unknown = JSON.parse(raw);
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    (data as { version?: number }).version !== 1 ||
    !Array.isArray((data as { notes?: unknown }).notes)
  )
    throw new Error("Saved notes could not be read. Existing notes were kept.");
  const notes = (data as { notes: Note[] }).notes;
  if (
    !notes.every(
      (note) =>
        note &&
        typeof note.id === "string" &&
        note.id.length > 0 &&
        typeof note.title === "string" &&
        note.title.trim().length > 0 &&
        note.title.length <= 100 &&
        typeof note.body === "string" &&
        note.body.length <= 3000 &&
        validDate(note.date) &&
        typeof note.completed === "boolean",
    ) ||
    new Set(notes.map((note) => note.id)).size !== notes.length
  )
    throw new Error("Saved notes could not be read. Existing notes were kept.");
  return notes;
}
function storageMessage(error: unknown) {
  if (error instanceof SyntaxError)
    return "Saved notes could not be read. Existing notes were kept.";
  if (error instanceof DOMException)
    return "Browser storage is unavailable or full. Your change was not saved; existing notes were kept.";
  return error instanceof Error
    ? error.message
    : "Notes could not be saved. Existing notes were kept.";
}
export function BlackboardPanel() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [date, setDate] = useState("");
  const [view, setView] = useState<"list" | "calendar">("list");
  const [month, setMonth] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const mounted = useRef(false);
  const reload = () => {
    try {
      setNotes(readNotes());
      setLoaded(true);
      setError("");
    } catch (cause) {
      setLoaded(false);
      setError(storageMessage(cause));
    }
  };
  useEffect(() => {
    mounted.current = true;
    const today = dateKey(new Date());
    setDate(today);
    setSelectedDate(today);
    setMonth(today.slice(0, 7));
    reload();
    const changed = (event: StorageEvent) => {
      if (event.key === BOARD_KEY || event.key === null) reload();
    };
    window.addEventListener("storage", changed);
    return () => {
      mounted.current = false;
      window.removeEventListener("storage", changed);
    };
  }, []);
  async function save(change: (latest: Note[]) => Note[]) {
    setBusy(true);
    try {
      if (!navigator.locks)
        throw new Error(
          "This browser cannot safely save shared notes. Use a current browser. Existing notes were kept.",
        );
      await navigator.locks.request("pangea-blackboard", () => {
        const latest = readNotes();
        const next = change(latest);
        const serialized = JSON.stringify({ version: 1, notes: next });
        if (serialized.length * 2 > MAX_BOARD_BYTES)
          throw new Error(
            "Your notes have reached this demo's 1 MiB limit. No notes were removed and this change was not saved.",
          );
        localStorage.setItem(BOARD_KEY, serialized);
        if (mounted.current) {
          setNotes(next);
          setError("");
        }
      });
      return true;
    } catch (cause) {
      if (mounted.current) setError(storageMessage(cause));
      return false;
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function add(event: FormEvent) {
    event.preventDefault();
    if (!loaded || busy || !title.trim() || !validDate(date)) return;
    const note: Note = {
      id: crypto.randomUUID(),
      title: title.trim(),
      body: body.trim(),
      date,
      completed: false,
    };
    if (await save((latest) => [...latest, note])) {
      setTitle("");
      setBody("");
      setSelectedDate(date);
      setMonth(date.slice(0, 7));
    }
  }
  function shiftMonth(delta: number) {
    const [year, number] = month.split("-").map(Number);
    const next = new Date(Date.UTC(year, number - 1 + delta, 1, 12));
    const nextMonth = next.toISOString().slice(0, 7);
    setMonth(nextMonth);
    setSelectedDate(`${nextMonth}-01`);
  }
  const [year, monthNumber] = month.split("-").map(Number);
  const firstWeekday = month
    ? (new Date(Date.UTC(year, monthNumber - 1, 1, 12)).getUTCDay() + 6) % 7
    : 0;
  const days = month
    ? new Date(Date.UTC(year, monthNumber, 0, 12)).getUTCDate()
    : 0;
  const visible =
    view === "list"
      ? notes
      : notes.filter((note) => note.date === selectedDate);
  const heading = month
    ? new Intl.DateTimeFormat("en", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${month}-01T12:00:00Z`))
    : "Calendar";
  return (
    <div className={`${styles.panel} ${styles.board}`}>
      <div className={styles.intro}>
        <span className={styles.badge}>
          <StickyNote size={14} />
          Blackboard
        </span>
        <p>Notes, deadlines, and things worth remembering.</p>
      </div>
      {error && (
        <div className={styles.error} role="alert">
          {error}
          <button type="button" onClick={reload}>
            Retry storage
          </button>
        </div>
      )}
      <form className={styles.noteForm} onSubmit={add}>
        <div className={styles.formRow}>
          <label>
            Note title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              required
              placeholder="What needs your attention?"
              disabled={!loaded || busy}
            />
          </label>
          <label>
            Date
            <input
              type="date"
              min="1000-01-01"
              max="9999-12-31"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
              disabled={!loaded || busy}
            />
          </label>
        </div>
        <label>
          Details
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={3000}
            rows={3}
            placeholder="Add a little context."
            disabled={!loaded || busy}
          />
        </label>
        <div className={styles.noteFormFooter}>
          <span>Saved in this browser</span>
          <button
            className={styles.goldButton}
            disabled={!loaded || busy || !title.trim() || !validDate(date)}
          >
            <Plus size={16} />
            {busy ? "Saving…" : "Add note"}
          </button>
        </div>
      </form>
      <div className={styles.boardToolbar}>
        <span>
          {notes.filter((note) => !note.completed).length} open{" "}
          <span className={styles.dim}>/ {notes.length} notes</span>
        </span>
        <div
          className={styles.segmented}
          role="group"
          aria-label="Blackboard view"
        >
          <button
            type="button"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            <List size={15} />
            List
          </button>
          <button
            type="button"
            aria-pressed={view === "calendar"}
            onClick={() => setView("calendar")}
          >
            <CalendarDays size={15} />
            Calendar
          </button>
        </div>
      </div>
      {view === "calendar" && (
        <div className={styles.calendar}>
          <div className={styles.calendarHeader}>
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => shiftMonth(-1)}
              disabled={!month || month === "1000-01"}
            >
              <ChevronLeft size={18} />
            </button>
            <h3>{heading}</h3>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shiftMonth(1)}
              disabled={!month || month === "9999-12"}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className={styles.calendarGrid}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <span key={day} className={styles.weekday}>
                {day}
              </span>
            ))}
            {Array.from({ length: firstWeekday }, (_, index) => (
              <span key={`blank-${index}`} aria-hidden="true" />
            ))}
            {Array.from({ length: days }, (_, index) => {
              const key = `${month}-${String(index + 1).padStart(2, "0")}`;
              const count = notes.filter((note) => note.date === key).length;
              return (
                <button
                  key={key}
                  type="button"
                  className={selectedDate === key ? styles.selectedDay : ""}
                  aria-label={`${key}, ${count} ${count === 1 ? "note" : "notes"}`}
                  aria-pressed={selectedDate === key}
                  onClick={() => {
                    setSelectedDate(key);
                    setDate(key);
                  }}
                >
                  <span>{index + 1}</span>
                  {count > 0 && <b>{count}</b>}
                </button>
              );
            })}
          </div>
          <p className={styles.calendarSelection}>Notes for {selectedDate}</p>
        </div>
      )}
      <div className={styles.noteList} aria-live="polite">
        {!loaded ? (
          <p className={styles.empty}>
            Notes are unavailable. Check the storage notice above.
          </p>
        ) : !visible.length ? (
          <p className={styles.empty}>
            {view === "list"
              ? "Your board is clear. Add your first note."
              : "No notes for this day. Pick another date or add one."}
          </p>
        ) : (
          <ul>
            {[...visible]
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((note) => (
                <li
                  key={note.id}
                  className={note.completed ? styles.completedNote : ""}
                >
                  <button
                    className={styles.noteCheck}
                    type="button"
                    aria-label={`${note.completed ? "Reopen" : "Complete"} note: ${note.title}`}
                    aria-pressed={note.completed}
                    disabled={busy || !loaded}
                    onClick={() =>
                      void save((latest) =>
                        latest.map((item) =>
                          item.id === note.id
                            ? { ...item, completed: !item.completed }
                            : item,
                        ),
                      )
                    }
                  >
                    {note.completed ? (
                      <Check size={18} />
                    ) : (
                      <Circle size={18} />
                    )}
                  </button>
                  <div>
                    <div className={styles.noteHeading}>
                      <h3>{note.title}</h3>
                      <time dateTime={note.date}>{note.date}</time>
                    </div>
                    {note.body && <p>{note.body}</p>}
                    <span className={styles.noteStatus}>
                      {note.completed
                        ? "Completed — kept on your board"
                        : "Open"}
                    </span>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}

type SettingsProps = {
  lighting: "day" | "night";
  onLighting: (value: "day" | "night") => void;
  paused: boolean;
  onPaused: () => void;
  onReset: () => void;
  onExport: () => void;
};
export function SettingsPanel({
  lighting,
  onLighting,
  paused,
  onPaused,
  onReset,
  onExport,
}: SettingsProps) {
  return (
    <div className={styles.panel}>
      <div className={styles.intro}>
        <span className={styles.badge}>
          <ShieldCheck size={14} />
          Your office, your settings
        </span>
        <p>Set the mood. Keep control of your demo.</p>
      </div>
      <section
        className={styles.settingsSection}
        aria-label="Office appearance"
      >
        <div className={styles.settingRow}>
          <div>
            <h3>Office lighting</h3>
            <p>Same office. A different time of day.</p>
          </div>
          <div
            className={styles.segmented}
            role="group"
            aria-label="Office lighting"
          >
            <button
              type="button"
              aria-pressed={lighting === "day"}
              onClick={() => onLighting("day")}
            >
              <Sun size={16} />
              Day
            </button>
            <button
              type="button"
              aria-pressed={lighting === "night"}
              onClick={() => onLighting("night")}
            >
              <Moon size={16} />
              Night
            </button>
          </div>
        </div>
        <div className={styles.settingRow}>
          <div>
            <h3>Character animations</h3>
            <p>
              {paused
                ? "Your team is standing still."
                : "Your team can show a little personality."}
            </p>
          </div>
          <button
            type="button"
            className={styles.secondary}
            aria-pressed={paused}
            onClick={onPaused}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}{" "}
            {paused ? "Resume" : "Pause"}
          </button>
        </div>
      </section>
      <section className={styles.settingsSection} aria-label="Demo status">
        <div className={styles.settingRow}>
          <div>
            <h3>Office bridge</h3>
            <p>Sample tasks and outputs only.</p>
          </div>
          <span className={styles.simulated}>
            <span />
            Simulated
          </span>
        </div>
        <div className={styles.settingRow}>
          <div>
            <h3>Free plan</h3>
            <p>1 manager + 2 agents</p>
          </div>
          <span className={styles.planBadge}>3 agents</span>
        </div>
        <p className={styles.disclosure}>
          No live integrations, AI execution, or billing in this demo.
        </p>
      </section>
      <section className={styles.settingsSection} aria-label="Demo data">
        <div className={styles.settingRow}>
          <div>
            <h3>Keep a copy</h3>
            <p>Download your task history.</p>
          </div>
          <button type="button" className={styles.secondary} onClick={onExport}>
            <Download size={16} />
            Export
          </button>
        </div>
        <div className={styles.settingRow}>
          <div>
            <h3>Start fresh</h3>
            <p>Review what will be removed before resetting.</p>
          </div>
          <button
            type="button"
            className={styles.resetButton}
            onClick={onReset}
          >
            <RotateCcw size={15} />
            Reset demo
          </button>
        </div>
      </section>
      <a
        className={styles.sourceLink}
        href="https://github.com/Ryanx-ai/pangeaagents"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span>
          <GitBranch size={16} />
          Pangea source
        </span>
        <ArrowRight size={17} />
      </a>
    </div>
  );
}
