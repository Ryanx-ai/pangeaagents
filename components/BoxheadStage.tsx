"use client";

import { cast as examples } from "../lib/example-agents.mjs";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { buckyFace as face, introFrame, gazeOffset } from "../lib/boxhead-experience";
import { projector } from "../lib/boxhead-projector";
import { createRig, loadRig, presetIndex, releaseModel, rigNames, type StageRig } from "./BoxheadRig";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Hair, EyePair } from "./BuckyPreview";
import styles from "./BoxheadStage.module.css";

import { original, type Appearance as BoxheadAppearance } from "../lib/bucky-look";
export type { BoxheadAppearance };
export type BoxheadStageProps = {
  mode: "intro" | "creator";
  hologram?: boolean;
  scan?: number;
  progress: number;
  appearance: BoxheadAppearance;
  gaze: { x: number; y: number };
  ready: number;
  paused: boolean;
  reducedMotion: boolean;
  /** Increment to greet from a host keyboard control; does not invoke onInteract. */
  interactionPulse?: number;
  onInteract?: () => void;
};

type XYZ = [number, number, number];
const clamp = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
const signed = (v: number) => Math.min(1, Math.max(-1, Number.isFinite(v) ? v : 0));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = THREE.MathUtils.lerp;
const safeColor = (color: string) => /^#[\da-f]{6}$/i.test(color) ? color : "#e9d5af";
const headScale = (shape: BoxheadAppearance["head"]): XYZ => shape === "wide" ? [1.18, .93, 1] : shape === "tall" ? [.93, 1.15, .98] : [1, 1, 1];
const bodyScale = (shape: BoxheadAppearance["body"]): XYZ => shape === "compact" ? [1.08, .82, 1.05] : shape === "tall" ? [.94, 1.17, .98] : [1, 1, 1];
// Reduced motion changes composition at chapter boundaries; it never seeks a flight path.
function sceneProgress(progress: number, reduced: boolean) {
  const p = clamp(progress);
  return reduced ? p < .12 ? 0 : p < .42 ? .42 : p < .62 ? .59 : 1 : p;
}

