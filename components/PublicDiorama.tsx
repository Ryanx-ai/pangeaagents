"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./PublicDiorama.module.css";

export type PublicChapter = "hero" | "agents" | "workflow" | "connectors" | "office";
export type PublicDioramaLayout = {
  image: string;
  width: number;
  height: number;
  floor: number;
  path: readonly [number, number];
  seats: readonly [number, number, number];
  spriteSize: number;
};

// The plate remains 1100 × 650. Actors use its clear foreground walking lane.
export const PUBLIC_DIORAMA_LAYOUT: PublicDioramaLayout = {
  image: "/pangea-agents/office/pangea-diorama-night.webp",
  width: 1100,
  height: 650,
  floor: 470,
  path: [410, 690],
  seats: [410, 550, 690],
  spriteSize: 142,
};

type ActorId = "ryan" | "jenn";
type ActorMotion = { x: number; pose: string; frame: number; previousFrame: number; facing: number };
type Brand = "Gmail" | "Slack" | "GitHub";
const PHASE_MS = 2500;
const ACTORS = [
  { id: "ryan" as const, name: "Ryan · Manager", color: "#e6c77d" },
  { id: "jenn" as const, name: "Jenn", color: "#b9a0ed" },
];
const WORK = [
  { text: "Reading brief", actor: 0, pose: "reading", frame: 0 },
  { text: "Thinking it through", actor: 0, pose: "thinking", frame: 0 },
  { text: "Connecting to Jenn", actor: 0, pose: "connecting", frame: 2 },
  { text: "Preparing the draft", actor: 1, pose: "working", frame: 1 },
  { text: "Checking the output", actor: 0, pose: "reviewing", frame: 1 },
  { text: "Ready for review", actor: 1, pose: "ready", frame: 2 },
];
const THEMES = [
  { id: "night", label: "Night" },
  { id: "day", label: "Day" },
  { id: "factory", label: "Factory" },
  { id: "white", label: "Minimal white" },
  { id: "asian", label: "Asian" },
];

function useSceneClock(paused: boolean, chapter: PublicChapter) {
  const scene = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const [clock, setClock] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    elapsed.current = 0;
    setClock(0);
  }, [chapter]);

  useEffect(() => {
    let frame = 0;
    let last = 0;
    let lastPaint = 0;
    let inView = false;
    let disposed = false;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const allowed = () => !disposed && !paused && !media.matches && inView && document.visibilityState === "visible";
    const tick = (now: number) => {
      if (!allowed()) return;
      if (last) elapsed.current += Math.min(now - last, 64);
      last = now;
      // One 30fps clock keeps the two character cycles, speech and portals in sync.
      if (now - lastPaint >= 32) {
        setClock(elapsed.current);
        lastPaint = now;
      }
      frame = window.requestAnimationFrame(tick);
    };
    const sync = () => {
      window.cancelAnimationFrame(frame);
      last = 0;
      lastPaint = 0;
      const active = allowed();
      setRunning(active);
      if (active) frame = window.requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.08;
      sync();
    }, { threshold: 0.08 });
    if (scene.current) observer.observe(scene.current);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    media.addEventListener("change", sync);
    sync();
    return () => {
      disposed = true;
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
      media.removeEventListener("change", sync);
    };
  }, [paused, chapter]);
  return { scene, clock, running, seek: (time: number) => { elapsed.current = time; setClock(time); } };
}

