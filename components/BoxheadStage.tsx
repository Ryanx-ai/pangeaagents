"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { projector } from "../lib/boxhead-projector";
import { createBucky, useBucky } from "../lib/bucky-rig";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Hair, EyePair } from "./BuckyPreview";
import styles from "./BoxheadStage.module.css";

import { original, type Appearance as BoxheadAppearance } from "../lib/bucky-look";
export type { BoxheadAppearance };
const buddies: BoxheadAppearance[] = [
  original,
  {...original,color:"#ffdbc5",hair:"bob",outfit:"utility",outfitColor:"#ae74ba"},
  {...original,color:"#f3c8a1",hair:"tuft",hairColor:"#45272a",outfit:"varsity",outfitColor:"#438677"},
  {...original,color:"#b2d6cd",outfit:"orbit",outfitColor:"#57629f"},
];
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

/** Exact front-facing registration for intro progress 0–.12. Units are world units. */
export const BOXHEAD_STAGE_REGISTRATION = {
  camera: [0, 0, 12] as const,
  target: [0, 0, 0] as const,
  verticalFrustum: 6.5,
  headHeight: 1.2,
  // Nominal box width; the tapered upper silhouette is slightly wider.
  headWidth: 1.08,
  silhouetteWidth: 1.118016,
  cornerRadius: .2,
  cornerRadii: [.2 * 1.08 / 1.16, .2 * 1.2 / 1.04] as const,
  headHeightFraction: 1.2 / 6.5,
  eyeCentres: [[-.235 * 1.08 / 1.16, -.096], [.235 * 1.08 / 1.16, -.096]] as const,
  eyeRadius: .065,
  eyeDownFraction: .58,
  morphRange: [.12, .42] as const,
  centre: [.5, .5] as const,
} as const;

type XYZ = [number, number, number];
const clamp = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
const signed = (v: number) => Math.min(1, Math.max(-1, Number.isFinite(v) ? v : 0));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = THREE.MathUtils.lerp;
const safeColor = (color: string) => /^#[\da-f]{6}$/i.test(color) ? color : "#e9d5af";
const headScale = (shape: BoxheadAppearance["head"]): XYZ => shape === "wide" ? [1.18, .93, 1] : shape === "tall" ? [.93, 1.15, .98] : [1, 1, 1];
const openingScale: XYZ = [1.08 / 1.16, 1.2 / 1.04, 1];
const openingEyeY = -.096 / openingScale[1];
function morphHead(shape: BoxheadAppearance["head"], blend: number): XYZ {
  const target = headScale(shape);
  return [mix(openingScale[0], target[0], blend), mix(openingScale[1], target[1], blend), mix(openingScale[2], target[2], blend)];
}
const bodyScale = (shape: BoxheadAppearance["body"]): XYZ => shape === "compact" ? [1.08, .82, 1.05] : shape === "tall" ? [.94, 1.17, .98] : [1, 1, 1];
// Reduced motion changes composition at chapter boundaries; it never seeks a flight path.
function sceneProgress(progress: number, reduced: boolean) {
  const p = clamp(progress);
  return reduced ? p < .12 ? 0 : p < .42 ? .42 : p < .62 ? .59 : 1 : p;
}

