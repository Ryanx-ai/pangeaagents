import * as T from "three";
import { buckyFace, gazeOffset } from "../lib/boxhead-experience";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { choices, rigNames, original, type Appearance } from "../lib/bucky-look";

export { rigNames, presetIndex } from "../lib/bucky-look";

export function loadRig(index: number) {
  return new GLTFLoader().loadAsync("/pangea-agents/rigs/" + rigNames[index] + ".glb");
}

// Each load belongs to a single canvas. Dispose late arrivals too, including
// ImageBitmap resources that WebGLRenderer cannot release on its own.
export function releaseModel(model: GLTF) {
  const owned = new Set<{dispose():void}>();
  const images = new Set<ImageBitmap>();
  model.scene.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return;
    owned.add(obj.geometry);
    if (obj instanceof T.SkinnedMesh) owned.add(obj.skeleton);
    for (const material of [obj.material].flat()) {
      owned.add(material);
      for (const value of Object.values(material)) if (value instanceof T.Texture) {
        owned.add(value);
        if (typeof ImageBitmap !== "undefined" && value.image instanceof ImageBitmap) images.add(value.image);
      }
    }
  });
  owned.forEach(item => item.dispose());
  images.forEach(image => image.close());
  model.scene.removeFromParent();
}

type Triplet = [number,number,number];
export type RigPose = {
  appearance: Appearance; open: number; gazeX: number; gazeY: number;
  clock: number; greeting: number; ready: number; steady: boolean;
  flight?: { bodyOpacity: number; float: number; rush: number; bank: number };
};
export type StageRig = ReturnType<typeof createRig>;

