"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Box, Check, ChevronRight, Circle, Layers3, Scissors, Eye, Shuffle, RotateCcw, MousePointer2, Shirt, Sparkles } from "lucide-react";
import { buckyFace as face, gazeOffset, clamp01, creatorFrame, creatorStops, defaultAgentName, defaultTask, introFrame, introStop, safeAgentName, smoothRange, typedTask } from "../lib/boxhead-experience";
import {choices, describeLook, friends, original, palettes, surprise, type Appearance, type Category} from "../lib/bucky-look";
import BuckyPreview from "./BuckyPreview";
import styles from "./BoxheadExperience.module.css";

const Stage = dynamic(() => import("./BoxheadStage"), { ssr: false, loading: () => <div className={styles.scenePlaceholder} aria-hidden="true" /> });
type Props = { paused: boolean; reducedMotion: boolean; compact: boolean; onOpen: () => void; onContinue: () => void; onIntroProgress: (p: number) => void; onAppearanceChange: (look: Appearance) => void };
const tabs = [
  {id:"head",title:"Head",icon:Box}, {id:"hair",title:"Hair",icon:Scissors},
  {id:"eyes",title:"Eyes",icon:Eye}, {id:"body",title:"Body",icon:Circle},
  {id:"outfit",title:"Outfit",icon:Shirt}, {id:"style",title:"Style",icon:Layers3}
] as const;
const titles:Record<string,string> = {none:"Original",clay:"Soft",gloss:"Polished",wire:"Outline",utility:"Overalls",orbit:"Spacesuit"};

export function NeonWords({ text, className = "" }: { text: string; className?: string }) {
  const label = text.replace(/\n/g," ").trim();
  const line = Array(label.length > 16 ? 2 : 3).fill(label).join("   ");
  const rows = () => Array.from({ length:4 },(_,i) => <span key={i}>{line}</span>);
  return <div className={`${styles.neonWords} ${className}`} aria-hidden="true"><div><div className={styles.neonRows}>{rows()}</div></div><div className={styles.neonReveal}><div className={styles.neonRows}>{rows()}</div></div></div>;
}

