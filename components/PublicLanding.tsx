"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  Plus,
  Sun,
  Moon,
  Play,
  Activity,
  GitBranch,
  MessageCircle,
  CalendarDays,
  Mail,
  PenLine,
  Maximize2,
  Users,
  Trophy,
} from "lucide-react";
import Sprite, { type Outfit } from "./Sprite";
import styles from "./PublicLanding.module.css";
const crew = [
  {
    name: "Ryan",
    title: "Agent manager",
    role: "Keeps the team moving. You call the shots.",
    outfit: "manager" as Outfit,
    color: "#ffd66e",
    result: "Sample plan ready. Three priorities, one clear next step.",
  },
  {
    name: "Inbox agent",
    title: "Inbox sidekick",
    role: "Sort emails. Draft replies. Flag what matters.",
    outfit: "casual" as Outfit,
    color: "#59efff",
    result: "Three sample emails sorted. One reply drafted. Nothing sent.",
  },
  {
    name: "Creative agent",
    title: "Idea machine",
    role: "Brainstorm ideas. Draft content. Make your next move.",
    outfit: "creative" as Outfit,
    color: "#b99aff",
    result: "Sample draft ready. Your review comes next.",
  },
];
function Logo() {
  return (
    <Link href="/" className={styles.logo} aria-label="Pangea home">
      <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="1" y="1" width="30" height="30" rx="10" fill="currentColor" />
        <path
          d="M9 8h8a7 7 0 0 1 0 14h-3v4H9V8zm5 5v4h3a2 2 0 0 0 0-4h-3z"
          fill="#000"
        />
      </svg>
      pangea<span>.</span>
    </Link>
  );
}
export default function PublicLanding() {
  const [night, setNight] = useState(true),
    [selected, setSelected] = useState(0),
    [outfits, setOutfits] = useState<Outfit[]>(crew.map((c) => c.outfit)),
    [running, setRunning] = useState<number | null>(null),
    [completed, setCompleted] = useState<number[]>([]),
    [view, setView] = useState("office"),
    [xp, setXp] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function run() {
    if (running !== null) return;
    const who = selected;
    setRunning(who);
    setView("office");
    timer.current = setTimeout(() => {
      setRunning(null);
      setCompleted((v) => (v.includes(who) ? v : [...v, who]));
      setXp((v) => v + 25);
    }, 1600);
  }
  const who = crew[selected];
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo />
        <nav aria-label="Main navigation">
          <a href="#office" className={styles.navOffice}>
            The office
          </a>
          <a href="#pricing">Pricing</a>
          <Link href="/access" className={styles.headerCta}>
            Enter Pangea <ArrowUpRight size={17} />
          </Link>
        </nav>
      </header>
      <main>
        <section className={styles.hero}>
          <img
            className={styles.sculpture}
            src="/pangea-agents/brand/pangea-sculpture.webp"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
          />
          <div className={styles.heroCopy}>
            <div className={styles.beta}>
              <span />
              Your agents. One workspace.
            </div>
            <div className={styles.heroTitle}>
              <h1 aria-label="Gamify your workflow.">
                Gamify your
                <br />
                workflow.
              </h1>
            </div>
            <p>
              Build your team. Give every agent a role.
              <br />
              See your work happen.
            </p>
            <div className={styles.heroActions}>
              <Link href="/access" className={styles.primary}>
                Enter Pangea{" "}
                <span>
                  <ArrowUpRight size={19} />
                </span>
              </Link>
              <a href="#office" className={styles.secondary}>
                Explore the office
              </a>
            </div>
            <span className={styles.heroNote}>
              Public demo. No live integrations.
            </span>
          </div>
          <a className={styles.scrollLink} href="#office">
            <span>Discover Pangea</span>
            <ArrowRight size={17} />
          </a>
          <div className={styles.heroIndex}>
            <span>Work, with character.</span>
            <i />
            <span>01 / 03</span>
          </div>
        </section>
        <section
          id="office"
          className={styles.officeSection}
          aria-label="Interactive Pangea office preview"
        >
          <div className={styles.officeCaption}>
            <span>Your visual workspace</span>
            <span>Select an agent to explore.</span>
          </div>
          <div className={styles.officeWindow}>
            <div className={styles.windowTop}>
              <div className={styles.windowTitle}>
                <span className={styles.online} />
                <strong>Pangea HQ</strong>
                <span>Public demo</span>
              </div>
              <div className={styles.lightToggle} aria-label="Office lighting">
                <button
                  aria-label="Day office"
                  aria-pressed={!night}
                  onClick={() => setNight(false)}
                >
                  <Sun size={16} />
                </button>
                <button
                  aria-label="Night office"
                  aria-pressed={night}
                  onClick={() => setNight(true)}
                >
                  <Moon size={16} />
                </button>
              </div>
              <Link
                href="/access"
                className={styles.expand}
                aria-label="Enter the full office"
              >
                <Maximize2 size={17} />
              </Link>
            </div>
            <div className={styles.windowBody}>
              <aside className={styles.previewRail} aria-label="Preview agents">
                {crew.map((member, i) => (
                  <button
                    key={member.name}
                    aria-label={`Preview ${member.name}`}
                    aria-pressed={selected === i}
                    onClick={() => setSelected(i)}
                    style={{ "--member-color": member.color } as CSSProperties}
                  >
                    <Sprite outfit={outfits[i]} size={54} still />
                    <span />
                  </button>
                ))}
                <Link href="/access" aria-label="Create your agent">
                  <Plus size={23} />
                </Link>
              </aside>
              <div className={styles.worldArea}>
                <div className={styles.scene}>
                  <img
                    src={`/pangea-agents/office/pangea-office-${night ? "night" : "day"}.webp`}
                    alt="Pangea’s single-floor office with three desks"
                  />
                  {crew.map((member, i) => (
                    <button
                      key={member.name}
                      className={`${styles.sceneAgent} ${selected === i ? styles.selectedAgent : ""}`}
                      style={
                        {
                          left: `${i === 0 ? 50 : i === 1 ? 24.545 : 75.455}%`,
                          "--member-color": member.color,
                        } as CSSProperties
                      }
                      onClick={() => setSelected(i)}
                      aria-label={`Select preview ${member.name}`}
                    >
                      <Sprite
                        outfit={outfits[i]}
                        size={150}
                        working={running === i}
                      />
                      <span className={styles.agentTag}>
                        {member.name}
                        <small>
                          {running === i
                            ? "Working…"
                            : completed.includes(i)
                              ? "Ready for review"
                              : member.title}
                        </small>
                      </span>
                    </button>
                  ))}
                  <span className={styles.sceneStamp}>
                    <span />
                    Demo workspace
                  </span>
                </div>
                <div className={styles.previewDock}>
                  <button
                    aria-pressed={view === "office"}
                    onClick={() => setView("office")}
                  >
                    <MessageCircle size={17} />
                    <span>Office</span>
                  </button>
                  <button
                    aria-pressed={view === "workflow"}
                    onClick={() => setView("workflow")}
                  >
                    <GitBranch size={17} />
                    <span>Workflow</span>
                  </button>
                  <button
                    aria-pressed={view === "activity"}
                    onClick={() => setView("activity")}
                  >
                    <Activity size={17} />
                    <span>Activity</span>
                  </button>
                  <span className={styles.xp}>
                    <Trophy size={14} />
                    {xp} demo XP
                  </span>
                </div>
                {view !== "office" && (
                  <div className={styles.previewOverlay} aria-live="polite">
                    <h3>
                      {view === "workflow"
                        ? "One team. Connected."
                        : "Office activity"}
                    </h3>
                    {view === "workflow" ? (
                      <>
                        <div className={styles.miniWorkflow}>
                          <span>
                            <Users size={22} />
                            You
                          </span>
                          <ArrowRight />
                          <span>
                            <Users size={22} />
                            Ryan
                          </span>
                          <ArrowRight />
                          <span>
                            <Check size={22} />
                            Your agents
                          </span>
                        </div>
                        <p>Assign. Create. Review. All in one place.</p>
                      </>
                    ) : (
                      <>
                        <p>
                          {running !== null
                            ? `${crew[running].name} is running a sample task.`
                            : completed.length
                              ? `${crew[completed[completed.length - 1]].name} has a sample output ready.`
                              : "Your crew is ready. Select an agent and run a sample task."}
                        </p>
                        <small>Preview activity only. Nothing is sent.</small>
                      </>
                    )}
                    <button onClick={() => setView("office")}>
                      Back to the office
                    </button>
                  </div>
                )}
              </div>
              <aside
                className={styles.previewCard}
                style={{ "--member-color": who.color } as CSSProperties}
              >
                <span className={styles.rolePill}>{who.title}</span>
                <Sprite
                  outfit={outfits[selected]}
                  size={132}
                  working={running === selected}
                />
                <h3>{who.name}</h3>
                <p>{who.role}</p>
                <div className={styles.outfits}>
                  <span>Pick a look</span>
                  <div>
                    {(["casual", "manager", "creative"] as Outfit[]).map(
                      (outfit, i) => (
                        <button
                          key={outfit}
                          aria-label={`Preview ${outfit} outfit`}
                          aria-pressed={outfits[selected] === outfit}
                          onClick={() =>
                            setOutfits((v) =>
                              v.map((o, index) =>
                                index === selected ? outfit : o,
                              ),
                            )
                          }
                          style={{
                            background: ["#d0d9dd", "#222432", "#bc8b5b"][i],
                          }}
                        >
                          {outfits[selected] === outfit && <Check size={13} />}
                        </button>
                      ),
                    )}
                  </div>
                </div>
                <button
                  className={styles.sampleButton}
                  onClick={run}
                  disabled={running !== null}
                >
                  <Play size={15} />
                  {running === selected
                    ? "Working…"
                    : running !== null
                      ? "Crew at work"
                      : "Run sample task"}
                </button>
                <div className={styles.previewResult} aria-live="polite">
                  {completed.includes(selected)
                    ? who.result
                    : "Simulated task. No accounts connected."}
                </div>
              </aside>
            </div>
          </div>
          <div className={styles.officeBottom}>
            <span>Your space. Your agents. Your rules.</span>
            <Link href="/access">
              Open the full office <ArrowUpRight size={18} />
            </Link>
          </div>
        </section>
        <section className={styles.crewSection}>
          <div className={styles.crewHeading}>
            <h2>
              One manager.
              <br />
              Your whole team.
            </h2>
            <p>
              You set the direction.
              <br />
              Your agents take the next step.
            </p>
          </div>
          <div className={styles.roles}>
            <article>
              <div className={styles.roleIcon}>
                <Mail />
              </div>
              <h3>Inbox, handled.</h3>
              <p>
                Sort emails. Draft replies.
                <br />
                Keep the important stuff.
              </p>
            </article>
            <article>
              <div className={styles.roleIcon}>
                <CalendarDays />
              </div>
              <h3>Plans, in motion.</h3>
              <p>
                Track tasks. Plan your day.
                <br />
                Keep things moving.
              </p>
            </article>
            <article>
              <div className={styles.roleIcon}>
                <PenLine />
              </div>
              <h3>Ideas, everywhere.</h3>
              <p>
                Brainstorm. Write. Refine.
                <br />
                Get past the blank page.
              </p>
            </article>
          </div>
          <p className={styles.demoFootnote}>
            Try the setup today. Actions and connections are simulated.
          </p>
        </section>
        <section className={styles.hiringSection}>
          <div className={styles.hiringArt}>
            <img
              src="/pangea-agents/brand/pangea-sculpture.webp"
              alt=""
              aria-hidden="true"
              loading="lazy"
            />
          </div>
          <div className={styles.hiringCopy}>
            <h2>
              Build your
              <br />
              own team.
            </h2>
            <ol>
              <li>
                <b>1</b>
                <div>
                  <h3>Describe the job.</h3>
                  <p>A clear role. A great name.</p>
                </div>
              </li>
              <li>
                <b>2</b>
                <div>
                  <h3>Dress the part.</h3>
                  <p>Make every agent your own.</p>
                </div>
              </li>
              <li>
                <b>3</b>
                <div>
                  <h3>Connect the dots.</h3>
                  <p>Try the mock Gmail setup.</p>
                </div>
              </li>
            </ol>
            <Link className={styles.primary} href="/access">
              Make your first hire <Plus size={22} />
            </Link>
          </div>
        </section>
        <section id="pricing" className={styles.pricingSection}>
          <div className={styles.pricingHeading}>
            <span className={styles.sectionLabel}>Plans</span>
            <h2>
              Start free.
              <br />
              Grow from there.
            </h2>
          </div>
          <div className={styles.plans}>
            <article className={styles.freePlan}>
              <div className={styles.planTop}>
                <h3>Free</h3>
                <span>Meet your first team</span>
              </div>
              <div className={styles.price}>
                $0<span>/ free</span>
              </div>
              <ul>
                <li>
                  <Check />1 manager + 2 agents
                </li>
                <li>
                  <Check />
                  Custom roles and outfits
                </li>
                <li>
                  <Check />
                  Limited integrations at launch
                </li>
              </ul>
              <Link href="/access">
                Try the demo <ArrowUpRight size={22} />
              </Link>
            </article>
            <article className={styles.proPlan}>
              <div className={styles.planTop}>
                <h3>Pro</h3>
                <span>Coming soon</span>
              </div>
              <p className={styles.proHeadline}>
                Bigger team.
                <br />
                More possibilities.
              </p>
              <ul>
                <li>
                  <Check />
                  More agents
                </li>
                <li>
                  <Check />
                  More integrations
                </li>
                <li>
                  <Check />
                  Monthly subscription
                </li>
              </ul>
              <p className={styles.proNote}>Pricing announced at launch.</p>
            </article>
          </div>
        </section>
        <section className={styles.closing}>
          <h2>
            Make room
            <br />
            for your team.
          </h2>
          <Link href="/access">
            Enter Pangea <ArrowUpRight size={30} />
          </Link>
          <p>Your office is waiting.</p>
        </section>
      </main>
      <footer className={styles.footer}>
        <Logo />
        <span>Your agents. Your workspace.</span>
        <span>Public demo / 2026</span>
      </footer>
    </div>
  );
}
