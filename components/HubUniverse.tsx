"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ArrowUpRight, Moon, Sun, UserRoundCheck } from "lucide-react";
import { cast } from "../lib/example-agents.mjs";
import css from "./HubUniverse.module.css";

type Props = { paused: boolean; reduced: boolean };
type Point = { x: number; y: number };
type Layout = { width: number; height: number; progress: number };
const team = [
  { ...cast.bucky, room: "library", place: "Library", tint: "#ffbf81",
    steps: ["Read the email", "Extract meeting details"], next: 1,
    rule: "Ask you if the date or time is missing." },
  { ...cast.pip, room: "linen", place: "Minimal studio", tint: "#c8b6ff",
    steps: ["Check the calendar", "Find an open slot"], next: 2,
    rule: "Let you choose another time if there’s a clash." },
  { ...cast.kit, room: "neon", place: "Neon studio", tint: "#8ce9ff",
    steps: ["Book the slot", "Confirm it by email"], next: 3,
    rule: "Only book and reply under a rule you’ve approved." },
  { ...cast.nova, room: "orbit", place: "Observatory", tint: "#ffc4e4",
    steps: ["Read the brief", "Draft an agenda"], next: 4,
    rule: "Use only the notes you’ve shared with the team." },
  { ...cast.sunny, room: "garden", place: "Greenhouse", tint: "#99eabe",
    steps: ["Check the agenda", "Return it for filing"], next: 0,
    rule: "Wait for your approval before sharing it with guests." },
] as const;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

// One coordinate system for the illustration, hit targets and flight paths.
// Portrait folds the chain into two pairs with the third agent between them.
function chart({width: w, height: h, progress}: Layout) {
  const narrow = w / h < 1.32;
  const p = ease(progress);
  const from = narrow ? [[.29,.22],[.71,.46],[.29,.73],[.85,1.12],[.15,1.12]]
    : [[.19,.56],[.5,.36],[.81,.56],[.73,1.18],[.27,1.18]];
  const to = narrow ? [[.245,.18],[.755,.18],[.5,.485],[.755,.795],[.245,.795]]
    : [[.165,.32],[.5,.23],[.835,.32],[.68,.735],[.32,.735]];
  const size = narrow ? mix(Math.min(w*.58,h*.49), Math.min(w*.51,h*.435), p)
    : mix(Math.min(w*.35,h*.92), Math.min(w*.31,h*.655), p);
  return team.map((member,i) => {
    const reveal = i < 3 ? 1 : ease((progress - (i === 3 ? .19 : .32)) / .52);
    const x = mix(from[i][0], to[i][0], p) * w;
    const y = mix(from[i][1], to[i][1], p) * h;
    return { ...member, x, y, size: size * (.72 + reveal*.28), reveal };
  });
}

// A quadratic arc bows away from the map centre. Route and folded plane
// share the same path so the handoff stays registered while scrolling.
function flight(a: Point, b: Point, layout: Layout) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const sign = (mx - layout.width/2) * -dy + (my - layout.height/2) * dx < 0 ? -1 : 1;
  const bend = Math.min(.52, .34 * layout.height / Math.max(1, Math.hypot(dx, dy))) * sign;
  return `M ${a.x} ${a.y} Q ${mx - dy*bend} ${my + dx*bend} ${b.x} ${b.y}`;
}

function RoomArt({room, day}: {room: string; day: boolean}) {
  const src = `/pangea-agents/hubs/${room}-${day ? "day" : "night"}.webp`;
  const [failed, setFailed] = useState("");
  return failed === src ? <span className={css.missing}>Room preview unavailable</span> :
    <img className={css.art} src={src} width={900} height={600} alt="" loading="lazy"
      decoding="async" draggable={false} onError={() => setFailed(src)} />;
}

const stars = Array.from({length: 124}, (_, i) => ({
  x: (i * 73.83 + i * i * 1.43) % 100, y: (i * 43.21 + i * i * 2.47) % 100,
  r: i % 13 === 0 ? 1.65 : .45 + (i % 5) * .18,
}));

