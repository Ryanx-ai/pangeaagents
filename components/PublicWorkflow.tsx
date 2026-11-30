"use client";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ArrowUpRight, CheckCheck, ChevronRight, FileText, GitBranch, Inbox, Info, LockKeyhole, Maximize, Minus, Network, Palette, Pause, Play, RotateCcw, Send, ShieldCheck, Sparkles, Zap, type LucideIcon } from "lucide-react";
import styles from "./PublicWorkflow.module.css";
import { CLAY_POSES } from "./PublicMascot";

type View = "manager" | "outreach";
type Point = readonly [number, number];
type Kind = "trigger" | "action" | "review" | "worker" | "person" | "output";
type Stage = { id: string; title: string; kind: Kind; x: number; y: number; icon: LucideIcon; color?: string; portrait?: "ryan" | "jenn"; detail: string; phase: number };
type Route = { from: string; to: string; points: readonly [Point, Point, Point, Point]; phase: number; color?: string; label?: string; labelAt?: Point; handoff?: boolean };
const WIDTH = 1340, HEIGHT = 720, NODE_WIDTH = 206, NODE_HEIGHT = 126, PHASE_MS = 2100, DURATION = PHASE_MS * 8;
const GOLD = "#d8bd87";
const ROLES = [
  { name: "Inbox", icon: Inbox, color: "#98a8dc" },
  { name: "Outreach", icon: Send, color: "#d8b783" },
  { name: "Network", icon: Network, color: "#8fc7b0" },
  { name: "Design", icon: Palette, color: "#b6a1d4" },
  { name: "Proposal", icon: FileText, color: "#8fc5d4" },
  { name: "Jenn", icon: CheckCheck, color: "#d2a3bf" },
] as const;

