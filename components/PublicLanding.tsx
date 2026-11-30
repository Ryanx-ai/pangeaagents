"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Check, Pause, Play, RotateCcw } from "lucide-react";
import PublicDiorama from "./PublicDiorama";
import { PRIVATE_OFFICE_URL } from "../lib/public-config";
import styles from "./PublicLanding.module.css";

const workflow = [
  ["Your request", "A weekly update"],
  ["Ryan", "Plan + delegate"],
  ["Jenn", "Prepare the update"],
  ["Your review", "You stay in control"],
  ["Done", "Output kept"],
];

function Wordmark({ opening = false }: { opening?: boolean }) {
  return <span className={opening ? styles.openingBrand : styles.wordmark}>pangea<span>.</span></span>;
}

function BrowserLink({ small = false }: { small?: boolean }) {
  return <a href={PRIVATE_OFFICE_URL} referrerPolicy="no-referrer" className={`${styles.action} ${styles.browserAction} ${small ? styles.smallAction : ""}`}>Open in browser <span aria-hidden="true"><ArrowUpRight size={21} /></span></a>;
}

export default function PublicLanding() {
  const [opening, setOpening] = useState<"waiting" | "opening" | "finished">("waiting");
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [chapter, setChapter] = useState("hero");
  const [downloadMessage, setDownloadMessage] = useState("");
  const [flowStep, setFlowStep] = useState(-1);
  const [flowRunning, setFlowRunning] = useState(true);
  const flowElapsed = useRef(0);
  const flowRoute = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const entrance = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const motionPaused = paused || opening !== "finished" || !pageVisible;

  useEffect(() => {
    const sync = () => setPageVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  const reveal = useCallback(() => {
    setOpening(value => value === "waiting" ? "opening" : value);
  }, []);

  useEffect(() => {
    if (opening !== "waiting") return;
    const htmlOverflow = document.documentElement.style.overflow;
    const bodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    entrance.current?.focus({ preventScroll: true });
    let wheelIntent = 0, lastWheel = 0, touchY: number | null = null;
    const wheel = (event: WheelEvent) => {
      if (!event.deltaY) return;
      event.preventDefault();
      const now = performance.now();
      wheelIntent = now - lastWheel < 160 ? wheelIntent + Math.abs(event.deltaY) : Math.abs(event.deltaY);
      lastWheel = now;
      if (wheelIntent >= 4) reveal();
    };
    const touchStart = (event: TouchEvent) => { touchY = event.touches.length === 1 ? event.touches[0].clientY : null; };
    const touchMove = (event: TouchEvent) => {
      if (touchY === null || event.touches.length !== 1 || Math.abs(event.touches[0].clientY - touchY) < 8) return;
      event.preventDefault(); touchY = null; reveal();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Tab") { event.preventDefault(); skip.current?.focus(); return; }
      if (["ArrowDown", "PageDown", " ", "Spacebar", "Escape"].includes(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault(); reveal();
      }
    };
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      document.documentElement.style.overflow = htmlOverflow;
      document.body.style.overflow = bodyOverflow;
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("keydown", key);
    };
  }, [opening, reveal]);

  useEffect(() => {
    if (opening !== "opening") return;
    main.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setOpening("finished"), paused ? 0 : 1300);
    return () => clearTimeout(timer);
  }, [opening, paused]);

  useEffect(() => {
    const sections = [...(page.current?.querySelectorAll<HTMLElement>("[data-chapter]") ?? [])];
    let frame = 0;
    const update = () => {
      let current = sections[0];
      for (const section of sections) if (section.getBoundingClientRect().top < innerHeight * .52) current = section;
      if (current) setChapter(current.dataset.chapter ?? "hero");
      if (!paused) page.current?.style.setProperty("--city-depth", `${Math.sin(scrollY / (innerHeight * 2)) * 18}px`);
      frame = 0;
    };
    const scroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll, { passive: true });
    return () => { window.removeEventListener("scroll", scroll); window.removeEventListener("resize", scroll); cancelAnimationFrame(frame); };
  }, [paused]);

  useEffect(() => {
    if (paused || opening !== "finished" || !matchMedia("(pointer:fine)").matches) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!cursor.current) return;
        cursor.current.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
        cursor.current.style.opacity = "1";
        cursor.current.dataset.action = String(!!(event.target as HTMLElement).closest("a,button"));
      });
    };
    const leave = () => { if (cursor.current) cursor.current.style.opacity = "0"; };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", leave); cancelAnimationFrame(frame); leave(); };
  }, [paused, opening]);

  useEffect(() => {
    if (!flowRunning || motionPaused || chapter !== "workflow") return;
    let frame = 0, last = 0, lastStep = -1;
    const tick = (now: number) => {
      if (last) flowElapsed.current += Math.min(now - last, 64);
      last = now;
      const cycle = flowElapsed.current % 7200;
      const progress = Math.min(1, cycle / 4800);
      flowRoute.current?.style.setProperty("--flow-progress", String(progress));
      const step = Math.min(4, Math.floor(progress * 4));
      if (step !== lastStep) { setFlowStep(step); lastStep = step; }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [flowRunning, motionPaused, chapter]);

  function replayWorkflow() {
    flowElapsed.current = 0;
    flowRoute.current?.style.setProperty("--flow-progress", "0");
    setFlowStep(0);
    setFlowRunning(true);
  }

  function replayOpening() {
    window.scrollTo({ top: 0, behavior: "instant" });
    setOpening("waiting");
  }

  return (
    <div ref={page} className={styles.page} data-paused={paused} data-active-chapter={chapter}>
      <div className={styles.city} aria-hidden="true" />
      <div ref={cursor} className={styles.cursor} aria-hidden="true" />
      {opening !== "finished" && <div ref={entrance} className={styles.opening} data-state={opening} role="dialog" aria-modal={opening === "waiting"} aria-label="Welcome to Pangea" aria-describedby="arrival-hint" tabIndex={-1} inert={opening !== "waiting"}>
        <div className={`${styles.curtain} ${styles.curtainLeft}`}><span>GAMIFY</span></div>
        <div className={`${styles.curtain} ${styles.curtainRight}`}><span>YOUR<br />WORKFLOW.</span></div>
        <Wordmark opening />
        <div className={styles.seam} />
        <p id="arrival-hint" className={styles.arrivalHint}>Scroll to open <ArrowDown size={19} aria-hidden="true" /></p>
        <button ref={skip} className={styles.skipOpening} onClick={reveal}>Skip opening <ArrowUpRight size={14} aria-hidden="true" /></button>
      </div>}
      <div inert={opening === "waiting"}>
        <header className={styles.header}>
          <Link href="/" aria-label="Pangea home"><Wordmark /></Link>
          <nav aria-label="Main navigation"><a href="#idea">The idea</a><a href="#workflow">Workflow</a><a href="#office">Your office</a><a href="#pricing">Plans</a></nav>
          <BrowserLink small />
        </header>
        <main ref={main} tabIndex={-1} className={styles.main}>
          <section id="top" className={`${styles.section} ${styles.hero}`} data-chapter="hero" data-motion-active={!motionPaused && chapter === "hero"}>
            <div className={styles.heroCopy}>
              <h1><span>GAMIFY </span><span>YOUR</span><span>WORKFLOW.</span></h1>
              <p>Build a team of agents and put your workflow in motion.</p>
              <div className={styles.actions}><button className={styles.action} onClick={() => setDownloadMessage("Mac package coming soon")} aria-describedby="download-feedback">Download pkg <span aria-hidden="true"><ArrowDown size={21} /></span></button><BrowserLink /></div>
              <p id="download-feedback" className={styles.downloadFeedback} role="status">{downloadMessage}</p>
            </div>
            <div className={styles.heroStage} aria-label="Ryan and Jenn floating together">
              <div className={`${styles.character} ${styles.ryan} ${styles.heroRyan}`} data-mascot="ryan" role="img" aria-label="Ryan floating in a black suit" />
              <div className={`${styles.character} ${styles.jenn} ${styles.heroJenn}`} data-mascot="jenn" role="img" aria-label="Jenn floating in a black dress" />
            </div>
            <a href="#idea" className={styles.scrollCue}>Scroll to see it work <span><ArrowDown size={20} /></span></a>
          </section>

          <section id="idea" className={`${styles.section} ${styles.problem}`} data-chapter="routine" data-motion-active={!motionPaused && chapter === "routine"}>
            <div className={styles.routineArt} aria-hidden="true"><div className={styles.ghostBack} /><div className={styles.routineWindow}><div className={styles.windowDots}><i /><i /><i /><span>Today. Again.</span></div>{["Sort the inbox", "Copy the update", "Chase the follow-up"].map(task => <div className={styles.routineTask} key={task}><RotateCcw size={15} /><span>{task}</span><small>Again</small></div>)}</div><div className={`${styles.character} ${styles.ryan} ${styles.routineRyan}`} /></div>
            <div className={styles.sectionCopy}><h2>Repetitive tasks.<br />Static dashboards.</h2><p>Give routine work to a team you can see.</p></div>
          </section>

          <section id="agents" className={`${styles.section} ${styles.agents}`} data-chapter="agents">
            <div className={styles.sectionHeading}><h2>Visual agents.<br />Always on.</h2><p>Give your team a role. Keep work moving.</p></div>
            <div className={styles.agentScene}><PublicDiorama chapter="agents" paused={motionPaused || chapter !== "agents"} /></div>
            <span className={styles.previewLabel}>Concept animation</span>
          </section>

          <section id="workflow" className={`${styles.section} ${styles.workflow}`} data-chapter="workflow">
            <div className={styles.sectionHeading}><h2>Build your<br />workflow.</h2><p>Connect agents, route tasks and review the output.</p></div>
            <div className={styles.workflowStage}>
              <div className={styles.workflowTop}><span><i />Weekly update</span><span data-workflow-status>{!flowRunning || motionPaused ? "Workflow paused." : flowStep < 0 ? "Ready to run." : flowStep === 4 ? "Reviewed. Output kept." : workflow[flowStep][1]}</span></div>
              <div ref={flowRoute} className={styles.workflowRoute} data-flow-running={flowRunning && !motionPaused && chapter === "workflow"}>
                <div className={styles.flowRail} aria-hidden="true"><i /></div>
                <ol className={styles.workflowNodes}>{workflow.map(([label, detail], index) => <li key={label} data-active={flowStep === index} data-complete={flowStep > index}><span className={styles.nodeIcon}>{flowStep > index ? <Check size={21} /> : ["↗", "R", "J", "✓", "✦"][index]}</span><strong>{label}</strong><small>{detail}</small></li>)}</ol>
              </div>
              <div className={styles.workflowFooter}><button className={styles.workflowReplay} onClick={replayWorkflow}><RotateCcw size={14} />Replay workflow</button><button className={styles.action} onClick={() => setFlowRunning(value => !value)} aria-pressed={!flowRunning}>{flowRunning ? "Pause workflow" : "Play workflow"}<span aria-hidden="true">{flowRunning ? <Pause size={17} /> : <Play size={17} />}</span></button></div>
            </div>
          </section>

          <section id="connectors" className={`${styles.section} ${styles.connectors}`} data-chapter="connectors"><div className={styles.sectionCopy}><h2>Connect<br />your tools.</h2><p>Bring your everyday tools into the same workflow.</p><span className={styles.previewLabel}>Integration preview</span></div><div className={styles.connectorStage}><PublicDiorama chapter="connectors" paused={motionPaused || chapter !== "connectors"} /></div></section>

          <section id="office" className={`${styles.section} ${styles.office}`} data-chapter="office"><div className={styles.sectionHeading}><h2>Create your<br />virtual office.</h2><p>One space for your agents and their work.</p></div><div className={styles.officeStage}><PublicDiorama chapter="office" paused={motionPaused || chapter !== "office"} /></div><p className={styles.futureNote}>Furniture customization is a future concept.</p></section>

          <section id="pricing" className={`${styles.section} ${styles.pricing}`} data-chapter="pricing"><h2>Free to start.<br />Room to grow.</h2><div className={styles.plans}><article><h3>Free</h3><p className={styles.planValue}>3 agents<span>1 manager + 2 teammates</span></p><ul><li>Custom roles and outfits</li><li>Limited integrations</li><li>Your visual workspace</li></ul><p className={styles.planFoot}>Free at launch</p></article><article><h3>Pro</h3><p className={styles.planValue}>More agents.<span>Monthly subscription</span></p><ul><li>More agents</li><li>More integrations</li><li>More room for your workflows</li></ul><p className={styles.planFoot}>Pricing announced at launch</p></article></div><p className={styles.privateNote}>Private access for now. Public launch comes later.</p></section>

          <section id="enter" className={`${styles.section} ${styles.gateway}`} data-chapter="entry" data-motion-active={!motionPaused && chapter === "entry"}><div className={styles.door} aria-hidden="true" /><div className={`${styles.character} ${styles.ryan} ${styles.gatewayRyan}`} aria-hidden="true" /><div className={styles.gatewayCopy}><h2>Enter your<br />workspace.</h2><p>Your private office starts here.</p><BrowserLink /></div><div className={`${styles.character} ${styles.jenn} ${styles.gatewayJenn}`} aria-hidden="true" /></section>
        </main>
        <footer className={styles.footer}><Link href="/" aria-label="Pangea home"><Wordmark /></Link><span>Private access · 2026</span></footer>
        <div className={styles.motionControls} aria-label="Page motion controls"><button onClick={() => setPaused(value => !value)} aria-pressed={paused}>{paused ? <Play size={13} /> : <Pause size={13} />}{paused ? "Resume motion" : "Pause motion"}</button><button onClick={replayOpening}><RotateCcw size={12} />Replay opening</button></div>
      </div>
    </div>
  );
}
