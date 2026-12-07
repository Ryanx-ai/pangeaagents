"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import styles from "./BoxheadStage.module.css";

export type BoxheadAppearance = {
  head: "classic" | "wide" | "tall";
  body: "classic" | "compact" | "tall";
  outfit: "none" | "jacket" | "utility";
  style: "clay" | "gloss" | "wire";
  color: string;
};
export type BoxheadStageProps = {
  mode: "intro" | "creator";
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
type Part = { group: THREE.Group; rest: THREE.Vector3; side: number; kind: "body" | "arm" | "leg" | "neck"; order: number };
type Actor = {
  root: THREE.Group; head: THREE.Group; eyes: THREE.Mesh[]; signals: THREE.Mesh[]; parts: Part[];
  jacket: THREE.Group; utility: THREE.Group; sleeves: THREE.Object3D[];
  shell: THREE.MeshStandardMaterial; body: THREE.MeshStandardMaterial;
  ink: THREE.MeshStandardMaterial; cloth: THREE.MeshStandardMaterial;
  signal: THREE.MeshStandardMaterial;
};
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

function buildCast(scene: THREE.Scene) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const cache = new Map<string, THREE.BufferGeometry>();
  const keep = <T extends THREE.BufferGeometry>(g: T): T => { geometries.add(g); return g; };
  const mat = (color: string, roughness = .4, metalness = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness }); materials.add(m); return m;
  };
  function rounded(w: number, h: number, d: number, r: number, segments = 3) {
    const key = [w, h, d, r, segments].join(":");
    if (!cache.has(key)) cache.set(key, keep(new RoundedBoxGeometry(w, h, d, segments, r)));
    return cache.get(key)!;
  }
  const sphere = keep(new THREE.SphereGeometry(1, 20, 14));
  const neckGeometry = keep(new THREE.CylinderGeometry(.16, .17, .17, 20));
  // Preserve analytic bevel normals when tapering; recomputing split-vertex normals facets the shell.
  function taper(geometry: THREE.BufferGeometry, slope: number, base: number, depth: boolean) {
    const g = keep(geometry.clone()), p = g.attributes.position, n = g.attributes.normal;
    const normal = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), factor = base + p.getY(i) * slope;
      const nx = n.getX(i), nz = n.getZ(i);
      p.setX(i, x * factor); if (depth) p.setZ(i, z * factor);
      normal.set(nx / factor, n.getY(i) - slope * (x * nx + (depth ? z * nz : 0)) / factor, depth ? nz / factor : nz).normalize();
      n.setXYZ(i, normal.x, normal.y, normal.z);
    }
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
  const headGeometry = taper(rounded(1.16, 1.04, 1.02, .2, 5), .11, 1, true);
  const bodyGeometry = taper(rounded(.73, .65, .48, .18, 4), .16, .91, false);
  const gold = mat("#d6b47e", .27, .65);
  function group(parent: THREE.Object3D, pos: XYZ = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); return g; }
  function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial, pos: XYZ = [0, 0, 0]) {
    const m = new THREE.Mesh(geometry, material); m.position.set(...pos); parent.add(m); return m;
  }
  function box(parent: THREE.Object3D, size: XYZ, pos: XYZ, material: THREE.MeshStandardMaterial, radius = .03) {
    return mesh(parent, rounded(...size, radius), material, pos);
  }
  function oval(parent: THREE.Object3D, size: XYZ, pos: XYZ, material: THREE.MeshStandardMaterial) {
    const m = mesh(parent, sphere, material, pos); m.scale.set(...size); return m;
  }
  function actor(index: number): Actor {
    const root = group(scene); root.name = `Boxhead ${index + 1}`;
    const shell = mat("#e9d5af", .32), body = mat("#e9d5af", .45), ink = mat("#171921", .24), cloth = mat("#383543", .65);
    const signal = mat("#245f7b", .3); signal.emissive.set("#258bc7"); signal.emissiveIntensity = .28;
    signal.transparent = true; signal.opacity = 0; signal.depthWrite = false;
    const parts: Part[] = [];
    function part(name: string, pos: XYZ, kind: Part["kind"], order: number, side = 0) {
      const g = group(root, pos); g.name = name;
      parts.push({ group: g, rest: g.position.clone(), kind, order, side }); return g;
    }
    const head = group(root); head.name = "Head";
    mesh(head, headGeometry, shell);
    const eyes = [-1, 1].map(side => oval(head, [.066, .083, .04], [side * .235, -.015, .511], ink));
    const signals = [-1, 1].map(side => oval(head, [.041, .056, .012], [side * .235, -.015, .549], signal));
    const torso = part("Torso", [0, -.89, 0], "body", 0);
    mesh(torso, bodyGeometry, body);
    const hips = part("Hips", [0, -1.23, 0], "body", 1);
    box(hips, [.59, .27, .43], [0, 0, 0], body, .12);
    mesh(part("Neck", [0, -.5, 0], "neck", 0), neckGeometry, body);
    const jacket = group(torso), utility = group(torso);
    box(jacket, [.74, .6, .51], [0, 0, -.01], cloth, .15);
    // Open front, lapels and a tiny zipper: readable wardrobe without anatomical detail.
    box(jacket, [.15, .49, .026], [0, .035, .261], body, .018);
    for (const side of [-1, 1]) {
      const lapel = box(jacket, [.12, .27, .04], [side * .12, .14, .277], cloth, .025); lapel.rotation.z = side * -.22;
      box(jacket, [.12, .025, .02], [side * .22, -.12, .265], gold, .009);
    }
    box(jacket, [.025, .08, .025], [.087, -.15, .285], gold, .008);
    box(utility, [.71, .55, .51], [0, -.015, 0], cloth, .11);
    box(utility, [.033, .48, .022], [0, .005, .268], gold, .008);
    for (const side of [-1, 1]) {
      box(utility, [.21, .19, .075], [side * .2, -.1, .28], cloth, .03);
      box(utility, [.19, .035, .078], [side * .2, -.015, .284], gold, .01);
    }
    const sleeves: THREE.Object3D[] = [];
    for (const side of [-1, 1]) {
      const arm = part(side < 0 ? "Left arm" : "Right arm", [side * .45, -.69, 0], "arm", side < 0 ? 2 : 3, side);
      oval(arm, [.15, .29, .155], [0, -.18, 0], body);
      oval(arm, [.155, .17, .16], [0, -.47, .025], body);
      sleeves.push(oval(arm, [.164, .25, .17], [0, -.14, 0], cloth));
      const leg = part(side < 0 ? "Left leg" : "Right leg", [side * .19, -1.34, 0], "leg", side < 0 ? 4 : 5, side);
      box(leg, [.25, .52, .28], [0, -.2, 0], body, .115);
      box(leg, [.29, .22, .4], [0, -.55, .075], body, .1);
    }
    root.traverse(child => { if (child instanceof THREE.Mesh) child.userData.actor = index; });
    return { root, head, eyes, signals, parts, jacket, utility, sleeves, shell, body, ink, cloth, signal };
  }
  const actors = [0, 1, 2, 3].map(actor);
  let lastAppearance = "";
  function appearance(value: BoxheadAppearance) {
    const key = JSON.stringify(value); if (key === lastAppearance) return; lastAppearance = key;
    actors.forEach((a, i) => {
      const color = i === 0 ? safeColor(value.color) : ["", "#aa9bc7", "#7fc7c7", "#d9b77c"][i];
      a.shell.color.set(color); a.body.color.set(color).lerp(new THREE.Color("#eee2cb"), .12);
      a.cloth.color.set(i === 0 && value.outfit === "utility" ? "#465d5f" : "#373340");
      for (const material of [a.shell, a.body, a.cloth]) {
        material.roughness = value.style === "gloss" ? .16 : .44;
        material.metalness = value.style === "gloss" ? .13 : .02;
        material.wireframe = value.style === "wire";
      }
      a.jacket.visible = value.outfit === "jacket";
      a.utility.visible = value.outfit === "utility";
      a.sleeves.forEach(s => { s.visible = value.outfit === "jacket"; });
    });
  }
  function update(props: BoxheadStageProps, elapsed: number, viewWidth: number, pulse: number, selected: number) {
    appearance(props.appearance);
    const reduced = props.reducedMotion, p = sceneProgress(props.progress, reduced);
    const intro = props.mode === "intro", steady = reduced || props.paused;
    const assemble = intro ? smooth(.12, .42, p) : 1;
    const gather = smooth(.42, .59, p), depart = smooth(.62, .82, p);
    const portrait = 1 - smooth(.85, 1.3, viewWidth / 6.5);
    const gazeX = reduced ? 0 : signed(props.gaze.x), gazeY = reduced ? 0 : signed(props.gaze.y);
    const body = bodyScale(props.appearance.body);
    actors.forEach((a, i) => {
      a.root.visible = i === 0 || (intro && p > .42);
      if (!a.root.visible) return;
      a.root.position.set(0, 0, 0); a.root.rotation.set(0, 0, 0); a.root.scale.setScalar(1);
      const initial = intro && p <= .12;
      const headBlend = intro && i === 0 ? smooth(.12, .42, p) : 1;
      const hs = morphHead(i === 0 ? props.appearance.head : i === 1 ? "wide" : i === 2 ? "tall" : "classic", headBlend);
      a.head.scale.set(...hs); a.head.rotation.set(gazeY * .075 * headBlend, gazeX * .13 * headBlend, 0);
      a.eyes.forEach((eye, side) => {
        eye.position.x = (side ? 1 : -1) * .235 + gazeX * .025 * headBlend;
        eye.position.y = mix(openingEyeY, -.015, headBlend) - gazeY * .018 * headBlend;
        eye.scale.set(mix(.065 / openingScale[0], .066, headBlend), mix(.065 / openingScale[1], .083, headBlend), .04);
      });
      const ready = intro ? 0 : clamp(props.ready);
      a.signal.opacity = ready;
      a.signals.forEach((eye, side) => {
        eye.visible = ready > 0;
        eye.position.x = a.eyes[side].position.x; eye.position.y = a.eyes[side].position.y;
      });
      for (const part of a.parts) {
        part.group.visible = !initial;
        part.group.position.set(part.rest.x * body[0], -.52 + (part.rest.y + .52) * body[1], part.rest.z);
        part.group.scale.set(...body); part.group.rotation.set(0, 0, part.kind === "arm" ? part.side * .12 : 0);
        const t = intro ? smooth(.12 + part.order * .013, .34 + part.order * .016, p) : 1;
        if (t < 1) {
          // Each module starts beyond a viewport edge, curls around the head, then docks at its real pivot.
          const angle = part.order * 1.07 + .8;
          const distance = 1 - t;
          part.group.position.x += Math.cos(angle) * (viewWidth * .7 + 1.5) * distance + Math.sin(t * Math.PI) * Math.sin(angle) * .9;
          part.group.position.y += Math.sin(angle) * 5.8 * distance + Math.sin(t * Math.PI) * .7;
          part.group.position.z = Math.sin(t * Math.PI) * (part.order % 2 ? 1.4 : -.9);
          part.group.rotation.set(distance * Math.PI * .7, distance * (part.order % 2 ? -1 : 1) * Math.PI, distance * Math.PI * (part.side || 1));
        }
        if (part.kind === "arm" && t === 1) {
          const greeting = selected === i ? pulse : 0;
          if (part.side > 0) part.group.rotation.z += ready * .75 + greeting * (1.6 + (steady ? 0 : Math.sin(elapsed * 13) * .16));
          part.group.rotation.x = -ready * .2;
        }
      }
      if (!intro) {
        // Centre the entire assembled toy, including body variants; the head is not the framing target here.
        a.root.position.y = (.52 + 1.48 * body[1] - .52 * hs[1]) / 2;
        a.root.rotation.y = -.13 + gazeX * .08;
        a.root.rotation.z = selected === i ? pulse * -.035 : 0;
        if (!steady) a.root.position.y += Math.sin(elapsed * 1.3) * .025;
      } else if (i === 0) {
        const recenter = smooth(.32, .48, p);
        const centreY = (.52 + 1.48 * body[1] - .52 * hs[1]) / 2;
        a.root.position.y = centreY * recenter;
        a.root.rotation.y = smooth(.15, .42, p) * -.14;
        // A sideways lean keeps the body OUT of the protected central headline rectangle.
        const edgeScale = Math.min(1.95, viewWidth * .24);
        a.root.scale.setScalar(mix(1, edgeScale, depart));
        a.root.position.x = mix(0, -viewWidth * (.52 + .1 * portrait), depart);
        a.root.position.y = mix(a.root.position.y, -.5, depart);
        a.root.rotation.z = depart * -.48;
        a.root.rotation.y += depart * .35;
      } else {
        const join = smooth(.42 + (i - 1) * .035, .55 + (i - 1) * .035, p);
        const centreX = (i === 1 ? -.25 : i === 2 ? .25 : .03) * viewWidth;
        const centreY = i === 3 ? 2.35 : .75;
        const edgeX = (i === 1 ? -.37 : i === 2 ? .53 + .1 * portrait : .39) * viewWidth;
        const edgeY = i === 2 ? .5 : 2.3;
        const scale = Math.min(i === 2 ? 1.8 : 1.25, viewWidth * (i === 2 ? .235 : .2));
        a.root.scale.setScalar(mix(.61 * join, scale, depart));
        a.root.position.set(mix(centreX + (1 - join) * (i === 2 ? viewWidth : -viewWidth), edgeX, depart), mix(centreY, edgeY, depart), -.8);
        a.root.rotation.y = i === 2 ? -.25 : .23;
        // Top buddies hang in from above: their bodies point away from the headline.
        a.root.rotation.z = mix((i === 1 ? -.1 : .1) * gather, i === 1 ? 2.6 : i === 2 ? .5 : -2.65, depart);
      }
      if (intro && !steady && p > .42) {
        a.root.position.y += Math.sin(elapsed * .9 + i * 1.8) * .035 * assemble;
        a.head.rotation.z = Math.sin(elapsed * .65 + i) * .018 + (selected === i ? pulse * .06 : 0);
      }
    });
  }
  return { actors, update, dispose() { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); scene.clear(); } };
}