// Public illustrative data only. No HQ configuration, records or account state.
const managerNodes: Stage[] = [
  { id: "receive", title: "Receive brief", kind: "trigger", x: 20, y: 190, icon: Zap, phase: 0, detail: "A sample request starts this workflow." },
  { id: "summarize", title: "Summarize the office", kind: "action", x: 280, y: 190, icon: Sparkles, phase: 1, detail: "Ryan gathers the context supplied with the example brief." },
  { id: "scope", title: "Check scope & dependencies", kind: "review", x: 540, y: 190, icon: ShieldCheck, phase: 2, detail: "Check what the task needs and where a review is required." },
  { id: "delegate", title: "Delegate to an agent", kind: "action", x: 800, y: 190, icon: GitBranch, phase: 3, detail: "Route the sample brief to an appropriate role. These are example routes, not live transfers." },
  { id: "handoff", title: "Return the handoff", kind: "output", x: 280, y: 20, icon: ArrowUpRight, phase: 7, detail: "Return a status summary or explain where the work was handed off." },
  ...ROLES.map((role, index): Stage => ({ id: role.name.toLowerCase(), title: role.name, kind: "worker", x: 20 + index * 212, y: 370, icon: role.icon, color: role.color, portrait: role.name === "Jenn" ? "jenn" : undefined, phase: 4, detail: `${role.name} is an illustrative role in this public workflow. No connected account or live task is represented.` })),
  { id: "results", title: "Read reported results", kind: "action", x: 540, y: 565, icon: FileText, phase: 5, detail: "Bring the example outputs together when they are reported." },
  { id: "review", title: "Ryan reviews next steps", kind: "person", x: 820, y: 565, icon: ShieldCheck, portrait: "ryan", phase: 6, detail: "The person in charge reviews the result and decides what happens next." },
];
const managerRoutes: Route[] = [
  { from: "receive", to: "summarize", points: [[226,253],[245,253],[260,253],[280,253]], phase: 0 },
  { from: "summarize", to: "scope", points: [[486,253],[505,253],[520,253],[540,253]], phase: 1, label: "Requested", labelAt: [512,243] },
  { from: "scope", to: "delegate", points: [[746,253],[765,253],[780,253],[800,253]], phase: 2, label: "In scope", labelAt: [773,243] },
  { from: "summarize", to: "handoff", points: [[383,190],[383,172],[383,164],[383,146]], phase: 7, label: "Status only", labelAt: [383,171] },
  { from: "delegate", to: "handoff", points: [[903,190],[903,93],[630,83],[486,83]], phase: 7, label: "Handoff", labelAt: [760,108] },
  ...ROLES.map((role, index): Route => ({ from: "delegate", to: role.name.toLowerCase(), points: [[903,316],[903,340],[123+index*212,337],[123+index*212,370]], phase: 3, color: role.color, handoff: true })),
  ...ROLES.map((role, index): Route => ({ from: role.name.toLowerCase(), to: "results", points: [[123+index*212,496],[123+index*212,543],[643,535],[643,565]], phase: 4, handoff: true })),
  { from: "results", to: "review", points: [[746,628],[772,628],[795,628],[820,628]], phase: 5, label: "Review", labelAt: [782,617] },
];
const outreachNodes: Stage[] = [
  { id: "request", title: "Receive outreach brief", kind: "trigger", x: 20, y: 45, icon: Zap, phase: 0, detail: "An example brief begins the outreach path." },
  { id: "limits", title: "Check scope & limits", kind: "review", x: 280, y: 260, icon: ShieldCheck, phase: 1, detail: "Check the approved audience and the scope of the example request." },
  { id: "followup", title: "Review follow-up", kind: "review", x: 540, y: 45, icon: Send, phase: 2, detail: "A follow-up is considered separately before it can enter the mock path." },
  { id: "history", title: "Exclusions & history", kind: "review", x: 540, y: 260, icon: Inbox, phase: 2, detail: "Example checks avoid duplicate work and respect exclusions." },
  { id: "prepare", title: "Prepare outreach", kind: "action", x: 800, y: 45, icon: Send, phase: 3, detail: "Prepare a sample message. This preview never creates or sends email." },
  { id: "approved", title: "Preview approved send", kind: "review", x: 1060, y: 45, icon: ShieldCheck, phase: 4, detail: "This node illustrates the approval gate before a send. No message is sent." },
  { id: "verify", title: "Verify & record", kind: "action", x: 1060, y: 260, icon: CheckCheck, phase: 5, detail: "Illustrate how an outcome would be checked and recorded." },
  { id: "audience", title: "Approve audience", kind: "person", x: 20, y: 485, icon: ShieldCheck, portrait: "ryan", phase: 1, detail: "The example audience needs a person's approval." },
  { id: "hold", title: "Hold / reconcile / recheck", kind: "review", x: 540, y: 510, icon: Inbox, phase: 7, detail: "Uncertain or excluded work stays on a review path rather than being replayed." },
  { id: "report", title: "Report prepared & held", kind: "output", x: 800, y: 510, icon: FileText, phase: 6, detail: "Return a sample summary of prepared and held work." },
];
const outreachRoutes: Route[] = [
  { from: "request", to: "limits", points: [[123,171],[123,245],[215,323],[280,323]], phase: 0, label: "Requested", labelAt: [197,270] },
  { from: "audience", to: "limits", points: [[226,548],[335,548],[383,453],[383,386]], phase: 1, label: "Scoped", labelAt: [326,486] },
  { from: "limits", to: "followup", points: [[383,260],[383,185],[460,108],[540,108]], phase: 1, label: "If due", labelAt: [450,155] },
  { from: "limits", to: "history", points: [[486,323],[505,323],[520,323],[540,323]], phase: 1, label: "Initial", labelAt: [513,313] },
  { from: "followup", to: "history", points: [[643,171],[643,202],[643,230],[643,260]], phase: 2, label: "Review", labelAt: [643,216] },
  { from: "history", to: "prepare", points: [[746,323],[831,323],[903,252],[903,171]], phase: 2, label: "Eligible", labelAt: [861,269] },
  { from: "prepare", to: "approved", points: [[1006,108],[1023,108],[1042,108],[1060,108]], phase: 3, label: "Scoped", labelAt: [1033,98] },
  { from: "approved", to: "verify", points: [[1163,171],[1163,201],[1163,231],[1163,260]], phase: 4, label: "Read back", labelAt: [1163,215] },
  { from: "verify", to: "report", points: [[1163,386],[1163,502],[1095,573],[1006,573]], phase: 5, label: "Verified", labelAt: [1115,519] },
  { from: "hold", to: "report", points: [[746,573],[765,573],[781,573],[800,573]], phase: 7, label: "Report", labelAt: [773,563] },
  { from: "history", to: "hold", points: [[643,386],[643,427],[643,469],[643,510]], phase: 7, label: "Hold", labelAt: [643,448] },
  { from: "limits", to: "hold", points: [[383,386],[383,491],[455,573],[540,573]], phase: 7, label: "Gated", labelAt: [450,524] },
  { from: "approved", to: "history", points: [[1266,108],[1375,126],[832,365],[746,365]], phase: 7, label: "Reconcile", labelAt: [1011,246] },
  { from: "verify", to: "hold", points: [[1060,323],[900,323],[643,454],[643,510]], phase: 7, label: "Needs review", labelAt: [907,387] },
];

