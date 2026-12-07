"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Box, Check, ChevronRight, Circle, Layers3, MousePointer2, Shirt, Sparkles } from "lucide-react";
import { clamp01, creatorFrame, creatorStops, defaultAgentName, defaultTask, introFrame, introStop, safeAgentName, smoothRange, typedTask } from "../lib/boxhead-experience";
import styles from "./BoxheadExperience.module.css";

const Stage = dynamic(() => import("./BoxheadStage"), { ssr: false, loading: () => <div className={styles.scenePlaceholder} aria-hidden="true" /> });
type Appearance = { head: "classic" | "wide" | "tall"; body: "classic" | "compact" | "tall"; outfit: "none" | "jacket" | "utility"; style: "clay" | "gloss" | "wire"; color: string };
type Props = { paused: boolean; reducedMotion: boolean; compact: boolean; onOpen: () => void; onContinue: () => void; onIntroProgress: (p: number) => void; onAppearanceChange: (look: { head: Appearance["head"]; color: string }) => void };
const colours = [{ name: "Porcelain", value: "#e9ddc9" }, { name: "Lilac", value: "#bba4e0" }, { name: "Lagoon", value: "#91d0cb" }, { name: "Honey", value: "#e2b96f" }];
const tabs = [{ id: "head", title: "Head", icon: Box }, { id: "body", title: "Body", icon: Circle }, { id: "outfit", title: "Outfit", icon: Shirt }, { id: "style", title: "Style", icon: Layers3 }] as const;
const options = {
  head: [{ id: "classic", title: "Classic" }, { id: "wide", title: "Wide" }, { id: "tall", title: "Tall" }],
  body: [{ id: "classic", title: "Classic" }, { id: "compact", title: "Compact" }, { id: "tall", title: "Tall" }],
  outfit: [{ id: "none", title: "Original" }, { id: "jacket", title: "Jacket" }, { id: "utility", title: "Utility" }],
  style: [{ id: "clay", title: "Soft" }, { id: "gloss", title: "Polished" }, { id: "wire", title: "Outline" }],
} as const;

export function NeonWords({ text, className = "" }: { text: string; className?: string }) {
  const label = text.replace(/\n/g," ").trim();
  const line = Array(label.length > 16 ? 2 : 3).fill(label).join("   ");
  const rows = () => Array.from({ length:4 },(_,i) => <span key={i}>{line}</span>);
  return <div className={`${styles.neonWords} ${className}`} aria-hidden="true"><div><div className={styles.neonRows}>{rows()}</div></div><div className={styles.neonReveal}><div className={styles.neonRows}>{rows()}</div></div></div>;
}

