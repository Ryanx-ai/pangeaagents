"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import styles from "./IsoAgencyScene.module.css";

export type IsoAgencySceneProps = {
  mode: "hero" | "story" | "office";
  progress: number;
  theme: "midnight" | "daylight" | "courtyard" | "factory";
  color: string;
  headShape: "classic" | "wide" | "tall";
  paused: boolean;
  reducedMotion: boolean;
  onReady?: () => void;
};

type Theme = IsoAgencySceneProps["theme"];
type Mat = THREE.MeshStandardMaterial;
type XYZ = [number, number, number];
type Part = { group: THREE.Group; rest: THREE.Vector3; offset: THREE.Vector3; start: number; end: number };
type Agent = {
  root: THREE.Group;
  head: THREE.Group;
  arms: THREE.Group[];
  legs: THREE.Group[];
  parts: Part[];
};

const clamp = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const COLORS = {
  midnight: { floor: "#363144", wall: "#252330", edge: "#15151e", desk: "#a49384", textile: "#66577d", metal: "#373642", wood: "#9c7958" },
  daylight: { floor: "#e7e1d5", wall: "#f0ebe3", edge: "#bcb7b0", desk: "#c9ad86", textile: "#8dbbb7", metal: "#a6aaa8", wood: "#c4a17a" },
  courtyard: { floor: "#b3a382", wall: "#e1d3b9", edge: "#574f43", desk: "#9e7951", textile: "#727c66", metal: "#57584a", wood: "#8d6948" },
  factory: { floor: "#7b8181", wall: "#484e55", edge: "#292c35", desk: "#a8a4a0", textile: "#71637e", metal: "#353e49", wood: "#c9a86a" },
} as const;

