"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, ArrowDown, Check, FileText, MousePointer2, Pause, Play, Plus, RotateCcw, Send, Sparkles } from "lucide-react";
import Boxhead, { type BoxheadKind } from "./Boxhead";
import SkyfallOpening from "./SkyfallOpening";
import SkyfallWorkflow from "./SkyfallWorkflow";
import Modal from "./Modal";
import { clamp, exampleBrief, storyFrame, storyScrollTarget } from "../lib/skyfall-timeline";
import styles from "./PublicLanding.module.css";

const cast: BoxheadKind[] = ["anime", "clay", "pixel", "flat", "abstract"];
const colours = [{ name: "Cream", value: "#f2d9bd", hue: 0 }, { name: "Lilac", value: "#c4abff", hue: 240 }, { name: "Cyan", value: "#82e4e5", hue: 140 }, { name: "Gold", value: "#f7cf77", hue: 16 }];
const stages = ["Prompt", "Connect", "Work"];
function Wordmark({ dark = false }: { dark?: boolean }) {
  return <img src="/pangea-agents/brand/tethr-wordmark.png" alt="tethr" width="1600" height="492" className={`${styles.wordmark} ${dark ? styles.darkMark : ""}`} />;
}
function AgentCursor({ name, className = "" }: { name: string; className?: string }) {
  return <div className={`${styles.agentCursor} ${className}`} aria-hidden="true"><MousePointer2 size={28} fill="currentColor" /><span>{name}</span></div>;
}
export default function PublicLanding() {
  const [opened, setOpened] = useState(false), [openingKey, setOpeningKey] = useState(0);
  const [reduced, setReduced] = useState(false), [paused, setPaused] = useState(false), [visible, setVisible] = useState(true);
  const [frame, setFrame] = useState(storyFrame(0));
  const [selected, setSelected] = useState<BoxheadKind>("clay"), [agentColours, setAgentColours] = useState<Record<string, number>>({}), [shape, setShape] = useState(0);
  const [reviewed, setReviewed] = useState(false), [desktopGuide, setDesktopGuide] = useState(false), [plan, setPlan] = useState<"free" | "pro">("free");
  const [draftOpen, setDraftOpen] = useState(false);
  const page = useRef<HTMLDivElement>(null), main = useRef<HTMLElement>(null), story = useRef<HTMLElement>(null);
  const colour = agentColours[selected] ?? 0;
  const [compact, setCompact] = useState(false);
  const isPaused = paused || reduced || !visible || !opened;
  const finishOpening = useCallback(() => setOpened(true), []);
  useEffect(() => {
    const pref = matchMedia("(prefers-reduced-motion: reduce)");
    const small = matchMedia("(max-height: 600px)");
    const sizing = () => setCompact(small.matches);
    sizing(); small.addEventListener("change", sizing);
    const sync = () => setReduced(pref.matches), visibility = () => setVisible(document.visibilityState === "visible");
    sync(); visibility(); pref.addEventListener("change", sync); document.addEventListener("visibilitychange", visibility);
    document.documentElement.classList.add(styles.document);
    return () => { small.removeEventListener("change", sizing); pref.removeEventListener("change", sync); document.removeEventListener("visibilitychange", visibility); document.documentElement.classList.remove(styles.document); };
  }, []);
  useEffect(() => { if (opened) main.current?.focus({ preventScroll: true }); }, [opened]);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0; const root = page.current, section = story.current; if (!root || !section) return;
      setFrame(storyFrame(clamp(-section.getBoundingClientRect().top / Math.max(1, section.offsetHeight - innerHeight))));
      root.style.setProperty("--hero-drift", `${reduced || paused ? 0 : Math.min(scrollY * .18, 180)}px`);
      root.style.setProperty("--journey", String(clamp(scrollY / Math.max(1, root.offsetHeight - innerHeight))));
    };
    const scroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update(); window.addEventListener("scroll", scroll, { passive: true }); window.addEventListener("resize", scroll);
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { (entry.target as HTMLElement).dataset.active = String(entry.isIntersecting); }), { threshold: .05 });
    page.current?.querySelectorAll("[data-scene]").forEach(el => observer.observe(el));
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", scroll); window.removeEventListener("resize", scroll); observer.disconnect(); };
  }, [paused, reduced]);
  function goStage(stage: number) {
    const el = story.current; if (!el) return;
    if (compact) { el.querySelectorAll<HTMLElement>("[data-story-panel]")[stage]?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" }); return; }
    window.scrollTo({ top: storyScrollTarget(el.offsetTop, el.offsetHeight, innerHeight, stage), behavior: reduced ? "instant" : "smooth" });
  }
  function replay() { setOpened(false); setOpeningKey(k => k + 1); }
  return <div ref={page} className={styles.page} data-paused={isPaused} data-opened={opened} data-compact={compact}>
    <div className={styles.atmosphere} aria-hidden="true"><div className={styles.nebula} />
      {Array.from({ length: 34 }, (_, i) => <i key={i} className={styles.star} style={{ left: `${(i * 47 + 3) % 100}%`, top: `${(i * 79 + 9) % 98}%`, opacity: .15 + (i % 4) * .14, width: i % 7 === 0 ? 4 : 2, height: i % 7 === 0 ? 4 : 2 } as CSSProperties} />)}
    </div>
    {!opened && <SkyfallOpening key={openingKey} reduced={reduced} onFinish={finishOpening} />}
    <div inert={!opened}>
      <header className={styles.header}><a href="#top" aria-label="tethr home"><Wordmark /></a><div className={styles.headerActions}>
        <button className={styles.download} disabled title="A downloadable package is not available yet.">Download pkg <ArrowDown size={15} /></button>
        <button className={styles.openButton} onClick={() => setDesktopGuide(true)}>Open tethr <ArrowUpRight size={17} /></button>
      </div></header>
      <main ref={main} tabIndex={-1} className={styles.main}>
        <section id="top" data-scene data-active="true" className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}><h1 id="hero-title">Gamify<br />your<br />workflow.</h1><a href="#agents" className={styles.explore}>Meet your agents <ArrowDown size={18} /></a></div>
          <div className={styles.heroCast} aria-label="A crew of boxhead mascots falling into their world" role="img">
            <div className={`${styles.falling} ${styles.heroLead}`}><div className={styles.bob}><Boxhead pose="float" eager /></div></div>
            <div className={`${styles.falling} ${styles.satelliteOne}`}><div className={styles.bob}><Boxhead pose="float" eager /></div></div>
            <div className={`${styles.falling} ${styles.satelliteTwo}`}><div className={styles.bob}><Boxhead kind="pixel" /></div></div>
            <div className={`${styles.falling} ${styles.satelliteThree}`}><div className={styles.bob}><Boxhead kind="abstract" colour="#eee1cf" /></div></div>
            <svg className={styles.heroOrbit} viewBox="0 0 700 700" aria-hidden="true"><path d="M40 520C350 720 750 420 525 160S-40 160 110 430"/><circle cx="118" cy="440" r="6"/><path d="m538 150 8 16 17 3-14 10 2 16-13-10-15 6 7-15-7-14z" /></svg>
          </div><div className={styles.horizon} aria-hidden="true" />
        </section>
        <section id="agents" data-scene className={styles.identity} aria-labelledby="identity-title">
          <h2 id="identity-title">Create and customise<br />your agents.</h2>
          <div className={styles.castControls}><button onClick={() => { setShape(v => (v + 1) % 3); setSelected("flat"); }} aria-label="Change head shape">Shape <span aria-hidden="true">◇</span></button>
            <div className={styles.swatches} role="group" aria-label="Agent colour"><span>Colour</span>{colours.map((c, i) => <button key={c.name} onClick={() => setAgentColours(v => ({ ...v, [selected]: i }))} aria-label={c.name} aria-pressed={colour === i} style={{ background: c.value }}>{colour === i && <Check size={13} />}</button>)}</div>
          </div>
          <div className={styles.castRow}>{cast.map((kind, i) => <button key={kind} className={styles.castChoice} aria-label={`Choose agent ${i + 1}`} aria-pressed={selected === kind} onClick={() => setSelected(kind)}
            style={{ "--cast-turn": `${[-5, 0, 3, -5, 4][i]}deg`, "--cast-delay": `${i * -.7}s`, "--colour-turn": `${colours[agentColours[kind] ?? 0].hue}deg` } as CSSProperties}>
            <Boxhead kind={kind} colour={colours[agentColours[kind] ?? 0].value} shape={shape} /><span className={styles.choiceHalo} />{selected === kind && <span className={styles.selectedTick}><Check size={15} /></span>}
          </button>)}<div className={styles.castPlinth} /><AgentCursor name="You" className={styles.castCursor} /></div>
          <p className={styles.selectionStatus} role="status">Agent {cast.indexOf(selected) + 1} selected · {colours[colour].name}</p>
        </section>
        <section ref={story} id="journey" className={styles.story} aria-label="From a brief to a reviewable result">
          <div className={styles.storyAnchor} style={{ top: 0 }} /><div className={styles.storyAnchor} style={{ top: "calc(50% - 50svh)" }} /><div className={styles.storyAnchor} style={{ top: "calc(100% - 100svh)" }} />
          <div data-scene className={styles.storyStage} data-stage={frame.stage}>
            <div className={styles.storyHeading}><h2>{compact ? "Prompt. Connect. Work." : stages[frame.stage]}</h2><nav aria-label="Demo steps" className={styles.stepNav}>{stages.map((s, i) => <button key={s} aria-label={`View ${s.toLowerCase()} step`} aria-current={frame.stage === i ? "step" : undefined} onClick={() => goStage(i)}><span>{i + 1}</span><b>{s}</b>{i < 2 && <i />}</button>)}</nav></div>
            <svg className={styles.storyThread} viewBox="0 0 1000 700" aria-hidden="true"><path d="M500 0C800 100 200 180 500 300S800 500 500 700"/><circle r="6" style={{ offsetPath: "path('M500 0C800 100 200 180 500 300S800 500 500 700')", offsetDistance: `${frame.progress * 100}%` }} /></svg>
            <div className={styles.storyVisual}>
              <div className={`${styles.storyPanel} ${styles.promptPanel}`} data-story-panel data-visible={compact || frame.stage === 0} inert={!compact && frame.stage !== 0} aria-hidden={!compact && frame.stage !== 0}>
                <div className={styles.briefSources}><span><FileText size={16} /> Project notes</span><span><FileText size={16} /> Launch brief</span><span><Plus size={16} /> Your ideas</span></div>
                <div className={styles.composerWrap}><Boxhead pose="peek" className={styles.promptMascot} />
                <div className={styles.composer}><div className={styles.composerLabel}><Sparkles size={18} /><span>Give your manager a brief</span><small>Illustrative demo</small></div><p>{exampleBrief}<span className={styles.caret} /></p>
                  <div className={styles.composerBottom}><span><Plus size={17} /> 2 source notes</span><button onClick={() => goStage(1)} aria-label="Run the illustrative example"><Send size={20} /></button></div>
                </div></div><AgentCursor name="You" className={styles.promptCursor} />
              </div>
              <div className={`${styles.storyPanel} ${styles.connectPanel}`} data-story-panel data-visible={compact || frame.stage === 1} inert={!compact && frame.stage !== 1} aria-hidden={!compact && frame.stage !== 1}>
                <SkyfallWorkflow progress={frame.local} /><AgentCursor name="Manager" className={styles.connectCursor} />
              </div>
              <div className={`${styles.storyPanel} ${styles.workPanel}`} data-story-panel data-visible={compact || frame.stage === 2} inert={!compact && frame.stage !== 2} aria-hidden={!compact && frame.stage !== 2}>
                <div className={styles.workTeam}><div className={styles.worker}><span><Check size={14} /> Reading brief</span><Boxhead kind="anime" /><div className={styles.laptop} /></div><div className={styles.worker}><span><Sparkles size={14} /> Drafting</span><Boxhead /><div className={styles.laptop} /></div><div className={styles.workPlinth} /></div>
                <div className={styles.resultCard} data-reviewed={reviewed}><Boxhead kind="pixel" className={styles.resultMascot} colour="#d2bcff" /><div className={styles.resultTop}><FileText size={20} /><span>Launch plan</span><small>Demo output</small></div><h3>From idea<br /> to launch.</h3>
                  <ol><li><span>01</span>Set the date <small>Choose your launch window.</small></li><li><span>02</span>Prepare the assets <small>Bring design and copy together.</small></li><li><span>03</span>Review the draft <small>Approve before publishing.</small></li></ol>
                  <div className={styles.reviewStatus} role="status"><Check size={13} />{reviewed ? "Reviewed in this demo" : "Ready for review"}</div>
                  <button className={styles.reviewButton} onClick={() => setDraftOpen(true)}><FileText size={17} />Preview draft <ArrowUpRight size={15} /></button>
                </div><AgentCursor name="Design" className={styles.workCursor} />
              </div>
            </div>
            <div className={styles.storyFooter}><span>One brief, from start to finish.</span><div className={styles.progressTrack}><i style={{ transform: `scaleX(${frame.progress})` }} /></div><span>{frame.stage + 1} / 3</span></div>
          </div>
        </section>
        <section id="plans" data-scene className={styles.resolve} aria-labelledby="plans-title">
          <div className={styles.resolveCast} aria-hidden="true"><Boxhead kind="anime" /><Boxhead /><Boxhead kind="flat" colour="#d6c4f5" /></div>
          <div className={styles.resolveCopy}><h2 id="plans-title">Build your<br />agency.</h2><div className={styles.planOptions} role="group" aria-label="Compare plans">
            <button onClick={() => setPlan("free")} aria-pressed={plan === "free"}><strong>Free</strong><span>1 manager + 2 agents</span></button><button onClick={() => setPlan("pro")} aria-pressed={plan === "pro"}><strong>Pro</strong><span>More agents. More integrations.</span></button>
          </div><p className={styles.planDetail} role="status">{plan === "free" ? "Three agents. Limited integrations." : "A bigger team. Pricing to be announced."}</p>
            <button className={styles.finalCta} onClick={() => setDesktopGuide(true)}>Open tethr <ArrowUpRight size={22} /></button><small className={styles.accessNote}>Private access for now.</small>
          </div>
        </section>
        <footer className={styles.footer}><Wordmark dark /><span>Work, with character.</span><button onClick={replay} aria-label="Replay opening"><RotateCcw size={15} /> Replay</button></footer>
      </main>
      <button className={styles.motionControl} aria-label={paused || reduced ? "Resume motion" : "Pause motion"} onClick={() => setPaused(p => !p)} disabled={reduced} title={reduced ? "Reduced motion is enabled on your device" : "Control decorative motion"}>{paused || reduced ? <Play size={14} /> : <Pause size={14} />}<span>{reduced ? "Reduced motion" : paused ? "Motion paused" : "Pause motion"}</span></button>
    </div>
    {desktopGuide && <Modal title="Open tethr" onClose={() => setDesktopGuide(false)}><div className={styles.desktopGuide}>
      <img src="/pangea-agents/brand/tethr-mark-dark.png" alt="" width="60" height="60" /><h2>Your office is on your Mac.</h2><p>Open <strong>Ryan HQ Local</strong> from Applications to enter your office.</p>
      <p className={styles.guideNote}>Opening the installed app directly from this website is not connected yet. A public download is not available.</p><button className={styles.finalCta} onClick={() => setDesktopGuide(false)}>Got it <Check size={18} /></button>
    </div></Modal>}
    {draftOpen && <Modal title="Launch plan demo draft" onClose={() => setDraftOpen(false)}><article className={styles.draftPreview}>
      <span className={styles.draftLabel}>Demo output · 2 source notes</span><h2>Launch plan</h2><p className={styles.draftBrief}>{exampleBrief}</p>
      <h3>1. Set the date</h3><p>Choose a launch window and assign one owner to confirm the schedule.</p>
      <h3>2. Prepare the assets</h3><p>Research checks the facts. Design prepares the visuals. Writing drafts the announcement.</p>
      <h3>3. Review together</h3><p>Check the message, visuals and destination before approving a release.</p>
      <p className={styles.draftNote}>A sample for this website. Nothing is sent or published.</p>
      <button className={styles.reviewButton} aria-pressed={reviewed} onClick={() => setReviewed(v => !v)}><Check size={17} />{reviewed ? "Reviewed in this demo" : "Mark demo as reviewed"}</button>
    </article></Modal>}
  </div>;
}
