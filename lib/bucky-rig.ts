import { useEffect, useState } from "react";
import * as T from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const BUCKY_PATH = "/pangea-agents/models/bucky.glb";
export type Motion = "Idle" | "Unfold" | "Walk" | "Sit" | "Reach" | "Read" | "Write" | "Toss" | "Wave";
type V3 = [number, number, number];
import type { Appearance } from "./bucky-look";
let pending: Promise<GLTF> | undefined;

// A single immutable template. Each independently mounted canvas owns its GPU resources.
export function useBucky() {
  const [model, setModel] = useState<GLTF | null>();
  useEffect(() => {
    let active = true;
    pending ??= new GLTFLoader().loadAsync(BUCKY_PATH);
    pending.then(result => { if (active) setModel(result); }, () => {
      pending = undefined;
      if (active) setModel(null);
    });
    return () => { active = false; };
  }, []);
  return model;
}

export function createBucky(model: GLTF, index = 0) {
  const root = new T.Group(), figure = clone(model.scene);
  root.add(figure);
  const get = (key: string) => {
    const node = figure.getObjectByName(key);
    if (!node) throw new Error("Missing Bucky node " + key);
    return node;
  };
  const head = get("Head"), body = get("Body"), eyes = [get("BlinkA"), get("BlinkB")];
  const mixer = new T.AnimationMixer(figure);
  const clips = new Map(model.animations.map(c => [c.name, mixer.clipAction(c)]));
  const resources = new Set<{dispose(): void}>();
  function own<U extends {dispose(): void}>(obj: U) { resources.add(obj); return obj; }
  const face = own(new T.MeshStandardMaterial({roughness:.59}));
  const pupil = own(new T.MeshStandardMaterial({color:"#281b22",roughness:.26}));
  const iris = own(new T.MeshStandardMaterial({color:"#58e7ff",emissive:"#1babff",emissiveIntensity:.9}));
  const cloth = own(new T.MeshStandardMaterial({roughness:.83}));
  const gold = own(new T.MeshStandardMaterial({color:"#edbc77",metalness:.36}));
  const hair = own(new T.MeshStandardMaterial({color:index === 1 ? "#854133" : "#44282a",roughness:.58}));
  figure.traverse(obj => {
    if (!(obj instanceof T.SkinnedMesh)) return;
    obj.geometry = own(obj.geometry.clone());
    obj.material = obj.name.startsWith("Eye") ? pupil : face;
    obj.frustumCulled = false;
    obj.castShadow = true;
    own(obj.skeleton);
  });
  const unit = own(new T.SphereGeometry(1,24,16));
  function add(to:T.Object3D,geo:T.BufferGeometry,mat:T.Material,pos:V3,roll=0) {
    const part = new T.Mesh(geo,mat);
    part.position.set(...pos); part.rotation.z=roll;
    part.castShadow=true; to.add(part); return part;
  }
  function oval(to:T.Object3D,mat:T.Material,pos:V3,size:V3,roll=0) {
    const m = add(to,unit,mat,pos,roll); m.scale.set(...size); return m;
  }
  function patch(to:T.Object3D,mat:T.Material,pos:V3,size:V3,r:number,roll=0) {
    return add(to,own(new RoundedBoxGeometry(...size,3,r)),mat,pos,roll);
  }
  const lights=eyes.map(eye=>oval(eye,iris,[0,0,.057],[.062,.064,.018]));
  const white = own(new T.MeshStandardMaterial({color:"#fff1db",roughness:.71}));
  const dark = own(new T.MeshStandardMaterial({color:"#24203d"}));
  const hem = own(new T.MeshStandardMaterial({roughness:.88}));
  function group(parent:T.Object3D) { const g=new T.Group(); parent.add(g); return g; }
  function trim(parent:T.Object3D,mat:T.Material,a:V3,b:V3,c:V3,r:number) {
    const path = new T.QuadraticBezierCurve3(new T.Vector3(...a),new T.Vector3(...b),new T.Vector3(...c));
    add(parent,own(new T.TubeGeometry(path,16,r,10,false)),mat,[0,0,0]);
    for(const p of [a,c]) oval(parent,mat,p,[r,r,r]);
  }
  // Face controls attach to the two existing blink bones, following the gaze even mid-wave.
  const masks=["EyeA","EyeB"].map(id=>get(id) as T.SkinnedMesh);
  function emote(mood:Appearance["eyes"]) {
    masks.forEach((eye,i)=>{
      const name=mood==="wink" ? (i===1?"happy":"dots") : mood;
      const influences=eye.morphTargetInfluences;
      if(!influences) return;
      for(const [key,n] of Object.entries(eye.morphTargetDictionary??{})){
        influences[n]=Number(name===key.toLowerCase());
      }
    });
  }
  // Colour the underlying skinned fabric through its entire range of movement.
  const base=get("BuckyBody") as T.SkinnedMesh;
  const suitBase=own(new T.MeshStandardMaterial({vertexColors:true,roughness:.8}));
  const vertices=base.geometry.getAttribute("position");
  const dyes=new T.BufferAttribute(new Float32Array(vertices.count*3),3);
  base.geometry.setAttribute("color",dyes);
  const zones=base.geometry.getAttribute("skinIndex");
  const bones=base.skeleton.bones.map(b=>b.name);
  function dye(outfit:Appearance["outfit"]) {
    base.material=outfit==="none"?face:suitBase;
    if (outfit==="none") return;
    const space=outfit==="orbit",bib=outfit==="utility";
    suitBase.wireframe=face.wireframe;
    for (let i=0;i<vertices.count;i++){
      const bone=bones[zones.getX(i)],y=vertices.getY(i);
      let ink=face.color;
      if(bone==="Body" && (space||bib||y>.334)) ink=space?white.color:cloth.color;
      if((bone.startsWith("Hip")||bone.startsWith("Knee")) && (space||bib&&y>.215))
        ink=space&&y>.203?white.color:cloth.color;
      if((bone.startsWith("Shoulder")||bone.startsWith("Elbow"))&&Math.abs(vertices.getX(i))<.416)
        ink=space||bib||outfit==="varsity"?white.color:cloth.color;
      dyes.setXYZ(i,ink.r,ink.g,ink.b);
    }
    dyes.needsUpdate=true;
  }
  const haircuts=new Map<Appearance["hair"],T.Group>();
  function sculpt(cut:Appearance["hair"]) {
    const cap=group(head);
    const long=cut==="bob";
    patch(cap,hair,[0,long?.78:.97,-.255],[1.925,long?1.583:1.247,1.168],.47);
    patch(cap,hair,[0,1.29,.036],[1.85,.567,1.287],.28);
    for (const s of [-1,1]) {
      oval(cap,hair,[s*.812,long?.726:1.048,.135],[.179,long?.702:.431,.5],s*.084);
      if(long) oval(cap,hair,[s*.802,.578,.018],[.208,.53,.47],-s*.18);
      if(cut==="buns") {
        oval(cap,cloth,[s*.79,1.396,-.02],[.23,.245,.275]);
        oval(cap,hair,[s*.908,1.542,-.058],[.324,.306,.342]);
        oval(cap,hair,[s*.91,1.588,.086],[.278,.258,.218],s*.22);
      }
    }
    // Each lock tapers and lifts towards its tip.
    function lock(x:number,y:number,z:number,w:number,h:number,angle:number,lift:number) {
      const geo=own(unit.clone()), p=geo.getAttribute("position");
      for(let i=0;i<p.count;i++){
        const t=p.getX(i);
        p.setXYZ(i,t*w,p.getY(i)*h*(1+t*.4)+lift*t*t,p.getZ(i)*.205*(1+t*.25));
      }
      geo.computeVertexNormals();
      add(cap,geo,hair,[x,y,z],angle);
    }
    if(cut==="curls") {
      for(let i=-3;i<=3;i++){
        const t=i/3;
        oval(cap,hair,[t*.736,1.316-.166*t*t+.043*Math.sin(i*6.9),.58-.19*t*t],[.245,.244,.246]);
        oval(cap,hair,[t*.708,1.48-.109*t*t,.295],[.276,.216,.32]);
      }
    } else if(cut==="sweep" || cut==="tuft") {
      lock(-.282,1.33,.59,.644,.256,.356,.028);
      lock(.533,1.242,.542,.452,.202,2.42,-.045);
      lock(.045,1.449,.514,.613,.19,.198,.064);
      if(cut==="tuft") {
        lock(-.478,1.538,.32,.48,.164,-.054,.156);
        lock(-.048,1.579,.275,.48,.157,-.18,.156);
        lock(.442,1.463,.29,.495,.151,-.35,.062);
      }
    } else {
      lock(-.392,1.287,.546,.595,.232,.528,-.077);
      lock(.484,1.251,.532,.513,.222,2.5,.042);
      if(long) patch(cap,cloth,[.512,1.24,.739],[.273,.087,.067],.033,.395);
    }
    return cap;
  }
  const clothes=new Map<Appearance["outfit"],T.Group[]>();
  function tailor(kind:Appearance["outfit"]) {
    const torso=group(body), pieces=[torso];
    const bib=kind==="utility", suit=kind==="orbit", varsity=kind==="varsity";
    const hoodie=kind==="hoodie";
    const shell=suit?white:cloth;
    oval(torso,shell,[0,-.327,0],[.376,.359,.337]);
    for(const side of [-1,1]){
      const suffix=side===1?"B":"A";
      const sleeve=group(get("Shoulder"+suffix));
      pieces.push(sleeve);
      oval(sleeve,varsity||bib?white:shell,[.089*side,-.078,.006],[.218,.16,.166],-.708*side);
      if(!bib){
        oval(sleeve,suit?cloth:hem,[.184*side,-.156,.01],[.04,.159,.16],-.708*side);
      }
      if(suit||bib) {
        const leg=group(get("Hip"+suffix)); pieces.push(leg);
        oval(leg,shell,[.011*side,-.061,0],[.18,.17,.175]);
        if(bib) oval(leg,hem,[.016*side,-.148,.002],[.176,.045,.186],.049*side);
        if(suit) {
          const shoe=group(get("Knee"+suffix));pieces.push(shoe);
          oval(shoe,cloth,[.014*side,-.084,.044],[.182,.145,.226]);
        }
      }
      if(bib) {
        patch(torso,cloth,[.151*side,-.149,.242],[.09,.257,.09],.034,-.16*side);
        oval(torso,gold,[.133*side,-.226,.319],[.032,.032,.018]);
      } else if(hoodie) {
        trim(torso,white,[.067*side,-.126,.326],[.08*side,-.214,.355],[.084*side,-.283,.364],.01);
        oval(torso,gold,[.084*side,-.282,.364],[.015,.028,.014]);
      } else if(!suit){
        patch(torso,varsity?white:hem,[.134*side,-.129,.242],[.261,.102,.11],.048,.36*side);
        patch(torso,varsity?white:hem,[.176*side,-.409,.286],[.117,.031,.05],.014,-.824*side);
      }
    }
    if(!bib&&!suit) oval(torso,hem,[0,-.542,0],[.348,.085,.302]);
    if(hoodie||bib) {
      patch(torso,hoodie?hem:cloth,[0,-.412,.313],[.36,.183,.085],.038);
      trim(torso,hoodie?cloth:hem,[-.138,-.415,.357],[0,-.483,.357],[.138,-.415,.357],.009);
      if(hoodie) oval(torso,cloth,[0,-.083,-.021],[.453,.124,.365]);
    } else if (suit) {
      patch(torso,cloth,[0,-.17,-.313],[.704,.548,.306],.109);
      oval(torso,dark,[0,-.064,0],[.382,.083,.314]);
      patch(torso,cloth,[0,-.328,.315],[.385,.25,.084],.037);
      patch(torso,dark,[0,-.297,.362],[.307,.117,.02],.01);
      for(const i of [-1,0,1]) oval(torso,i===1?iris:gold,[i*.081,-.405,.366],[.023,.023,.015]);
      patch(torso,iris,[-.049,-.295,.376],[.158,.039,.012],.006);
    } else if(varsity){
      for(let i=0;i<3;i++) oval(torso,white,[0,-.195-i*.118,.339],[.018,.018,.017]);
      patch(torso,white,[.15,-.242,.301],[.121,.114,.048],.022);
      patch(torso,cloth,[.15,-.24,.329],[.046,.063,.017],.008);
    } else {
      trim(torso,gold,[0,-.159,.301],[0,-.352,.393],[0,-.526,.274],.011);
      patch(torso,gold,[.018,-.193,.326],[.039,.078,.025],.01);
    }
    return pieces;
  }
  let materialKey="";
  function dress(look:Appearance,showHair=true) {
    const {color,outfit,style,hairColor,outfitColor}=look;
    const cut=showHair?look.hair:"none";
    const key=color+outfit+style+cut+hairColor+outfitColor;
    if (materialKey===key) return;
    materialKey=key;
    if(cut!=="none"&&!haircuts.has(cut)) haircuts.set(cut,sculpt(cut));
    if(outfit!=="none"&&!clothes.has(outfit)) clothes.set(outfit,tailor(outfit));
    haircuts.forEach((piece,id)=>{piece.visible=id===cut;});
    clothes.forEach((pieces,id)=>pieces.forEach(piece=>{piece.visible=id===outfit;}));
    root.traverse(obj=>{obj.userData.actor=index;});
    cloth.color.set(outfitColor); hem.color.copy(cloth.color).multiplyScalar(.56);
    hair.color.set(hairColor);
    face.color.set(/^#[a-f\d]{6}$/i.test(color) ? color : "#ffdab9");
    face.roughness=style==="gloss"?.21:.61;
    face.metalness=style==="gloss"?.1:0;
    face.wireframe=cloth.wireframe=hair.wireframe=hem.wireframe=white.wireframe=style==="wire";
    dye(outfit);
  }
  emote("dots");
  const overrides = [head,body,...eyes].map(node=>({
    node, position:node.position.clone(), scale:node.scale.clone(), rotation:node.quaternion.clone()
  }));
  let active:T.AnimationAction | undefined;
  function pose(name:Motion, phase:number, ready=0, mood:Appearance["eyes"]="dots") {
    const next=clips.get(name);
    if (!next) throw new Error("Missing Bucky motion " + name);
    for(const bind of overrides) {
      bind.node.position.copy(bind.position);
      bind.node.scale.copy(bind.scale);
      bind.node.quaternion.copy(bind.rotation);
    }
    if (active!==next) {
      active?.stop();
      active=next.reset().setLoop(T.LoopOnce,1).play();
      active.paused=true;
      active.clampWhenFinished=true;
    }
    active.time=T.MathUtils.clamp(phase,0,.99999)*active.getClip().duration;
    mixer.update(0);
    for (const bind of overrides) {
      bind.position.copy(bind.node.position);
      bind.scale.copy(bind.node.scale);
      bind.rotation.copy(bind.node.quaternion);
    }
    emote(mood);
    if(mood==="curious") {
      eyes[0].scale.multiplyScalar(1.26);
      eyes[1].scale.multiplyScalar(.72);
    }
    pupil.emissive.setRGB(0,ready*.42,ready*.96);
    for (const light of lights) { light.visible=ready>0 && (mood==="dots"||mood==="curious"); light.scale.set(.062*ready,.064*ready,.018*ready); }
  }
  return { root,figure,head,body,eyes,dress,pose,
    materials:[face,pupil,iris,cloth,gold,hair,white,dark,hem,suitBase],
    dispose() {
      mixer.stopAllAction(); mixer.uncacheRoot(figure);
      resources.forEach(r=>r.dispose()); root.removeFromParent();
    }
  };
}
