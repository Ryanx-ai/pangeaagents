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
type ActorMotion = { x: number; pose: "idle" | "walk-right" | "walk-left"; frame: number; facing: number };
type Brand = "Gmail" | "Slack" | "GitHub";
const CYCLE = 16000;
const ACTORS: { id: ActorId; name: string; color: string }[] = [
  { id: "ryan", name: "Ryan · Manager", color: "#e6c77d" },
  { id: "jenn", name: "Jenn", color: "#b9a0ed" },
];

function sampleActor(index: number, elapsed: number, layout: PublicDioramaLayout): ActorMotion {
  const time = elapsed % CYCLE;
  const home = index === 0 ? layout.path[0] : layout.path[1];
  const visit = index === 0 ? 490 : 620;
  const incoming = time >= 1400 && time < 4100;
  const outgoing = time >= 9400 && time < 12100;
  const walking = incoming || outgoing;
  const fraction = incoming ? (time - 1400) / 2700 : outgoing ? 1 - (time - 9400) / 2700 : time >= 4100 && time < 9400 ? 1 : 0;
  const direction = (index === 0 ? 1 : -1) * (outgoing ? -1 : 1);
  return {
    x: home + (visit - home) * fraction,
    pose: walking ? direction > 0 ? "walk-right" : "walk-left" : "idle",
    frame: walking ? Math.floor((time - (incoming ? 1400 : 9400)) / 135) % 6 : 1,
    facing: direction,
  };
}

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
  return { scene, clock, running };
}

function Mascot({ id, motion, layout, clock, floating }: {
  id: ActorId; motion: ActorMotion; layout: PublicDioramaLayout; clock: number; floating: boolean;
}) {
  // Native atlas: 2172 × 724, six 362px columns, Ryan then Jenn.
  // Alpha measurements preserve uniform scale within each character's cycle.
  const row = id === "ryan" ? 0 : 1;
  const scale = layout.spriteSize / (row === 0 ? 335 : 339);
  const baseline = row === 0 ? 351 : 352;
  const bob = floating ? Math.sin(clock / 1250 + row * 2) * 8 : motion.pose === "idle" ? Math.sin(clock / 1800 + row) * .6 : 0;
  return <g transform={`translate(${motion.x} ${layout.floor + bob}) scale(${motion.facing} 1)`}>
    <svg className={styles.sprite} x={-181 * scale} y={-baseline * scale}
      width={362 * scale} height={362 * scale}
      viewBox={`${motion.frame * 362} ${row * 362} 362 362`} overflow="hidden">
      <image href="/pangea-agents/brand/ryan-jenn-walk-v1.webp" width="2172" height="724" />
    </svg>
  </g>;
}

function Speech({ x, y, text, progress, color }: { x: number; y: number; text: string; progress: number; color: string }) {
  const reveal = Math.min(1, Math.max(0, progress));
  const width = Math.max(150, text.length * 10 + 38);
  return <g transform={`translate(${x} ${y + (1 - reveal) * 8}) scale(${.94 + reveal * .06})`} opacity={reveal} data-speech={text}>
    <path d="M-9 16L0 26L9 16" fill="#11131d" stroke={color} strokeOpacity=".4" />
    <rect x={-width / 2} y="-23" width={width} height="43" rx="16" fill="#11131d" stroke={color} strokeOpacity=".4" />
    <text textAnchor="middle" y="5" className={styles.speechText}>{text}</text>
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
    <circle r="38" fill="#080a10" fillOpacity=".96" stroke={active ? "#e6c77d" : "#b9c0d1"} strokeOpacity={active ? .65 : .22} strokeWidth="1.4" />
    <circle r="45" fill="none" stroke="#d6be83" strokeWidth="1" opacity={active ? .3 + Math.sin(clock / 650) * .12 : .1} />
    <g transform="scale(.8)"><BrandMark brand={brand} /></g>
    <text y="64" textAnchor="middle" className={styles.brandName}>{brand}</text>
  </g>;
}