function Mascot({ id, motion, layout, clock, floating }: {
  id: ActorId; motion: ActorMotion; layout: PublicDioramaLayout; clock: number; floating: boolean;
}) {
  // A six-pose 3D-style atlas: thinking / working / handoff, Ryan then Jenn.
  // Fixed scale and measured shoe centers prevent feet sliding between poses.
  const row = id === "ryan" ? 0 : 1;
  const scale = layout.spriteSize / 485;
  const centers = row === 0 ? [298.5, 268, 257] : [298.5, 268.5, 257.5];
  const bob = floating ? Math.sin(clock / 1250 + row * 2) * 8 : Math.sin(clock / 1500 + row) * .7;
  const tilt = motion.pose === "thinking" ? Math.sin(clock / 1500) * 1.2 : 0;
  const blend = clock < 240 ? 1 : Math.min(1, (clock % PHASE_MS) / 240);
  return <g transform={`translate(${motion.x} ${layout.floor + bob}) scale(${motion.facing} 1) rotate(${tilt})`}>
    {[0, 1, 2].map(frame => <svg key={frame} className={styles.sprite} x={-centers[frame] * scale} y={-499 * scale}
      width={512 * scale} height={512 * scale} opacity={motion.frame === motion.previousFrame ? Number(motion.frame === frame) : frame === motion.frame ? blend : frame === motion.previousFrame ? 1 - blend : 0}
      viewBox={`${frame * 512} ${row * 512} 512 512`} overflow="hidden">
      <image href="/pangea-agents/brand/ryan-jenn-work-v2.webp" width="1536" height="1024" />
    </svg>)}
  </g>;
}

function Speech({ x, y, text, clock, ready }: { x: number; y: number; text: string; clock: number; ready: boolean }) {
  const width = Math.max(170, text.length * 9.4 + 48);
  return <g transform={`translate(${x} ${y})`} data-speech={text}>
    <path d="M-9 21L0 31L9 21" fill="#17232c" fillOpacity=".78" stroke="#dcc58a" strokeOpacity=".4" />
    <rect x={-width / 2} y="-26" width={width} height="51" rx="15" fill="#17232c" fillOpacity=".78" stroke="#dcc58a" strokeOpacity=".4" />
    <text textAnchor="middle" y="-3" className={styles.speechText}>{text}</text>
    {ready ? <path d="M-5 12L-1 16L6 8" fill="none" stroke="#90c7af" strokeWidth="2" strokeLinecap="round" />
      : [0,1,2].map(dot => <circle key={dot} cx={(dot - 1) * 8} cy="12" r="2" fill="#d9c58e" opacity={.35 + (Math.sin(clock / 210 - dot * 1.2) + 1) * .3} />)}
  </g>;
}

function WorkSurface({ x, facing, clock }: { x: number; facing: number; clock: number }) {
  return <g transform={`translate(${x + facing * 25} 425) skewY(${-facing * 8})`}>
    <rect x="-43" y="-7" width="86" height="42" rx="6" fill="#18333e" fillOpacity=".8" stroke="#82d3db" strokeOpacity=".65" />
    <path d="M-32 3H20M-32 12H31M-32 21H10" stroke="#bce6e8" strokeOpacity=".32" strokeWidth="2" />
    <rect x="-32" y="28" width={15 + (Math.sin(clock / 800) + 1) * 21} height="2" rx="1" fill="#dec78c" />
  </g>;
}

// Small brand identifiers, always paired with their names and presented only as
// integration previews. No service requests, connection status or authorization.
function BrandMark({ brand }: { brand: Brand }) {
  if (brand === "Gmail") return <g transform="translate(-22 -17)">
    <path d="M4 8V32" stroke="#4285f4" strokeWidth="8" strokeLinecap="round" />
    <path d="M40 8V32" stroke="#34a853" strokeWidth="8" strokeLinecap="round" />
    <path d="M4 8L22 22L40 8" fill="none" stroke="#ea4335" strokeWidth="8" strokeLinejoin="round" />
    <path d="M4 8L4 2L12 8" fill="none" stroke="#c5221f" strokeWidth="7" strokeLinejoin="round" />
    <path d="M40 8L40 2L32 8" fill="none" stroke="#fbbc04" strokeWidth="7" strokeLinejoin="round" />
  </g>;
  if (brand === "Slack") return <g transform="translate(-22 -22)">
    <g fill="#36c5f0"><rect x="2" y="15" width="18" height="8" rx="4" /><path d="M20 10H16a4 4 0 1 1 4-4Z" /></g>
    <g fill="#2eb67d"><rect x="23" y="2" width="8" height="18" rx="4" /><path d="M36 20V16a4 4 0 1 1 4 4Z" /></g>
    <g fill="#ecb22e"><rect x="26" y="23" width="18" height="8" rx="4" /><path d="M26 36H30a4 4 0 1 1-4 4Z" /></g>
    <g fill="#e01e5a"><rect x="15" y="26" width="8" height="18" rx="4" /><path d="M10 26V30a4 4 0 1 1-4-4Z" /></g>
  </g>;
  return <g transform="translate(-23 -23) scale(1.92)" fill="#f4f2ed">
    <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z" />
  </g>;
}