const kindLabels: Record<Kind, string> = { trigger: "Trigger", action: "Action", review: "Guard / review", worker: "Example role", person: "Your review", output: "Output" };
const phaseLabels: Record<View, string[]> = {
  manager: ["Receive a brief", "Summarize the context", "Check scope & dependencies", "Choose a role", "Bring the outputs together", "Read reported results", "Review the next steps", "Return a handoff summary"],
  outreach: ["Receive the example brief", "Check the approved scope", "Review exclusions & history", "Prepare an example message", "Check the approval gate", "Verify the example outcome", "Prepare a summary", "Reconcile held work"],
};

function Portrait({ person }: { person: "ryan" | "jenn" }) {
  return <svg viewBox={person === "ryan" ? "105 0 310 290" : "90 520 340 300"} className={styles.portrait} aria-hidden="true"><image href={CLAY_POSES} width="1536" height="1024" /></svg>;
}

function routePath(points: Route["points"]) {
  return `M${points[0].join(" ")} C${points[1].join(" ")} ${points[2].join(" ")} ${points[3].join(" ")}`;
}
function routePoint(points: Route["points"], t: number): Point {
  const p = 1-t;
  return [p*p*p*points[0][0]+3*p*p*t*points[1][0]+3*p*t*t*points[2][0]+t*t*t*points[3][0],p*p*p*points[0][1]+3*p*p*t*points[1][1]+3*p*t*t*points[2][1]+t*t*t*points[3][1]];
}

function usePreviewClock(paused: boolean, playing: boolean, view: View, replay: number) {
  const element = useRef<HTMLElement>(null);
  const elapsed = useRef(0);
  const [clock, setClock] = useState(0);
  const [running, setRunning] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => { elapsed.current = 0; setClock(0); }, [view, replay]);
  useEffect(() => {
    let frame = 0, previous = 0, paint = 0, inView = false, disposed = false;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const allowed = () => !disposed && !paused && playing && !media.matches && inView && document.visibilityState === "visible";
    const tick = (now: number) => {
      if (!allowed()) return;
      if (previous) elapsed.current += Math.min(now-previous, 64);
      previous = now;
      if (now-paint > 40) { setClock(elapsed.current); paint = now; }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame); previous = 0; paint = 0;
      setReduced(media.matches); setRunning(allowed());
      if (allowed()) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }, { threshold: .05 });
    if (element.current) observer.observe(element.current);
    document.addEventListener("visibilitychange", sync);
    media.addEventListener("change", sync);
    sync();
    return () => { disposed = true; observer.disconnect(); cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", sync); media.removeEventListener("change", sync); };
  }, [paused, playing, view, replay]);
  return { element, clock, running, reduced };
}

