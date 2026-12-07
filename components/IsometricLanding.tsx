"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowDown, ArrowUpRight, Box, CalendarDays, Check, ChevronRight, Clock3, FileText, Mail, MousePointer2, Pause, Play, RotateCcw, Send, ShieldCheck, Sparkles } from "lucide-react";
import BoxheadExperience, { NeonWords } from "./BoxheadExperience";
import Modal from "./Modal";
import { agencyFrame, meetingOutcome, meetingRule, meetingSteps, stagePositions, type DemoRoute } from "../lib/isometric-story";
import styles from "./IsometricLanding.module.css";

const IsoScene = dynamic(() => import("./IsoAgencyScene"), { ssr: false, loading: () => <div className={styles.sceneLoading}><Box size={30} /><span>Assembling the scene</span></div> });
const themes = [{ id: "midnight", name: "After hours", colour: "#342b46" }, { id: "daylight", name: "Daylight", colour: "#eee1c9" }, { id: "courtyard", name: "Courtyard", colour: "#929b7d" }, { id: "factory", name: "Workshop", colour: "#8997a3" }] as const;
const stageNames = ["Trigger", "Connect", "Work"];
const stageDescriptions = ["Give your agent a starting point.", "Your tools. One clear path.", "Watch the pieces come together."];
const icons = [Mail, Box, CalendarDays, CalendarDays, Mail, Send];