/** Procedural local illustration. The host owns all accessible controls and workflow semantics. */
export default function BoxheadStage(props: BoxheadStageProps) {
  const host = useRef<HTMLDivElement>(null), latest = useRef(props);
  const refresh = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [generation, setGeneration] = useState(0);
  latest.current = props;
  useEffect(() => {
    const element = host.current; if (!element) return;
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
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
      renderer.domElement.className = styles.canvas; renderer.domElement.setAttribute("aria-hidden", "true");
      element.appendChild(renderer.domElement);
      renderer.domElement.addEventListener("webglcontextlost", contextLost); renderer.domElement.addEventListener("webglcontextrestored", contextRestored);
      renderer.domElement.addEventListener("pointerdown", pointerDown); renderer.domElement.addEventListener("pointerup", pointerUp); renderer.domElement.addEventListener("pointercancel", pointerCancel);
      const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer);
      try { environment = pmrem.fromScene(room, .04); scene.environment = environment.texture; scene.environmentIntensity = .55; }
      finally { room.dispose(); pmrem.dispose(); }
      cast = buildCast(scene);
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
  }, [generation]);
  useEffect(() => { refresh.current?.(); }, [props.mode, props.progress, props.appearance.head, props.appearance.body, props.appearance.outfit, props.appearance.style, props.appearance.color, props.gaze.x, props.gaze.y, props.ready, props.paused, props.reducedMotion, props.interactionPulse]);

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
        {props.appearance.outfit !== "none" && <g fill={props.appearance.outfit === "utility" ? "#465d5f" : "#373340"} stroke="#d6b47e">
          <rect x="-36" y="3" width="72" height="63" rx="16" /><path d="M0 5V64" />
          {props.appearance.outfit === "utility" ? <><rect x="-28" y="31" width="20" height="20" rx="3" /><rect x="8" y="31" width="20" height="20" rx="3" /></> : <path d="m-17 4 14 22M17 4 3 26" />}
        </g>}
      </g>}
      <g transform={`scale(${hs[0]} ${hs[1]})`}>
        <path d="M-38-52H38Q59-52 60-31L55 32Q54 52 34 52H-34Q-54 52-55 32L-60-31Q-59-52-38-52Z" />
        {props.appearance.style === "gloss" && <path d="M-42-27Q-39-38-25-38H16" fill="none" stroke="#fff" strokeWidth="5" opacity=".45" />}
        <g fill="#171921" stroke="none"><ellipse cx="-23.5" cy={posterEyeY} rx={posterEyeRX} ry={posterEyeRY} /><ellipse cx="23.5" cy={posterEyeY} rx={posterEyeRX} ry={posterEyeRY} />
          {!intro && clamp(props.ready) > 0 && <g fill="#78d6e6" opacity={clamp(props.ready)}><ellipse cx="-23.5" cy="1.5" rx="4.1" ry="5.6" /><ellipse cx="23.5" cy="1.5" rx="4.1" ry="5.6" /></g>}
        </g>
      </g>
    </g>
  </svg>;
  return <div ref={host} className={styles.stage} data-boxhead-mode={props.mode} data-stage-status={status} role="img" aria-label={intro ? "Boxhead agents assembling and making room for the headline. Illustrative preview." : "Customisable boxhead agent. Illustrative preview."}>
    {status !== "ready" && <div className={styles.fallback}>{(edges ? [0, 1, 2] : [0]).map(poster)}{status === "fallback" && <span className={styles.note}>Static preview</span>}</div>}
  </div>;
}
