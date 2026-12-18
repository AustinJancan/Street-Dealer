import * as T from 'three';

// Light strips in the world, evaluated in view space against the actual
// surface normal. The kart paint and all original textures remain intact.
const locations=Array.from({length:4},()=>new T.Vector3());
const paints=[new T.Color(),new T.Color()];
const installed=new WeakSet();
export function glossHighlights(m){
  if(installed.has(m))return;
  installed.add(m);
  m.onBeforeCompile=shader=>{
    shader.uniforms.sdStrip={value:locations};
    shader.uniforms.sdTone={value:paints};
    shader.fragmentShader='uniform vec3 sdStrip[4]; uniform vec3 sdTone[2];\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 sdDir=reflect(-normalize(vViewPosition),normal);
      vec3 sdSum=vec3(0.);
      for(int sdJ=0;sdJ<4;sdJ++){
        vec3 sdRay=(viewMatrix*vec4(sdStrip[sdJ],1.)).xyz+vViewPosition;
        float sdD=dot(sdRay,sdRay);
        float sdDot=max(dot(sdDir,normalize(sdRay)),0.);
        float sdSpec=pow(sdDot,34.)*.47+pow(sdDot,7.)*.08;
        sdSum+=sdTone[sdJ/2]*sdSpec/(1.+sdD*.004);
      }
      float sdEdge=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
      vec3 sdRim=mix(vec3(.55,.76,1.),sdTone[0],.32);
      // Lacquer catches the sky along upward-facing edges and stays dark below.
      float sdFacing=clamp(normal.y*.65+.52,0.,1.);
      vec3 sdCoat=mix(sdRim,vec3(.86,.94,1.),sdFacing);
      outgoingLight+=sdSum*.88+sdCoat*(sdEdge*sdEdge*sdEdge)*(outgoingLight*.35+.05+sdFacing*.16);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=> 'sd-coat-v3';m.needsUpdate=true;
}
function updateLights(lights,p){
  for(let side=0;side<2;side++){
    let a=Infinity,b=Infinity,near=null,next=null;
    for(const light of lights){
      if((light.side>0?1:0)!==side)continue;
      const d=(light.x-p.x)**2+(light.z-p.z)**2;
      if(d<a){next=near;b=a;near=light;a=d}
      else if(d<b){next=light;b=d}
    }
    if(near)locations[side*2].copy(near);
    if(next)locations[side*2+1].copy(next);
  }
}
export function reflectiveRoad({index,life,colors,scene,road,renderer,camera,low,resources}){
  paints.forEach((c,j)=>c.set(colors[j]));
  const wet=[2,5,7,11,12,13,15].includes(index);
  let frames=0,bodies=0;
  const stats=()=>({wet,mirrorFrames:frames,bodyMeshes:bodies,stripCount:life.roadLights.length,
    lights:locations.map(v=>[Math.round(v.x),Math.round(v.z)])});
  const update=(p)=>updateLights(life.roadLights,p);
  if(!wet)return {stats,update};
  // Reflect only selected objects across the flat road plane. Share buffers
  // with the main pass and leave out shadows, particles, signs and the HUD.
  const use=v=>{resources.push(v);return v};
  const target=use(new T.WebGLRenderTarget(low?192:384,low?192:288,{depthBuffer:true}));
  const reflection=new T.Scene(), root=new T.Group();
  root.scale.y=-1;reflection.add(root);
  const bright=use(new T.MeshBasicMaterial({toneMapped:false}));
  const dark=use(new T.MeshBasicMaterial({color:0x596481,toneMapped:false}));
  for(const src of [...life.mirrorSources,...scene.children.filter(o=>o.isInstancedMesh&&o.name.endsWith('/light'))]){
    const m=use(new T.InstancedMesh(src.geometry,src.material.isMeshBasicMaterial?bright:dark,src.count));
    m.instanceMatrix=src.instanceMatrix;m.instanceColor=src.instanceColor;
    m.frustumCulled=false;root.add(m);
  }
  const glass=road.material;
  const projected=new T.Matrix4(), savedColor=new T.Color();
  const amount=index===11?.29:index===12||index===5?.44:index===13?.34:.23;
  glass.onBeforeCompile=shader=>{
    if(road.userData.shoreShader)return road.userData.shoreShader(shader,target,projected);
    shader.uniforms.sdMirror={value:target.texture};
    shader.uniforms.sdCamera={value:projected};
    shader.uniforms.sdWetness={value:amount};
    shader.uniforms.warmCut={value:index===11?.52:0};
    shader.vertexShader='uniform mat4 sdCamera; varying vec4 sdUv; varying vec3 sdRoad;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      sdRoad=(modelMatrix*vec4(transformed,1.)).xyz;
      sdUv=sdCamera*vec4(sdRoad,1.);
    `);
    shader.fragmentShader='uniform sampler2D sdMirror; uniform float sdWetness; uniform float warmCut; varying vec4 sdUv; varying vec3 sdRoad;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 sdCoord=sdUv.xy/max(.0001,sdUv.w)*.5+.5;
      float sdWave=sin(sdRoad.x*28.+sdRoad.z*37.)*sin(sdRoad.x*7.-sdRoad.z*14.);
      float sdGrain=sin(sdRoad.x*3.+sdRoad.z*1.3)*sin(sdRoad.z*7.-sdRoad.x*.3);
      vec2 sdBlur=vec2(.001,.006+sdGrain*.002);
      sdCoord.y+=sdWave*.003;
      vec3 sdEcho=texture2D(sdMirror,sdCoord).rgb*.44+
        (texture2D(sdMirror,sdCoord+sdBlur).rgb+texture2D(sdMirror,sdCoord-sdBlur).rgb)*.28;
      sdEcho*=1.-warmCut*smoothstep(.03,.35,sdEcho.r-sdEcho.b);
      float sdFade=smoothstep(0.,.12,sdCoord.y)*(1.-smoothstep(45.,105.,length(vViewPosition)));
      outgoingLight+=sdEcho*sdWetness*sdFade*(.84+.12*sdGrain+.04*sdWave);
      #include <opaque_fragment>`);
  };
  glass.customProgramCacheKey=()=>index===15?'sd-beach-v1':'sd-wet-v1';glass.roughness=index===11?.40:.385;glass.needsUpdate=true;
  let rigs=[],last=-1,ref=null,stopped=false;
  function syncCars(karts){
    for(const rig of rigs)for(const [source,copy] of rig.parts){root.remove(copy);copy.material.dispose()}
    rigs=[];ref=karts;
    for(const kart of karts){
      const parts=[];
      kart.traverse(o=>{
        if(!o.isMesh||!o.geometry||o.isSkinnedMesh||!o.material?.isMeshStandardMaterial||o.material.transparent||parts.length>=(low?7:16))return;
        for(let node=o;node&&node!==kart;node=node.parent)if(node.userData.isDriver||node.userData.isShield)return;
        const mat=new T.MeshBasicMaterial({map:o.material.map,color:o.material.color,toneMapped:false});
        const copy=new T.Mesh(o.geometry,mat);copy.matrixAutoUpdate=false;
        root.add(copy);parts.push([o,copy]);
      });
      rigs.push({kart,parts});
    }
    bodies=rigs.reduce((sum,r)=>sum+r.parts.length,0);
  }
  resources.push({dispose(){syncCars([])}});
  function draw(p,t,karts,hz=60){
    update(p);
    if(stopped||!karts.length)return;
    if(ref!==karts){syncCars(karts);last=-1}
    if(t>=last&&t-last<Math.max(low?1/30:1/60,1/hz)-.0001)return;
    last=t;
    const oldTarget=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(savedColor);
    try{
      camera.updateMatrixWorld();
      projected.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      // Only reflect nearby cars. Use the same pose, wheels, paint and livery.
      let count=0;
      for(const {kart,parts} of rigs){
        const visible=kart.visible&&kart.position.distanceToSquared(p)<38*38&&count<(low?2:4);
        if(visible){count++;kart.updateMatrixWorld()}
        for(const [src,copy] of parts){
          copy.visible=visible&&src.visible;
          if(copy.visible){copy.matrix.copy(src.matrixWorld);copy.matrixWorldNeedsUpdate=true}
        }
      }
      renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();
      renderer.render(reflection,camera);frames++;
    }catch(e){stopped=true;console.warn('Road reflection unavailable',e)}
    finally{renderer.setRenderTarget(oldTarget);renderer.setClearColor(savedColor,alpha)}
  }
  return {update:draw,stats};
}