// Bucky has one continuous surface. Rest-space coordinates keep the fabric
// and expressions attached through deformation, including the hologram pass.
// Head and torso share one uninterrupted skin. Mask the torso in rest space
// so a raised arm always fades with the body. Preserve the two original
// sculpted eye domes, moving their UVs and surface together before skinning.
function introSurface(material: T.MeshStandardMaterial) {
  const uniforms = {
    bodyOpacity:{value:0}, chin:{value:buckyFace.chin},
    eyeCentre:{value:new T.Vector2(buckyFace.eyeOffset/1000,1-buckyFace.eyeY/1000)},
    lookOffset:{value:new T.Vector2()}, eyelid:{value:0},
  };
  material.transparent=true;
  material.customProgramCacheKey = () => "tripo-flight-v1";
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader = `
      varying float bindHeight;
      uniform vec2 eyeCentre, lookOffset;
      uniform float eyelid;
    ` + shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      bindHeight = position.y;
      vec2 offset = position.xy - vec2(sign(position.x)*eyeCentre.x, eyeCentre.y);
      float eye = (1.-smoothstep(.046,.109,length(offset)))*smoothstep(.15,.205,position.z);
      transformed.xy += eye * (lookOffset - vec2(0.,.88 * eyelid * offset.y));
      transformed.z -= eye * eyelid * max(0., position.z - .213);
    `);
    shader.fragmentShader = `
      varying float bindHeight;
      uniform float bodyOpacity, chin;
    ` + shader.fragmentShader.replace("#include <opaque_fragment>",`
      // Soften the one-pixel join where the original neck meets the chin.
      float coverage = mix(bodyOpacity, 1., smoothstep(chin+.004,chin+.009,bindHeight));
      if (coverage < .001) discard;
      diffuseColor.a *= coverage;
      #include <opaque_fragment>
    `);
  };
  return uniforms;
}

function customSurface(material: T.MeshStandardMaterial) {
  const uniforms = {
    fabric: {value:new T.Color()}, garment:{value:0}, expression:{value:0},
    unfold:{value:1}, pupilShift:{value:new T.Vector2()}, wink:{value:0},
  };
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-tripo-look-1";
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader = "varying vec3 restPoint;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\nrestPoint = position;");
    shader.fragmentShader = `
      varying vec3 restPoint;
      uniform vec3 fabric;
      uniform float garment, expression, unfold, wink;
      uniform vec2 pupilShift;
    ` + shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec3 p = restPoint;
      float ax = abs(p.x);
      if (p.z > .15 && p.y > .535 && p.y < .725 && ax < .22) {
        // The original two eyes are baked into the texture. Retain them for
        // the neutral pose, replacing the pigment only for an expression.
        float mood = expression;
        bool curve = mood == 1. || mood == 2. || (mood == 3. && p.x > 0.);
        vec2 uvEye = p.xy - vec2(sign(p.x)*.12875, mix(.6369,.62,unfold)) - pupilShift;
        vec2 radius = mix(vec2(.0382,.0339),vec2(.036,.036),unfold);
        if (mood == 4.) radius *= p.x < 0. ? 1.22 : .78;
        vec2 q = uvEye / radius;
        float eyeDistance = length(q) - 1.;
        if (curve || mood == 5.) {
          float xx = clamp(q.x,-.92,.92);
          float arc = mood == 5. ? 0. : (.34 - .79 * xx*xx) * (mood == 2. ? -1. : 1.);
          eyeDistance = length(q - vec2(xx,arc)) - .225;
        }
        float aa = max(.018,fwidth(eyeDistance));
        float ink = 1.-smoothstep(-aa,aa,eyeDistance);
        float eyeMask = 1.-smoothstep(.061,.076,length(vec2(ax-.128,p.y-.621)));
        vec3 tone = mix(diffuseColor.rgb, diffuse*vec3(.98,.647,.447),eyeMask);
        float replaceEye = max(max(1.-smoothstep(.68,1.,unfold),step(.5,mood)),wink);
        diffuseColor.rgb = mix(diffuseColor.rgb,mix(tone,vec3(.019,.012,.018),ink),replaceEye);
      }
      if (garment > .5 && p.y < .39) {
        bool bib = garment == 2.;
        bool suit = garment == 4.;
        bool varsity = garment == 5.;
        bool sleeve = ax > .146;
        float hem = suit ? .045 : bib ? .097 : .142;
        if (p.y > hem && ax < (suit ? .31 : .269)) {
          vec3 dye = fabric;
          if ((sleeve && (varsity || bib)) || (bib && p.y > .29 && abs(ax-.069) > .015)) dye = vec3(.91,.85,.73);
          if (p.z > .03 && ax < .14) {
            if (garment == 1. && ax < .005) dye = vec3(.88,.6,.21);
            if (bib && abs(ax-.069) < .012 && abs(p.y-.289) < .012) dye = vec3(.92,.6,.18);
            if (garment == 3. && abs(ax-.032) < .004 && p.y > .264) dye = vec3(.95,.9,.81);
            if (suit && ax < .069 && abs(p.y-.254) < .043) dye = p.y > .26 ? vec3(.08,.19,.26) : vec3(.74,.81,.85);
            if (varsity && (ax < .006 || abs(p.y-.16) < .007)) dye = vec3(.93,.87,.76);
          }
          diffuseColor.rgb = dye * (.78+.22*diffuseColor.r);
        }
      }
    `);
  };
  return uniforms;
}

function hairKit(head: T.Bone, material: T.MeshStandardMaterial) {
  const pieces = new Map<Appearance["hair"],T.Group>();
  const ball = new T.SphereGeometry(1,20,14);
  const crown = new RoundedBoxGeometry(.69,.225,.488,5,.108);
  const anchor = new T.Group();
  anchor.quaternion.copy(head.quaternion).invert();
  head.add(anchor);
  function make(cut:Appearance["hair"]) {
    const group = new T.Group(); anchor.add(group);
    function oval(pos:Triplet,size:Triplet,roll=0) {
      const m = new T.Mesh(ball,material);
      m.position.set(...pos); m.scale.set(...size); m.rotation.z=roll; group.add(m);
    }
    const top = new T.Mesh(crown,material);
    top.position.set(0,.522,.012); group.add(top);
    for (const sign of [-1,1]) {
      const long = cut === "bob";
      oval([sign*.299,long?.323:.408,.002],[.073,long?.292:.182,.226],sign*.07);
      if (cut === "buns") oval([sign*.305,.598,.005],[.113,.109,.118],sign*.2);
    }
    if (cut === "curls") {
      for(let i=-3;i<=3;i++) oval([i*.088,.507-.014*Math.abs(i),.2-.011*i*i],[.091,.089,.092]);
    } else {
      oval([-.095,.487,.196],[.209,.062,.084],cut==="sweep"?.33:.18);
      oval([.162,.469,.174],[.132,.064,.081],-.34);
      if(cut==="tuft") for (const i of [-1,0,1]) oval([i*.119,.613,.058],[.115,.063,.103],.48);
    }
    return group;
  }
  return {
    dress(cut:Appearance["hair"]) {
      if(cut!=="none"&&!pieces.has(cut)) pieces.set(cut,make(cut));
      pieces.forEach((piece,key)=>{piece.visible=key===cut;});
    },
    dispose() { anchor.removeFromParent(); ball.dispose(); crown.dispose(); },
  };
}