export default function PublicDiorama({ chapter, paused, layout = PUBLIC_DIORAMA_LAYOUT }: {
  chapter: PublicChapter;
  paused: boolean;
  layout?: PublicDioramaLayout;
}) {
  const { scene, clock, running } = useSceneClock(paused, chapter);
  const id = useId().replace(/:/g, "");
  const time = clock % CYCLE;
  const floating = chapter === "connectors";
  const displayLayout = floating ? { ...layout, floor: 455, spriteSize: 195 } : layout;
  const actors = ACTORS.map((actor, index) => ({ ...actor, motion: floating
    ? { x: index === 0 ? 420 : 680, pose: "idle" as const, frame: 1, facing: index === 0 ? 1 : -1 }
    : sampleActor(index, clock, layout) }));
  const brands: Brand[] = ["Gmail", "Slack", "GitHub"];
  const showPortals = floating || chapter === "agents";
  const activePortal = Math.floor(clock / 2400) % 3;
  const speech = time >= 4100 && time < 6600 ? { actor: 0, text: "I’ll plan it.", start: 4100, end: 6600 }
    : time >= 6700 && time < 9200 ? { actor: 1, text: "On it.", start: 6700, end: 9200 }
    : time >= 12700 && time < 15400 ? { actor: 0, text: "Ready to review.", start: 12700, end: 15400 } : null;
  return <div ref={scene} className={styles.scene} data-public-diorama={chapter} data-running={running} data-loop-time={Math.round(time)}>
    <svg className={styles.world} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-labelledby={`${id}-title ${id}-description`}>
      <title id={`${id}-title`}>{floating ? "Your team, connected to your tools." : "Ryan and Jenn working together."}</title>
      <desc id={`${id}-description`}>{floating ? "Ryan and Jenn float beneath Gmail, Slack and GitHub." : "A side-on office with two 3D-style chibi mascots. Ryan and Jenn walk over, exchange a task and return to work."} This is a looping concept animation. Integration logos are previews; no accounts are connected.</desc>
      {!floating && <image className={styles.plate} href={layout.image} width={layout.width} height={layout.height} />}
      {showPortals && <g aria-hidden="true">
        {floating && <path d="M350 185Q550 65 750 185" fill="none" stroke="#bfa96d" strokeWidth="1.3" opacity=".3" />}
        {brands.map((brand, index) => {
          const enter = Math.max(0, Math.min(1, (time - 6000 - index * 500) / 450));
          const leave = Math.max(0, Math.min(1, (12500 - time) / 400));
          return <Portal key={brand} brand={brand} x={350 + index * 200} y={floating ? index === 1 ? 125 : 185 : 175}
            active={index === activePortal} clock={clock} reveal={floating ? 1 : enter * leave} />;
        })}
      </g>}
      <g aria-hidden="true">
        {actors.map(actor => <g key={actor.id} data-actor={actor.id} data-style="3d" data-pose={actor.motion.pose} data-frame={actor.motion.frame} data-x={actor.motion.x.toFixed(2)} data-floor={displayLayout.floor}>
          {!floating && <ellipse cx={actor.motion.x} cy={displayLayout.floor + 1} rx={layout.spriteSize * .23} ry="5" fill="#000" opacity=".24" />}
          <Mascot id={actor.id} motion={actor.motion} layout={displayLayout} clock={clock} floating={floating} />
          <g transform={`translate(${actor.motion.x} ${displayLayout.floor + (floating ? 40 : 27)})`}>
            <rect x={actor.id === "ryan" ? -74 : -36} y="-15" width={actor.id === "ryan" ? 148 : 72} height="28" rx="14" fill="#08090d" fillOpacity=".88" />
            <text textAnchor="middle" y="4" fill={actor.color} className={styles.actorName}>{actor.name}</text>
          </g>
        </g>)}
        {!floating && speech && <Speech x={actors[speech.actor].motion.x} y={displayLayout.floor - layout.spriteSize - 40}
          text={speech.text} color={actors[speech.actor].color}
          progress={Math.min((time - speech.start) / 220, (speech.end - time) / 200)} />}
      </g>
    </svg>
  </div>;
}