export default function BoxheadExperience({ paused, reducedMotion, compact, onOpen, onContinue, onIntroProgress, onAppearanceChange }: Props) {
  const root = useRef<HTMLDivElement>(null), intro = useRef<HTMLElement>(null), creator = useRef<HTMLElement>(null), creatorHeading = useRef<HTMLHeadingElement>(null), introHeading = useRef<HTMLHeadingElement>(null);
  const [introProgress, setIntroProgress] = useState(0), [creatorProgress, setCreatorProgress] = useState(0), [manualStep, setManualStep] = useState(0);
  const [appearance, setAppearance] = useState<Appearance>({ head: "classic", body: "classic", outfit: "none", style: "clay", color: colours[0].value });
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("head");
  const [nameInput, setNameInput] = useState(defaultAgentName), [task, setTask] = useState(defaultTask), [editingTask, setEditingTask] = useState(false), [taskEdited, setTaskEdited] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 }), [wave, setWave] = useState(0), [greeted, setGreeted] = useState(false);
  const name = safeAgentName(nameInput);
  const introState = introFrame(compact || reducedMotion ? introStop : introProgress);
  const manualCreator = compact || reducedMotion;
  const create = creatorFrame(manualCreator ? creatorStops[manualStep] : creatorProgress);
  const nameVisibility = manualCreator ? 1 : create.nameVisibility;
  const activeTab = tabs.find(t => t.id === tab)!;
  const enteredTask = task.trim() || defaultTask;
  const scene = { appearance, gaze, paused, reducedMotion };

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      if (intro.current) setIntroProgress(clamp01(-intro.current.getBoundingClientRect().top / Math.max(1, intro.current.offsetHeight - innerHeight)));
      if (creator.current) setCreatorProgress(clamp01(-creator.current.getBoundingClientRect().top / Math.max(1, creator.current.offsetHeight - innerHeight)));
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
    update(); window.addEventListener("scroll", queue, { passive: true }); window.addEventListener("resize", queue);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); };
  }, []);
  useEffect(() => { onIntroProgress(introState.progress); }, [introState.progress, onIntroProgress]);
  useEffect(() => {
    let raf = 0, last = 0, x = 50, y = 50;
    const trail: { x: number; y: number }[] = [];
    const apply = (now: number) => {
      raf = 0;
      if (paused || reducedMotion) return;
      setGaze({ x: x / 50 - 1, y: 1 - y / 50 });
      if (now - last > 40) { trail.unshift({ x, y }); trail.splice(9); last = now; }
      root.current?.parentElement?.style.setProperty("--reveal-mask", trail.map((point, i) => `radial-gradient(circle ${130 - i * 7}px at ${point.x}% ${point.y}%, rgba(0,0,0,${1 - i * .09}) 0%, transparent 100%)`).join(","));
    };
    const move = (event: globalThis.PointerEvent) => {
      if (event.pointerType === "touch") return;
      x = event.clientX / innerWidth * 100; y = event.clientY / innerHeight * 100;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const reset = () => { setGaze({ x: 0, y: 0 }); trail.length = 0; root.current?.parentElement?.style.setProperty("--reveal-mask", "linear-gradient(transparent,transparent)"); };
    window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("blur", reset);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); window.removeEventListener("blur", reset); };
  }, [paused, reducedMotion]);
  function changeAppearance(field: keyof Appearance, value: string) {
    const next = { ...appearance, [field]: value } as Appearance;
    setAppearance(next); onAppearanceChange({ head: next.head, color: next.color });
  }
  function scrollIntoBeat(el: HTMLElement | null, position: number) {
    if (!el) return;
    window.scrollTo({ top: scrollY + el.getBoundingClientRect().top + Math.max(0, el.offsetHeight - innerHeight) * position, behavior: "instant" });
  }
  function goCreator(step: number) {
    setManualStep(step);
    if (manualCreator) creator.current?.scrollIntoView({ behavior: "instant", block: "start" });
    else scrollIntoBeat(creator.current, creatorStops[step]);
    requestAnimationFrame(() => creatorHeading.current?.focus({ preventScroll: true }));
  }
  function waveAtCrew() { setGreeted(true); setWave(w => w + 1); }
  const creatorStyle = {
    "--custom-visible": create.customiseVisibility * (manualCreator ? 1 : smoothRange(0,.08,create.progress)),
    "--assign-visible": create.assignVisibility,
    "--deploy-visible": create.deployVisibility,
    "--actor-x": `${60 - smoothRange(.27, .45, create.progress) * 25}%`,
    "--ready": create.ready,
  } as CSSProperties;
  return <div ref={root} className={styles.experience} data-paused={paused || reducedMotion} data-compact={compact} data-reduced={reducedMotion} data-manual-creator={manualCreator}>
    <section ref={intro} id="top" className={styles.intro} aria-label="Meet the boxheads">
      <div className={styles.introSticky} data-stage={introState.stage}>
        <button className={styles.skipIntro} onClick={() => { scrollIntoBeat(intro.current,introStop); requestAnimationFrame(() => introHeading.current?.focus({ preventScroll:true })); }}>Skip to introduction</button>
        <div className={styles.heroPattern} style={{ opacity:smoothRange(.16,.28,introState.progress) }}><NeonWords text="Gamify your workflow." /></div>
        <div className={`${styles.heroCopy} ${styles.outlineCopy}`} aria-hidden="true" style={{ opacity:introState.outlineOpacity, transform:`translate(-50%,-50%) scale(${1.08 - introState.headlineOpacity * .08})` }}><div className={styles.outlineHeading}>Gamify your<br />workflow.<span className={styles.titleReveal}>Gamify your<br />workflow.</span></div><div className={styles.actionSpacer} /></div>
        <div className={styles.introScene} style={{ opacity: introState.sceneOpacity }}><Stage {...scene} interactionPulse={wave} mode="intro" progress={introState.sceneProgress} ready={0} onInteract={() => setGreeted(true)} /></div>
        <div className={styles.vector} style={{ opacity: introState.vectorOpacity }} aria-hidden="true">
          <svg viewBox="0 0 111.8016 120" fill="none"><path d="M23 1H88.8Q111 1 110.8 24L106.8 96Q105.8 119 86.8 119H25Q6 119 5 96L1 24Q1 1 23 1Z" stroke="white" strokeWidth="1.8" /><g className={styles.blink}><circle cx="34.0215" cy="69.6" r="6.5" fill="white" /><circle cx="77.7801" cy="69.6" r="6.5" fill="white" /></g></svg>
        </div>
        <div className={styles.heroCopy} style={{ opacity: introState.headlineOpacity, transform: `translate(-50%,-50%) scale(${1.08 - introState.headlineOpacity * .08})` }}>
          <h1 ref={introHeading} tabIndex={-1}>Gamify your<br />workflow.</h1>
          <div className={styles.heroActions} style={{ opacity: introState.ctaOpacity }} inert={introState.ctaOpacity < .9}><button className={styles.secondaryButton} disabled title="A downloadable package is not available yet.">Download <ArrowDown size={17} /></button><button className={styles.primaryButton} onClick={onOpen}>Open Tethr <ArrowUpRight size={18} /></button></div>
        </div>
        <button className={styles.crewButton} style={{ opacity: introState.ctaOpacity }} inert={introState.ctaOpacity < .9} onClick={waveAtCrew} aria-label="Wave to the boxhead crew"><Sparkles size={15} /><span>{greeted ? "Hey, you." : "Say hello"}</span></button>
        <div className={styles.introProgress} aria-hidden="true"><i style={{ transform: `scaleX(${introState.progress})` }} /></div>
      </div>
    </section>

    <section ref={creator} id="create" className={styles.creator} aria-label="Create your demo agent">
      <div className={styles.creatorSticky} data-stage={create.stage} style={creatorStyle}>
        <NeonWords text={["Customise.", "Assign.", "Deploy."][create.stage]} className={styles.creatorBackdrop} />
        <div className={styles.creatorTop}><span><i /> Creation demo</span><h2 ref={creatorHeading} tabIndex={-1}>{["Customise.", "Assign.", "Deploy."][create.stage]}</h2></div>
        <div className={styles.creatorActor}><Stage {...scene} interactionPulse={wave} mode="creator" progress={create.progress} ready={create.ready} onInteract={() => setGreeted(true)} /></div>
        <label className={styles.agentName} inert={nameVisibility < .9} aria-hidden={nameVisibility < .9} style={{ opacity:nameVisibility, transform:`translate(-50%,${(1-nameVisibility)*16}px)` }}><span>Name your agent</span><div><i /><input value={nameInput} maxLength={48} onChange={e => setNameInput(e.target.value)} onBlur={() => setNameInput(name)} aria-label="Agent name" autoComplete="off" spellCheck={false} /></div></label>

        <div className={`${styles.creatorPanel} ${styles.customisePanel}`} inert={create.stage !== 0} aria-hidden={create.stage !== 0}>
          <div className={styles.panelTop}><Box size={16} /><span>Make it yours</span><small>01</small></div>
          <div className={styles.editor}><div role="group" aria-label="Customisation category" className={styles.tabs}>{tabs.map(t => { const Icon = t.icon; return <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}><Icon size={16} /><span>{t.title}</span><ChevronRight size={12} /></button>; })}</div>
            <div className={styles.options} role="group" aria-label={`${activeTab.title} options`}>{options[tab].map((option, i) => <button key={option.id} aria-pressed={appearance[tab] === option.id} onClick={() => changeAppearance(tab, option.id)}><span className={styles.optionIllustration} data-kind={tab} data-option={option.id}>{tab === "head" ? <i style={{ width: i === 1 ? 30 : 23, height: i === 2 ? 30 : 23 }} /> : tab === "body" ? <Circle size={i === 1 ? 21 : i === 2 ? 30 : 26} /> : tab === "outfit" ? i ? <Shirt size={27} /> : <Box size={25} /> : <Layers3 size={25} />}</span><span>{option.title}</span>{appearance[tab] === option.id && <Check size={12} />}</button>)}</div>
          </div>
          <div className={styles.swatchRow}><span>Colour</span><div role="group" aria-label="Agent colour">{colours.map(c => <button key={c.name} aria-label={c.name} aria-pressed={appearance.color === c.value} onClick={() => changeAppearance("color", c.value)} style={{ background:c.value }}>{appearance.color === c.value && <Check size={12} />}</button>)}</div></div>
          <button className={styles.panelNext} onClick={() => goCreator(1)}>Assign a task <ArrowRight size={16} /></button>
        </div>

        <div className={`${styles.creatorPanel} ${styles.assignPanel}`} inert={create.stage !== 1} aria-hidden={create.stage !== 1}>
          <div className={styles.panelTop}><Sparkles size={16} /><span>Give it a purpose</span><small>02</small></div>
          <label className={styles.taskLabel} htmlFor="agent-task">What would you have <br /><strong>{name}</strong> do?</label>
          <div className={styles.taskInput} data-typing={!editingTask && !taskEdited && !reducedMotion && !compact}>
            <textarea id="agent-task" value={task} maxLength={280} onFocus={() => setEditingTask(true)} onBlur={() => { setEditingTask(false); setTaskEdited(true); }} onChange={e => { setTask(e.target.value); setTaskEdited(true); }} spellCheck={false} aria-label={`Task for ${name}`} />
            {!editingTask && !taskEdited && !reducedMotion && !compact && <div className={styles.typedTask} aria-hidden="true">{typedTask(task, clamp01(create.local * 1.6))}<i /></div>}
          </div><div className={styles.deployAction}><button className={styles.deployButton} aria-label={`${create.deployed ? "Deployed" : "Deploy"} ${name}`} style={manualCreator ? undefined : { transform:`scale(${1-create.deployPress*.035})` }} onClick={() => goCreator(2)}>{create.deployed ? "Deployed" : "Deploy"} {name} <ArrowUpRight size={17} /></button>
            {!manualCreator && <div className={styles.demoCursor} aria-hidden="true" style={{ opacity:create.deployCursorVisibility, transform:`translate(${(1-create.deployCursorTravel)*140}px,${(1-create.deployCursorTravel)*110}px) scale(${1-create.deployPress*.12})` }}><i style={{ opacity:create.deployPress, transform:`translate(-50%,-50%) scale(${.6+create.deployPress*1.3})` }} /><MousePointer2 size={25} fill="currentColor" /><span>You</span></div>}
          </div>
        </div>

        <div className={`${styles.creatorPanel} ${styles.deployPanel}`} inert={create.stage !== 2} aria-hidden={create.stage !== 2}>
          <span className={styles.readySymbol}><Check size={25} /></span><h3>{name} is <br />ready to go.</h3><p>{enteredTask}</p><div className={styles.readyStatus}><i /> Preview ready</div><button className={styles.deployButton} onClick={onContinue}>See it in action <ArrowDown size={17} /></button><small className={styles.demoNote}>Demo only. Nothing is running.</small>
        </div>
        <nav className={styles.creatorSteps} aria-label="Agent creation steps">{["Customise", "Assign", "Deploy"].map((label,i) => <button key={label} onClick={() => goCreator(i)} aria-current={create.stage === i ? "step" : undefined}><span>{i + 1}</span>{label}{i < 2 && <ChevronRight size={11} />}</button>)}</nav>
      </div>
    </section>
  </div>;
}
