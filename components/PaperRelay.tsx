"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarDays, Check, Clock3, Mail, Pause, Play, RotateCcw, Send, ScanText } from "lucide-react";
import { agencyFrame, meetingOutcome, meetingRule, meetingSteps, relay, relayTime, sceneFraction, type DemoRoute } from "../lib/isometric-story";
import css from "./PaperRelay.module.css";

const icons = [Mail, ScanText, CalendarDays, CalendarDays, Mail, Send];
const routes = [
  { id: "clear", name: "Clear schedule" },
  { id: "conflict", name: "Time conflict" },
  { id: "disconnected", name: "Not connected" },
] as const;
type Props = {
  frame: ReturnType<typeof agencyFrame>;
  paused: boolean;
  reduced: boolean;
  compact: boolean;
  route: DemoRoute;
  onRoute: (route: DemoRoute) => void;
  seek: (progress: number) => void;
  onStep: (i: number) => void;
  onNode: (i: number) => void;
  onReceipt: () => void;
};

export default function PaperRelay({ frame, paused, reduced, compact, route, onRoute, seek, onStep, onNode, onReceipt }: Props) {
  const { stage, local } = frame;
  const item = relay[stage];
  const blocked = stage === 2 && route !== "clear";
  const fraction = sceneFraction(local, blocked);
  const moment = fraction < .128 ? 0 : fraction < .29 ? 1 : fraction < .54 ? 2 : fraction < .81 ? 3 : 4;
  const outcome = meetingOutcome(route, local);
  const wrap = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [play, setPlay] = useState(false);
  const [failed, setFailed] = useState("");
  const unavailable = failed === item.scene;
  const running = play && !paused && !blocked && !unavailable;
  const file = "/pangea-agents/relay/" + item.scene;
  const ended = stage === 2 && local > .99;
  const limitMotion = reduced && !play;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNear(true);
      else setPlay(false);
    }, { rootMargin: "480px" });
    if (wrap.current) observer.observe(wrap.current);
    return () => observer.disconnect();
  }, []);

  // Manual scrolling always wins, including when a film is playing.
  useEffect(() => {
    if (!play) return;
    function stop() { setPlay(false); }
    window.addEventListener("wheel", stop, {passive: true});
    window.addEventListener("touchmove", stop, {passive: true});
    window.addEventListener("keydown", stop);
    return () => {
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [play]);
  useEffect(() => {
    if (blocked || paused || unavailable) setPlay(false);
  }, [blocked, paused, unavailable]);

  // Coalesce wheel events while the decoder seeks. The final position is
  // applied by onSeeked even if the visitor has already stopped scrolling.
  function scrub(v: HTMLVideoElement) {
    if (!running && !limitMotion && (!paused || blocked) && !v.seeking && Number.isFinite(v.duration)) {
      const target = Math.min(v.duration - 1 / 24, fraction * v.duration);
      if (Math.abs(v.currentTime - target) > .022) v.currentTime = target;
    }
  }
  useEffect(() => {
    if (film.current) scrub(film.current);
  });
  useEffect(() => {
    const v = film.current;
    if (!v) return;
    if (!running) { v.pause(); return; }
    let current = true;
    v.play().catch(() => { if (current) setPlay(false); });
    return () => { current = false; v.pause(); };
  }, [running, stage, near]);
  const advance = (next: number) => { setPlay(false); onStep(next); };
  const scrubTo = (value: number) => { setPlay(false); seek(relayTime(stage, value)); };

  return <div ref={wrap} data-room={item.scene} className={css.stage}>
    <div className={css.board}>
      <nav className={css.nav} aria-label="Demo steps">
        {relay.map(({ step }, i) => <button key={step} aria-current={stage === i ? "step" : undefined}
          aria-label={`View ${step.toLowerCase()} step`} onClick={() => advance(i)}>
          <span>0{i+1}</span>{step}
        </button>)}
      </nav>
      <div className={css.copy} key={item.name}>
        <h2 tabIndex={-1}>{item.step}.</h2>
        <p>{blocked ? outcome.detail : item.description}</p>
      </div>

      <figure className={css.theatre}>
        {near && !unavailable && (!reduced || running) ? <video key={item.scene}
          width={1920} height={1280} ref={film} muted playsInline preload="auto" poster={file+".jpg"} src={file+".mp4"}
          aria-label={blocked ? item.name+" is waiting for input." : item.name+" catches a paper plane, walks from the computer to the library and writing desk, then throws a paper plane."}
          onLoadedMetadata={e => scrub(e.currentTarget)} onSeeked={e => scrub(e.currentTarget)}
          onError={() => setFailed(item.scene)}
          onTimeUpdate={e => {
            const v = e.currentTarget;
            if (running && !v.seeking && !v.paused && v.duration) seek(relayTime(stage, v.currentTime/v.duration));
          }}
          onEnded={() => {
            if (!running) return;
            if (stage < 2) seek(relayTime(stage+1, 0));
            else { setPlay(false); seek(relayTime(2, 1)); }
          }} />
          : <img src={file+".jpg"} width={1440} height={960} loading="lazy" alt={item.name+" in "+item.place.toLowerCase()} />}
        <figcaption>
          <img className={css.portrait} src={`/pangea-agents/hubs/${item.id}.webp`} width={34} height={34} alt=""/><b>{item.name}</b>
          <span>{blocked ? "Waiting for input" : limitMotion || unavailable ? item.place : item.actions[moment]}</span>
        </figcaption>
      </figure>

      <div className={css.detail}>
        {stage === 0 ? <article className={css.note}>
          <div className={css.label}><Mail size={17}/>Alex Morgan <small>Sample email</small></div>
          <p>“Could we meet Tuesday at 10:00 SGT for 30 minutes?”</p>
          <button onClick={() => advance(1)} aria-label="Continue to connect">
            <span aria-hidden="true">{compact || reduced ? meetingRule : frame.typed.length < 4 ? "When" : frame.typed}<i/></span><ArrowRight size={18}/>
          </button>
        </article> : stage === 1 ? <div className={css.graph} role="group" aria-label="Meeting workflow. Select a step for permissions and output.">
          <svg viewBox="0 0 300 150" preserveAspectRatio="none" aria-hidden="true">
            <path d="M50 37H250V113H50"/><path d="M50 37H250V113H50" style={{strokeDashoffset:-local*240}}/>
          </svg>
          {meetingSteps.map(({id,title},i) => {
            const Icon = icons[i];
            return <button key={id} data-active={i<=Math.floor(local*6)}
              style={{gridColumn:i<3?i+1:6-i,gridRow:i<3?1:2}} onClick={() => onNode(i)}>
              <Icon size={16}/>{title}
            </button>;
          })}
        </div> : <div className={css.results}>
          <button className={css.receipt} onClick={onReceipt}>
            {outcome.state==="completed" ? <Check size={21}/> : <Clock3 size={21}/>}
            <span><b>{outcome.title}</b><small>{blocked ? "Review the issue" : outcome.state==="working" ? "View progress" : outcome.detail}</small></span>
            <ArrowUpRight size={18}/>
          </button>
          <div role="group" aria-label="Example scenario" className={css.routes}>
            {routes.map(r=><button key={r.id} aria-pressed={route===r.id} onClick={() => {setPlay(false);onRoute(r.id);}}>{r.name}</button>)}
          </div>
        </div>}
      </div>

      <div className={css.transport}>
        <button className={css.play} disabled={blocked || paused || unavailable} onClick={()=>{
          if (ended && !running) seek(relayTime(0,0));
          else if (!running && reduced) seek(relayTime(stage,0));
          setPlay(!running);
        }}>
          {running ? <Pause size={15} fill="currentColor"/> : ended ? <RotateCcw size={15}/> : <Play size={15} fill="currentColor"/>}
          {unavailable ? "Still preview" : blocked ? "On hold" : paused ? "Paused" : running ? "Pause" : ended ? "Replay" : "Play demo"}
        </button>
        <input type="range" min="0" max="1000" step="1" value={Math.round(fraction*1000)}
          disabled={blocked || paused || unavailable || reduced} aria-label={"Scrub "+item.step+" scene"}
          aria-valuetext={item.actions[moment]} onChange={e=>scrubTo(+e.target.value/1000)}
          style={{backgroundSize: (fraction*100)+"% 3px, 100% 3px"}} />
        <button className={css.next} onClick={()=>advance((stage+1)%3)}>{stage===2 ? "Start over" : relay[stage+1].step}<ArrowRight size={17}/></button>
      </div>
      <small className={css.notice}>Interactive demo · No accounts connected</small>
    </div>
  </div>;
}