export default function PublicWorkflow({ paused }: { paused: boolean }) {
  const [view, setView] = useState<View>("manager");
  const [playing, setPlaying] = useState(true);
  const [replay, setReplay] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [zoomChoice, setZoomChoice] = useState<number | "auto" | "fit">("auto");
  const [size, setSize] = useState({ width: 900, height: 420 });
  const [dragging, setDragging] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const zoomAnchor = useRef<{ x: number; y: number } | null>(null);
  const { element, clock, running, reduced } = usePreviewClock(paused, playing, view, replay);
  const id = useId().replace(/:/g, "");
  const nodes = view === "manager" ? managerNodes : outreachNodes;
  const routes = view === "manager" ? managerRoutes : outreachRoutes;
  const phase = Math.floor((clock % DURATION) / PHASE_MS);
  const fit = Math.max(.16, Math.min((size.width-32)/WIDTH, (size.height-24)/HEIGHT, 1));
  const zoom = typeof zoomChoice === "number" ? zoomChoice : zoomChoice === "fit" ? fit : size.width < 640 ? Math.max(fit, .68) : fit;
  const selectedStage = nodes.find(node => node.id === selected);
  const status = reduced ? "reduced-motion" : running ? "playing" : "paused";

  useEffect(() => {
    const target = viewport.current;
    if (!target) return;
    const update = () => setSize({ width: target.clientWidth, height: target.clientHeight });
    const observer = new ResizeObserver(update); observer.observe(target); update();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const target = viewport.current, anchor = zoomAnchor.current;
    if (target && anchor) target.scrollTo({ left: anchor.x*zoom-target.clientWidth/2, top: anchor.y*zoom-target.clientHeight/2, behavior: "instant" });
    zoomAnchor.current = null;
  }, [zoom]);

  const chooseView = useCallback((next: View) => {
    setView(next); setSelected(null); setZoomChoice("auto");
    viewport.current?.scrollTo({ left: 0, top: 0, behavior: "instant" });
  }, []);
  function changeZoom(next: number) {
    const target = viewport.current;
    if (target) zoomAnchor.current = { x: (target.scrollLeft+target.clientWidth/2)/zoom, y: (target.scrollTop+target.clientHeight/2)/zoom };
    setZoomChoice(Math.max(.2, Math.min(1.3, next)));
  }
  function beginPan(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0 || (event.target as Element).closest("button")) return;
    const target = event.currentTarget;
    drag.current = { x: event.clientX, y: event.clientY, left: target.scrollLeft, top: target.scrollTop };
    target.setPointerCapture(event.pointerId); setDragging(true); event.preventDefault();
  }
  function pan(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    event.currentTarget.scrollLeft = drag.current.left-(event.clientX-drag.current.x);
    event.currentTarget.scrollTop = drag.current.top-(event.clientY-drag.current.y);
  }
  function endPan() { drag.current = null; setDragging(false); }

  return <section ref={element} className={styles.window} aria-label="Public workflow preview" data-public-workflow data-workflow-view={view} data-flow-running={running} data-flow-clock={Math.round(clock)} data-workflow-status={status}>
    <div className={styles.titlebar}><strong>Workflows</strong><span className={styles.previewTag}><span />Concept preview</span></div>
    <div className={styles.workspace}>
      <nav className={styles.roster} aria-label="Workflow examples">
        <div className={styles.rosterTitle}><GitBranch size={15} />Your agency</div>
        <div className={styles.agentList}>
          <div className={styles.rosterRole}><span className={styles.roleGlyph}><Inbox size={21} /></span><span><strong>Inbox</strong><small>Example role</small></span></div>
          <button className={`${styles.agent} ${view === "outreach" ? styles.activeAgent : ""}`} aria-label="Outreach workflow" aria-pressed={view === "outreach"} onClick={() => chooseView("outreach")}><span className={styles.roleGlyph}><Send size={21} /></span><span><strong>Outreach</strong><small>View example</small></span><i /></button>
          <div className={styles.rosterRole}><span className={styles.roleGlyph}><Network size={21} /></span><span><strong>Network</strong><small>Example role</small></span></div>
          <button className={`${styles.agent} ${view === "manager" ? styles.activeAgent : ""}`} aria-label="Manager workflow" aria-pressed={view === "manager"} onClick={() => chooseView("manager")}><span className={styles.avatar}><Portrait person="ryan" /></span><span><strong>Manager</strong><small>View example</small></span><i /></button>
          <div className={styles.rosterRole}><span className={styles.roleGlyph}><Palette size={21} /></span><span><strong>Design</strong><small>Example role</small></span></div>
          <div className={styles.rosterRole}><span className={styles.roleGlyph}><FileText size={21} /></span><span><strong>Proposal</strong><small>Example role</small></span></div>
          <div className={styles.rosterRole}><span className={styles.avatar}><Portrait person="jenn" /></span><span><strong>Jenn</strong><small>Example role</small></span></div>
        </div>
        <div className={styles.rosterNote}><LockKeyhole size={13} /><span>Two example workflows.<br />Your office stays private.</span></div>
      </nav>
      <div className={styles.content}>
        <header className={styles.header}><div><h3>{view === "manager" ? "Manager Ryan" : "Outreach"}</h3><p>{view === "manager" ? "Plan a brief, delegate to a role and bring the results back for review." : "Prepare outreach, check the scope and reconcile each example outcome."}</p></div><div className={styles.playback}>
          <button onClick={() => setPlaying(value => !value)} disabled={paused || reduced} aria-label={playing ? "Pause preview" : "Play preview"} title={paused ? "Resume page motion to play" : reduced ? "Animation is off for reduced motion" : undefined}>{playing ? <Pause size={14} /> : <Play size={14} />}<span>{playing ? "Pause" : "Play"}</span></button>
          <button aria-label="Replay preview" title="Replay preview" onClick={() => { setReplay(value => value+1); setPlaying(true); setSelected(null); }}><RotateCcw size={14} /></button>
        </div></header>
        <div className={styles.runtime}><span className={styles.status} data-playing={running}>{reduced ? "Static preview" : running ? "Preview playing" : "Preview paused"}</span><span className={styles.progress}>{phaseLabels[view][phase]}</span><span className={styles.exampleLabel}>Illustrative workflow</span></div>
        <div className={styles.graphIntro}><div className={styles.graphLabel}><span><LockKeyhole size={11} />Read-only example</span><span className={styles.panHint}>Drag or scroll to explore</span></div><p>{view === "manager" ? "A brief branches into role handoffs. Reported results return for your review." : "Approved scope and follow-ups share a review gate. Uncertain outcomes take the held path."}</p></div>
        <div className={styles.canvasWrap}>
          <div ref={viewport} className={styles.viewport} data-dragging={dragging} tabIndex={0} role="region" aria-label={`${view === "manager" ? "Manager" : "Outreach"} diagram. Scroll or use arrow keys to explore; zoom controls are below.`} onPointerDown={beginPan} onPointerMove={pan} onPointerUp={endPan} onPointerCancel={endPan} onLostPointerCapture={endPan}>
            <div className={styles.world} style={{ width: WIDTH*zoom, height: HEIGHT*zoom }}>
              <div className={styles.graph} style={{ width: WIDTH, height: HEIGHT, transform: `scale(${zoom})` }}>
                <svg className={styles.edges} width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
                  <defs>{[GOLD,...ROLES.map(role => role.color)].map((color,index) => <marker key={color} id={`${id}-arrow-${index}`} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L7 3.5L0 7Z" fill={color} /></marker>)}</defs>
                  {routes.map((route,index) => {
                    const color = route.color ?? GOLD;
                    const marker = [GOLD,...ROLES.map(role => role.color)].indexOf(color as typeof GOLD);
                    const active = route.phase === phase;
                    const point = routePoint(route.points, ((clock%PHASE_MS)/PHASE_MS + index*.07)%1);
                    return <g key={`${route.from}-${route.to}`} data-route={`${route.from}-${route.to}`}>
                      <path d={routePath(route.points)} fill="none" stroke={color} strokeWidth={active ? 2.1 : 1.6} strokeOpacity={active ? .94 : .57} strokeDasharray={route.handoff ? "7 5" : "2 7"} strokeLinecap="round" markerEnd={`url(#${id}-arrow-${marker})`} />
                      {route.label && route.labelAt && <g transform={`translate(${route.labelAt.join(" ")})`}><rect x={-route.label.length*3.1-5} y="-9" width={route.label.length*6.2+10} height="17" rx="3" fill="#21333e" /><text textAnchor="middle" y="3" className={styles.edgeLabel}>{route.label}</text></g>}
                      {active && !reduced && <circle cx={point[0]} cy={point[1]} r="3.3" fill={color} className={styles.packet} data-flow-packet />}
                    </g>;
                  })}
                </svg>
                {nodes.map(node => {
                  const Icon = node.icon;
                  const active = node.phase === phase;
                  return <button key={node.id} type="button" className={`${styles.node} ${styles[node.kind] ?? ""}`} style={{ left: node.x, top: node.y, width: NODE_WIDTH, height: NODE_HEIGHT, "--node-accent": node.color ?? GOLD } as CSSProperties} data-node={node.id} data-active={active} aria-label={`Inspect ${node.title}`} aria-pressed={selected === node.id} onClick={() => setSelected(node.id)}>
                    <span className={styles.nodeKind}><Icon size={12} />{kindLabels[node.kind]}<span className={styles.nodeIndicator} /></span>
                    <span className={styles.nodeMain}><span className={styles.nodeIcon}>{node.portrait ? <Portrait person={node.portrait} /> : <Icon size={27} />}</span><strong>{node.title}</strong></span>
                    <span className={styles.nodeCaption}>{node.kind === "worker" ? "Example handoff" : node.kind === "person" ? "Your decision" : "Preview step"}<ChevronRight size={11} /></span>
                  </button>;
                })}
              </div>
            </div>
          </div>
          <div className={styles.zoomControls} aria-label="Diagram zoom"><button aria-label="Zoom in" title="Zoom in" onClick={() => changeZoom(zoom+.15)} disabled={zoom >= 1.3}><span aria-hidden="true">+</span></button><button aria-label="Zoom out" title="Zoom out" onClick={() => changeZoom(zoom-.15)} disabled={zoom <= .2}><Minus size={15} /></button><button aria-label="Fit workflow" title="Fit workflow" onClick={() => { zoomAnchor.current = null; setZoomChoice("fit"); viewport.current?.scrollTo({ left: 0, top: 0, behavior: "instant" }); }}><Maximize size={14} /></button></div>
          <span className={styles.zoomValue} aria-live="polite">{Math.round(zoom*100)}%</span>
        </div>
        <div className={styles.footer} role="status"><Info size={12} /><span>{selectedStage ? selectedStage.detail : "Concept preview. No messages are sent and no accounts are connected."}</span>{selectedStage && <button onClick={() => setSelected(null)} aria-label="Close step details">Dismiss</button>}</div>
      </div>
    </div>
  </section>;
}