function buildCast(scene: THREE.Scene, model: GLTF, mode: BoxheadStageProps["mode"]) {
  const actors = (mode === "intro" ? [0,1,2,3] : [0]).map(i => createBucky(model,i));
  for (const actor of actors) scene.add(actor.root);
  const projection = mode==="creator" ? projector(scene,actors[0].materials) : null;
  const offsets = new THREE.Vector3();
  function update(props: BoxheadStageProps, elapsed: number, viewWidth: number, pulse: number, selected: number) {
    const reduced = props.reducedMotion, p = sceneProgress(props.progress,reduced);
    const intro = props.mode === "intro", steady = reduced || props.paused;
    const open = intro ? smooth(.12,.42,p) : 1;
    const gather = smooth(.42,.59,p), depart = smooth(.62,.82,p);
    const portrait = 1 - smooth(.85,1.3,viewWidth/6.5);
    const peek = smooth(1.27,1.56,viewWidth/6.5);
    // On narrow displays, peek in below the actions so the faces stay visible.
    const lowerCorners = smooth(.56,1,portrait);
    const gazeX = reduced ? 0 : signed(props.gaze.x), gazeY = reduced ? 0 : signed(props.gaze.y);
    projection?.update(elapsed,p,props.scan ?? 0,!!props.hologram,steady);
    const body = bodyScale(props.appearance.body);
    actors.forEach((a,i) => {
      a.root.visible=i===0 || p>.42;
      if (!a.root.visible) return;
      const ready=intro?0:clamp(props.ready);
      const greeting=selected===i?pulse:0;
      const look=i===0 ? props.appearance : buddies[i];
      const mood=open<.7 ? "dots" : greeting>0 ? "happy" : look.eyes;
      a.dress(look,open>.42);
      const clock=steady?0:elapsed+i*.69;
      const emerging=intro && i===0 && p<=.42;
      if (emerging) a.pose("Unfold",open,0,mood);
      else if (ready>.02 || greeting>0) a.pose("Wave",steady?.27:(clock/1.5)%1,ready,mood);
      else a.pose("Idle",(clock/3)%1,0,mood);
      const [sx,sy,sz]=headScale(i===0?props.appearance.head:i===1?"wide":i===2?"tall":"classic");
      const hx=mix(1.118016/1.79,sx,open), hy=mix(1.2/1.516,sy,open);
      a.head.scale.set(hx,hy,mix(.8,sz,open));
      a.head.rotation.x+=gazeY*.073*open;
      a.head.rotation.y+=gazeX*.15*open;
      a.body.scale.multiply(offsets.set(...body));
      a.eyes.forEach((eye,j)=>{
        eye.position.x=(j?1:-1)*mix(.218793/hx,.338,open)+gazeX*.022*open;
        eye.position.y=mix(.745-.096/hy,.641,open)-gazeY*.018*open;
        eye.scale.x*=mix(.065/(hx*.092),1,open);
        eye.scale.y*=mix(.065/(hy*.094),1,open);
      });
      // The neck is a shared pivot. Keep the face registered, then move to the full silhouette.
      const fullCenter=(.94+1.503*hy+.94-.94*body[1])*.5;
      a.figure.position.y=-mix(.94+.745*hy,fullCenter,(intro?smooth(.19,.44,p):1)*(1-depart));
      a.root.rotation.set(0,0,0); a.root.position.set(0,0,0); a.root.scale.setScalar(1);
      if(!intro) {
        a.figure.position.y=-fullCenter;
        a.root.rotation.y=-.18+gazeX*.09;
        a.root.rotation.z=-.05-greeting*.04;
        a.root.position.y=Math.sin(clock*1.3)*.035;
      } else if(i===0) {
        a.root.rotation.y=open*-.18+depart*.38;
        const mainSize=mix(1,Math.min(1.22,viewWidth*.39),open)+Math.sin(open*Math.PI)*.14;
        a.root.scale.setScalar(mix(mainSize,Math.min(1.32,viewWidth*.154),depart));
        a.root.position.set(-viewWidth*mix(.52+.085*portrait-.063*peek,.427,lowerCorners)*depart,
          mix(-.5,-1.86,lowerCorners)*depart,0);
        a.root.rotation.z=-.48*depart-.05*open;
      } else {
        const join=smooth(.42+(i-1)*.035,.55+(i-1)*.035,p);
        const centreX=(i===1?-.278:i===2?.278:.035)*viewWidth;
        const edgeX=(i===1?-.38:i===2?mix(.53+.09*portrait-.063*peek,.434,lowerCorners):.39)*viewWidth;
        const scale=Math.min(i===2?1.16:.78,viewWidth*(i===2?.152:.128));
        a.root.scale.setScalar(mix(Math.min(.68,viewWidth*.149)*join,scale,depart));
        a.root.position.set(mix(centreX+(1-join)*(i===2?viewWidth:-viewWidth),edgeX,depart),
          mix(i===3?2.35:.85,i===2?mix(.5-.42*peek,-1.65,lowerCorners):2.12+.16*portrait,depart),-.95);
        a.root.rotation.y=i===2?-.25:.23;
        a.root.rotation.z=mix((i===1?-.12:.12)*gather,i===1?2.6:i===2?.5:-2.65,depart);
      }
      if (intro && !steady && p>.42) a.root.position.y+=Math.sin(clock*1.3)*.04;
    });
  }
  return {actors,update,dispose(){projection?.dispose();actors.forEach(a=>a.dispose());scene.clear();}};
}