function buildCast(scene: THREE.Scene, mode: BoxheadStageProps["mode"], refresh: () => void) {
  const actors: StageRig[] = [];
  const loaded = new Map<number,StageRig>();
  const requested = new Set<number>();
  const surfaces = rigNames.map(()=>new THREE.MeshStandardMaterial());
  const hair = new THREE.MeshStandardMaterial({roughness:.67});
  const projection = mode==="creator" ? projector(scene,[...surfaces,hair]) : null;
  let disposed=false, failed=false;

  function ensure(i:number) {
    if (requested.has(i)) return;
    requested.add(i);
    loadRig(i).then(model=>{
      if(disposed) { releaseModel(model); return; }
      try {
        const actor=createRig(model,i,surfaces[i],hair,mode==="intro");
        actor.root.visible=false;
        actors.push(actor); loaded.set(i,actor); scene.add(actor.root);
      } catch {
        releaseModel(model);
        if(i===0) failed=true;
      }
      refresh();
    },()=>{
      if(disposed) return;
      if(i===0) failed=true;
      refresh();
    });
  }
  ensure(0);
  function update(props: BoxheadStageProps, elapsed: number, viewWidth: number, pulse: number, selected: number) {
    const reduced=props.reducedMotion, p=sceneProgress(props.progress,reduced);
    const intro=mode==="intro", steady=reduced || props.paused;
    if(failed) throw new Error("Bucky rig unavailable");
    if(!loaded.has(0)) return "";
    const chosen=intro ? 0 : presetIndex(props.appearance);
    if(!intro) ensure(chosen);
    if(intro && p>.045) for(let i=1;i<rigNames.length;i++) ensure(i);
    const activeIndex=loaded.has(chosen)?chosen:0;
    const bodyOpacity=introFrame(p).bodyOpacity;
    const launch=smooth(.16,.475,p), depart=smooth(.62,.84,p);
    const portrait=1-smooth(.85,1.3,viewWidth/6.5);
    const peek=smooth(1.27,1.56,viewWidth/6.5);
    const lowerCorners=smooth(.56,1,portrait);
    const gazeX=steady?0:signed(props.gaze.x), gazeY=steady?0:signed(props.gaze.y);
    projection?.update(elapsed,p,props.scan ?? 0,!!props.hologram,steady);
    loaded.forEach((actor,i)=>{
      const {root,figure}=actor;
      const greeting=(selected===i || (!intro && selected===0))?pulse:0;
      const clock=steady?0:elapsed+i*.69;
      if(!intro) {
        root.visible=i===activeIndex;
        if(!root.visible) return;
        const {centerY}=actor.pose({appearance:props.appearance,open:1,gazeX,gazeY,clock,greeting,ready:clamp(props.ready),steady});
        figure.position.y=-centerY;
        root.rotation.set(0,-.18+gazeX*.09,-.05-greeting*.04);
        root.position.set(0,Math.sin(clock*1.3)*.035,0);
        return;
      }

      // The head holds alone for a beat. The friends enter on separate arcs
      // while Bucky's torso gains opacity, all at their normal proportions.
      const delay=[0,0,.025,.058,.094][i];
      const join=i===0 ? launch : smooth(.262+delay,.467+delay,p);
      root.visible=i===0 || join>.001;
      if(!root.visible) return;
      const turn=Math.sin(Math.PI*depart), approach=Math.sin(Math.PI*join);
      const rush=Math.max(turn,approach);
      const float=i===0?smooth(.16,.34,p):1;
      const phase=steady ? 0 : clock*(1.53+i*.095)+i*.87;
      const sway=steady ? 0 : Math.sin(phase*.67);
      const dip=steady ? 0 : Math.sin(phase);
      const drift=float*(1-.73*depart);
      const side=[-1,-1,1,1,-1][i];
      const bank=side*(approach*(i===0?.16:.63)-turn*.48)+.135*sway*drift;
      const {headY,centerY}=actor.pose({appearance:original,open:1,gazeX,gazeY,clock,greeting,ready:0,steady,
        flight:{bodyOpacity,float,rush,bank}});
      figure.position.y=-mix(headY,centerY,(i===0?smooth(.22,.46,p):1)*(1-depart));
      if(i===0) {
        const opening=face.openingHeight/(face.figureScale*face.height/1000);
        const size=mix(opening,Math.min(1.22,viewWidth*.291),launch);
        root.scale.setScalar(mix(size,Math.min(1.32,viewWidth*.154),depart));
        root.position.set(-viewWidth*mix(.52+.085*portrait-.063*peek,.427,lowerCorners)*depart,
          mix(-.5,-1.86,lowerCorners)*depart+.34*turn,.32*rush);
        root.rotation.set(-.08*launch+.06*dip*drift,launch*(-.16+.115*sway)+depart*.38,bank-.48*depart-.05*launch);
      } else {
        const startX=[0,-.7,.69,.24,-.32][i];
        const startY=[0,-2.7,2.9,4.8,-4.8][i];
        const centreX=mix([0,-.267,.268,.108,-.12][i],[0,-.293,.294,.29,-.282][i],portrait);
        const centreY=mix([0,.72,-.41,2.02,-2.02][i],[0,1.49,-1.49,1.96,-2.04][i],portrait);
        const edgeX=[0,-.38,mix(.53+.09*portrait-.063*peek,.434,lowerCorners),.39,mix(.275,.065,portrait)][i];
        const edgeY=i===2?mix(.5-.42*peek,-1.65,lowerCorners):i===4?mix(-3.02,-2.86,portrait):2.01+.21*portrait;
        const size=Math.min(i===2?1.16:i===4?.68:.78,viewWidth*(i===2?.152:.128));
        const hoverSize=Math.min(i>2?.59:.72,viewWidth*.145);
        root.scale.setScalar(mix(hoverSize*(.75+.25*join+.05*approach),size,depart));
        const x=mix(startX,centreX,join)+side*.046*approach;
        const y=mix(startY,centreY,join)+[0,1.1,-1.2,-.42,.4][i]*approach;
        root.position.set(viewWidth*(mix(x,edgeX,depart)+side*.043*turn),
          mix(y,edgeY,depart)+[0,.55,-.64,.36,-.34][i]*turn,-.76-.6*approach);
        root.rotation.set(-.18+.13*dip*drift+.32*approach,-side*(.21+.44*approach)+sway*.14*drift,
          mix(-side*.15,[0,2.6,.5,-2.65,.15][i],depart)+bank);
      }
      root.position.x+=Math.min(.125,viewWidth*.016)*sway*drift;
      root.position.y+=(i===0?.151:.19)*dip*drift;
      root.position.z+=.16*sway*drift;
    });
    return rigNames[activeIndex];
  }
  return {actors,update,dispose(){
    disposed=true; projection?.dispose(); actors.forEach(a=>a.dispose());
    surfaces.forEach(m=>m.dispose()); hair.dispose(); scene.clear();
  }};
}