function BrandMark({ dark = false }: { dark?: boolean }) {
  return <img src={`/pangea-agents/brand/tethr-mark-${dark ? "dark" : "white"}.png`} alt="tethr" width="1024" height="1024" className={`${styles.wordmark} ${dark ? styles.darkMark : ""}`} />;
}
function Cursor({ name, className = "" }: { name: string; className?: string }) {
  return <div aria-hidden="true" className={`${styles.cursor} ${className}`}><MousePointer2 size={24} fill="currentColor" /><span>{name}</span></div>;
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
  const [look, setLook] = useState<{ head: "classic" | "wide" | "tall"; color: string }>({ head: "classic", color: "#e9ddc9" });
  const [theme, setTheme] = useState<(typeof themes)[number]["id"]>("midnight");
  const [route, setRoute] = useState<DemoRoute>("clear"), [node, setNode] = useState<number | null>(null);
  const [desktopGuide, setDesktopGuide] = useState(false), [taskOpen, setTaskOpen] = useState(false);
  const [plan, setPlan] = useState<"free" | "pro">("free");
  const story = useRef<HTMLElement>(null), page = useRef<HTMLDivElement>(null), main = useRef<HTMLElement>(null);
  const outcome = meetingOutcome(route, frame.stage === 2 ? frame.local : 1);
  const stopped = paused || !visible;
  const stage = frame.stage;
  const props = { color: look.color, headShape: look.head, paused: stopped, reducedMotion: reduced };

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
  function goStage(index: number) {
    const el = story.current; if (!el) return;
    if (compact) { setFrame(agencyFrame(stagePositions[index])); el.scrollIntoView({ behavior: "instant" }); }
    else window.scrollTo({ top: el.offsetTop + Math.max(0, el.offsetHeight - innerHeight) * stagePositions[index], behavior: "instant" });
    requestAnimationFrame(() => el.querySelector<HTMLHeadingElement>("h2")?.focus({ preventScroll:true }));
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
          <div className={styles.storySticky} data-stage={stage} data-outcome={outcome.state}>
            <NeonWords text={`${stageNames[stage]}.`} className={styles.storyNeon} />
            <div className={styles.storyCopy}><DemoTag /><h2 tabIndex={-1}>{stageNames[stage]}<span>.</span></h2><p>{stageDescriptions[stage]}</p>
              <nav className={styles.steps} aria-label="Demo steps">{stageNames.map((name, i) => <button key={name} aria-label={`View ${name.toLowerCase()} step`} aria-current={stage === i ? "step" : undefined} onClick={() => goStage(i)}><span>{i + 1}</span><b>{name}</b><ChevronRight size={13} /></button>)}</nav>
              <div className={styles.storyAnnotation}><div className={styles.taskDot} /><span>One request.<br />From inbox to done.</span></div>
            </div>
            <div className={styles.storyVisual}>
              <div className={styles.orbit} aria-hidden="true" />
              <div className={styles.storyScene} aria-hidden="true"><SceneBoundary><IsoScene {...props} mode="story" theme="midnight" progress={stage < 2 ? .07 + frame.progress * .2 : route === "clear" ? frame.local : .2} paused={stopped || (stage === 2 && route !== "clear")} /></SceneBoundary></div>
              <div className={`${styles.storyPanel} ${styles.triggerPanel}`} data-visible={stage === 0} inert={stage !== 0} aria-hidden={stage !== 0}>
                <article className={styles.email}><div className={styles.cardTop}><div className={styles.appIcon}><Mail size={20} /></div><span>New email</span><small>Demo</small></div><div className={styles.sender}><span>A</span><div><strong>Alex Morgan</strong><small>Fictional sender</small></div><span className={styles.emailTime}>Just now</span></div><h3>A quick catch-up?</h3><p>Could we meet Tuesday at 10:00 SGT for 30 minutes?</p><div className={styles.emailChips}><span><CalendarDays size={13} /> Tuesday</span><span><Clock3 size={13} /> 10:00 SGT</span></div></article>
                <div className={styles.triggerRule}><span className={styles.ruleIcon}><Sparkles size={18} /></span><div><span className={styles.srOnly}>{meetingRule}</span><strong aria-hidden="true">{reduced || compact ? meetingRule : frame.typed}<i className={styles.caret} /></strong><p>Check availability. Reply. Brief me.</p></div><button onClick={() => goStage(1)} aria-label="Continue to connect"><ArrowUpRight size={19} /></button></div><Cursor name="Bucky" className={styles.triggerCursor} />
              </div>
              <div className={`${styles.storyPanel} ${styles.connectPanel}`} data-visible={stage === 1} inert={stage !== 1} aria-hidden={stage !== 1}>
                <div className={styles.workflow}><div className={styles.workflowTop}><span><Box size={16} /> Meeting assistant</span><span><ShieldCheck size={13} /> Approved rule · demo</span></div>
                  <div className={styles.graph}>
                    <svg viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true"><path d="M105 77H300H495V220H300H105"/><path className={styles.graphPulse} d="M105 77H300H495V220H300H105" style={{ strokeDashoffset: -frame.local * 300 }} /></svg>
                    {meetingSteps.map((step, i) => { const Icon = icons[i]; return <button key={step.id} className={styles.node} data-active={i <= Math.floor(frame.local * 6)} style={{ gridColumn: i < 3 ? i + 1 : 6 - i, gridRow: i < 3 ? 1 : 2 }} onClick={() => setNode(i)}><div><Icon size={17} /><small>{i + 1}</small></div><strong>{step.title}</strong><span>{step.tool}</span></button>; })}
                  </div><div className={styles.workflowBottom}><span><i /> One agent. Six connected steps.</span><button onClick={() => goStage(2)}>See the result <ArrowUpRight size={13} /></button></div>
                </div><Cursor name="Bucky" className={styles.connectCursor} />
              </div>
              <div className={`${styles.storyPanel} ${styles.workPanel}`} data-visible={stage === 2} inert={stage !== 2} aria-hidden={stage !== 2}>
                <div className={styles.roomLabel + " " + styles.roomTop}><Send size={14} /><span>Deliver</span><i /></div><div className={styles.roomLabel + " " + styles.roomMiddle}><CalendarDays size={14} /><span>Arrange</span><i /></div><div className={styles.roomLabel + " " + styles.roomBottom}><Mail size={14} /><span>Understand</span><i /></div>
                <button className={styles.receipt} onClick={() => setTaskOpen(true)}><span className={styles.receiptIcon}>{outcome.state === "completed" ? <Check size={19} /> : <Clock3 size={19} />}</span><div><small>Demo outcome</small><strong>{outcome.title}</strong><span>{outcome.state === "completed" ? "Tuesday · 10:00 SGT · 30 min" : outcome.state === "working" ? "Following your rule" : "Waiting for your input"}</span></div><ArrowUpRight size={17} /></button>
              </div>
            </div>
            <div className={styles.storyBottom}><span>Illustration only. No accounts connected.</span>{stage === 2 ? <div className={styles.routeOptions} role="group" aria-label="Example scenario">{([{ id: "clear", name: "Clear schedule" }, { id: "conflict", name: "Time conflict" }, { id: "disconnected", name: "Not connected" }] as const).map(r => <button key={r.id} aria-pressed={route === r.id} onClick={() => setRoute(r.id)}>{r.name}</button>)}</div> : <div className={styles.storyTrack}><i style={{ transform: `scaleX(${frame.progress})` }} /></div>}</div>
          </div>
        </section>

        <section id="office" className={styles.office} aria-labelledby="office-title"><div className={styles.officeHeading}><h2 id="office-title">Your office.<br />Your way.</h2><p>Same agent. A different world.</p></div>
          <div className={styles.officeStage} data-theme={theme}><div className={styles.officeGlow} /><div className={styles.officeCanvas} role="img" aria-label={`${themes.find(t => t.id === theme)?.name} isometric office with your boxhead agent`}><SceneBoundary><IsoScene {...props} mode="office" theme={theme} progress={1} /></SceneBoundary></div>
            <button className={styles.agentTag} onClick={() => setTaskOpen(true)}><span className={styles.miniHead}><i /><i /></span><span>Your agent<small>View demo task</small></span><ArrowUpRight size={15} /></button>
            <div className={styles.themeControls} role="group" aria-label="Office style">{themes.map(t => <button key={t.id} onClick={() => setTheme(t.id)} aria-pressed={theme === t.id}><i style={{ background: t.colour }} /><span>{t.name}</span></button>)}</div>
          </div>
          <div className={styles.officeFooter}><span><Box size={16} /> A place for your work.</span><button onClick={() => setTaskOpen(true)}>See your agent’s task <ArrowUpRight size={17} /></button></div>
        </section>

        <section className={styles.ending} aria-labelledby="end-title"><div className={styles.endCopy}><h2 id="end-title">Big ideas.<br />Little agents.</h2><button className={styles.finalCta} onClick={() => setDesktopGuide(true)}>Open tethr <ArrowUpRight size={23} /></button><span className={styles.accessNote}>Private access for now.</span></div><div className={styles.endDetails}>
          <div className={styles.planOptions} role="group" aria-label="Compare plans"><button onClick={() => setPlan("free")} aria-pressed={plan === "free"}><strong>Free</strong><span>1 manager + 2 agents</span></button><button onClick={() => setPlan("pro")} aria-pressed={plan === "pro"}><strong>Pro</strong><span>More agents. More integrations.</span></button></div><p className={styles.planDetail} role="status">{plan === "free" ? "Three agents. Limited integrations." : "Pricing to be announced."}</p>
          <div className={styles.gizmos}><div><span><FileText size={20} /></span><span><ArrowUpRight size={20} /></span></div><p><strong>Gizmos</strong><small>Coming soon</small></p></div>
        </div></section>
        <footer className={styles.footer}><BrandMark dark /><span>Work, with character.</span><button onClick={() => window.scrollTo({ top:0, behavior:"instant" })}><RotateCcw size={14} /> Replay opening</button></footer>
      </main>
      <button className={styles.motionControl} aria-label={paused || reduced ? "Resume motion" : "Pause motion"} disabled={reduced} onClick={() => setPaused(p => !p)}>{paused || reduced ? <Play size={13} /> : <Pause size={13} />}<span>{reduced ? "Reduced motion" : paused ? "Motion paused" : "Pause motion"}</span></button>
    </div>
    {desktopGuide && <Modal title="Open tethr" onClose={() => setDesktopGuide(false)}><div className={styles.modalContent}><img src="/pangea-agents/brand/tethr-mark-dark.png" alt="" width="55" height="55" /><h2>Your office is on your Mac.</h2><p>Open <strong>Ryan HQ Local</strong> from Applications to enter your office.</p><p>Browser launch is not connected yet. A public download is not available.</p><button className={styles.finalCta} onClick={() => setDesktopGuide(false)}>Got it <Check size={17} /></button></div></Modal>}
    {node !== null && <Modal title={meetingSteps[node].title} onClose={() => setNode(null)}><div className={styles.modalContent}><DemoTag /><h2>{meetingSteps[node].title}</h2><p>{meetingSteps[node].detail}</p><dl><dt>Permission illustrated</dt><dd>{meetingSteps[node].permission}</dd><dt>Expected output</dt><dd>{meetingSteps[node].output}</dd></dl><p className={styles.modalNote}>A preview of the flow. No real access is granted.</p></div></Modal>}
    {taskOpen && <Modal title="Your agent’s demo task" onClose={() => setTaskOpen(false)}><div className={styles.modalContent}><DemoTag /><h2>{outcome.title}</h2><p>{outcome.detail}</p><div className={styles.taskSummary}><span><Box size={16} /> Your agent</span><span>{outcome.state === "completed" ? "Complete · sample" : outcome.state === "working" ? "In progress · sample" : "Needs your attention"}</span></div>{outcome.receipts.length > 0 ? <ol className={styles.receiptList}>{outcome.receipts.map(r => <li key={r}><Check size={16} />{r}</li>)}</ol> : <p>{outcome.state === "working" ? "The example is still in progress. No completion receipts yet." : "No success receipts. The example is paused here."}</p>}<p className={styles.modalNote}>Synthetic example. Nothing was booked or sent.</p><button className={styles.finalCta} onClick={() => setTaskOpen(false)}>Back to your office <ArrowUpRight size={17} /></button></div></Modal>}
  </div>;
}