/** Blender-backed local illustration. The host owns all accessible controls and workflow semantics. */
export default function BoxheadStage(props: BoxheadStageProps) {
  const model = useBucky();
  const host = useRef<HTMLDivElement>(null), latest = useRef(props);
  const refresh = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [generation, setGeneration] = useState(0);
  latest.current = props;
  useEffect(() => {
    const element = host.current; if (!element) return;
    if (!model) { if (model===null) setStatus("fallback"); return; }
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
          const viewHeight = current.mode === "intro" ? 6.5 : Math.max(3.65, 2.35 / aspect);
          camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2;
          camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2; camera.updateProjectionMatrix();
          const age = elapsed - clickTime;
          const pulse = age < 1.15 ? (animated ? Math.sin(Math.PI * clamp(age / 1.15)) : .55) : 0;
          cast.update({ ...current, reducedMotion: reduced }, elapsed, viewHeight * aspect, pulse, selected);
          renderer.render(scene, camera); dirty = false; lastDraw = now;
          if (!rendered) { rendered = true; setStatus("ready"); }
        } catch { lost = true; stop(); setStatus("fallback"); return; }
      }
      // The opening registration is truly still. Idle motion begins only once the cast has assembled.
      if (animated && (current.mode === "creator" || clamp(current.progress) > .42 || elapsed - clickTime < 1.15)) raf = requestAnimationFrame(draw);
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
      renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .79;
      renderer.domElement.className = styles.canvas; renderer.domElement.setAttribute("aria-hidden", "true");
      element.appendChild(renderer.domElement);
      renderer.domElement.addEventListener("webglcontextlost", contextLost); renderer.domElement.addEventListener("webglcontextrestored", contextRestored);
      renderer.domElement.addEventListener("pointerdown", pointerDown); renderer.domElement.addEventListener("pointerup", pointerUp); renderer.domElement.addEventListener("pointercancel", pointerCancel);
      const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer);
      try { environment = pmrem.fromScene(room, .04); scene.environment = environment.texture; scene.environmentIntensity = .55; }
      finally { room.dispose(); pmrem.dispose(); }
      cast = buildCast(scene,model,props.mode);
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
  }, [generation,model,props.mode]);
  useEffect(() => { refresh.current?.(); }, [props.mode, props.progress, props.appearance, props.gaze.x, props.gaze.y, props.ready, props.paused, props.reducedMotion, props.interactionPulse, props.hologram, props.scan]);

  const p = sceneProgress(props.progress, props.reducedMotion), intro = props.mode === "intro";
  const headOnly = intro && p <= .12, edges = intro && p >= .62;
  const posterBlend = intro ? smooth(.12, .42, p) : 1;
  const hs = morphHead(props.appearance.head, posterBlend), bs = bodyScale(props.appearance.body);
  const posterEyeY = -100 * mix(openingEyeY, -.015, posterBlend);
  const posterEyeRX = mix(6.5 / openingScale[0], 6.6, posterBlend), posterEyeRY = mix(6.5 / openingScale[1], 8.3, posterBlend);
  const poster = (index: number) => <svg key={index} className={styles.poster} viewBox="-90 -75 180 330" aria-hidden="true"
    style={edges ? { width: index === 2 ? "clamp(80px, 18%, 220px)" : "clamp(90px, 25%, 340px)", height: "auto", aspectRatio: "180 / 330", left: index === 0 ? "-4%" : index === 1 ? "104%" : "85%", top: index === 2 ? "15%" : index === 0 ? "58%" : "43%", transformOrigin: "50% 22.727%", transform: `translate(-50%, -22.727%) rotate(${index === 0 ? 25 : index === 1 ? -25 : 170}deg)` } : { height: intro ? "50.77%" : "90%", width: "auto", left: "50%", top: headOnly ? "calc(50% - 11.54%)" : "12%", transform: "translateX(-50%)" }}>
    <g fill={props.appearance.style === "wire" ? "none" : safeColor(props.appearance.color)} stroke={props.appearance.style === "wire" ? "#77d9d9" : "#aa967b"} strokeWidth="1.7">
      {!headOnly && <g transform={`translate(0 52) scale(${bs[0]} ${bs[1]})`}>
        <rect x="-32" y="70" width="25" height="75" rx="12" /><rect x="7" y="70" width="25" height="75" rx="12" />
        <rect x="-37" y="0" width="74" height="85" rx="24" />
        <rect x="-59" y="7" width="24" height="77" rx="12" transform="rotate(8 -47 12)" />
        <rect x="35" y="7" width="24" height="77" rx="12" transform={`rotate(${clamp(props.ready) > .5 ? -60 : -8} 47 12)`} />
        {props.appearance.outfit !== "none" && <g fill={props.appearance.outfitColor} stroke="#d6b47e">
          <rect x="-36" y="3" width="72" height="63" rx="16" /><path d="M0 5V64" />
          {props.appearance.outfit === "utility" ? <><rect x="-28" y="31" width="20" height="20" rx="3" /><rect x="8" y="31" width="20" height="20" rx="3" /></> : <path d="m-17 4 14 22M17 4 3 26" />}
        </g>}
      </g>}
      <g transform={`scale(${hs[0]} ${hs[1]})`}>
        <path d="M-38-52H38Q59-52 60-31L55 32Q54 52 34 52H-34Q-54 52-55 32L-60-31Q-59-52-38-52Z" />
        {props.appearance.style === "gloss" && <path d="M-42-27Q-39-38-25-38H16" fill="none" stroke="#fff" strokeWidth="5" opacity=".45" />}
        {!headOnly&&<g transform="translate(-73 -70) scale(4.6)" stroke="none"><Hair cut={props.appearance.hair} colour={props.appearance.hairColor}/></g>}
        <g fill="#171921" stroke="none">{headOnly ?
          <><ellipse cx="-23.5" cy={posterEyeY} rx={posterEyeRX} ry={posterEyeRY}/><ellipse cx="23.5" cy={posterEyeY} rx={posterEyeRX} ry={posterEyeRY}/></> :
          <g color={props.ready>.6?"#148bb7":"#171921"} transform={`translate(0 ${posterEyeY}) scale(3.6)`}><EyePair mood={props.appearance.eyes}/></g>}
        </g>
      </g>
    </g>
  </svg>;
  return <div ref={host} className={styles.stage} data-boxhead-mode={props.mode} data-hologram={props.hologram && props.progress<.34} data-asset={status==="ready" ? "bucky" : undefined} data-stage-status={status} role="img" aria-label={intro ? "Boxhead agents unfolding and making room for the headline. Illustrative preview." : "Customisable boxhead agent. Illustrative preview."}>
    {status !== "ready" && <div className={styles.fallback}>{(edges ? [0, 1, 2] : [0]).map(poster)}{status === "fallback" && <span className={styles.note}>Static preview</span>}</div>}
  </div>;
}
