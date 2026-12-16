import * as T from "three";

// One set of uniforms for the skinned character and its optional wardrobe.
// World coordinates keep the scan continuous through bones, hair and clothing.
export function projector(scene:T.Scene, materials:T.MeshStandardMaterial[]) {
  const scanY = {value:.9}, intensity = {value:1}, time = {value:0};
  for (const material of materials) {
    material.customProgramCacheKey = () => 'tethr-projector-v1';
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { scanY, intensity, time });
      shader.vertexShader = "varying vec3 worldSample;\n"+shader.vertexShader.replace(
        "#include <project_vertex>", "#include <project_vertex>\nworldSample = (modelMatrix*vec4(transformed,1.0)).xyz;");
      shader.fragmentShader = `varying vec3 worldSample;
        uniform float scanY, intensity, time;
      `+shader.fragmentShader.replace("#include <opaque_fragment>", `
        if (intensity > .001) {
          float y = worldSample.y;
          float dist = abs(y-scanY);
          float edge = pow(1.0-clamp(abs(normal.z),0.0,1.0),1.8);
          vec2 st = worldSample.xy*vec2(39.,58.)+worldSample.z*vec2(12.,14.);
          vec2 lattice = abs(fract(st-.5)-.5)/max(fwidth(st),vec2(.001));
          float grid = 1.0-smoothstep(.05,.9,min(lattice.x,lattice.y));
          float sweep = exp(-dist*9.0)+.6*exp(-dist*65.);
          float noiseLine = .94+.06*cos(180.*y+time*4.);
          vec3 mint=vec3(.28,1.,.86);
          float value=dot(outgoingLight,vec3(.21,.72,.07));
          vec3 shade=outgoingLight*.065+vec3(.025,.135,.12)*value;
          shade += mint*(.018+edge*(.85+grid*1.4)+sweep*(1.5+grid)+.023*grid);
          shade += vec3(.62,1.,1.)*(1.4*edge*edge+2.3*exp(-dist*28.));
          outgoingLight=mix(outgoingLight,shade*noiseLine,intensity);
        }
        #include <opaque_fragment>
      `);
    };
  }

  // Narrow light fans on either side of the object, with floating dust at the cut.
  const rays:number[] = [], dust:number[] = [];
  let seed = 377;
  function random(){seed = (seed*16807)%2147483647; return seed/2147483647;}
  for (let i=0; i<62; i++) {
    const side = i%2 === 0 ? -1 : 1;
    rays.push(side*(1.31+random()*.5),.09*(random()-.5),-.28,
      side*(random()*1.1-.4), (random()-.68)*.4,.88);
  }
  for (let i=0; i<850; i++) dust.push((random()-.5)*1.86,random(),random()-.35);
  function geometry(data:number[]) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(data,3));
    return geo;
  }
  const beam = new T.LineSegments(geometry(rays), new T.LineBasicMaterial({
    color:0x77ffdb, transparent:true, depthWrite:false, blending:T.AdditiveBlending
  }));
  const motes = new T.Points(geometry(dust),new T.ShaderMaterial({
    uniforms:{time, intensity}, blending:T.AdditiveBlending, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float time, intensity;
      varying float alpha;
      void main(){
        float age=fract(position.y+time*(.23+.09*position.z));
        vec3 p=vec3(position.x+.025*sin(age*5.+position.x*12.), age*age*.4-.06, position.z);
        alpha=(1.-age)*intensity;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=1.5+3.*position.y;
      }`,
    fragmentShader:`varying float alpha;
      void main(){
        float falloff=1.-smoothstep(.03,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.56,1.,.96,falloff*alpha);
      }`
  }));
  scene.add(beam,motes);
  let previous = -1, start = -20;
  function update(t:number, p:number, revision:number, enabled:boolean, still:boolean) {
    if (revision !== previous) { previous=revision; start=revision===0 ? -20 : t; }
    const elapsed = t-start;
    const sweeping = !enabled && !still && elapsed<1.45;
    time.value=still ? 0 : t;
    const progress = T.MathUtils.smoothstep(elapsed,0,1.45);
    scanY.value = sweeping ? 1.49-2.9*progress : .82+.24*Math.cos(time.value*1.08);
    intensity.value = (1-T.MathUtils.smoothstep(p,.245,.355))*(enabled ? 1 : sweeping ? 1-progress**2 : 0);
    beam.visible=motes.visible=intensity.value>.005;
    beam.position.y=motes.position.y=scanY.value;
    beam.material.opacity=.19*intensity.value;
    beam.scale.y=.9+.25*Math.cos(time.value*2.5);
    beam.scale.x=motes.scale.x=sweeping && scanY.value<-.25 ? .63 : 1;
  }
  return {update,dispose(){
    for (const obj of [beam,motes]) { obj.removeFromParent();obj.geometry.dispose();obj.material.dispose(); }
  }};
}