/** All geometry is authored locally. No downloads, generation or service calls. */
function buildWorld(scene: THREE.Scene) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const cache = new Map<string, THREE.BufferGeometry>();
  const geo = <T extends THREE.BufferGeometry>(geometry: T): T => { geometries.add(geometry); return geometry; };
  const material = (color: string, roughness = .5, metalness = 0, glow = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: glow ? color : "#000000", emissiveIntensity: glow });
    materials.add(m);
    return m;
  };
  const palette = {
    shell: material("#e9d5af", .32), body: material("#e8d8bb", .43), eyes: material("#14131c", .19),
    floor: material(COLORS.midnight.floor, .72), wall: material(COLORS.midnight.wall, .82),
    edge: material(COLORS.midnight.edge, .42), desk: material(COLORS.midnight.desk, .44),
    textile: material(COLORS.midnight.textile, .94), metal: material(COLORS.midnight.metal, .35, .45),
    wood: material(COLORS.midnight.wood, .7), gold: material("#dcb77a", .29, .65),
    cyan: material("#79d7d0", .3, .1, .35), violet: material("#a18acb", .48, .1, .12),
    screen: material("#142c39", .28, .1), ink: material("#23313b", .68), paper: material("#e9e4d8", .9),
    green: material("#648d78", .78), greenLight: material("#a2bca0", .82), soil: material("#34332e", 1),
    light: material("#ffe7b2", .6, 0, 1.1), glass: material("#7c939f", .24, .22),
  };

  const rounded = (w: number, h: number, d: number, r = .06, segments = 2) => {
    const radius = Math.min(r, w / 2, h / 2, d / 2);
    const key = `r:${w}:${h}:${d}:${radius}:${segments}`;
    if (!cache.has(key)) cache.set(key, geo(new RoundedBoxGeometry(w, h, d, segments, radius)));
    return cache.get(key)!;
  };
  const cylinder = (top: number, bottom: number, height: number, segments = 16) => {
    const key = `c:${top}:${bottom}:${height}:${segments}`;
    if (!cache.has(key)) cache.set(key, geo(new THREE.CylinderGeometry(top, bottom, height, segments)));
    return cache.get(key)!;
  };
  const sphere = geo(new THREE.SphereGeometry(1, 20, 14));
  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: Mat, position: XYZ = [0, 0, 0], rotation?: XYZ) => {
    const m = new THREE.Mesh(geometry, mat);
    m.position.set(...position);
    if (rotation) m.rotation.set(...rotation);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (parent: THREE.Object3D, size: XYZ, position: XYZ, mat: Mat, r = .04, rotation?: XYZ) => mesh(parent, rounded(...size, r), mat, position, rotation);
  const ellipsoid = (parent: THREE.Object3D, size: XYZ, position: XYZ, mat: Mat, rotation?: XYZ) => {
    const m = mesh(parent, sphere, mat, position, rotation);
    m.scale.set(...size);
    return m;
  };
  const group = (parent: THREE.Object3D, position: XYZ = [0, 0, 0], yaw = 0) => {
    const g = new THREE.Group(); g.position.set(...position); g.rotation.y = yaw; parent.add(g); return g;
  };
  const rod = (parent: THREE.Object3D, start: XYZ, end: XYZ, radius: number, mat: Mat) => {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const m = mesh(parent, cylinder(radius, radius, a.distanceTo(b)), mat);
    m.position.copy(a).add(b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return m;
  };

  function makeAgent(): Agent {
    const root = group(scene);
    root.name = "Boxhead agent";
    const parts: Part[] = [];
    const part = (name: string, position: XYZ, offset: XYZ, start: number, end: number) => {
      const g = group(root, position); g.name = name;
      parts.push({ group: g, rest: g.position.clone(), offset: new THREE.Vector3(...offset), start, end });
      return g;
    };
    // A 2.5-head-tall toy, with intentional shoulder/hip pivots and a steady stance.
    const hips = part("Pelvis", [0, .79, 0], [0, .5, -.5], .16, .46);
    box(hips, [.59, .27, .43], [0, 0, 0], palette.body, .12);
    const torso = part("Torso", [0, 1.13, 0], [0, 1, -.65], .23, .54);
    const torsoGeometry = geo(rounded(.73, .65, .48, .18, 4).clone());
    const bodyPosition = torsoGeometry.attributes.position;
    const bodyNormal = torsoGeometry.attributes.normal;
    const normal = new THREE.Vector3();
    for (let i = 0; i < bodyPosition.count; i++) {
      const x = bodyPosition.getX(i), taper = .91 + bodyPosition.getY(i) * .16;
      const nx = bodyNormal.getX(i);
      bodyPosition.setX(i, x * taper);
      // Apply the taper's inverse-transpose Jacobian to the smooth bevel normals.
      // Recomputing normals on RoundedBox's split vertices creates visible bands.
      normal.set(nx / taper, bodyNormal.getY(i) - .16 * x * nx / taper, bodyNormal.getZ(i)).normalize();
      bodyNormal.setXYZ(i, normal.x, normal.y, normal.z);
    }
    mesh(torso, torsoGeometry, palette.body);
    const neck = part("Neck", [0, 1.52, 0], [0, 1.1, 0], .47, .7);
    mesh(neck, cylinder(.16, .17, .17), palette.body);
    const head = part("Head", [0, 2.02, 0], [.2, 1.45, .08], .52, .94);
    const headGeo = geo(rounded(1.16, 1.04, 1.02, .2, 5).clone());
    const headPosition = headGeo.attributes.position;
    const headNormal = headGeo.attributes.normal;
    for (let i = 0; i < headPosition.count; i++) {
      const taper = 1 + headPosition.getY(i) * .11;
      const x = headPosition.getX(i), z = headPosition.getZ(i);
      const nx = headNormal.getX(i), nz = headNormal.getZ(i);
      headPosition.setX(i, x * taper);
      headPosition.setZ(i, z * taper);
      normal.set(nx / taper, headNormal.getY(i) - .11 * (x * nx + z * nz) / taper, nz / taper).normalize();
      headNormal.setXYZ(i, normal.x, normal.y, normal.z);
    }
    mesh(head, headGeo, palette.shell);
    for (const side of [-1, 1]) {
      // Slightly embedded dark ovals. The face travels with the entire head module.
      ellipsoid(head, [.066, .083, .04], [side * .235, -.015, .511], palette.eyes);
    }
    const arms: THREE.Group[] = [], legs: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const arm = part(side < 0 ? "Arm L" : "Arm R", [side * .45, 1.33, 0], [side * .85, .55, .15], .35, .73);
      ellipsoid(arm, [.15, .29, .155], [0, -.18, 0], palette.body);
      ellipsoid(arm, [.155, .17, .16], [0, -.47, .025], palette.body);
      arm.rotation.z = side * .12;
      arms.push(arm);
      const leg = part(side < 0 ? "Leg L" : "Leg R", [side * .19, .68, 0], [side * .55, -.25, .1], 0, .34);
      box(leg, [.25, .52, .28], [0, -.2, 0], palette.body, .115);
      box(leg, [.29, .22, .4], [0, -.55, .075], palette.body, .1);
      legs.push(leg);
    }
    return { root, head, arms, legs, parts };
  }

  function plant(parent: THREE.Object3D, position: XYZ, scale = 1) {
    const p = group(parent, position); p.scale.setScalar(scale);
    mesh(p, cylinder(.19, .14, .32), palette.paper, [0, .16, 0]);
    mesh(p, cylinder(.172, .172, .025), palette.soil, [0, .32, 0]);
    for (let i = 0; i < 5; i++) {
      const angle = i * 2.4;
      const x = Math.sin(angle) * .17, z = Math.cos(angle) * .17;
      rod(p, [0, .3, 0], [x, .61 + (i % 2) * .11, z], .012, palette.green);
      ellipsoid(p, [.09, .21, .045], [x * 1.3, .65 + (i % 2) * .11, z * 1.3], i % 2 ? palette.green : palette.greenLight, [Math.cos(angle) * .55, -angle, Math.sin(angle) * .55]);
    }
  }

  function chair(parent: THREE.Object3D, position: XYZ, yaw = 0) {
    const c = group(parent, position, yaw);
    mesh(c, cylinder(.055, .065, .4), palette.metal, [0, .27, 0]);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      rod(c, [0, .1, 0], [Math.cos(a) * .28, .065, Math.sin(a) * .28], .025, palette.metal);
      ellipsoid(c, [.045, .045, .045], [Math.cos(a) * .28, .045, Math.sin(a) * .28], palette.edge);
    }
    box(c, [.55, .12, .52], [0, .5, 0], palette.textile, .09);
    box(c, [.51, .52, .12], [0, .81, -.23], palette.textile, .085, [-.12, 0, 0]);
    for (const side of [-1, 1]) {
      rod(c, [side * .3, .47, 0], [side * .3, .68, 0], .025, palette.metal);
      box(c, [.08, .055, .3], [side * .3, .7, .015], palette.edge, .025);
    }
  }

  function desk(parent: THREE.Object3D, position: XYZ, variant: number) {
    const d = group(parent, position);
    box(d, [1.72, .12, .88], [0, .85, 0], palette.desk, .075);
    for (const side of [-1, 1]) {
      box(d, [.08, .79, .65], [side * .69, .395, 0], palette.metal, .025);
      box(d, [.26, .045, .73], [side * .69, .04, 0], palette.edge, .025);
    }
    box(d, [.34, .04, .21], [-.16, .935, -.14], palette.metal, .02);
    box(d, [.045, .26, .045], [-.16, 1.06, -.2], palette.metal, .015);
    box(d, [.84, .55, .075], [-.16, 1.35, -.2], palette.edge, .045);
    box(d, [.75, .45, .012], [-.16, 1.36, -.155], palette.screen, .018);
    // Tiny graphic content, deliberately not illegible prose in a 3D texture.
    if (variant === 1) {
      for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++)
        box(d, [.12, .085, .014], [-.4 + col * .16, 1.47 - row * .13, -.144], row === 1 && col === 2 ? palette.gold : palette.glass, .014);
    } else {
      for (let i = 0; i < 4; i++) box(d, [.49 - (i % 3) * .1, .035, .012], [-.2, 1.49 - i * .083, -.143], i === 0 ? palette.cyan : palette.glass, .008);
    }
    box(d, [.57, .035, .19], [-.16, .935, .19], palette.ink, .025);
    for (let row = 0; row < 2; row++) for (let col = 0; col < 6; col++)
      box(d, [.06, .009, .045], [-.37 + col * .084, .958, .15 + row * .07], palette.metal, .006);
    ellipsoid(d, [.065, .025, .09], [.31, .94, .19], palette.paper);
    // A warm task lamp, built from a weighted base and two articulated arms.
    mesh(d, cylinder(.12, .13, .035), palette.gold, [.61, .932, -.14]);
    rod(d, [.61, .94, -.14], [.61, 1.33, -.21], .022, palette.gold);
    rod(d, [.61, 1.33, -.21], [.43, 1.5, -.14], .022, palette.gold);
    mesh(d, cylinder(.075, .14, .14), palette.gold, [.43, 1.48, -.14]);
    mesh(d, cylinder(.127, .127, .01), palette.light, [.43, 1.405, -.14]);
    // Notebook with an inset page and a cup; small enough not to compete with the agent.
    box(d, [.25, .035, .32], [-.64, .934, .17], palette.violet, .012, [0, -.15, 0]);
    box(d, [.21, .008, .28], [-.64, .956, .17], palette.paper, .008, [0, -.15, 0]);
    mesh(d, cylinder(.065, .06, .14), palette.paper, [.63, .99, .22]);
    mesh(d, cylinder(.051, .051, .005), palette.soil, [.63, 1.063, .22]);
    chair(parent, [position[0] + .12, 0, position[2] + .83], -.15);
  }

  // Batch every static island by material. The actor remains separately articulated.
  function batch(source: THREE.Group) {
    source.updateMatrixWorld(true);
    const inverse = source.matrixWorld.clone().invert();
    const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    source.traverse(object => {
      if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
      const g = object.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
      // Mixed primitive types all have position, normal and uv, and become non-indexed.
      const flat = g.index ? g.toNonIndexed() : g;
      if (flat !== g) g.dispose();
      const list = buckets.get(object.material) ?? []; list.push(flat); buckets.set(object.material, list);
    });
    source.clear();
    for (const [mat, list] of buckets) {
      const merged = mergeGeometries(list, false);
      list.forEach(g => g.dispose());
      if (!merged) continue;
      const m = new THREE.Mesh(geo(merged), mat); m.castShadow = true; m.receiveShadow = true; source.add(m);
    }
  }

  const rooms: THREE.Group[] = [];
  const courtyardDetails: THREE.Group[] = [];
  const factoryDetails: THREE.Group[] = [];
  const roomOrigins = [new THREE.Vector3(-.35, 0, .3), new THREE.Vector3(.35, 4.25, -.05), new THREE.Vector3(-.2, 8.5, -.25)];
  for (let level = 0; level < 3; level++) {
    const room = group(scene); room.name = ["Understand island", "Arrange island", "Deliver island"][level];
    const core = group(room);
    box(core, [4.9, .28, 3.9], [0, -.14, 0], palette.edge, .14);
    box(core, [4.78, .065, 3.78], [0, .025, 0], palette.floor, .08);
    // Recessed front light line and fine floor joints reinforce miniature scale.
    box(core, [3.7, .025, .018], [0, -.13, 1.954], level === 1 ? palette.cyan : palette.gold, .008);
    for (let i = 0; i < 6; i++) box(core, [.012, .008, 3.55], [-2 + i * .8, .062, 0], palette.edge, .002);
    box(core, [4.78, 1.65, .13], [0, .87, -1.84], palette.wall, .04);
    box(core, [.13, 1.65, 2.8], [-2.32, .87, -.4], palette.wall, .04);
    box(core, [4.8, .045, .15], [0, 1.715, -1.84], palette.gold, .012);
    box(core, [.15, .045, 2.8], [-2.32, 1.715, -.4], palette.gold, .012);
    // Interior skirting and a warm under-shelf rail.
    box(core, [4.6, .045, .035], [0, .12, -1.75], palette.metal, .008);
    box(core, [.035, .045, 2.7], [-2.23, .12, -.4], palette.metal, .008);
    box(core, [1.75, .06, .26], [-.88, 1.37, -1.57], palette.desk, .02);
    box(core, [1.55, .018, .035], [-.88, 1.329, -1.46], palette.light, .006);
    for (let i = 0; i < 6; i++) {
      const height = .16 + (i % 3) * .04;
      box(core, [.075, height, .13], [-1.54 + i * .095, 1.4 + height / 2, -1.57], i % 2 ? palette.paper : palette.violet, .008);
    }
    plant(core, [-.36, 1.4, -1.57], .4);
    desk(core, [-.65, 0, -.88], level);
    plant(core, [1.93, .06, -1.35], 1.25);
    // A framed screen on the wall reads as inbox, calendar, then receipt.
    box(core, [.92, .81, .06], [1.02, 1.03, -1.743], palette.gold, .035);
    box(core, [.84, .73, .02], [1.02, 1.03, -1.704], palette.screen, .025);
    if (level === 1) {
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++)
        box(core, [.16, .13, .015], [.77 + col * .25, 1.25 - row * .21, -1.687], col === 1 && row === 1 ? palette.gold : palette.glass, .015);
    } else if (level === 0) {
      box(core, [.58, .35, .02], [1.02, 1.02, -1.681], palette.paper, .03);
      rod(core, [.74, 1.17, -1.665], [1.02, .99, -1.665], .013, palette.gold);
      rod(core, [1.02, .99, -1.665], [1.3, 1.17, -1.665], .013, palette.gold);
    } else {
      rod(core, [.8, 1, -1.68], [.95, .86, -1.68], .026, palette.cyan);
      rod(core, [.95, .86, -1.68], [1.26, 1.2, -1.68], .026, palette.cyan);
    }
    // Low storage, layered paper trays, reachable drawer pulls.
    box(core, [.67, .62, .65], [1.88, .37, .38], palette.desk, .045);
    for (let i = 0; i < 3; i++) {
      box(core, [.58, .16, .025], [1.88, .19 + i * .19, .718], palette.edge, .015);
      box(core, [.17, .023, .025], [1.88, .22 + i * .19, .739], palette.gold, .006);
    }
    box(core, [.45, .025, .37], [1.88, .7, .4], palette.paper, .01, [0, .1, 0]);
    box(core, [.42, .025, .34], [1.88, .73, .39], palette.paper, .01, [0, -.08, 0]);
    // Front rug leaves a clear lane for the agent, separate from furniture.
    box(core, [2.85, .016, 1.25], [-.15, .071, 1.02], palette.textile, .06);
    for (let i = 0; i < 12; i++) box(core, [.012, .004, 1.12], [-1.44 + i * .23, .082, 1.02], palette.floor, .002);
    batch(core);
    const courtyard = group(room);
    for (let i = 0; i < 9; i++) box(courtyard, [.045, 1.4, .055], [-2.23, .83, -.95 + i * .19], palette.wood, .008);
    box(courtyard, [.055, .045, 1.7], [-2.22, .5, -.19], palette.wood, .008);
    box(courtyard, [.055, .045, 1.7], [-2.22, 1.13, -.19], palette.wood, .008);
    batch(courtyard); courtyardDetails.push(courtyard);
    const factory = group(room);
    for (let i = 0; i < 8; i++) box(factory, [.1, .012, .22], [-1.7 + i * .22, .07, 1.69], i % 2 ? palette.gold : palette.edge, .005, [0, -.35, 0]);
    rod(factory, [-1.9, 1.5, -1.7], [1.94, 1.5, -1.7], .045, palette.metal);
    for (let i = 0; i < 3; i++) box(factory, [.12, .18, .12], [-1.8 + i * 1.8, 1.5, -1.7], palette.gold, .025);
    batch(factory); factoryDetails.push(factory);
    room.position.copy(roomOrigins[level]); rooms.push(room);
  }

  const hero = makeAgent(), worker = makeAgent();
  hero.root.name = "Assembly hero"; worker.root.name = "Story actor";
  const token = group(scene);
  const tokenGeo = geo(new THREE.OctahedronGeometry(.11, 0));
  mesh(token, tokenGeo, palette.gold);
  const transfer = group(scene);
  const pathMaterial = new THREE.MeshStandardMaterial({ color: "#75c9c9", emissive: "#75c9c9", emissiveIntensity: .45, transparent: true, opacity: .42, roughness: .45 });
  materials.add(pathMaterial);
  for (let i = 0; i < 2; i++) {
    const start = roomOrigins[i].clone().add(new THREE.Vector3(2.58, .12, 1.0));
    const end = roomOrigins[i + 1].clone().add(new THREE.Vector3(2.58, .12, 1.0));
    const path = new THREE.CubicBezierCurve3(start, start.clone().add(new THREE.Vector3(.65, 1.2, 0)), end.clone().add(new THREE.Vector3(.65, -1.2, 0)), end);
    mesh(transfer, geo(new THREE.TubeGeometry(path, 28, .013, 5, false)), pathMaterial);
  }

  // Soft contact without a texture fetch; real lights supply furniture shadows.
  const shadowMaterial = new THREE.ShadowMaterial({ color: "#160f21", opacity: .18 }); materials.add(shadowMaterial);
  const heroGround = new THREE.Mesh(geo(new THREE.PlaneGeometry(20, 20)), shadowMaterial);
  heroGround.rotation.x = -Math.PI / 2; heroGround.position.y = -.03; heroGround.receiveShadow = true; scene.add(heroGround);

  let lastTheme: Theme | undefined;
  let lastColor = "";
  function update(props: IsoAgencySceneProps, time: number) {
    const progress = clamp(props.progress);
    const quiet = props.paused || props.reducedMotion;
    const idle = quiet ? 0 : Math.sin(time * .85) * .014;
    if (props.theme !== lastTheme) {
      const theme = COLORS[props.theme] ?? COLORS.midnight;
      for (const key of ["floor", "wall", "edge", "desk", "textile", "metal", "wood"] as const) palette[key].color.set(theme[key]);
      courtyardDetails.forEach(g => { g.visible = props.theme === "courtyard"; });
      factoryDetails.forEach(g => { g.visible = props.theme === "factory"; });
      lastTheme = props.theme;
    }
    if (props.color !== lastColor) {
      const color = /^#[\da-f]{6}$/i.test(props.color) ? props.color : "#e9d5af";
      palette.shell.color.set(color);
      palette.body.color.set(color).lerp(new THREE.Color("#f4e6cf"), .24);
      lastColor = props.color;
    }
    hero.root.visible = props.mode === "hero";
    worker.root.visible = props.mode !== "hero";
    heroGround.visible = props.mode === "hero";
    token.visible = props.mode !== "hero";
    transfer.visible = props.mode === "story";
    rooms.forEach((room, index) => {
      room.visible = props.mode === "story" || (props.mode === "office" && index === 1);
      room.position.copy(props.mode === "office" ? new THREE.Vector3() : roomOrigins[index]);
    });
    const shape: XYZ = props.headShape === "wide" ? [1.18, .93, 1] : props.headShape === "tall" ? [.93, 1.15, .95] : [1, 1, 1];
    for (const actor of [hero, worker]) {
      actor.head.scale.set(...shape);
      actor.head.rotation.set(0, 0, 0);
      actor.parts.forEach(p => { p.group.position.copy(p.rest); p.group.rotation.set(0, 0, 0); });
      actor.arms[0].rotation.z = -.12; actor.arms[1].rotation.z = .12;
    }
    if (props.mode === "hero") {
      const p = props.reducedMotion ? 1 : progress;
      for (const part of hero.parts) {
        const assembly = smooth(part.start, part.end, p);
        part.group.position.copy(part.rest).addScaledVector(part.offset, 1 - assembly);
        if (part.group === hero.head) {
          part.group.rotation.y = (1 - assembly) * -.26;
          part.group.rotation.z = (1 - assembly) * -.13;
        } else if (hero.arms.includes(part.group)) {
          const side = part.rest.x < 0 ? -1 : 1;
          part.group.rotation.z = side * (.12 + (1 - assembly) * .6);
        }
      }
      hero.root.position.set(0, idle * smooth(.85, 1, p), 0);
      hero.root.rotation.y = -.12;
      hero.root.scale.setScalar(1);
      // A deterministic open-handed greeting at the end; scrolling back reverses it.
      hero.arms[1].rotation.z += smooth(.9, 1, p) * .38;
      hero.head.rotation.y += quiet ? 0 : Math.sin(time * .45) * .025 * smooth(.9, 1, p);
      return;
    }
    worker.root.scale.setScalar(.61);
    let base = new THREE.Vector3();
    let local = progress;
    let walking = 0;
    let transferProgress = 0;
    if (props.mode === "story") {
      const phase = Math.min(2, Math.floor(progress * 3));
      local = progress === 1 ? 1 : progress * 3 - phase;
      base.copy(roomOrigins[phase]);
      // The last 22% of a floor is an illustrative vertical transfer, not a stair claim.
      if (!props.reducedMotion && phase < 2 && local > .78) {
        transferProgress = smooth(.78, 1, local);
        base.lerp(roomOrigins[phase + 1], transferProgress);
      }
      walking = props.reducedMotion ? 0 : smooth(.06, .2, local) * (1 - smooth(.52, .68, local));
    }
    const x = props.mode === "office" || props.reducedMotion ? .38 : -.8 + 1.5 * smooth(.06, .65, local) - 1.5 * transferProgress;
    worker.root.position.copy(base).add(new THREE.Vector3(x, .09 + idle, 1.05));
    worker.root.rotation.y = props.mode === "office" ? -.18 : .1 + walking * .42;
    // Gait derives from progress, so seeking is stable even when the animation is paused.
    const gait = props.reducedMotion ? 0 : Math.sin(local * Math.PI * 8) * .34 * walking;
    worker.legs[0].rotation.x = gait; worker.legs[1].rotation.x = -gait;
    worker.arms[0].rotation.x = -gait * .75; worker.arms[1].rotation.x = gait * .75;
    const present = props.mode === "office" || props.reducedMotion ? .32 : smooth(.55, .72, local) * (1 - smooth(.8, .95, local));
    worker.arms[1].rotation.z = .12 + present * .65;
    worker.arms[1].rotation.x -= present * .45;
    const cheer = props.mode === "story" && !props.reducedMotion ? smooth(.92, .98, progress) : 0;
    worker.arms[0].rotation.z -= cheer * .9; worker.arms[1].rotation.z += cheer * .9;
    worker.head.rotation.y = -.08 + (quiet ? 0 : Math.sin(time * .6) * .025);
    token.position.copy(worker.root.position).add(new THREE.Vector3(.54, 1.2 + (quiet ? 0 : Math.sin(time * 1.2) * .035), .12));
    token.rotation.set(0, props.reducedMotion ? .6 : progress * Math.PI * 2, Math.PI / 6);
  }
  return {
    update,
    dispose: () => { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); scene.clear(); },
  };
}

