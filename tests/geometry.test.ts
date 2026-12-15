import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {defaults,normalize,change,presets,limits,type Params,type Roof} from '../src/parameters';
import {generate,slice,closedPaths,disposeModel,roofGeometry,roofHeight} from '../src/geometry';

test('three-part house has two inhabited wings and an open central hall',()=>{
 const m=generate(normalize(defaults));assert.equal(m.spaces.filter(s=>s.name==='LIWAN').length,1);assert.equal(m.spaces.filter(s=>s.name.includes('ROOM')).length,4);assert.ok(m.stats['Semi-open area']>0);assert.ok(Math.abs(m.stats['Enclosed area']+m.stats['Semi-open area']-m.spaces.reduce((s,r)=>s+r.w*r.d,0))<1e-6);disposeModel(m);
});
test('facade arch and internal doorways are actual empty space, surrounded by solid masonry',()=>{
 const m=generate(normalize(defaults));const walls=m.parts.filter(p=>p.kind==='wall').map(p=>{const mesh=new T.Mesh(p.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.updateMatrixWorld();return mesh;});
 const ray=new T.Raycaster(new T.Vector3(m.hallX+m.p.hallWidth/2,m.p.elevation+1.65,-1),new T.Vector3(0,0,1),0,1.5);
 assert.equal(ray.intersectObjects(walls).length,0,'front arch should be traversable');
 ray.set(new T.Vector3(m.hallX-.2,m.p.elevation+1.65,-1),new T.Vector3(0,0,1));assert.ok(ray.intersectObjects(walls).length>0,'arch pier should be solid');
 const door=m.openings.find(o=>o.type==='door'&&o.axis==='z')!;assert.ok(door);ray.far=1;ray.set(new T.Vector3(door.x-.4,m.p.elevation+1.5,door.z),new T.Vector3(1,0,0));assert.equal(ray.intersectObjects(walls).length,0,'wing doorway should be traversable');
 walls.forEach(w=>(w.material as T.Material).dispose());disposeModel(m);
});
test('plan cuts form closed poche contours and change above window heads',()=>{
 const m=generate(normalize(defaults)),wall=m.parts.find(p=>p.kind==='wall')!;
 const low=slice(wall.geometry,'y',m.p.elevation+1.2,v=>[v.x,v.z]),high=slice(wall.geometry,'y',m.p.elevation+3.3,v=>[v.x,v.z]);
 assert.ok(low.length>0);assert.ok(closedPaths(low).includes('Z'));assert.notEqual(closedPaths(low),closedPaths(high));disposeModel(m);
});
test('each roof is a closed shell with interior and exterior surfaces and measurable thickness',()=>{
 for(const type of ['Flat','Barrel vault','Cross vault','Dome','Pitched'] as Roof[]){
 const g=roofGeometry(0,0,4,8,3,type,defaults);const cut=slice(g,'z',3.137,v=>[v.x,v.y]);assert.ok(cut.length>0);assert.ok(closedPaths(cut).includes('Z'),type);g.computeBoundingBox();const box=g.boundingBox!;assert.ok(Math.abs(box.min.y-3)<1e-5);assert.ok(Math.abs(box.max.y-(3+roofHeight(type,.5,.5,defaults)+defaults.roofThickness))<1e-4);g.dispose();
 }
});
test('symmetry, independent wing edits, and undo-compatible immutable updates',()=>{
 const a=change(normalize(defaults),'leftWidth',5);assert.equal(a.leftWidth,a.rightWidth);assert.notEqual(a.width,defaults.width);assert.equal(defaults.width,14);
 const b=change(change(a,'symmetry',false),'rightWidth',3);assert.ok(Math.abs(b.rightWidth-3)<1e-6);assert.ok(Math.abs(b.leftWidth-5)<1e-6);
});
test('all presets use finite geometry and valid spatial extents',()=>{
 for(const preset of presets){const p=normalize({...defaults,...preset.values}),m=generate(p);assert.ok(m.parts.length>0);for(const part of m.parts){const pos=part.geometry.getAttribute('position');for(let i=0;i<pos.count;i++)assert.ok(Number.isFinite(pos.getX(i))&&Number.isFinite(pos.getY(i))&&Number.isFinite(pos.getZ(i)),preset.name);}for(const space of m.spaces)assert.ok(space.w>0&&space.d>0,preset.name);disposeModel(m);}
});
test('extreme and seeded random parameters preserve geometry and accounting invariants',()=>{
 let seed=317;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<45;i++){const raw={...defaults};for(const [key,range] of Object.entries(limits)){const [lo,hi]=range!;(raw as any)[key]=i===0?lo:i===1?hi:lo+(hi-lo)*random();}raw.symmetry=i%2===0;raw.doubleHeight=i%3===0;raw.rearRooms=2;raw.hallRoof=(['Flat','Barrel vault','Cross vault','Dome','Pitched'] as Roof[])[i%5];
 const p=normalize(raw),m=generate(p);assert.ok(p.leftWidth>=1.199&&p.rightWidth>=1.199);assert.ok(Math.abs(p.width-(2*p.wall+2*p.partition+p.leftWidth+p.hallWidth+p.rightWidth))<1e-6);for(const v of Object.values(m.stats))assert.ok(Number.isFinite(v)&&v>=0);
 for(const part of m.parts){part.geometry.computeBoundingBox();const b=part.geometry.boundingBox!;assert.ok(Number.isFinite(b.min.x)&&Number.isFinite(b.max.y));assert.ok(b.max.x>=b.min.x&&b.max.y>=b.min.y&&b.max.z>=b.min.z);}
 for(const s of m.spaces)assert.ok(s.w>0&&s.d>0);disposeModel(m);
 }
});
test('double-height hall omits intermediate hall slabs and partitions',()=>{
 const a=generate(normalize({...defaults,floors:2,doubleHeight:false})),b=generate(normalize({...defaults,floors:2,doubleHeight:true}));assert.equal(a.spaces.filter(s=>s.name==='LIWAN').length,2);assert.equal(b.spaces.filter(s=>s.name==='LIWAN').length,1);assert.ok(b.parts.filter(p=>p.kind==='slab').length<a.parts.filter(p=>p.kind==='slab').length);disposeModel(a);disposeModel(b);
});