export default function BoxheadExperience({ paused, reducedMotion, compact, onOpen, onContinue, onIntroProgress, onAppearanceChange }: Props) {
  const root = useRef<HTMLDivElement>(null), intro = useRef<HTMLElement>(null), creator = useRef<HTMLElement>(null), creatorHeading = useRef<HTMLHeadingElement>(null), introHeading = useRef<HTMLHeadingElement>(null);
  const [introProgress, setIntroProgress] = useState(0), [creatorProgress, setCreatorProgress] = useState(0), [manualStep, setManualStep] = useState(0);
  const [appearance, setAppearance] = useState<Appearance>(original);
  const [advanced, setAdvanced] = useState(false);
  const [hologram,setHologram] = useState(true);
  const [scan, setScan] = useState(0);
  const [description,setDescription] = useState("");
  const [hint,setHint] = useState("");
  const [tab, setTab] = useState<Category>("head");
  const [nameInput, setNameInput] = useState(defaultAgentName), [task, setTask] = useState(defaultTask), [editingTask, setEditingTask] = useState(false), [taskEdited, setTaskEdited] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 }), [wave, setWave] = useState(0), [greeted, setGreeted] = useState(false);
  const name = safeAgentName(nameInput);
  const introState = introFrame(compact || reducedMotion ? introStop : introProgress);
  const manualCreator = compact || reducedMotion;
  const create = creatorFrame(manualCreator ? creatorStops[manualStep] : creatorProgress);
  const nameVisibility = manualCreator ? 1 : create.nameVisibility;
  const activeTab = tabs.find(t => t.id === tab)!;
  const shade = tab==="hair" ? "hairColor" : tab==="outfit" ? "outfitColor" : "color";
  const swatchLabel = tab==="hair"?"Hair":tab==="outfit"?"Outfit":"Agent";
  const enteredTask = task.trim() || defaultTask;
  const eyes = gazeOffset(gaze.x, gaze.y);
  const scene = { appearance, gaze, paused, reducedMotion };

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      if (intro.current) setIntroProgress(clamp01(-intro.current.getBoundingClientRect().top / Math.max(1, intro.current.offsetHeight - innerHeight)));
      if (creator.current) setCreatorProgress(Math.max(-.18, -creator.current.getBoundingClientRect().top / Math.max(1, creator.current.offsetHeight - innerHeight)));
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
  function applyLook(next:Appearance, animate=false) {
    setHologram(false);
    setHint("");
    if (animate) setScan(i=>i+1);
    setAppearance(next);
    onAppearanceChange(next);
  }
  function materialise() {
    const next = describeLook(description, appearance);
    if(!next) { setHint("Try a colour, hairstyle or outfit, like a blue hoodie."); return; }
    applyLook(next,true);
    setHint([next.hair!=="none" ? next.hair : "", next.outfit==="utility" ? "overalls" : next.outfit==="orbit" ? "spacesuit" : next.outfit!=="none"?next.outfit:"", next.eyes!=="dots"?next.eyes+" eyes":""].filter(Boolean).join(" · ") || defaultAgentName);
  }
  function changeAppearance(field: keyof Appearance, value: string) {
    const next = { ...appearance, [field]: value };
    if(field==="hairColor" && next.hair==="none") next.hair="bob";
    if(field==="outfitColor" && next.outfit==="none") next.outfit="hoodie";
    applyLook(next);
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
    "--custom-visible": create.customiseVisibility * (manualCreator ? 1 : smoothRange(-.18,-.005,creatorProgress)),
    "--assign-visible": create.assignVisibility,
    "--deploy-visible": create.deployVisibility,
    "--actor-x": `${66 - smoothRange(.27, .45, create.progress) * 31}%`,
    "--ready": create.ready,
  } as CSSProperties;
  return <div ref={root} className={styles.experience} data-paused={paused || reducedMotion} data-compact={compact} data-reduced={reducedMotion} data-manual-creator={manualCreator}>
    <section ref={intro} id="top" className={styles.intro} aria-label="Meet the boxheads">
      <div className={styles.introSticky} data-stage={introState.stage}>
        <button className={styles.skipIntro} onClick={() => { scrollIntoBeat(intro.current,introStop); requestAnimationFrame(() => introHeading.current?.focus({ preventScroll:true })); }}>Skip to introduction</button>
        <div className={styles.heroPattern} style={{ opacity:smoothRange(.255,.39,introState.progress) }}><NeonWords text="Gamify your workflow." /></div>
        <div className={`${styles.heroCopy} ${styles.outlineCopy}`} aria-hidden="true" style={{ opacity:introState.outlineOpacity, transform:`translate(-50%,-50%) scale(${1.08 - introState.headlineOpacity * .08})` }}><div className={styles.outlineHeading}>Gamify your<br />workflow.<span className={styles.titleReveal}>Gamify your<br />workflow.</span></div><div className={styles.actionSpacer} /></div>
        <div className={styles.introScene} style={{ opacity: introState.sceneOpacity }}><Stage {...scene} appearance={original} interactionPulse={wave} mode="intro" progress={introState.sceneProgress} ready={0} onInteract={() => setGreeted(true)} /></div>
        <div className={styles.vector} style={{ opacity: introState.vectorOpacity, height: `${100*face.openingHeight/face.frustum}%`, aspectRatio:`${face.width}/${face.height}` }} aria-hidden="true">
          <svg viewBox={`0 0 ${face.width} ${face.height}`} fill="none">
            <path d={face.path} stroke="white" strokeWidth="9" />
            <g transform={`translate(${face.width/2 + eyes.x} ${face.eyeY + eyes.y})`} fill="white">
              <g className={styles.blink}>
                <circle cx={-face.eyeOffset} r={face.radius} /><circle cx={face.eyeOffset} r={face.radius} />
              </g>
            </g>
          </svg>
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
      <div className={styles.creatorSticky} data-stage={create.stage} data-projecting={hologram && create.stage===0} style={creatorStyle}>
        <NeonWords text={["Customise.", "Assign.", "Deploy."][create.stage]} className={styles.creatorBackdrop} />
        <div className={styles.matrix} aria-hidden="true">{Array.from({length:20},(_,i) =>
          <span key={i} style={{left:(i<10?i*3.1:70+(i-10)*3.2)+"%",animationDelay:(i*-1.73)+"s",animationDuration:(8+i%6)+"s"}}>
            {Array.from({length:29},(_,n)=>"✦≡+◇⌁⋮▒01×□∴⊹△"[(n*n+i+3*i*n)%14]).join("")}
          </span>)}</div>
        <div className={styles.creatorTop}><span><i /> Creation demo</span><h2 ref={creatorHeading} tabIndex={-1}>{["Customise.", "Assign.", "Deploy."][create.stage]}</h2></div>
        <div className={styles.creatorActor}><Stage {...scene} interactionPulse={wave} mode="creator" hologram={hologram} scan={scan} progress={create.progress} ready={create.ready} onInteract={() => setGreeted(true)} /></div>
        <label className={styles.agentName} inert={nameVisibility < .9} aria-hidden={nameVisibility < .9} style={{ opacity:nameVisibility, transform:`translate(-50%,${(1-nameVisibility)*16}px)` }}><span>Name your agent</span><div><i /><input value={nameInput} maxLength={48} onChange={e => setNameInput(e.target.value)} onBlur={() => setNameInput(name)} aria-label="Agent name" autoComplete="off" spellCheck={false} /></div></label>

        <div className={`${styles.creatorPanel} ${styles.customisePanel}`} inert={create.stage !== 0} aria-hidden={create.stage !== 0}>
          <div className={styles.panelTop}>
            <button className={styles.editorToggle} aria-pressed={advanced} onClick={()=>setAdvanced(v=>!v)}>
              {advanced ? <><Sparkles size={15}/>Describe a look</> : <><Layers3 size={15}/>Fine-tune</>}
            </button>
            <div className={styles.lookActions}>
              <button onClick={()=>{setDescription("");applyLook(surprise(appearance),true);}} aria-label="Shuffle look" title="Shuffle look"><Shuffle size={15}/> Shuffle</button>
              <button onClick={()=>{setDescription("");applyLook(original);setHologram(true);}} aria-label="Reset look" title="Reset look"><RotateCcw size={14}/></button>
            </div>
          </div>
          {!advanced ? <div className={styles.prompt}>
            <label htmlFor="look-prompt">Describe your agent</label>
            <form onSubmit={e=>{e.preventDefault();materialise();}}>
              <input id="look-prompt" autoComplete="off" maxLength={110} value={description}
                onChange={e=>{setDescription(e.target.value);setHint("");}} placeholder="Red hoodie and curls"/>
              <button type="submit" aria-label="Preview this look"><Sparkles size={17}/></button>
            </form>
            <small role="status">{hint || "Mix hair, clothes and colours from the wardrobe."}</small>
            <div className={styles.friends} role="group" aria-label="Try a friend's look">
              {friends.map(({id,name:alias,look})=><button key={id} onClick={()=>{
                applyLook(look,true);setDescription(alias);setHint("Try adding a colour or outfit.");
              }} aria-pressed={appearance===look}>
                <img src={`/pangea-agents/hubs/${id}.webp`} loading="lazy" alt="" width={44} height={44}/>{alias}
              </button>)}
            </div>
            <button className={styles.projection} aria-pressed={hologram} onClick={()=>{
              if (hologram) applyLook(appearance,true);
              else setHologram(true);
            }}><i/>{hologram ? "Reveal in colour" : "View hologram"}</button>
          </div> : <>
          <div className={styles.editor}><div role="group" aria-label="Customisation category" className={styles.tabs}>{tabs.map(t => { const Icon = t.icon; return <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}><Icon size={16} /><span>{t.title}</span><ChevronRight size={12} /></button>; })}</div>
            <div className={styles.options} data-grid={choices[tab].length===6} role="group" aria-label={activeTab.title+" options"}>
              {choices[tab].map(id=><button key={id} aria-pressed={appearance[tab]===id} onClick={()=>changeAppearance(tab,id)}>
                <span className={styles.optionIllustration} data-kind={tab} data-option={id} aria-hidden="true">
                  <BuckyPreview category={tab} id={id} look={appearance}/>
                </span>
                <span>{titles[id] ?? id[0].toUpperCase()+id.slice(1)}</span>
                {appearance[tab]===id && <Check size={12}/>}
              </button>)}
            </div>
          </div>
          <div className={styles.swatchRow}><span>{swatchLabel} colour</span>
            <div role="group" aria-label={swatchLabel+" colour"}>
              {Object.entries(palettes[shade]).map(([name,value])=>
                <button key={name} aria-label={name} title={name} aria-pressed={appearance[shade]===value}
                  onClick={()=>changeAppearance(shade,value)} style={{background:value}}>
                  {appearance[shade]===value && <Check size={13}/>}
                </button>)}
            </div>
          </div>
          </>}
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
