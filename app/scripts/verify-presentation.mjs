import {ROUTES} from '../src/route.js';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {roadGeometry,courseLine} from '../src/presentation.js';
const path=(d,l)=>({x:d,z:l});
const geo=roadGeometry(path,10,1200,240,26);
assert.equal(geo.attributes.position.count,482);
assert.equal(geo.attributes.uv.count,482);
assert.equal(geo.index.count,1440);
assert.equal(geo.attributes.uv.getY(481),26);
assert.equal(geo.attributes.uv.getX(1),2);
assert.equal(geo.attributes.normal.getY(0),1);
const a=geo.index.getX(0),b=geo.index.getX(1),c=geo.index.getX(2),p=geo.attributes.position;
const crossY=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));assert.ok(crossY>0,'road must face upward');
for(const route of ROUTES){const t={route};const start=courseLine(t,0),end=courseLine(t,1200);assert.ok(Math.hypot(start[0]-end[0],start[1]-end[1])<1e-9);}
for(const name of ['coast','harbor','canyon']){const url=new URL('../public/assets/courses/'+name+'.svg',import.meta.url);assert.ok(existsSync(url));assert.match(readFileSync(url,'utf8'),/<svg/);}
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');for(const id of ['courseHero','heroTitle','heroDescription','heroLevel','heroSpec','heroTime','courseMap','raceProgress'])assert.ok(html.includes('id="'+id+'"'));
console.log('Presentation checks passed: asphalt UVs, upward geometry, 20 course maps, 3 artwork assets, all UI bindings');