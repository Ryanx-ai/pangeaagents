"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowDown, ArrowUpRight, Box, Check, FileText, Pause, Play, RotateCcw } from "lucide-react";
import HubUniverse from "./HubUniverse";
import PaperRelay from "./PaperRelay";
import BoxheadExperience from "./BoxheadExperience";
import { original, rigNames, presetIndex } from "../lib/bucky-look";
import Modal from "./Modal";
import { agencyFrame, meetingOutcome, meetingSteps, stagePositions, type DemoRoute } from "../lib/isometric-story";
import styles from "./IsometricLanding.module.css";

const IsoScene = dynamic(() => import("./IsoAgencyScene"), { ssr: false, loading: () => <div className={styles.sceneLoading}><Box size={30} /><span>Assembling the scene</span></div> });
const themes = [{ id: "midnight", name: "After hours", colour: "#342b46" }, { id: "daylight", name: "Daylight", colour: "#eee1c9" }, { id: "courtyard", name: "Courtyard", colour: "#929b7d" }, { id: "factory", name: "Workshop", colour: "#8997a3" }] as const;

function BrandMark({ dark = false }: { dark?: boolean }) {
  return <img src={`/pangea-agents/brand/tethr-mark-${dark ? "dark" : "white"}.png`} alt="tethr" width="1024" height="1024" className={`${styles.wordmark} ${dark ? styles.darkMark : ""}`} />;
}
function DemoTag() { return <span className={styles.demoTag}><i /> Interactive demo</span>; }
function SceneBoundary({ children }: { children: ReactNode }) {
  const element = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); observer.disconnect(); }
    }, { rootMargin: "350px" });
    if (element.current) observer.observe(element.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={element} className={styles.sceneBoundary}>{near ? children : <div className={styles.sceneLoading}><Box size={28} /></div>}</div>;
}

