"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import type { Appearance } from "../lib/bucky-look";
import { createRig, loadRig, presetIndex, releaseModel, rigNames } from "./BoxheadRig";
import { Hair, EyePair } from "./BuckyPreview";
import styles from "./IsoAgencyScene.module.css";

export type IsoAgencySceneProps = {
  mode: "hero" | "story" | "office";
  progress: number;
  theme: "midnight" | "daylight" | "courtyard" | "factory";
  look: Appearance;
  color: string;
  headShape: "classic" | "wide" | "tall";
  paused: boolean;
  reducedMotion: boolean;
  onReady?: () => void;
};

type Theme = IsoAgencySceneProps["theme"];
type Mat = THREE.MeshStandardMaterial;
type XYZ = [number, number, number];
const clamp = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const COLORS = {
  midnight: { floor: "#363144", wall: "#252330", edge: "#15151e", desk: "#a49384", textile: "#66577d", metal: "#373642", wood: "#9c7958" },
  daylight: { floor: "#d6ac7f", wall: "#f5d5b3", edge: "#342633", desk: "#bc8356", textile: "#728168", metal: "#544046", wood: "#925c3c" },
  courtyard: { floor: "#b3a382", wall: "#e1d3b9", edge: "#574f43", desk: "#9e7951", textile: "#727c66", metal: "#57584a", wood: "#8d6948" },
  factory: { floor: "#7b8181", wall: "#484e55", edge: "#292c35", desk: "#a8a4a0", textile: "#71637e", metal: "#353e49", wood: "#c9a86a" },
} as const;

// Use the same skinned surface and expression controls as the creator. The
// room adds joint poses in Blender's rest space, never an execution signal.
function officeRig(model: GLTF, index: number) {
  const surface = new THREE.MeshStandardMaterial();
  const hair = new THREE.MeshStandardMaterial({roughness:.67});
  const actor = (() => {
    try { return createRig(model,index,surface,hair); }
    catch (error) { surface.dispose(); hair.dispose(); throw error; }
  })();
  const skin = actor.root.getObjectByProperty("isSkinnedMesh",true) as THREE.SkinnedMesh;
  skin.castShadow=true;
  skin.receiveShadow=true;
  const joint = (name:string) => skin.skeleton.bones.find(b=>b.name===name || b.name===name.replace(".",""));
  const legs = ["L","R"].map(suffix=>{
    const thigh=joint("Thigh."+suffix), knee=joint("Knee."+suffix), boot=joint("Boot."+suffix);
    const arm=joint("Arm."+suffix);
    return {thigh,knee,boot,arm,hipRest:thigh?.quaternion.clone(),kneeRest:knee?.quaternion.clone(),bootRest:boot?.quaternion.clone()};
  });
  const head=joint("Head");
  const turn=new THREE.Quaternion(), xAxis=new THREE.Vector3(1,0,0);
  function pose(look:Appearance, clip:"Unfold"|"Sit"|"Walk"|"Reach"|"Read"|"Write"|"Toss"|"Wave",
    phase:number, clock:number, steady:boolean) {
    const seated=clip==="Sit", stride=clip==="Walk"?Math.sin(phase*2*Math.PI):0;
    const reach=clip==="Reach"?smooth(0,.52,phase):0;
    const writing=clip==="Write", reading=clip==="Read";
    const toss=clip==="Toss"?Math.sin(Math.PI*phase):0;
    const carry=reading?.78:writing?.88:0;
    actor.pose({appearance:look,open:clip==="Unfold"?phase:1,
      clock:steady?0:clock,gazeX:seated?.85:0,gazeY:writing?1:reading?.7:seated?-.5:0,
      greeting:clip==="Wave"?1:0,ready:0,steady});
    if (seated && !steady && head) {
      head.rotation.z+=.038*Math.cos(clock*1.75);
      head.rotation.x+=.032*Math.sin(clock*1.75);
    }
    legs.forEach(({thigh,knee,boot,arm,hipRest,kneeRest,bootRest},i)=>{
      const sign=i===0?1:-1;
      const swing=sign*stride;
      // Bring the thighs forward over the seat while the boots drop below
      // the cushion. Restore every driven joint before applying a new pose.
      const hip=seated?-1.52:swing*.49;
      const bend=seated?.65:Math.max(0,-swing)*.43;
      if(thigh && hipRest) thigh.quaternion.copy(hipRest).multiply(turn.setFromAxisAngle(xAxis,hip));
      if(knee && kneeRest) knee.quaternion.copy(kneeRest).multiply(turn.setFromAxisAngle(xAxis,bend));
      if(boot && bootRest) boot.quaternion.copy(bootRest).multiply(turn.setFromAxisAngle(xAxis,-.72*(hip+bend)));
      if(arm) {
        const forward=seated?.43:carry+sign*stride*.32+(i===0?reach*1.15+toss*1.33+(writing?.11*Math.sin(phase*2*Math.PI):0):0);
        arm.quaternion.premultiply(turn.setFromAxisAngle(xAxis,-forward));
      }
    });
  }
  // The five skins have slightly different hems below the thigh pivots.
  const name=rigNames[index];
  const seatHeight={bucky:.65, pip:.655, kit:.665, nova:.632, sunny:.632}[name];
  return {root:actor.root,pose,name,seatHeight,dispose(){ actor.dispose(); surface.dispose(); hair.dispose(); }};
}

