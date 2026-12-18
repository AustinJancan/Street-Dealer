import * as T from 'three';
// One small transparent stage for the three collectibles, rendered only in the shelf.
let stage,frame;
function build(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setSize(720,272,false);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-3.6,3.6,1.36,-1.36,.1,30);
 camera.position.set(0,1.7,10);camera.lookAt(0,0,0);
 const rigs=[];
 scene.add(new T.HemisphereLight(0xfffaff,0x8f9bd1,1.65));
 for(const [x,y,z,k] of [[3,6,4,3],[-4,2,1,2],[1,2,-4,5]]){
  const l=new T.DirectionalLight(0xffffff,k);l.position.set(x,y,z);scene.add(l)
 }
 const bg=document.createElement('canvas');bg.width=512;bg.height=128;
 const ctx=bg.getContext('2d'),grad=ctx.createLinearGradient(0,0,512,0);
 for(const [t,c] of [[0,'#262536'],[.1,'#ffffff'],[.16,'#2d3342'],[.38,'#111629'],[.41,'#ffffff'],[.51,'#fffffc'],[.53,'#323348'],[.69,'#0b1022'],[.77,'#eeeaff'],[.85,'#36374d'],[1,'#262536']])grad.addColorStop(t,c);
 ctx.fillStyle=grad;ctx.fillRect(0,0,512,128);
 const env=new T.CanvasTexture(bg);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
 const profile=[[0,0],[.53,0],[.56,.05],[.55,.12],[.45,.16],[.37,.22],[.5,.32],[.51,.53],[.46,.68],[.285,.86],[.185,.96],[.177,1.91],[.218,1.94],[.218,2.03],[.142,2.03],[.14,1.86],[0,1.84]];
 const glass=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),36);
 for(const [i,tint] of [0xffbd2c,0xc2d6ed,0xdc7742].entries()){
  const rig=new T.Group();scene.add(rig);rigs.push(rig);rig.position.set(2.4*(i-1),-1.08,0);
  const metal=new T.MeshStandardMaterial({color:tint,roughness:.19,metalness:.67,envMap:env,envMapIntensity:1.35});
  const dark=new T.MeshStandardMaterial({color:0x151932,roughness:.4});
  function part(g,x,y,z,tilt=0,m=metal){const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.rotation.z=tilt;rig.add(mesh);return mesh}
  part(glass,0,0,0);
  part(new T.CylinderGeometry(.095,.11,.66,16),.54,.69,0,-.78);
  part(new T.CylinderGeometry(.19,.078,.22,20),.8,.96,0,-.78);
  part(new T.CylinderGeometry(.15,.15,.02,20),.88,1.04,0,-.78,dark);
  part(new T.CylinderGeometry(.66,.71,.16,36),0,-.06,0,0,dark);
  part(new T.CylinderGeometry(.71,.71,.035,36),0,-.125,0);
  for(const y of [1.12,1.7])part(new T.CylinderGeometry(.19,.19,.055,24),0,y,0,0,dark);
  const badge=new T.Shape();
  for(let j=0;j<10;j++){const r=j%2?.112:.22,ang=j*Math.PI/5;badge[j?'lineTo':'moveTo'](r*Math.sin(ang),r*Math.cos(ang))}
  badge.closePath();part(new T.ExtrudeGeometry(badge,{depth:.035,bevelEnabled:false}),0,.49,.505,0,dark)
 }
 return {renderer,rigs,scene,camera}
}
export function showGlass(host){
 cancelAnimationFrame(frame);
 try{stage??=build()}catch{return}
 const {renderer,rigs,scene,camera}=stage;
 renderer.domElement.className='bayGlass';host.prepend(renderer.domElement);
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let last=-100;
 function spin(ms){
  if(!host.isConnected||!host.closest('dialog[open]')||host.closest('[hidden]'))return;
  if(!reduce)frame=requestAnimationFrame(spin);
  if(ms-last<42)return;last=ms;
  rigs.forEach((g,i)=>g.rotation.y=.24+i*.14+(reduce?0:ms*.0014));
  renderer.render(scene,camera)
 }
 spin(0)
}