export default function HubUniverse({paused, reduced}: Props) {
  const track = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const details = useId();
  const [day, setDay] = useState(false);
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [visible, setVisible] = useState(false);
  const [layout, setLayout] = useState<Layout>({width: 1000, height: 480, progress: 0});

  useEffect(() => {
    const section = track.current, field = map.current;
    const stage = viewport.current;
    if (!section || !field || !stage) return;
    let raf = 0, near = false;
    const compact = window.matchMedia("(max-height:660px), (max-width:760px) and (max-height:745px)");
    function measure() {
      raf = 0;
      if (!section || !field) return;
      const rect = section.getBoundingClientRect();
      const width = field.clientWidth, height = field.clientHeight;
      if (!width || !height) return;
      const travel = rect.height - stage.clientHeight;
      const progress = compact.matches || travel < 80 || reduced || expanded || paused ? 1 :
        clamp(-rect.top / Math.max(1, travel * .8));
      setLayout(old => old.width === width && old.height === height && old.progress === progress
        ? old : {width, height, progress});
    }
    const queue = () => { if (near && !raf) raf = requestAnimationFrame(measure); };
    const visibility = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      setVisible(near);
      if (near) queue();
      else if (entry.boundingClientRect.top > 0) {
        setExpanded(false);
        setActive(0);
      }
    });
    visibility.observe(section);
    const size = new ResizeObserver(queue);
    size.observe(field); size.observe(section);
    measure();
    window.addEventListener("resize", queue);
    if (!reduced && !expanded && !paused) window.addEventListener("scroll", queue, {passive:true});
    return () => {
      visibility.disconnect(); size.disconnect(); cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue);
    };
  }, [reduced, expanded, paused]);

  const hubs = chart(layout);
  const current = team[active], next = team[current.next];
  const still = paused || reduced || !visible;
  function select(i: number) {
    // A keyboard visitor can follow the whole chain without scrubbing the page.
    if (i >= 2) setExpanded(true);
    setActive(i);
  }

  return <section ref={track} id="office" aria-labelledby="office-title"
    className={css.track} data-day={day} data-reduced={reduced} data-still={still}>
    <div ref={viewport} className={css.sticky}>
      <div className={css.sky} aria-hidden="true">
        <svg width="100%" height="100%">
          {stars.map(({x,y,r},i) => <circle key={i} cx={x+"%"} cy={y+"%"} r={r} opacity={.2 + i%6*.11}/>)}
        </svg>
        <i/><i/><i/><i/>
      </div>
      <div className={css.content}>
        <div className={css.heading}>
          <h2 id="office-title">Build your team.</h2>
          <p>Give each agent a workflow. They handle the steps, pass work along and stop for your approval.</p>
          <div className={css.switch} role="group" aria-label="Studio lighting">
            {[true,false].map(light => <button type="button" key={String(light)}
              aria-label={light ? "Day" : "Night"} aria-pressed={day === light} onClick={() => setDay(light)}>
              {light ? <Sun size={17}/> : <Moon size={16}/>}<span>{light ? "Day" : "Night"}</span>
            </button>)}
          </div>
        </div>

        <div ref={map} className={css.map} role="group" aria-label="Select an office to see its workflow">
          <div className={css.orbits} aria-hidden="true" style={{transform:`scale(${1.2-layout.progress*.2}) rotate(-9deg)`}}><i/><i/></div>
          <svg className={css.routes} viewBox={`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="none" aria-hidden="true">
            {hubs.map((hub,i) => {
              const destination = hubs[hub.next];
              const path = flight(hub, destination, layout);
              return <g key={hub.room} opacity={Math.min(hub.reveal, destination.reveal)} data-active={i === active}>
                <path d={path}/><path d={path}/>
              </g>;
            })}
          </svg>
          {hubs.map((hub,i) => {
            const hidden = hub.reveal < .65;
            return <button type="button" key={hub.room} className={css.hub}
              style={{left:hub.x, top:hub.y, width:hub.size, opacity:hub.reveal,
                "--tint":hub.tint, "--lag":`${-i*1.32}s`} as CSSProperties}
              aria-pressed={i === active} aria-controls={details} aria-label={`${hub.name}, ${hub.place} workflow`}
              disabled={hidden} aria-hidden={hidden || undefined} onClick={() => select(i)}>
              <span className={css.island}><RoomArt room={hub.room} day={day}/></span>
              <span className={css.name}><i/>{hub.name}<ArrowUpRight size={12}/></span>
            </button>;
          })}
          <span aria-hidden="true" key={active} className={css.plane}
            style={{offsetPath:`path("${flight(hubs[active], hubs[current.next], layout)}")`}}>
            <svg viewBox="0 0 40 32" fill="none">
              <path d="M1 1 39 16 1 31 9 17Z" fill="currentColor"/>
              <path d="M9 17 39 16 14 22 12 30Z" fill="#9b8ced"/>
              <path d="M12 30 14 22 20 23Z" fill="#66549b"/>
              <path d="M1 1 39 16 9 17Z" fill="#fff"/>
            </svg>
          </span>
        </div>

        <div className={css.detail} id={details}>
          <div aria-live="polite" aria-atomic="true" className={css.flow}>
            <div className={css.meta}><strong>{current.name}</strong><span>{current.place}</span></div>
            <div className={css.actions}>
              <p><span>{current.steps[0]}</span><ArrowRight size={15} aria-hidden="true"/><span>{current.steps[1]}</span></p>
              <small><UserRoundCheck size={15} aria-hidden="true"/>{current.rule}</small>
            </div>
            <span className={css.announce}>Next agent is {next.name}.</span>
          </div>
          <button type="button" className={css.next} onClick={() => select(current.next)}
            aria-label={`View next agent, ${next.name}`}>Next up <b>{next.name}</b><ArrowRight size={16}/></button>
          <span className={css.demo}>Workflow preview · No accounts connected</span>
        </div>
      </div>
    </div>
  </section>;
}