export default function IsometricLanding() {
  const [introProgress, setIntroProgress] = useState(0);
  const [reduced, setReduced] = useState(false), [paused, setPaused] = useState(false), [visible, setVisible] = useState(true), [compact, setCompact] = useState(false);
  const [frame, setFrame] = useState(agencyFrame(0));
  const [look, setLook] = useState(original);
  const [theme, setTheme] = useState<(typeof themes)[number]["id"]>("daylight");
  const [route, setRoute] = useState<DemoRoute>("clear"), [node, setNode] = useState<number | null>(null);
  const [desktopGuide, setDesktopGuide] = useState(false), [taskOpen, setTaskOpen] = useState(false);
  const [plan, setPlan] = useState<"free" | "pro">("free");
  const story = useRef<HTMLElement>(null), page = useRef<HTMLDivElement>(null), main = useRef<HTMLElement>(null);
  const outcome = meetingOutcome(route, frame.stage === 2 ? frame.local : 1);
  const stopped = paused || !visible;
  const props = { look, color: look.color, headShape: look.head, paused: stopped, reducedMotion: reduced };

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)"), short = matchMedia("(max-height: 580px)");
    const sync = () => { setReduced(media.matches); setCompact(short.matches); };
    const visibility = () => setVisible(document.visibilityState === "visible");
    sync(); visibility(); media.addEventListener("change", sync); short.addEventListener("change", sync); document.addEventListener("visibilitychange", visibility);
    document.documentElement.classList.add(styles.document);
    return () => { media.removeEventListener("change", sync); short.removeEventListener("change", sync); document.removeEventListener("visibilitychange", visibility); document.documentElement.classList.remove(styles.document); };
  }, []);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      if (story.current && !compact) setFrame(agencyFrame(-story.current.getBoundingClientRect().top / Math.max(1, story.current.offsetHeight - innerHeight)));
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
    update(); window.addEventListener("scroll", queue, { passive: true }); window.addEventListener("resize", queue);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); };
  }, [compact]);
  function seek(progress: number) {
    const el = story.current;
    if (!el) return;
    setFrame(agencyFrame(progress));
    if (!compact) {
      const origin = scrollY + el.getBoundingClientRect().top;
      window.scrollTo({ top: origin + Math.max(0, el.offsetHeight - innerHeight) * progress, behavior: "instant" });
    }
  }
  function goStage(index: number) {
    seek(index === 2 && (reduced || stopped || compact) ? .998 : stagePositions[index]);
    if (compact) story.current?.scrollIntoView({ behavior:"instant" });
    requestAnimationFrame(() => story.current?.querySelector<HTMLHeadingElement>("h2")?.focus({ preventScroll:true }));
  }
  return <div ref={page} className={styles.page} data-paused={stopped || reduced} data-compact={compact}>
    <div className={styles.sky} aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 41 + 4) % 100}%`, top: `${(i * 19 + 5) % 96}%`, opacity: .18 + (i % 3) * .1 } as CSSProperties} />)}</div>
    <div>
      <header className={styles.header} data-revealed={introProgress > .7} inert={introProgress <= .7}><a href="#top" aria-label="tethr home" onClick={e => { e.preventDefault(); window.scrollTo({ top:0, behavior:"instant" }); }}><BrandMark /></a><div className={styles.headerActions}>
        <button className={styles.download} disabled title="A downloadable package is not available yet.">Download <ArrowDown size={15} /></button>
        <button className={styles.openButton} onClick={() => setDesktopGuide(true)}>Open Tethr <ArrowUpRight size={17} /></button>
      </div></header>
      <main ref={main} tabIndex={-1} className={styles.main}>
        <BoxheadExperience paused={stopped} reducedMotion={reduced} compact={compact} onOpen={() => setDesktopGuide(true)} onContinue={() => goStage(0)} onIntroProgress={setIntroProgress} onAppearanceChange={setLook} />

        <section ref={story} id="journey" className={styles.journey} aria-label="Trigger, connect and work: a fictional meeting example">
          <PaperRelay frame={frame} paused={stopped || node !== null || taskOpen || desktopGuide}
            reduced={reduced} compact={compact} route={route} onRoute={setRoute} seek={seek}
            onStep={goStage} onNode={setNode} onReceipt={() => setTaskOpen(true)} />
        </section>

        <HubUniverse paused={stopped || node !== null || taskOpen || desktopGuide} reduced={reduced} />

        <section id="studio" className={styles.office} aria-labelledby="studio-title"><div className={styles.officeHeading}><h2 id="studio-title">Your office.<br />Your way.</h2><p>Try your agent in four different rooms.</p></div>
          <div className={styles.officeStage} data-theme={theme}><div className={styles.officeGlow} /><div className={styles.officeCanvas} role="img" aria-label={`${themes.find(t => t.id === theme)?.name} isometric office with your boxhead agent`}><SceneBoundary><IsoScene {...props} mode="office" theme={theme} progress={1} /></SceneBoundary></div>
            <button className={styles.agentTag} onClick={() => setTaskOpen(true)}><img alt="" width="32" height="32" src={`/pangea-agents/hubs/${rigNames[presetIndex(look)]}.webp`} loading="lazy" /><span>Your agent<small>View demo task</small></span><ArrowUpRight size={15} /></button>
            <div className={styles.themeControls} role="group" aria-label="Office style">{themes.map(t => <button key={t.id} onClick={() => setTheme(t.id)} aria-pressed={theme === t.id}><i style={{ background: t.colour }} /><span>{t.name}</span></button>)}</div>
          </div>
          <div className={styles.officeFooter}><span><Box size={16} /> Office preview</span><button onClick={() => setTaskOpen(true)}>See your agent’s task <ArrowUpRight size={17} /></button></div>
        </section>

        <section className={styles.ending} aria-labelledby="end-title"><div className={styles.endCopy}><h2 id="end-title">Big ideas.<br />Little agents.</h2><button className={styles.finalCta} onClick={() => setDesktopGuide(true)}>Open tethr <ArrowUpRight size={23} /></button><span className={styles.accessNote}>Private access for now.</span></div><div className={styles.endDetails}>
          <div className={styles.planOptions} role="group" aria-label="Compare plans"><button onClick={() => setPlan("free")} aria-pressed={plan === "free"}><strong>Free</strong><span>1 manager + 2 agents</span></button><button onClick={() => setPlan("pro")} aria-pressed={plan === "pro"}><strong>Pro</strong><span>More agents. More integrations.</span></button></div><p className={styles.planDetail} role="status">{plan === "free" ? "Three agents. Limited integrations." : "Pricing to be announced."}</p>
          <div className={styles.gizmos}><div><span><FileText size={20} /></span><span><ArrowUpRight size={20} /></span></div><p><strong>Gizmos</strong><small>Coming soon</small></p></div>
        </div></section>
        <footer className={styles.footer}><BrandMark dark /><span>Work, with character.</span><button onClick={() => window.scrollTo({ top:0, behavior:"instant" })}><RotateCcw size={14} /> Replay opening</button></footer>
      </main>
      <button className={styles.motionControl} aria-label={paused || reduced ? "Resume motion" : "Pause motion"} disabled={reduced} onClick={() => setPaused(p => !p)}>{paused || reduced ? <Play size={13} /> : <Pause size={13} />}<span>{reduced ? "Reduced motion" : paused ? "Motion paused" : "Pause motion"}</span></button>
    </div>
    {desktopGuide && <Modal title="Open tethr" onClose={() => setDesktopGuide(false)}><div className={styles.modalContent}><img src="/pangea-agents/brand/tethr-mark-dark.png" alt="" width="55" height="55" /><h2>Private access</h2><p>If you have tethr installed, open it from Applications. Browser launch and public downloads are coming later.</p><button className={styles.finalCta} onClick={() => setDesktopGuide(false)}>Got it <Check size={17} /></button></div></Modal>}
    {node !== null && <Modal title={meetingSteps[node].title} onClose={() => setNode(null)}><div className={styles.modalContent}><DemoTag /><h2>{meetingSteps[node].title}</h2><p>{meetingSteps[node].detail}</p><dl><dt>Permission illustrated</dt><dd>{meetingSteps[node].permission}</dd><dt>Expected output</dt><dd>{meetingSteps[node].output}</dd></dl><p className={styles.modalNote}>A preview of the flow. No real access is granted.</p></div></Modal>}
    {taskOpen && <Modal title="Meeting demo" onClose={() => setTaskOpen(false)}><div className={styles.modalContent}><DemoTag /><h2>{outcome.title}</h2><p>{outcome.detail}</p><div className={styles.taskSummary}><span><Box size={16} /> Meeting team</span><span>{outcome.state === "completed" ? "Complete · sample" : outcome.state === "working" ? "In progress · sample" : "Needs your attention"}</span></div>{outcome.receipts.length > 0 ? <ol className={styles.receiptList}>{outcome.receipts.map(r => <li key={r}><Check size={16} />{r}</li>)}</ol> : <p>{outcome.state === "working" ? "The example is still in progress. No completion receipts yet." : "No success receipts. The example is paused here."}</p>}<p className={styles.modalNote}>Synthetic example. Nothing was booked or sent.</p><button className={styles.finalCta} onClick={() => setTaskOpen(false)}>Back to your office <ArrowUpRight size={17} /></button></div></Modal>}
  </div>;
}