export function createRig(model: GLTF, index: number, surface: T.MeshStandardMaterial, hair: T.MeshStandardMaterial, intro=false) {
  const root = new T.Group(), figure = new T.Group();
  const mesh = model.scene.getObjectByProperty("isSkinnedMesh",true) as T.SkinnedMesh | undefined;
  if (!mesh || Array.isArray(mesh.material)) throw new Error("Missing character skin");
  const skin = mesh.material as T.MeshStandardMaterial;
  const bone = (name:string) => {
    // GLTFLoader sanitises dots in Blender bone names.
    const b = mesh.skeleton.bones.find(b => b.name === name || b.name === name.replace(".",""));
    if (!b) throw new Error("Missing pose control " + name);
    return b;
  };
  const body = bone("Body"), head = bone("Head");
  const arms = [bone("Arm.L"),bone("Arm.R")], thighs=[bone("Thigh.L"),bone("Thigh.R")];
  const armRest = arms.map(b=>b.quaternion.clone());
  const headRest = head.quaternion.clone();
  const knees=[bone("Knee.L"),bone("Knee.R")], feet=[bone("Boot.L"),bone("Boot.R")];
  const hipsAtRest=thighs.map(b=>b.quaternion.clone()),kneesAtRest=knees.map(b=>b.quaternion.clone()),feetAtRest=feet.map(b=>b.quaternion.clone());
  const turn=new T.Quaternion(), lateral=new T.Vector3(1,0,0);
  const reveal=intro && index===0 ? introSurface(surface) : null;
  const wardrobe = index === 0 ? hairKit(head,hair) : null;
  const paint = index === 0 && !intro ? customSurface(surface) : null;
  surface.map=skin.map; surface.roughness=skin.roughness; surface.needsUpdate=true;
  mesh.material=surface;
  mesh.frustumCulled=false;
  mesh.userData.actor=index;
  figure.add(model.scene); root.add(figure);
  const rotation = new T.Euler();
  const scale = buckyFace.figureScale;
  figure.scale.setScalar(scale);
  // Conservative fixed bounds keep raycasts valid after large shoulder rotations.
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0,.5,0),1.1);
  let styleKey="";
  function pose({appearance: look, open, gazeX, gazeY, clock, greeting, ready, steady, flight}:RigPose) {
    if (flight) {
      const {bodyOpacity,float,rush,bank}=flight;
      if(reveal) {
        const offset=gazeOffset(gazeX,gazeY);
        reveal.bodyOpacity.value=bodyOpacity;
        reveal.lookOffset.value.set(offset.x/1000,-offset.y/1000);
        reveal.eyelid.value=steady ? 0 : Math.max(0,1-Math.abs(clock%4.8-4.55)/.13)*float;
      }
      // The intro never scales a body bone. Pitch, reach and leg drag instead
      // follow the banking turn. Each joint is set from bind on every seek.
      const phase=steady?0:clock*(1.85+.092*index)+index*1.7;
      head.quaternion.setFromEuler(rotation.set(
        float*(-gazeY*.085-.04*Math.sin(phase)+.065*rush),
        float*(gazeX*.145+.063*Math.cos(phase*.71)),
        float*(.038*Math.sin(phase+.6)-bank*.19+.11*greeting)
      )).multiply(headRest);
      for(let j=0;j<2;j++) {
        const side=j===0?1:-1;
        const kick=Math.sin(phase+1.48)*side;
        const reach=j===0?greeting:0;
        const spread=-.17+.17*side*Math.sin(phase-.7)+.28*rush-.36*side*bank;
        const lift=reach*(1.06+.14*Math.sin(clock*14));
        arms[j].quaternion.setFromEuler(rotation.set(
          float*(-.18-.24*kick-.14*rush),
          -side*float*(.21+.13*Math.sin(phase+.42)+.34*reach),
          side*float*(spread+lift)
        )).multiply(armRest[j]);
        const hip=float*(-.10-.27*kick+.24*rush);
        const bend=float*(.25+.19*kick+.25*rush);
        thighs[j].quaternion.copy(hipsAtRest[j]).multiply(turn.setFromAxisAngle(lateral,hip));
        knees[j].quaternion.copy(kneesAtRest[j]).multiply(turn.setFromAxisAngle(lateral,bend));
        feet[j].quaternion.copy(feetAtRest[j]).multiply(turn.setFromAxisAngle(lateral,-.48*bend-.09*float));
      }
      return {headY:buckyFace.centre*scale,centerY:.5*scale};
    }
    const shape = look.head === "wide" ? [1.13,.94] : look.head==="tall" ? [.94,1.11] : [1,1];
    const compact = look.body === "compact", tall = look.body === "tall";
    const height = compact ? .84 : tall ? 1.15 : 1;
    const width = compact ? 1.06 : tall ? .96 : 1;
    const mix = T.MathUtils.lerp;
    const hx = mix(1.118016/(.658*scale),shape[0],open);
    // The blended chin extends 0.016 below the y=.39 neck pivot at rest.
    const hy = mix(1.2/(.626*scale),shape[1],open);
    // All limbs stay connected. Collapse around the neck while compensating
    // the child head so its silhouette stays anchored through the reveal.
    const extend = .002 + .998 * open;
    body.scale.set(width*extend,height*extend,extend);
    body.position.y=.39-.24*body.scale.y;
    head.scale.set(hx/body.scale.x,hy/body.scale.y,mix(.82,1,open)/extend);
    head.quaternion.setFromEuler(rotation.set(open*(gazeY*.083-.065*greeting),open*(gazeX*.17+Math.sin(clock*.9)*.045),open*(greeting*.13+Math.sin(clock*1.3)*.024))).multiply(headRest);
    for (let j=0;j<2;j++) {
      const sign=j===0?1:-1;
      const lift = j===0 ? greeting*(1.58+.18*Math.sin(clock*14)) + ready*.63*(1-greeting) : ready*.13;
      // Bring the greeting hand forward, clear of the oversized cheek.
      arms[j].quaternion.setFromEuler(rotation.set(-.17,-sign*(.12+(j===0?.42*greeting:0)),sign*(-.76+lift))).multiply(armRest[j]);
      thighs[j].position.y=.39-(.39-.176)*height*extend;
      thighs[j].position.x=sign*.079*width*extend;
      thighs[j].scale.copy(body.scale);
    }
    if(paint) {
      const mood = greeting > .5 ? "happy" : look.eyes;
      paint.expression.value=open<.72?0:choices.eyes.indexOf(mood);
      paint.wink.value=steady ? 0 : Math.max(0,1-Math.abs((clock%4.4)-4.25)/.09);
      if(paint.wink.value>.45 && open>.9) paint.expression.value=5;
      paint.unfold.value=open;
      paint.pupilShift.value.set(gazeX*.006*open,-gazeY*.005*open);
      paint.garment.value=choices.outfit.indexOf(look.outfit);
    }
    const cut = open>.7 ? look.hair : "none";
    const key = [cut,look.hairColor,look.outfitColor,look.color,look.style].join("|");
    if (key!==styleKey) {
      styleKey=key;
      wardrobe?.dress(cut);
      hair.color.set(look.hairColor);
      if(paint) paint.fabric.value.set(look.outfitColor);
      const base=new T.Color(original.color), tint=new T.Color(look.color);
      surface.color.setRGB(tint.r/base.r,tint.g/base.g,tint.b/base.b);
      surface.roughness=look.style==="gloss"?.2:.76;
      surface.metalness=look.style==="gloss"?.1:0;
      surface.wireframe=hair.wireframe=look.style==="wire";
      root.traverse(obj=>{ if(obj instanceof T.Mesh) obj.userData.actor=index; });
    }
    const headY=.39+mix(.297,.305,open)*hy;
    const bottom=.39-.39*height;
    return {headY:headY*scale, centerY:(bottom+.39+.61*hy)*.5*scale};
  }
  return {root,figure,pose,dispose() {
    wardrobe?.dispose();
    mesh.material=skin;
    releaseModel(model);
    root.removeFromParent();
  }};
}