/** Blender-backed local illustration. The host owns all accessible controls and workflow semantics. */
export default function BoxheadStage(props: BoxheadStageProps) {
  const [asset,setAsset] = useState("");
  const host = useRef<HTMLDivElement>(null), latest = useRef(props);
  const refresh = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [generation, setGeneration] = useState(0);
  latest.current = props;
  useEffect(() => {
    const element = host.current; if (!element) return;
    let lastAsset = "";
    let renderer: THREE.WebGLRenderer | undefined, cast: ReturnType<typeof buildCast> | undefined;
    let environment: THREE.WebGLRenderTarget | undefined;
    let intersection: IntersectionObserver | undefined, resizeObserver: ResizeObserver | undefined, media: MediaQueryList | undefined;
    let raf = 0, disposed = false, lost = false, visible = true, dirty = true, rendered = false;
    let width = 0, height = 0, elapsed = 0, previous = 0, lastDraw = 0, browserReduced = false;
    let clickTime = -100, selected = -1, down: { x: number; y: number } | null = null;
    let lastInteractionPulse = latest.current.interactionPulse ?? 0;
    let interactionTimer: ReturnType<typeof setTimeout> | undefined;
    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-3, 3, 3, -3, .1, 60);
    camera.position.set(0, 0, 12); camera.lookAt(0, 0, 0);
    const key = new THREE.DirectionalLight("#fff0d7", 3.1); key.position.set(-3, 5, 7);
    const fill = new THREE.DirectionalLight("#c9baff", 1.3); fill.position.set(5, 1, 4);
    const rim = new THREE.DirectionalLight("#a0f4ef", 2); rim.position.set(2, 4, -3);
    scene.add(key, fill, rim, new THREE.HemisphereLight("#f5e9ff", "#65556d", 1.4));
    const raycaster = new THREE.Raycaster();
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; previous = 0; }
    function eligible() { return !disposed && !lost && visible && document.visibilityState !== "hidden" && width > 0 && height > 0; }
    function request() { dirty = true; if (eligible() && !raf) raf = requestAnimationFrame(draw); }
    function greet(actor: number) {
      selected = actor; clickTime = elapsed;
      clearTimeout(interactionTimer);
      // Also bound a fixed feedback pose when paused/reduced or temporarily offscreen.
      interactionTimer = setTimeout(() => { selected = -1; clickTime = -100; request(); }, 1150);
      request();
    }
    function refreshProps() {
      const nextPulse = latest.current.interactionPulse ?? 0;
      if (nextPulse !== lastInteractionPulse) { lastInteractionPulse = nextPulse; greet(0); }
      request();
    }
    function draw(now: number) {
      raf = 0; if (!eligible() || !renderer || !cast) return;
      const current = latest.current, reduced = current.reducedMotion || browserReduced;
      const animated = !current.paused && !reduced;
      if (previous && animated) elapsed += Math.min((now - previous) / 1000, .08);
      previous = now;
      if (dirty || now - lastDraw >= 1000 / 30) {
        try {
          const aspect = width / height;
          const viewHeight = current.mode === "intro" ? face.frustum : Math.max(3.65, 2.35 / aspect);
          camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2;
          camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2; camera.updateProjectionMatrix();
          const age = elapsed - clickTime;
          const pulse = age < 1.15 ? (animated ? Math.sin(Math.PI * clamp(age / 1.15)) : .55) : 0;
          const name = cast.update({ ...current, reducedMotion: reduced }, elapsed, viewHeight * aspect, pulse, selected);
          if (!name) { previous=0; return; }
          if (name!==lastAsset) { lastAsset=name; setAsset(name); }
          renderer.render(scene, camera);
          if (lost) return;
          dirty = false; lastDraw = now;
          if (!rendered) { rendered = true; setStatus("ready"); }
        } catch { lost = true; stop(); setStatus("fallback"); return; }
      }
      // The vector beat only needs new WebGL frames on input.
      if (animated && (current.mode === "creator" || clamp(current.progress) > .16 || elapsed - clickTime < 1.15)) raf = requestAnimationFrame(draw);
    }
    function resize() {
      if (!renderer || disposed) return;
      const rect = element!.getBoundingClientRect(); width = Math.round(rect.width); height = Math.round(rect.height);
      if (!width || !height) { stop(); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 600 ? 1.5 : 1.75));
      renderer.setSize(width, height, false); request();
    }
    function visibility() { if (!eligible()) stop(); else request(); }
    function motion() { browserReduced = media?.matches ?? false; stop(); request(); }
    function contextLost(event: Event) { event.preventDefault(); lost = true; stop(); setStatus("fallback"); }
    function contextRestored() { if (!disposed) setGeneration(g => g + 1); }
    function pointerDown(event: PointerEvent) { down = { x: event.clientX, y: event.clientY }; }
    function pointerUp(event: PointerEvent) {
      const start = down; down = null;
      if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8 || !eligible() || !cast || !renderer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), camera);
      const hit = raycaster.intersectObjects(cast.actors.filter(a => a.root.visible).map(a => a.root), true).find(h => {
        let object: THREE.Object3D | null = h.object; while (object) { if (!object.visible) return false; object = object.parent; } return true;
      });
      if (!hit) return;
      greet(hit.object.userData.actor as number); latest.current.onInteract?.();
    }
    function pointerCancel() { down = null; }
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
      renderer.debug.onShaderError = () => { lost = true; stop(); setStatus("fallback"); };
      renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .79;
      renderer.domElement.className = styles.canvas; renderer.domElement.setAttribute("aria-hidden", "true");
      element.appendChild(renderer.domElement);
      renderer.domElement.addEventListener("webglcontextlost", contextLost); renderer.domElement.addEventListener("webglcontextrestored", contextRestored);
      renderer.domElement.addEventListener("pointerdown", pointerDown); renderer.domElement.addEventListener("pointerup", pointerUp); renderer.domElement.addEventListener("pointercancel", pointerCancel);
      const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer);
      try { environment = pmrem.fromScene(room, .04); scene.environment = environment.texture; scene.environmentIntensity = .55; }
      finally { room.dispose(); pmrem.dispose(); }
      cast = buildCast(scene,props.mode,request);
      media = window.matchMedia("(prefers-reduced-motion: reduce)"); browserReduced = media.matches; media.addEventListener("change", motion);
      intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visibility(); }); intersection.observe(element);
      resizeObserver = new ResizeObserver(resize); resizeObserver.observe(element);
      document.addEventListener("visibilitychange", visibility); window.addEventListener("pageshow", visibility);
      refresh.current = refreshProps; setStatus("loading"); resize();
    } catch { lost = true; setStatus("fallback"); }
    return () => {
      disposed = true; stop(); clearTimeout(interactionTimer); refresh.current = null; intersection?.disconnect(); resizeObserver?.disconnect();
      media?.removeEventListener("change", motion); document.removeEventListener("visibilitychange", visibility); window.removeEventListener("pageshow", visibility);
      if (renderer) {
        renderer.domElement.removeEventListener("webglcontextlost", contextLost); renderer.domElement.removeEventListener("webglcontextrestored", contextRestored);
        renderer.domElement.removeEventListener("pointerdown", pointerDown); renderer.domElement.removeEventListener("pointerup", pointerUp); renderer.domElement.removeEventListener("pointercancel", pointerCancel);
        renderer.domElement.remove();
      }
      cast?.dispose(); environment?.dispose(); renderer?.dispose(); renderer?.forceContextLoss();
    };
  }, [generation,props.mode]);
  useEffect(() => { refresh.current?.(); }, [props.mode, props.progress, props.appearance, props.gaze.x, props.gaze.y, props.ready, props.paused, props.reducedMotion, props.interactionPulse, props.hologram, props.scan]);

  const p = sceneProgress(props.progress, props.reducedMotion), intro = props.mode === "intro";
  const hs = headScale(props.appearance.head), bs = bodyScale(props.appearance.body);
  const eyes=gazeOffset(props.gaze.x,props.gaze.y);
  const fade=introFrame(p).bodyOpacity, edges=smooth(.62,.84,p);
  const poster = intro ?
    <>
      <svg className={styles.poster} viewBox="0 0 658 595" aria-hidden="true"
        style={{ height:`${100*face.openingHeight/face.frustum*(1+.33*fade)}%`, width:"auto",
          top:`${50-7*fade+15*edges}%`,left:`${50-47*edges}%`,transform:`translate(-50%,-50%) rotate(${24*edges}deg)` }}>
        <g opacity={fade} fill="#f6cdae">
          <path d="M252 543 Q329 502 406 543 C458 624 488 753 466 853 Q457 900 466 949 C477 1017 342 1017 342 952 L339 886 H319 L316 952 C316 1017 181 1017 192 949 Q201 900 192 853 C170 753 200 624 252 543Z"/>
          <path d="M235 638L40 732M421 638L618 732" stroke="#f6cdae" strokeWidth="106" strokeLinecap="round"/>
        </g>
        <path d={face.path} fill="#ffdec5"/>
        <g transform={`translate(${face.width/2+eyes.x} ${face.eyeY+eyes.y})`} fill="#342423">
          <circle cx={-face.eyeOffset} r={face.radius}/><circle cx={face.eyeOffset} r={face.radius}/>
        </g>
      </svg>
      {fade>0 && rigNames.slice(1).map((id,i)=><img key={id} alt="" className={styles.poster} src={`/pangea-agents/hubs/${id}.webp`}
        style={{width:"min(24%,22svh)",left:i%2?"88%":"12%",top:i<2?"21%":"79%",opacity:fade,transform:`translate(-50%,-50%) rotate(${i%2?-15:15}deg)`}}/>)}
    </> :
    <svg className={styles.poster} viewBox="-90 -75 180 330" aria-hidden="true"
      style={{height:"90%",width:"auto",left:"50%",top:"12%",transform:"translateX(-50%)"}}>
    <g fill={props.appearance.style === "wire" ? "none" : safeColor(props.appearance.color)} stroke={props.appearance.style === "wire" ? "#77d9d9" : "#aa967b"} strokeWidth="1.7">
      <g transform={`translate(0 52) scale(${bs[0]} ${bs[1]})`}>
        <rect x="-32" y="70" width="25" height="75" rx="12" /><rect x="7" y="70" width="25" height="75" rx="12" />
        <rect x="-37" y="0" width="74" height="85" rx="24" />
        <rect x="-59" y="7" width="24" height="77" rx="12" transform="rotate(8 -47 12)" />
        <rect x="35" y="7" width="24" height="77" rx="12" transform={`rotate(${clamp(props.ready) > .5 ? -60 : -8} 47 12)`} />
        {props.appearance.outfit !== "none" && <g fill={props.appearance.outfitColor} stroke="#d6b47e">
          <rect x="-36" y="3" width="72" height="63" rx="16" /><path d="M0 5V64" />
          {props.appearance.outfit === "utility" ? <><rect x="-28" y="31" width="20" height="20" rx="3" /><rect x="8" y="31" width="20" height="20" rx="3" /></> : <path d="m-17 4 14 22M17 4 3 26" />}
        </g>}
      </g>
      <g transform={`scale(${hs[0]} ${hs[1]})`}>
        <path d="M-38-52H38Q59-52 60-31L55 32Q54 52 34 52H-34Q-54 52-55 32L-60-31Q-59-52-38-52Z" />
        {props.appearance.style === "gloss" && <path d="M-42-27Q-39-38-25-38H16" fill="none" stroke="#fff" strokeWidth="5" opacity=".45" />}
        <g transform="translate(-73 -70) scale(4.6)" stroke="none"><Hair cut={props.appearance.hair} colour={props.appearance.hairColor}/></g>
        <g fill="#171921" stroke="none">
          <g color={props.ready>.6?"#148bb7":"#171921"} transform="translate(0 1.5) scale(3.6)"><EyePair mood={props.appearance.eyes}/></g>
        </g>
      </g>
    </g>
  </svg>;
  return <div ref={host} className={styles.stage} data-boxhead-mode={props.mode} data-hologram={props.hologram && props.progress<.34} data-asset={status==="ready" ? asset : undefined} data-rig={status==="ready" ? "tripo" : undefined} data-stage-status={status} role="img" aria-label={intro ? `${examples.bucky.name} appears head first and the crew flies in around him. Illustrative preview.` : "Customisable boxhead agent. Illustrative preview."}>
    {status !== "ready" && <div className={styles.fallback}>{poster}{status === "fallback" && <span className={styles.note}>Static preview</span>}</div>}
  </div>;
}
