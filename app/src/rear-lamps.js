import * as T from 'three';

// Probe only the rigid shell, once per model. Never attach a lamp to a
// spinning wheel, an exhaust effect, or the driver. Coordinates are kart-local.
const fittings=new Map();
function findPair(body){
  const shell=[];
  body.updateWorldMatrix(true,true);
  body.traverse(o=>{
    if(!o.isMesh || !o.visible || o.isSkinnedMesh)return;
    for(let n=o;n&&n!==body;n=n.parent){
      if(/wheel|tire|tyre|rim|exhaust|driver|flame/i.test(n.name)||n.userData.isDriver)return;
    }
    shell.push(o);
  });
  const caster=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1),0,4);
  const depth=(x,y)=>{
    caster.ray.origin.set(x,y,-3);
    const hit=caster.intersectObjects(shell,false)[0];
    return hit?.point.z;
  };
  for(const y of [.78,.63,.92]){
    for(const x of [.39,.28]){
      const pair=[];
      for(const sign of [-1,1]){
        const left=depth(sign*x-.12,y),right=depth(sign*x+.12,y),mid=depth(sign*x,y);
        if(![left,right,mid].every(z=>Number.isFinite(z)&&z<.24)||Math.abs(right-left)>.15||Math.abs(mid-(left+right)/2)>.06)break;
        pair.push({x:sign*x,y,z:Math.min(mid,(left+right)/2)-.046,yaw:-Math.atan2(right-left,.24)});
      }
      if(pair.length===2&&Math.abs(pair[0].z-pair[1].z)<.17)return pair;
    }
  }
  return [];
}
let lens,geometry;
export function fitLamps(kart,model,texture){
  if(!kart.customBody||model>9||model===8)return;
  if(!fittings.has(model))fittings.set(model,findPair(kart.customBody));
  const pair=fittings.get(model);
  if(!pair.length)return;
  if(!lens){
    lens=texture(192,72,c=>{
      c.fillStyle='#070c19';c.fillRect(0,0,192,72);
      const g=c.createLinearGradient(0,6,0,66);
      for(const [t,v] of [[0,'#fa654c'],[.35,'#ff261b'],[.7,'#e60920'],[1,'#720916']])g.addColorStop(t,v);
      c.fillStyle=g;c.fillRect(5,5,182,62);
      for(let j=0;j<6;j++){
        c.fillStyle='#ffe5bf';c.fillRect(j*29+12,22,22,17);
        c.fillStyle='#ff7960';c.fillRect(j*29+12,42,22,8);
      }
    });
    geometry=new T.PlaneGeometry(.34,.124);
  }
  const material=new T.MeshBasicMaterial({map:lens,toneMapped:false});
  const mesh=new T.InstancedMesh(geometry,material,2);
  const temp=new T.Object3D();
  pair.forEach(({x,y,z,yaw},j)=>{
    temp.position.set(x,y,z);temp.rotation.y=Math.PI+yaw;temp.updateMatrix();mesh.setMatrixAt(j,temp.matrix);
  });
  mesh.name='Rear running lights';kart.add(mesh);
  return {update(brake){material.color.setScalar(brake?2.8:.68)},dispose(){mesh.dispose();material.dispose()}};
}