/**
 * Presentation only. Progress seeks authored transforms; it cannot trigger work.
 * Give the host a definite height. A paused scene still responds to explicit props.
 */
export default function IsoAgencyScene(props: IsoAgencySceneProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const refresh = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [generation, setGeneration] = useState(0);
  latest.current = props;
  const posterTheme = COLORS[props.theme] ?? COLORS.midnight;
  const posterHead = props.headShape === "wide" ? "1.18 .93" : props.headShape === "tall" ? ".93 1.15" : "1 1";

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer | undefined;
    let world: ReturnType<typeof buildWorld> | undefined;
    let environment: THREE.WebGLRenderTarget | undefined;
    let observer: IntersectionObserver | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let raf = 0, disposed = false, lost = false, visible = true, dirty = true, ready = false;
    let width = 0, height = 0, elapsed = 0, previous = 0, lastDraw = 0;
    let browserReducedMotion = false;
    let media: MediaQueryList | undefined;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-3, 3, 3, -3, .1, 100);
    const key = new THREE.DirectionalLight("#ffebcf", 3.2);
    key.position.set(-3, 13, 8); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = .035; key.shadow.bias = -.0002;
    key.shadow.camera.near = .5; key.shadow.camera.far = 40;
    key.shadow.camera.left = -9; key.shadow.camera.right = 9; key.shadow.camera.top = 15; key.shadow.camera.bottom = -7;
    key.shadow.radius = 3;
    const fill = new THREE.DirectionalLight("#bca8ff", 1.1); fill.position.set(6, 5, 1);
    const rim = new THREE.DirectionalLight("#a6e8ec", 1.2); rim.position.set(-4, 7, -6);
    scene.add(new THREE.HemisphereLight("#eee5ff", "#675778", 1.2), key, fill, rim, key.target);

    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; previous = 0; }
    function eligible() { return !disposed && !lost && visible && document.visibilityState !== "hidden" && width > 0 && height > 0; }
    function request() {
      dirty = true;
      if (eligible() && !raf) raf = requestAnimationFrame(draw);
    }
    function frameCamera(mode: IsoAgencySceneProps["mode"]) {
      const aspect = width / height;
      let viewHeight: number;
      const target = new THREE.Vector3();
      if (mode === "hero") {
        const assembled = latest.current.reducedMotion || browserReducedMotion ? 1 : smooth(.4, 1, clamp(latest.current.progress));
        viewHeight = Math.max(4.8 - 1.25 * assembled, (3.5 - .5 * assembled) / aspect);
        target.set(0, 1.93 - .52 * assembled, 0);
        camera.position.copy(target).add(new THREE.Vector3(5.3, 2.4, 10));
        key.target.position.set(0, 1.4, 0);
      } else if (mode === "story") {
        viewHeight = Math.max(13.5, 7.9 / aspect); target.set(.1, 4.55, 0);
        camera.position.copy(target).add(new THREE.Vector3(11, 8.5, 14));
        key.target.position.set(0, 4.5, 0);
      } else {
        viewHeight = Math.max(5.8, 7.2 / aspect); target.set(0, .7, 0);
        camera.position.copy(target).add(new THREE.Vector3(9, 7.4, 11));
        key.target.position.set(0, .5, 0);
      }
      camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2;
      camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2;
      camera.lookAt(target); camera.updateProjectionMatrix();
    }
    function draw(now: number) {
      raf = 0;
      if (!eligible() || !renderer || !world) return;
      const current = latest.current;
      const reduced = current.reducedMotion || browserReducedMotion;
      const animated = !current.paused && !reduced;
      if (previous && animated) elapsed += Math.min((now - previous) / 1000, .08);
      previous = now;
      if (dirty || now - lastDraw >= 1000 / 30) {
        try {
          frameCamera(current.mode);
          world.update({ ...current, reducedMotion: reduced }, elapsed);
          renderer.render(scene, camera);
          dirty = false; lastDraw = now;
          if (!ready) { ready = true; setStatus("ready"); latest.current.onReady?.(); }
        } catch {
          lost = true; stop(); setStatus("fallback"); return;
        }
      }
      if (animated) raf = requestAnimationFrame(draw);
    }
    function resize() {
      if (!renderer || disposed) return;
      const rect = element!.getBoundingClientRect();
      width = Math.round(rect.width); height = Math.round(rect.height);
      if (!width || !height) { stop(); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 600 ? 1.5 : 1.75));
      renderer.setSize(width, height, false); request();
    }
    function visibility() { if (!eligible()) stop(); else request(); }
    function motion() { browserReducedMotion = media?.matches ?? false; stop(); request(); }
    function contextLost(event: Event) { event.preventDefault(); lost = true; stop(); setStatus("fallback"); }
    function contextRestored() { if (!disposed) setGeneration(value => value + 1); }

    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = .95;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.domElement.className = styles.canvas;
      renderer.domElement.setAttribute("aria-hidden", "true");
      element.appendChild(renderer.domElement);
      renderer.domElement.addEventListener("webglcontextlost", contextLost);
      renderer.domElement.addEventListener("webglcontextrestored", contextRestored);
      const room = new RoomEnvironment();
      const pmrem = new THREE.PMREMGenerator(renderer);
      environment = pmrem.fromScene(room, .04);
      scene.environment = environment.texture; scene.environmentIntensity = .55;
      room.dispose(); pmrem.dispose();
      world = buildWorld(scene);
      media = window.matchMedia("(prefers-reduced-motion: reduce)");
      browserReducedMotion = media.matches;
      media.addEventListener("change", motion);
      observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting; visibility();
      }, { threshold: 0 });
      observer.observe(element);
      resizeObserver = new ResizeObserver(resize); resizeObserver.observe(element);
      document.addEventListener("visibilitychange", visibility);
      window.addEventListener("pageshow", visibility);
      refresh.current = request;
      setStatus("loading"); resize();
    } catch {
      lost = true; setStatus("fallback");
    }
    return () => {
      disposed = true; stop(); refresh.current = null;
      observer?.disconnect(); resizeObserver?.disconnect();
      media?.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pageshow", visibility);
      if (renderer) {
        renderer.domElement.removeEventListener("webglcontextlost", contextLost);
        renderer.domElement.removeEventListener("webglcontextrestored", contextRestored);
        renderer.domElement.remove();
      }
      world?.dispose(); environment?.dispose(); key.shadow.map?.dispose();
      renderer?.dispose(); renderer?.forceContextLoss();
    };
  }, [generation]);

  useEffect(() => { refresh.current?.(); }, [props.mode, props.progress, props.theme, props.color, props.headShape, props.paused, props.reducedMotion]);

  return <div ref={host} className={styles.scene} data-mode={props.mode} data-theme={props.theme} data-scene-status={status}
    role="img" aria-label={props.mode === "hero" ? "A modular boxhead agent assembling. Illustrative 3D preview." : props.mode === "story" ? "An agent moving through three isometric office islands. Illustrative workflow preview." : "A boxhead agent in a customisable miniature office. Illustrative preview."}>
    {status !== "ready" && <div className={styles.fallback} aria-hidden="true">
      <svg viewBox="0 0 520 480" className={styles.poster}>
        {props.mode !== "hero" && <g stroke={posterTheme.metal} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M62 313 255 209 461 309 265 422Z" fill={posterTheme.floor} />
          <path d="M62 313V327L265 438V422Z" fill={posterTheme.edge} />
          <path d="M265 422 461 309V324L265 438Z" fill={posterTheme.edge} />
          <path d="M62 313V180L255 85V209Z" fill={posterTheme.wall} />
          <path d="M255 85 461 186V309L255 209Z" fill={posterTheme.wall} />
          {props.theme === "courtyard" && <g stroke={posterTheme.wood} strokeWidth="5">
            {[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${86 + i * 29} ${288 - i * 14}v-100`} />)}
            <path d="M84 246 209 184" />
          </g>}
          {props.theme === "factory" && <path d="M89 328 245 411" stroke="#dcb77a" strokeWidth="7" strokeDasharray="13 9" />}
          <path d="M126 286 221 238 312 282 216 334Z" fill={posterTheme.desk} />
          <path d="M139 291V340M298 290V336" stroke={posterTheme.metal} strokeWidth="8" />
          <path d="M204 250V202L268 232V279Z" fill="#131e2a" stroke="#81d4d2" />
          <path d="M207 219 251 240M207 231 241 246" stroke="#81d4d2" />
        </g>}
        <g transform={props.mode === "hero" ? "translate(130 65) scale(1.2)" : "translate(258 225) scale(.62)"}>
          <ellipse cx="105" cy="277" rx="77" ry="13" fill="#000" opacity=".13" />
          <g fill={/^#[\da-f]{6}$/i.test(props.color) ? props.color : "#e9d5af"} stroke="#b6a38e" strokeWidth="2">
            <rect x="63" y="214" width="31" height="58" rx="13" />
            <rect x="113" y="214" width="31" height="58" rx="13" />
            <rect x="57" y="141" width="95" height="87" rx="30" />
            <rect x="31" y="151" width="30" height="74" rx="15" transform="rotate(10 46 161)" />
            <rect x="151" y="151" width="30" height="74" rx="15" transform="rotate(-18 166 161)" />
            <g transform={`translate(105 78) scale(${posterHead}) translate(-105 -78)`}>
              <path d="M31 33Q30 12 52 10L151 5Q174 5 176 29L180 119Q181 141 159 145L57 150Q35 151 34 129Z" />
              <ellipse cx="77" cy="81" rx="7" ry="10" fill="#25212e" stroke="none" />
              <ellipse cx="135" cy="78" rx="7" ry="10" fill="#25212e" stroke="none" />
            </g>
          </g>
        </g>
      </svg>
      {status === "fallback" && <span className={styles.fallbackNote}>Static preview</span>}
    </div>}
  </div>;
}