function buildWorld(scene: THREE.Scene, refresh: () => void) {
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

  // Batch the static furniture by material. The actor remains separately articulated.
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

  const room=group(scene);
  const {wood,desk:oak,ink,gold,metal,wall,textile,green,greenLight,cyan,screen,paper,light,edge,violet}=palette;
  const terracotta=material("#c66a4f"), peach=material("#ffbc8c"), rose=material("#bf8281"), sky=material("#bce8ed",.73,0,.35);
  const spines=[terracotta,green,paper,peach,ink,greenLight,violet,rose];
  const wallArt=group(room,[1.67,1.965,-2.53]);
  box(wallArt,[1.45,1.02,.1],[0,0,0],wood);
  box(wallArt,[1.35,.93,.047],[0,0,.061],paper);
  box(wallArt,[1.15,.738,.023],[0,0,.089],sky);
  ellipsoid(wallArt,[.164,.164,.025],[.23,.105,.11],peach);
  for (const s of [-1,1]) ellipsoid(wallArt,[.34,.186,.02],[s*.21,-.15,.134+s*.01],s===1?green:greenLight,[0,0,.19*s]);
  box(room,[6.58,.29,5.59],[0,-.19,0],wood,.108);
  for(let i=0;i<16;i++) box(room,[6.47,.084,.332],[0,-.045,-2.545+i*.34],palette.floor,.018);
  box(room,[.18,3.03,5.48],[-3.15,1.49,0],wall,.06);
  box(room,[6.43,3.03,.18],[0,1.49,-2.64],wall,.06);
  for(const y of [.093,3.003]){
    box(room,[6.45,.128,.23],[0,y,-2.64],wood);
    box(room,[.225,.128,5.5],[-3.152,y,0],wood);
  }
  const pane=group(room,[-3.038,1.825,-1.424],Math.PI/2);
  box(pane,[1.59,1.846,.064],[0,0,0],sky);
  for(let j=-1;j<=1;j++){
    box(pane,[.067,1.87,.108],[j*.798,0,.05],wood);
    box(pane,[1.642,.077,.108],[0,j*.91,.05],wood);
  }
  box(pane,[1.83,.088,.32],[0,-.947,.068],oak);
  for(let j=0;j<4;j++) box(pane,[1.77,.105,.124],[0,.95-j*.09,.117],oak,.025);
  plant(pane,[-.52,-.89,.101],.58);
  const screens=group(room,[-2.49,0,.821],Math.PI/2);
  desk(screens,[0,0,0],0);
  box(screens,[2.93,.113,.884],[.02,.849,0],oak,.05);
  for(const s of [-1,1]){
    box(screens,[.41,.807,.741],[s*1.133,.414,-.03],wood,.04);
    for(let i=0;i<3;i++){
      box(screens,[.369,.222,.063],[s*1.133,.17+i*.244,.347],oak,.02);
      box(screens,[.116,.033,.043],[s*1.133,.2+i*.244,.39],gold);
    }
    const lcd=group(screens,[s*1.084,1.356,-.061],-.38*s);
    box(lcd,[.062,.44,.08],[0,-.22,0],metal);
    box(lcd,[.496,.757,.08],[0,0,0],edge);
    box(lcd,[.437,.689,.034],[0,0,.04],screen);
    for(let i=0;i<6;i++) box(lcd,[.277-Math.sin(i)*.07,.035,.017],[0,.225-i*.09,.065],i%2?cyan:violet);
  }
  box(screens,[2.72,.073,.446],[0,2.207,-.312],wood);
  plant(screens,[.986,2.25,-.24],.812);
  for(let i=0;i<6;i++) box(screens,[.113,.39+(i%3)*.05,.245],[-1.11+i*.135,2.444+(i%3)*.025,-.28],spines[i]);
  ellipsoid(screens,[.213,.22,.213],[.348,2.448,-.241],light);
  // The shelf and the carried volume share one missing slot.
  const books=group(room,[-.92,0,-2.26]);
  for(let y=0;y<=5;y++)box(books,[2.546,.081,.526],[0,.091+y*.511,0],wood);
  for(let j=-1;j<=1;j++)box(books,[.086,2.64,.533],[j*1.23,1.329,0],wood);
  for(let r=0;r<5;r++) for(let c=0;c<2;c++) for(let j=0;j<7;j++){
    if(r===1&&c===1&&j===1) continue;
    const x=-1.081+c*1.23+j*.152;
    const h=.273+((r*17+j*7+c*3)%13)*.011;
    const y=.132+r*.511;
    box(books,[.14,h,.351],[x,y+h*.5,.031],spines[(r+j+c*5)%8],.009);
    box(books,[.117,.02,.013],[x,y+.084,.212],j%3?gold:paper,.004);
  }
  plant(books,[-.8,2.699,0],.687);
  const sofa=group(room,[1.769,0,-1.732]);
  for(const s of [-1,1]){
    for(const z of [-.42,.42])mesh(sofa,cylinder(.065,.047,.216),wood,[s*.97,.107,z]);
    box(sofa,[1.013,.27,.96],[s*.496,.423,.056],textile,.118);
    box(sofa,[.223,.626,1.09],[s*1.061,.451,0],textile,.097);
    box(sofa,[.44,.411,.22],[s*.76,.725,.035],s===1?peach:paper,.098,[-.32,0,.224*s]);
  }
  box(sofa,[2.27,.263,1.044],[0,.242,0],textile,.098);
  box(sofa,[2.23,1.042,.342],[0,.717,-.416],textile,.136,[-.112,0,0]);
  const rug=group(room,[-.284,.017,.39]);
  for(let i=0;i<4;i++) mesh(rug,cylinder(1.353-i*.071,1.353-i*.071,.015,56),i%2?greenLight:green,[0,i*.004,0]);
  const table=group(room,[1.404,0,1.526],.20);
  box(table,[2.46,.037,1.605],[0,.03,0],rose,.016);
  for(let i=0;i<20;i++) for (const s of [-1,1])box(table,[.056,.026,.146],[-1.14+i*.119,.024,s*.837],paper,.01);
  box(table,[2.242,.147,.966],[0,.571,0],oak,.051);
  for(const s of [-1,1]) for (const z of [-.32,.32]) box(table,[.137,.563,.136],[s*.901,.287,z],wood,.029,[0,0,s*.181]);
  const stationery=group(table,[.19,.655,-.133],-.213);
  box(stationery,[.593,.018,.419],[0,0,0],paper,.008);
  for(let j=0;j<4;j++)box(stationery,[.281+.05*(j%3),.01,.014],[-.067,.013,-.125+.069*j],metal,.004);
  for(let j=0;j<3;j++)box(table,[.422,.074,.329],[-.816,.685+j*.075,.026],spines[j],.018,[0,j*.165,0]);
  rod(table,[.991,.65,.148],[.991,1.411,.148],.034,gold);
  rod(table,[.991,1.411,.148],[.912,1.586,-.016],.036,gold);
  mesh(table,cylinder(.071,.187,.207),ink,[.912,1.487,-.016]);
  ellipsoid(table,[.149,.057,.149],[.912,1.389,-.016],light);
  plant(table,[.712,.65,.264],.578);
  plant(room,[-2.49,0,2.276],1.265);
  batch(room);
  const slats=group(scene), workshop=group(scene);
  for(let i=0;i<9;i++)box(slats,[.056,1.829,.076],[-3.001,1.831,-2.167+i*.182],wood);
  for(let i=0;i<8;i++)box(workshop,[.113,.137,.032],[.78+i*.208,-.183,2.794],gold,.007,[0,0,-.45]);
  batch(slats);batch(workshop);
  const glow = new THREE.PointLight("#ffb76a",2.8,2.95);
  glow.position.set(2.01,1.383,1.496);scene.add(glow);
  const sun = new THREE.PointLight("#ffce84",5,4.1);
  sun.position.set(-2.33,2.36,-1.55);scene.add(sun);
  let actor:ReturnType<typeof officeRig> | undefined;
  let requested=-1, disposed=false, unavailable=false, revision=0;
  function requestActor(index:number) {
    if (index===requested) return;
    requested=index;
    const ticket=++revision;
    unavailable=false;
    actor?.dispose(); actor=undefined;
    loadRig(index).then(model=>{
      if(disposed || ticket!==revision) { releaseModel(model); return; }
      try {
        actor=officeRig(model,index);
        scene.add(actor.root);
      } catch {
        releaseModel(model);
        unavailable=true;
      }
      refresh();
    },()=>{
      if(disposed || ticket!==revision) return;
      unavailable=true; refresh();
    });
  }
  const book=group(scene);
  box(book,[.134,.353,.35],[0,0,0],terracotta,.018);
  box(book,[.109,.297,.354],[0,0,0],paper,.01);
  const pencil=group(scene);
  rod(pencil,[0,0,0],[.142,.285,.024],.023,terracotta);
  const plane=group(scene);
  const trail=Array.from({length:10},()=>ellipsoid(scene,[.033,.033,.033],[0,0,0],light));
  const flight=(p:number,foldingAmount:number)=>new THREE.Vector3(1.655+p*2.506,.703+.562*foldingAmount+p*1.818+.453*Math.sin(p*Math.PI),1.251-.473*p);

  const wings=[-1,1].map(s=>{
    const wing=group(plane);
    const sheet=geo(new THREE.BufferGeometry());
    sheet.setAttribute("position",new THREE.Float32BufferAttribute([.535,0,0,-.218,0,0,-.337,0,s*.324],3));
    sheet.setIndex([0,1,2]);sheet.computeVertexNormals();
    const folded=material(s===1?"#ffffff":"#cda9fa",.56,0,.19);folded.side=THREE.DoubleSide;
    mesh(wing,sheet,folded);
    return wing;
  });
  const mix=THREE.MathUtils.lerp;
  let lastTheme:Theme|undefined;
  function update(props:IsoAgencySceneProps,time:number) {
    if (lastTheme!==props.theme){
      const tint=COLORS[props.theme];
      for(const key of ["floor","wall","edge","desk","textile","metal","wood"] as const) palette[key].color.set(tint[key]);
      const night=props.theme==="midnight";
      sky.color.set(night?"#515781":"#bce8ed");
      sun.color.set(night?"#ffab67":"#ffdcab");
      lastTheme=props.theme;
    }
    const office=props.mode==="office",hero=props.mode==="hero";
    const look=props.look;
    requestActor(presetIndex(look));
    if (!actor) return unavailable ? "fallback" : "loading";
    const distance=clamp(props.progress);
    const p=office?0:!props.reducedMotion?distance:hero?1:
      distance<.22?.07:distance<.52?.4:distance<.87?.72:.987;
    const toShelf=smooth(.12,.304,p),toDesk=smooth(.48,.656,p),take=smooth(.332,.424,p);
    const flying=smooth(.862,1,p),folding=smooth(.774,.86,p);

    const moving=(p>.12&&p<.304)||(p>.48&&p<.656);
    const worker=actor.root;
    room.visible=glow.visible=sun.visible=!hero;
    slats.visible=!hero && props.theme==="courtyard";
    workshop.visible=!hero && props.theme==="factory";
    const clip=hero?"Unfold":office?"Sit":moving?"Walk":p<.12?"Read":p<.406?"Reach":p<.65?"Read":p<.78?"Write":p<.935?"Toss":"Wave";
    const phase=hero?p:props.reducedMotion?.4:moving?((p<.48?toShelf:toDesk)*3)%1:
      clip==="Reach"?smooth(.304,.412,p)*.66:clip==="Toss"?smooth(.78,.935,p):
      clip==="Write"?(p*31)%1:clip==="Wave"?(time/1.5)%1:(time/2)%1;
    const steady=props.paused||props.reducedMotion;
    actor.pose(look,clip,phase,time,steady);
    const stretch=look.body==="compact"?.84:look.body==="tall"?1.15:1;
    const floorAdjustment=.39*2.44*(stretch-1);
    worker.scale.setScalar(hero?1:office?.64:.704);
    if(office){
      // Cushion top is at .558. Pin the hip to it for every body length.
      const hip=(.39-(.39-.176)*stretch)*2.44;
      const edge=actor.name==="bucky" && look.body==="compact" ? -1.267 : -1.29;
      worker.position.set(1.751,actor.seatHeight-hip*.64,edge);
      worker.rotation.y=.26;
    }else if(hero){
      worker.position.set(0,floorAdjustment*p,0);worker.rotation.y=.18;
    }else{
      worker.position.set(mix(mix(-1.21,-.511,toShelf),1.087,toDesk),
        floorAdjustment*.704+.018+(moving?.018*Math.abs(Math.sin(phase*Math.PI*2)):0),
        mix(mix(.679,-1.321,toShelf),.819,toDesk));
      const yaw=mix(-1.04,-3.18,smooth(.099,.291,p));
      worker.rotation.y=mix(mix(yaw,-5.72,smooth(.39,.49,p)),-5.91,smooth(.547,.65,p));
    }
    const writing=p>.658&&p<.782;
    pencil.visible=!office&&!hero&&writing;
    pencil.position.set(1.51+.098*Math.sin(p*159),.697,1.221+.09*Math.sin(p*85));
    book.visible=!hero;
    const carrying = take*(1-smooth(.615,.675,p));
    book.position.set(mix(mix(-.619,1.03,toDesk),worker.position.x+.11,carrying),
      mix(mix(.817,.716,toDesk),worker.position.y+.4,carrying),
      mix(mix(-2.218,1.413,toDesk),worker.position.z+.306,carrying));
    book.rotation.set(0,.315*take,Math.PI*.5*smooth(.595,.662,p));
    plane.visible=!hero&&!office&&p>.773;
    plane.scale.setScalar(.63+.42*folding);
    plane.position.copy(flight(flying,folding));
    plane.rotation.set(.35*folding,.21*folding,.33*folding);
    wings[0].rotation.x=-.34*folding;wings[1].rotation.x=.34*folding;
    trail.forEach((m,i)=>{
      const t=flying-.171-i*.078;
      m.visible=plane.visible&&t>0;
      if(m.visible) m.position.copy(flight(t,folding));
    });
    stationery.visible=!plane.visible;
    return "ready";
  }
  return {
    update,
    dispose() {
      disposed=true; actor?.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());scene.clear();
    }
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
    const key = new THREE.DirectionalLight("#ffebcf", 2.58);
    key.position.set(-3, 13, 8); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = .035; key.shadow.bias = -.0002;
    key.shadow.camera.near = .5; key.shadow.camera.far = 40;
    key.shadow.camera.left = -9; key.shadow.camera.right = 9; key.shadow.camera.top = 15; key.shadow.camera.bottom = -7;
    key.shadow.radius = 3;
    const fill = new THREE.DirectionalLight("#bca8ff", .87); fill.position.set(6, 5, 1);
    const rim = new THREE.DirectionalLight("#a6e8ec", 1.2); rim.position.set(-4, 7, -6);
    scene.add(new THREE.HemisphereLight("#eee5ff", "#675778", .78), key, fill, rim, key.target);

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
      } else {
        viewHeight=Math.max(7.89,9.59/aspect); target.set(0,1.435,0);
        camera.position.copy(target).add(new THREE.Vector3(9,8.66,11));
        key.target.position.set(0,.67,0);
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
          const state=world.update({ ...current, reducedMotion: reduced }, elapsed);
          if (state!=="ready") {
            previous=0; ready=false;
            setStatus(state);
            return; // Scene wakes on the load callback or an explicit look change.
          }
          renderer.render(scene, camera);
          if(lost) return;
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
      renderer.debug.onShaderError = () => { lost=true; stop(); setStatus("fallback"); };
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = .813;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.domElement.className = styles.canvas;
      renderer.domElement.setAttribute("aria-hidden", "true");
      element.appendChild(renderer.domElement);
      renderer.domElement.addEventListener("webglcontextlost", contextLost);
      renderer.domElement.addEventListener("webglcontextrestored", contextRestored);
      const room = new RoomEnvironment();
      const pmrem = new THREE.PMREMGenerator(renderer);
      try {
        environment = pmrem.fromScene(room, .04);
        scene.environment = environment.texture; scene.environmentIntensity = .41;
      } finally { room.dispose(); pmrem.dispose(); }
      world = buildWorld(scene,request);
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

  useEffect(() => { refresh.current?.(); }, [props.look, props.mode, props.progress, props.theme, props.color, props.headShape, props.paused, props.reducedMotion]);

  return <div ref={host} className={styles.scene} data-mode={props.mode} data-theme={props.theme} data-scene-status={status}
    data-asset={status==="ready"?rigNames[presetIndex(props.look)]:undefined} data-rig={status==="ready"?"tripo":undefined}
    role="img" aria-label={props.mode === "hero" ? "A modular boxhead agent assembling. Illustrative 3D preview." : props.mode === "story" ? "An agent travelling from a computer to a bookshelf and writing table, then launching a paper plane. Illustrative workflow preview." : "A boxhead agent in a customisable miniature office. Illustrative preview."}>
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
            {props.look.outfit!=="none" && <g fill={props.look.outfitColor} stroke="none">
              <rect x="58" y="148" width="93" height="72" rx="21"/>
              <path d="M104 150V215" stroke="#f5dfba" strokeWidth="3"/>
            </g>}
            <g transform={`translate(105 78) scale(${posterHead}) translate(-105 -78)`}>
              <path d="M31 33Q30 12 52 10L151 5Q174 5 176 29L180 119Q181 141 159 145L57 150Q35 151 34 129Z" />
              <g transform="translate(24 -10) scale(5.1)" stroke="none">
                <Hair cut={props.look.hair} colour={props.look.hairColor}/>
              </g>
              <g color="#25212e" transform="translate(105 81) scale(4)">
                <EyePair mood={props.look.eyes}/>
              </g>
            </g>
          </g>
        </g>
      </svg>
      {status === "fallback" && <span className={styles.fallbackNote}>Static preview</span>}
    </div>}
  </div>;
}
