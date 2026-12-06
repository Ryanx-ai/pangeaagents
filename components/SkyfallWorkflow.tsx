"use client";
import { useState } from "react";
import { Check, GitBranch, Search, FileText, ShieldCheck, ArrowDownToLine } from "lucide-react";
import Boxhead, { type BoxheadKind } from "./Boxhead";
import { workflowNodes } from "../lib/skyfall-timeline";
import styles from "./PublicLanding.module.css";

const icons = [FileText, ShieldCheck, GitBranch, Search, GitBranch, FileText, ArrowDownToLine, Check];
const branches = [
  "M235 76H285", "M485 76H535",
  "M635 122V144Q635 158 610 158H155Q135 158 135 178V190",
  "M635 122V144Q635 158 610 158H405Q385 158 385 178V190",
  "M635 122V190", "M135 282V310Q135 326 160 326H235Q260 326 260 350",
  "M385 282V310Q385 326 360 326H285Q260 326 260 350",
  "M635 282V310Q635 326 610 326H285Q260 326 260 350", "M360 396H445",
];
const roles = [{ name: "Manager", kind: "clay" }, { name: "Research", kind: "anime" }, { name: "Design", kind: "abstract" }, { name: "Writing", kind: "pixel" }] as const;

export default function SkyfallWorkflow({ progress }: { progress: number }) {
  const [selected, setSelected] = useState<string>("delegate");
  const [fullMap, setFullMap] = useState(false);
  const node = workflowNodes.find(n => n.id === selected)!;
  return <div className={styles.flowWindow} data-public-workflow>
    <div className={styles.windowBar}><GitBranch size={17} /><strong>Workflows</strong><span className={styles.windowMeta}>Launch plan</span><i /><i /><i /></div>
    <div className={styles.flowBody}>
      <aside className={styles.roleList} aria-label="Demo team">{roles.map((r, i) => <button key={r.name} aria-pressed={selected === (i === 0 ? "delegate" : r.name.toLowerCase())}
        onClick={() => setSelected(i === 0 ? "delegate" : r.name.toLowerCase())}><Boxhead kind={r.kind} /><span>{r.name}</span><i /></button>)}</aside>
      <div className={styles.flowMain}>
        <div className={styles.flowIntro}><span>One brief. A connected team.</span><span className={styles.readOnly}>Illustrative demo</span></div>
        <div className={styles.mobileFlow} data-expanded={fullMap}>
          <button onClick={() => setSelected("receive")} aria-pressed={selected === "receive"}><FileText size={20} /><span>Brief + source notes</span></button><i />
          <div className={styles.mobileAgents}>{roles.slice(1).map(r => <button key={r.name} onClick={() => setSelected(r.name.toLowerCase())} aria-pressed={selected === r.name.toLowerCase()}><Boxhead kind={r.kind} /><span>{r.name}</span></button>)}</div><i />
          <button className={styles.mobileReview} onClick={() => setSelected("review")} aria-pressed={selected === "review"}><ShieldCheck size={20} /><span>Your review</span><small>Before sending</small></button>
          <button className={styles.mapToggle} aria-expanded={fullMap} aria-controls="public-workflow-map" onClick={() => setFullMap(v => !v)}>{fullMap ? "Hide full workflow" : "View full workflow"}<GitBranch size={14} /></button>
        </div>
        <div id="public-workflow-map" className={styles.flowScroll} data-expanded={fullMap} tabIndex={0} role="region" aria-label="Full workflow diagram. Scroll horizontally on small screens.">
          <div className={styles.flowCanvas}>
            <svg viewBox="0 0 770 460" className={styles.wires} aria-hidden="true">
              {branches.map((d, i) => <path key={d} d={d} className={i === 8 ? styles.goldWire : ""} />)}
              {branches.map((d, i) => <circle key={d} r="4" className={styles.signal} style={{ offsetPath: `path('${d}')`, offsetDistance: `${((progress * 150 + i * 12) % 100)}%` }} />)}
            </svg>
            {workflowNodes.map((n, i) => { const Icon = icons[i]; return <button key={n.id} onClick={() => setSelected(n.id)} aria-pressed={selected === n.id}
              className={`${styles.flowNode} ${n.id === "review" ? styles.reviewNode : ""}`} style={{ left: n.x, top: n.y }}>
              <small>{n.kind}<span>↗</span></small><div>{n.kind === "Agent" ? <Boxhead kind={roles[i - 2]?.kind as BoxheadKind ?? "clay"} /> : <Icon size={23} />}<strong>{n.title}</strong></div><footer>{n.kind === "Agent" ? "View task" : n.kind === "You" ? "Approval stays with you" : "Connected step"}</footer>
            </button>; })}
          </div>
        </div>
        <div className={styles.nodeDetail} role="status"><span>{node.title}</span>{node.detail}</div>
      </div>
    </div>
  </div>;
}