function Portal({ brand, x, y, active, clock, reveal = 1 }: {
  brand: Brand; x: number; y: number; active: boolean; clock: number; reveal?: number;
}) {
  const eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, reveal)), 3);
  const lift = Math.sin(clock / 1100 + x) * 3;
  return <g transform={`translate(${x} ${y + lift + (1 - eased) * 12}) scale(${.82 + eased * .18})`} opacity={eased} data-brand={brand} data-entrance={reveal.toFixed(3)}>
    <circle r="38" fill="#080a10" fillOpacity=".78" stroke={active ? "#e6c77d" : "#b9c0d1"} strokeOpacity={active ? .65 : .22} strokeWidth="1.4" />
    <circle r="45" fill="none" stroke="#d6be83" strokeWidth="1" opacity={active ? .3 + Math.sin(clock / 650) * .12 : .1} />
    <g transform="scale(.8)"><BrandMark brand={brand} /></g>
    <text y="64" textAnchor="middle" className={styles.brandName}>{brand}</text>
  </g>;
}

function WorkspaceThemes({ paused, layout }: { paused: boolean; layout: PublicDioramaLayout }) {
  const [manual, setManual] = useState<number | null>(null);
  const { scene, clock, running, seek } = useSceneClock(paused || manual !== null, "office");
  const current = Math.floor(clock / 5000) % THEMES.length;
  const next = (current + 1) % THEMES.length;
  const blend = Math.max(0, (clock % 5000 - 4200) / 800);
  const selected = manual ?? (blend > .5 ? next : current);
  return <div ref={scene} className={styles.themeScene} data-public-diorama="office" data-running={running} data-theme-active={THEMES[selected].id}>
    <svg className={styles.themeWorld} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={`${THEMES[selected].label} office style preview. One room, three desks. Furniture customization is a future concept.`}>
      {THEMES.map((theme, index) => {
        const opacity = manual !== null ? Number(index === manual) : index === current ? 1 : index === next ? blend : 0;
        // The incoming image sits over the current plate; leave the lower plate opaque to avoid a dark flash.
        return <image key={theme.id} className={styles.themePlate} data-manual={manual !== null} data-theme-image={theme.id}
          href={`/pangea-agents/office/pangea-diorama-${theme.id}.webp`} width={layout.width} height={layout.height}
          opacity={opacity} />;
      }).sort((a,b) => Number(a.key === THEMES[next].id) - Number(b.key === THEMES[next].id))}
    </svg>
    <div className={styles.themeControls} role="group" aria-label="Office style">
      {THEMES.map((theme, index) => <button key={theme.id} onClick={() => setManual(index)} aria-pressed={selected === index} data-theme={theme.id}>{theme.label}</button>)}
      <button onClick={() => { if (manual === null) setManual(selected); else { seek(manual * 5000); setManual(null); } }} aria-pressed={manual === null} className={styles.autoButton}>{manual === null ? "Pause styles" : "Play styles"}</button>
    </div>
  </div>;
}

