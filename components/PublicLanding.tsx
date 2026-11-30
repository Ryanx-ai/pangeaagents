"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Mail, Pause, Play, RotateCcw } from "lucide-react";
import PublicDiorama from "./PublicDiorama";
import PublicWorkflow from "./PublicWorkflow";
import PublicMascot from "./PublicMascot";
import { PRIVATE_OFFICE_URL } from "../lib/public-config";
import styles from "./PublicLanding.module.css";

function Wordmark({ opening = false }: { opening?: boolean }) {
  // A tightly framed, downsampled export of the supplied artwork; no redrawn glyphs.
  return <img className={opening ? styles.openingBrand : styles.wordmark}
    src="/pangea-agents/brand/tethr-wordmark.png" width="1600" height="492" alt="tethr" />;
}

function BrowserLink({ small = false }: { small?: boolean }) {
  return <a href={PRIVATE_OFFICE_URL} referrerPolicy="no-referrer" className={`${styles.action} ${styles.browserAction} ${small ? styles.smallAction : ""}`}>Open in browser <span aria-hidden="true"><ArrowUpRight size={21} /></span></a>;
}

export default function PublicLanding() {
  const [opening, setOpening] = useState<"waiting" | "opening" | "settling" | "finished">("waiting");
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [chapter, setChapter] = useState("hero");
  const [downloadMessage, setDownloadMessage] = useState("");
  const arrivalPhase = useRef(opening);
  const arrivalInput = useRef({ last: 0, touchActive: false, keys: new Set<string>() });
  const downloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const header = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const entrance = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const arrivalLocked = opening !== "finished";
  const motionPaused = paused || arrivalLocked || !pageVisible;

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
    if (arrivalPhase.current !== "waiting") return;
    arrivalPhase.current = "opening";
    entrance.current?.focus({ preventScroll: true });
    setOpening("opening");
  }, []);

  // Keep one lock for the whole arrival, including the tail of the opening gesture.
  useEffect(() => {
    if (!arrivalLocked) return;
    const root = document.documentElement;
    const htmlOverflow = root.style.overflow;
    const bodyOverflow = document.body.style.overflow;
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, behavior: "instant" });
    entrance.current?.focus({ preventScroll: true });
    let wheelIntent = 0, lastWheel = 0, touchY: number | null = null;
    const input = arrivalInput.current;
    const record = () => { input.last = performance.now(); };
    const wheel = (event: WheelEvent) => {
      if (!event.deltaY || event.ctrlKey) return;
      event.preventDefault();
      record();
      const now = performance.now();
      wheelIntent = now - lastWheel < 160 ? wheelIntent + Math.abs(event.deltaY) : Math.abs(event.deltaY);
      lastWheel = now;
      if (wheelIntent >= 4) reveal();
    };
    const touchStart = (event: TouchEvent) => {
      input.touchActive = event.touches.length > 0;
      touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
      record();
    };
    const touchMove = (event: TouchEvent) => {
      if (touchY === null || event.touches.length !== 1) return;
      event.preventDefault();
      record();
      if (Math.abs(event.touches[0].clientY - touchY) >= 8) reveal();
    };
    const touchEnd = (event: TouchEvent) => {
      input.touchActive = event.touches.length > 0;
      if (!input.touchActive) touchY = null;
      record();
    };
    const scrollKeys = ["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Spacebar", "Home", "End", "Escape"];
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        event.preventDefault();
        if (arrivalPhase.current === "waiting") skip.current?.focus();
        else entrance.current?.focus({ preventScroll: true });
        return;
      }
      if (scrollKeys.includes(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        input.keys.add(event.key);
        record();
        if (["ArrowDown", "PageDown", " ", "Spacebar", "Escape"].includes(event.key)) reveal();
      }
    };
    const keyUp = (event: KeyboardEvent) => {
      if (input.keys.delete(event.key)) { event.preventDefault(); record(); }
    };
    const blur = () => { input.keys.clear(); input.touchActive = false; record(); };
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("touchend", touchEnd, { passive: true });
    window.addEventListener("touchcancel", touchEnd, { passive: true });
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => {
      root.style.overflow = htmlOverflow;
      document.body.style.overflow = bodyOverflow;
      window.scrollTo({ top: 0, behavior: "instant" });
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("touchend", touchEnd);
      window.removeEventListener("touchcancel", touchEnd);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
    };
  }, [arrivalLocked, reveal]);

  useEffect(() => {
    if (opening !== "opening") return;
    const timer = setTimeout(() => {
      arrivalPhase.current = "settling";
      setOpening("settling");
    }, paused ? 0 : 1300);
    return () => clearTimeout(timer);
  }, [opening, paused]);

  useEffect(() => {
    if (opening !== "settling") return;
    const timer = setInterval(() => {
      const input = arrivalInput.current;
      if (input.touchActive || input.keys.size || performance.now() - input.last < 280) return;
      arrivalPhase.current = "finished";
      setOpening("finished");
    }, 40);
    return () => clearInterval(timer);
  }, [opening]);

  useEffect(() => {
    if (opening === "finished") main.current?.focus({ preventScroll: true });
  }, [opening]);

  useEffect(() => {
    const root = document.documentElement;
    const previousHeight = root.style.getPropertyValue("--pangea-header-height");
    root.classList.add(styles.documentSnap);
    const measure = () => root.style.setProperty("--pangea-header-height", `${header.current?.getBoundingClientRect().height ?? 76}px`);
    const observer = new ResizeObserver(measure);
    if (header.current) observer.observe(header.current);
    measure();
    return () => {
      observer.disconnect();
      root.classList.remove(styles.documentSnap);
      if (previousHeight) root.style.setProperty("--pangea-header-height", previousHeight);
      else root.style.removeProperty("--pangea-header-height");
    };
  }, []);

  useEffect(() => () => { if (downloadTimer.current) clearTimeout(downloadTimer.current); }, []);

  function showDownloadMessage() {
    if (downloadTimer.current) clearTimeout(downloadTimer.current);
    setDownloadMessage("Mac package coming soon");
    downloadTimer.current = setTimeout(() => setDownloadMessage(""), 6500);
  }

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

  function replayOpening() {
    window.scrollTo({ top: 0, behavior: "instant" });
    arrivalPhase.current = "waiting";
    arrivalInput.current = { last: 0, touchActive: false, keys: new Set<string>() };
    setOpening("waiting");
  }

  return (
    <div ref={page} className={styles.page} data-paused={paused} data-active-chapter={chapter}>
      <div className={styles.city} aria-hidden="true" />
      <div ref={cursor} className={styles.cursor} aria-hidden="true" />
      {opening !== "finished" && <div ref={entrance} className={styles.opening} data-state={opening} role="dialog" aria-modal="true" aria-label="Welcome to tethr" aria-describedby="arrival-hint" tabIndex={-1}>
        <div className={`${styles.curtain} ${styles.curtainLeft}`}><span>GAMIFY</span></div>
        <div className={`${styles.curtain} ${styles.curtainRight}`}><span>YOUR<br />WORKFLOW.</span></div>
        <Wordmark opening />
        <div className={styles.seam} />
        <p id="arrival-hint" className={styles.arrivalHint}>Scroll to open <ArrowDown size={19} aria-hidden="true" /></p>
        <button ref={skip} className={styles.skipOpening} onClick={reveal} disabled={opening !== "waiting"}>Skip opening <ArrowUpRight size={14} aria-hidden="true" /></button>
      </div>}
      <div inert={arrivalLocked}>
        <header ref={header} className={styles.header}>
          <div className={styles.headerInner}>
            <Link href="/" aria-label="tethr home"><Wordmark /></Link>
            <div className={styles.headerActions}>
              <button className={`${styles.action} ${styles.smallAction}`} onClick={showDownloadMessage} aria-describedby="download-feedback">Download pkg <span aria-hidden="true"><ArrowDown size={18} /></span></button>
              <BrowserLink small />
            </div>
          </div>
        </header>
        <div id="download-feedback" className={styles.downloadFeedback} role="status" data-visible={!!downloadMessage}>{downloadMessage}</div>
        <main ref={main} tabIndex={-1} className={styles.main}>
          <section id="top" className={`${styles.section} ${styles.hero}`} data-chapter="hero" data-motion-active={!motionPaused && chapter === "hero"}>
            <div className={styles.heroCopy}>
              <h1><span>GAMIFY </span><span>YOUR</span><span>WORKFLOW.</span></h1>
              <p>Build a team of agents and put your workflow in motion.</p>
              <div className={styles.actions}><button className={styles.action} onClick={showDownloadMessage} aria-describedby="download-feedback">Download pkg <span aria-hidden="true"><ArrowDown size={21} /></span></button><BrowserLink /></div>
            </div>
            <div className={styles.heroStage} aria-label="Ryan and Jenn floating together">
              <PublicMascot person="ryan" className={`${styles.character} ${styles.heroRyan}`} label="Clay-style Ryan floating in a black suit" />
              <PublicMascot person="jenn" className={`${styles.character} ${styles.jenn} ${styles.heroJenn}`} label="Clay-style Jenn floating in a black dress" />
            </div>
          </section>

          <section id="idea" className={`${styles.section} ${styles.problem}`} data-chapter="routine" data-motion-active={!motionPaused && chapter === "routine"}>
            <div className={styles.routineArt} aria-hidden="true"><div className={styles.ghostBack} /><div className={styles.routineWindow}><div className={styles.windowDots}><i /><i /><i /><span>Today. Again.</span></div>{["Sort the inbox", "Copy the update", "Chase the follow-up"].map(task => <div className={styles.routineTask} key={task}><RotateCcw size={15} /><span>{task}</span><small>Again</small></div>)}</div><PublicMascot person="ryan" pose="thinking" className={`${styles.character} ${styles.routineRyan}`} /></div>
            <div className={styles.sectionCopy}><h2>Repetitive tasks.<br />Static dashboards.</h2><p>Give routine work to a team you can see.</p></div>
          </section>

          <section id="agents" className={`${styles.section} ${styles.agents}`} data-chapter="agents">
            <div className={styles.sectionHeading}><h2>Visual agents.<br />Always on.</h2><p>Give your team a role. Keep work moving.</p></div>
            <div className={styles.agentScene}><PublicDiorama chapter="agents" paused={motionPaused || chapter !== "agents"} /></div>
            <span className={styles.previewLabel}>Concept animation</span>
          </section>

          <section id="create" className={`${styles.section} ${styles.create}`} data-chapter="create" data-motion-active={!motionPaused && chapter === "create"}>
            <div className={styles.sectionHeading}><h2>Easy to create.</h2><p>Give an agent a brief, connect your tools and let it work.</p></div>
            <div className={styles.createStage} aria-label="Create an agent: Prompt, Connect, Work. Integration preview only.">
              <svg className={styles.createRoute} viewBox="0 0 900 220" preserveAspectRatio="none" aria-hidden="true"><path d="M 150 110 C 230 10 370 10 450 110 S 670 210 750 110" /><circle className={styles.createPacket} r="7" /></svg>
              <ol className={styles.createSteps}>
                <li><div className={styles.promptIllustration}><span>Keep my inbox tidy.</span><i aria-hidden="true" /></div><strong>Prompt</strong></li>
                <li><div className={styles.connectIllustration}><Mail size={39} strokeWidth={1.3} aria-hidden="true" /><span>Gmail</span></div><strong>Connect</strong></li>
                <li><div className={styles.workIllustration}><PublicMascot person="jenn" pose="working" className={`${styles.character} ${styles.jenn}`} /><span>On it.</span></div><strong>Work</strong></li>
              </ol>
            </div>
            <span className={styles.previewLabel}>Integration preview</span>
          </section>

          <section id="workflow" className={`${styles.section} ${styles.workflow}`} data-chapter="workflow">
            <div className={styles.sectionHeading}><h2>Build your workflow.</h2><p>Connect agents, route tasks and review the output.</p></div>
            <PublicWorkflow paused={motionPaused || chapter !== "workflow"} />
          </section>

          <section id="connectors" className={`${styles.section} ${styles.connectors}`} data-chapter="connectors"><div className={styles.sectionCopy}><h2>Connect<br />your tools.</h2><p>Bring your everyday tools into the same workflow.</p><span className={styles.previewLabel}>Integration preview</span></div><div className={styles.connectorStage}><PublicDiorama chapter="connectors" paused={motionPaused || chapter !== "connectors"} /></div></section>

          <section id="office" className={`${styles.section} ${styles.office}`} data-chapter="office"><div className={styles.sectionHeading}><h2>Customise your<br />workspace.</h2><p>Make room for the way your team works.</p></div><div className={styles.officeStage}><PublicDiorama chapter="office" paused={motionPaused || chapter !== "office"} /></div><p className={styles.futureNote}>Furniture customization is a future concept.</p></section>

          <section id="pricing" className={`${styles.section} ${styles.pricing}`} data-chapter="pricing"><h2>Free to start.<br />Room to grow.</h2><div className={styles.plans}><article><h3>Free</h3><p className={styles.planValue}>3 agents<span>1 manager + 2 teammates</span></p><ul><li>Custom roles and outfits</li><li>Limited integrations</li><li>Your visual workspace</li></ul><p className={styles.planFoot}>Free at launch</p></article><article><h3>Pro</h3><p className={styles.planValue}>More agents.<span>Monthly subscription</span></p><ul><li>More agents</li><li>More integrations</li><li>More room for your workflows</li></ul><p className={styles.planFoot}>Pricing announced at launch</p></article></div><p className={styles.privateNote}>Private access for now. Public launch comes later.</p></section>

          <section id="enter" className={`${styles.section} ${styles.gateway}`} data-chapter="entry" data-motion-active={!motionPaused && chapter === "entry"}><div className={styles.door} aria-hidden="true" /><PublicMascot person="ryan" pose="presenting" className={`${styles.character} ${styles.gatewayRyan}`} /><div className={styles.gatewayCopy}><h2>Enter your<br />workspace.</h2><p>Your private office starts here.</p><BrowserLink /></div><PublicMascot person="jenn" pose="presenting" className={`${styles.character} ${styles.jenn} ${styles.gatewayJenn}`} /></section>
        </main>
        <footer className={styles.footer}><Link href="/" aria-label="tethr home"><Wordmark /></Link><span>Private access · 2026</span></footer>
        <div className={styles.motionControls} aria-label="Page motion controls"><button onClick={() => setPaused(value => !value)} aria-pressed={paused}>{paused ? <Play size={13} /> : <Pause size={13} />}{paused ? "Resume motion" : "Pause motion"}</button><button onClick={replayOpening}><RotateCcw size={12} />Replay opening</button></div>
      </div>
    </div>
  );
}