function AgentScene({ chapter, paused, layout }: { chapter: PublicChapter; paused: boolean; layout: PublicDioramaLayout }) {
  const { scene, clock, running } = useSceneClock(paused, chapter);
  const id = useId().replace(/:/g, "");
  const floating = chapter === "connectors";
  const phase = Math.floor(clock / PHASE_MS) % WORK.length;
  const work = WORK[phase];
  const previousWork = WORK[(phase + WORK.length - 1) % WORK.length];
  const displayLayout = floating ? { ...layout, floor: 455, spriteSize: 195 } : layout;
  const actors = ACTORS.map((actor, index) => ({ ...actor, motion: {
    x: floating ? index === 0 ? 420 : 680 : index === 0 ? 410 : 690,
    pose: floating ? "floating" : index === work.actor ? work.pose : "thinking",
    frame: floating ? 2 : index === work.actor ? work.frame : 0,
    previousFrame: floating ? 2 : index === previousWork.actor ? previousWork.frame : 0,
    facing: index === 0 ? 1 : -1,
  } }));
  const brands: Brand[] = ["Gmail", "Slack", "GitHub"];
  const transfer = (clock % PHASE_MS) / PHASE_MS;
  return <div ref={scene} className={styles.scene} data-public-diorama={chapter} data-running={running} data-work-phase={floating ? "connections" : work.pose} data-loop-time={Math.round(clock % (PHASE_MS * WORK.length))}>
    <svg className={styles.world} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-labelledby={`${id}-title ${id}-description`}>
      <title id={`${id}-title`}>{floating ? "Your team, connected to your tools." : "Ryan and Jenn reading, thinking and working."}</title>
      <desc id={`${id}-description`}>{floating ? "Ryan and Jenn float beneath Gmail, Slack and GitHub." : "Ryan reads a brief, thinks, connects to Jenn, and the team prepares and reviews a draft."} Concept animation only. No accounts are connected.</desc>
      {!floating && <image className={styles.plate} href={layout.image} width={layout.width} height={layout.height} />}
      {floating && <g aria-hidden="true">
        <path d="M350 185Q550 65 750 185" fill="none" stroke="#bfa96d" strokeWidth="1.3" opacity=".3" />
        {brands.map((brand, index) => <Portal key={brand} brand={brand} x={350 + index * 200} y={index === 1 ? 125 : 185} active={index === Math.floor(clock / 2400) % 3} clock={clock} />)}
      </g>}
      {!floating && work.pose === "connecting" && <g aria-hidden="true" data-handoff="active">
        <path d="M440 405Q550 345 660 405" fill="none" stroke="#cbb77e" strokeOpacity=".45" strokeWidth="1.5" strokeDasharray="3 7" />
        <circle cx={440 + 220 * transfer} cy={405 - 120 * transfer * (1 - transfer)} r="5" fill="#e6c77d" />
      </g>}
      <g aria-hidden="true">
        {actors.map(actor => <g key={actor.id} data-actor={actor.id} data-style="3d" data-pose={actor.motion.pose} data-frame={actor.motion.frame} data-x={actor.motion.x} data-floor={displayLayout.floor}>
          {!floating && <ellipse cx={actor.motion.x} cy={displayLayout.floor + 1} rx={layout.spriteSize * .23} ry="5" fill="#000" opacity=".24" />}
          <Mascot id={actor.id} motion={actor.motion} layout={displayLayout} clock={clock} floating={floating} />
          {!floating && actor.motion.frame === 1 && <WorkSurface x={actor.motion.x} facing={actor.motion.facing} clock={clock} />}
          <g transform={`translate(${actor.motion.x} ${displayLayout.floor + (floating ? 40 : 27)})`}>
            <rect x={actor.id === "ryan" ? -74 : -36} y="-15" width={actor.id === "ryan" ? 148 : 72} height="28" rx="14" fill="#14232a" fillOpacity=".78" />
            <text textAnchor="middle" y="4" fill={actor.color} className={styles.actorName}>{actor.name}</text>
          </g>
        </g>)}
        {!floating && <Speech x={actors[work.actor].motion.x} y={layout.floor - layout.spriteSize - 40} text={work.text} clock={clock} ready={work.pose === "ready"} />}
      </g>
    </svg>
  </div>;
}

export default function PublicDiorama({ chapter, paused, layout = PUBLIC_DIORAMA_LAYOUT }: {
  chapter: PublicChapter; paused: boolean; layout?: PublicDioramaLayout;
}) {
  return chapter === "office" ? <WorkspaceThemes paused={paused} layout={layout} /> : <AgentScene chapter={chapter} paused={paused} layout={layout} />;
}
