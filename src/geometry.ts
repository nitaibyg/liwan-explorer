import * as T from 'three';
import {type Params,type Roof} from './parameters';
export type Kind='wall'|'roof'|'slab'|'site'|'glass';
export interface Part {id:string;kind:Kind;floor:number;geometry:T.BufferGeometry;}
export interface Space {name:string;x:number;z:number;w:number;d:number;floor:number;semi:boolean;unit:number;}
export interface Opening {x:number;z:number;w:number;h:number;bottom:number;axis:'x'|'z';type:'door'|'window'|'arch';floor:number;}
export interface Model {parts:Part[];spaces:Space[];openings:Opening[];p:Params;hallX:number;hallEnd:number;stride:number;totalWidth:number;maxDepth:number;top:number;stats:Record<string,number>;}
interface Hole {u:number;w:number;h:number;bottom:number;rise:number;type:Opening['type'];}
const TAU=Math.PI*2;
function outline(w:number,h:number,bottom=0,rise=0,u=0):T.Vector2[]{
 const top=bottom+h, spring=top-rise;
 const out=[new T.Vector2(u-w/2,bottom),new T.Vector2(u+w/2,bottom),new T.Vector2(u+w/2,spring)];
 if(rise>0)for(let i=1;i<=32;i++){const a=i*Math.PI/32;out.push(new T.Vector2(u+w/2*Math.cos(a),spring+rise*Math.sin(a)));}
 else out.push(new T.Vector2(u-w/2,top));
 return out;
}
export function roofHeight(type:Roof,u:number,v:number,p:Params):number{
 const a=Math.max(0,1-(2*u-1)**2), b=Math.max(0,1-(2*v-1)**2);
 const vault=(s:number)=>Math.pow(s,.5*p.curvature)*p.vaultHeight;
 if(type==='Flat')return 0;
 if(type==='Barrel vault')return vault(p.roofOrientation?b:a);
 if(type==='Cross vault')return Math.max(vault(a),vault(b));
 if(type==='Dome')return vault(a*b)*p.domeRatio;
 return (1-Math.abs(2*(p.roofOrientation?u:v)-1))*p.vaultHeight;
}
export function roofGeometry(x:number,z:number,w:number,d:number,y:number,type:Roof,p:Params):T.BufferGeometry{
 const n=type==='Flat'?1:32, verts:number[]=[],indices:number[]=[];
 for(let layer=0;layer<2;layer++)for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)verts.push(x+w*i/n,y+roofHeight(type,i/n,j/n,p)+layer*p.roofThickness,z+d*j/n);
 const m=(n+1)**2;
 const quad=(a:number,b:number,c:number,e:number)=>indices.push(a,b,c,a,c,e);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const a=j*(n+1)+i,b=a+1,c=b+n+1,e=a+n+1;quad(a,b,c,e);quad(a+m,e+m,c+m,b+m);
 }
 for(let i=0;i<n;i++){
 quad(i,i+m,i+1+m,i+1);let a=n*(n+1)+i;quad(a,a+1,a+1+m,a+m);
 a=i*(n+1);quad(a,a+n+1,a+n+1+m,a+m);a=i*(n+1)+n;quad(a,a+m,a+n+1+m,a+n+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function generate(p:Params):Model {
 const parts:Part[]=[],spaces:Space[]=[],openings:Opening[]=[];
 const t=p.wall,it=p.partition,W=p.width,D=p.depth+(p.bays-1)*2.4;
 const hx=t+p.leftWidth+it,he=hx+p.hallWidth,stride=W+.6,totalWidth=stride*p.units-.6;
 const hallD=p.axis?D-t:Math.min(p.hallDepth+(p.bays-1)*2.4,D-t);
 const hallH=p.doubleHeight?(p.height+p.slab)*p.floors-p.slab:p.hallHeight;
 let id=0;
 const add=(kind:Kind,floor:number,g:T.BufferGeometry)=>parts.push({id:`${kind}-${id++}`,kind,floor,geometry:g});
 const box=(kind:Kind,floor:number,x:number,y:number,z:number,w:number,h:number,d:number)=>{if(Math.min(w,h,d)<=.001)return;const g=new T.BoxGeometry(w,h,d);g.translate(x+w/2,y+h/2,z+d/2);add(kind,floor,g);};
 const wall=(floor:number,x:number,z:number,length:number,height:number,thick:number,axis:'x'|'z',holes:Hole[]=[],base=0)=>{
 if(length<.03||height<.03||thick<.015)return;
 const s=new T.Shape([new T.Vector2(0,0),new T.Vector2(length,0),new T.Vector2(length,height),new T.Vector2(0,height)]);
 for(const h of holes){const hw=Math.min(h.w,length-.16);const center=Math.max(hw/2+.06,Math.min(length-hw/2-.06,h.u)); const heightH=Math.min(h.h,height-h.bottom-.08);if(heightH<=.1||hw<=.1)continue;
 // A tiny sill below the finished floor keeps the contour manifold while the opening is walkable.
 const bottom=Math.max(.002,h.bottom);const path=new T.Path(outline(hw,heightH,bottom,Math.min(h.rise,heightH-.1),center));s.holes.push(path);
 openings.push({x:axis==='x'?x+center:x,z:axis==='z'?z+center:z,w:hw,h:heightH,bottom:base+bottom,axis,type:h.type,floor});
 }
 const g=new T.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,curveSegments:32});
 if(axis==='z'){g.rotateY(-Math.PI/2);g.translate(x+thick,base,z);}else g.translate(x,base,z);add('wall',floor,g);
 };
 for(let unit=0;unit<p.units;unit++){
 const ox=unit*stride;
 const roomDefs=[{x:t,w:p.leftWidth,d:p.leftDepth+(p.bays-1)*2.4,n:p.leftRooms,side:0},{x:he+it,w:p.rightWidth,d:p.rightDepth+(p.bays-1)*2.4,n:p.rightRooms,side:1}];
 for(let f=0;f<p.floors;f++){
 const base=p.elevation+f*(p.height+p.slab);
 for(const r of roomDefs){
 const start=ox+r.x, rd=Math.min(r.d,D),innerD=rd-2*t;
 const wingX=ox+(r.side?he:0),wingWidth=r.side?W-he:hx;
 box('slab',f,wingX,base-p.slab,0,wingWidth,p.slab,rd);
 const cuts=Array.from({length:r.n+1},(_,i)=>i===0?t:i===r.n?rd-t:t+innerD*(r.n===2?p.partitionPosition:i/r.n));
 const doorHoles:Hole[]=[];
 for(let i=0;i<r.n;i++){
 const z0=cuts[i]+(i>0?it/2:0),z1=cuts[i+1]-(i<r.n-1?it/2:0),depth=z1-z0;
 spaces.push({name:`${r.side?'EAST':'WEST'} ROOM ${i+1}`,x:start,z:z0,w:r.w,d:Math.max(.1,depth),floor:f,semi:false,unit});
 const pos=z0+depth*p.doorPosition;
 if(pos>p.setback+.6&&pos<hallD-.6)doorHoles.push({u:pos,w:Math.min(p.doorWidth,depth-.25),h:p.doorHeight,bottom:0,rise:.4,type:'door'});
 if(i<r.n-1)wall(f,start,cuts[i+1]-it/2,r.w,p.height,it,'x',[{u:r.w*p.doorPosition,w:Math.min(p.doorWidth,r.w-.25),h:p.doorHeight,bottom:0,rise:.4,type:'door'}],base);
 }
 const winH=Math.min(p.windowHeight,p.height-1.2);
 const wins=(length:number,n:number):Hole[]=>Array.from({length:n},(_,i)=>({u:length*(i+1)/(n+1)+(p.windowPosition-.5)*length/(n+1),w:Math.min(p.windowWidth,length/(n+1)-.25),h:winH,bottom:Math.min(1.05,p.height-winH-.2),rise:.25,type:'window'}));
 wall(f,ox+(r.side?W-t:0),0,rd,p.height,t,'z',wins(rd,p.windows),base);
 wall(f,wingX,0,wingWidth,p.height,t,'x',wins(r.w+t+it,Math.min(p.windows,2)),base);
 wall(f,wingX,rd-t,wingWidth,p.height,t,'x',wins(r.w+t+it,Math.min(p.windows,2)),base);
 const boundaryH=p.height*p.boundaries;
 wall(f,ox+(r.side?he:hx-it),t,Math.max(.1,rd-2*t),boundaryH,it,'z',doorHoles.map(h=>({...h,u:h.u-t})),base);
 if(f===p.floors-1)add('roof',f,roofGeometry(wingX-(r.side?0:p.overhang),-p.overhang,wingWidth+p.overhang,rd+2*p.overhang,base+p.height,p.wingRoof,p));
 }
 // The central space has independent height and roof; double height removes intermediate slabs.
 if(f===0||!p.doubleHeight){
 const hh=p.doubleHeight?hallH:p.hallHeight;
 box('slab',f,ox+hx,base-p.slab,p.setback,p.hallWidth,p.slab,hallD-p.setback+t);
 spaces.push({name:'LIWAN',x:ox+hx,z:p.setback,w:p.hallWidth,d:hallD-p.setback,floor:f,semi:p.openness>.05,unit});
 wall(f,ox+hx-it,hallD,p.hallWidth+2*it,hh,t,'x',p.rearRooms>0?[{u:p.hallWidth/2+it,w:p.doorWidth,h:p.doorHeight,bottom:0,rise:.4,type:'door'}]:[],base);
 const len=p.hallWidth+2*it;
 const count=Math.max(1,Math.min(p.arches,Math.floor(len/(.65+p.pier))));
 const pitch=len/count; const fullWidth=Math.min(p.archWidth,pitch-p.pier);
 const openWidth=p.openness<=.05?Math.min(p.doorWidth,fullWidth):Math.max(.5,fullWidth*p.openness);
 wall(f,ox+hx-it,p.setback,len,hh,it,'x',Array.from({length:p.openness<=.05?1:count},(_,i)=>({u:p.openness<=.05?len/2:pitch*(i+.5),w:openWidth,h:p.archHeight,bottom:0,rise:p.archRise,type:'arch'})),base);
 if(f===p.floors-1||p.doubleHeight)add('roof',f,roofGeometry(ox+hx,p.setback-p.overhang,p.hallWidth,hallD-p.setback+t+2*p.overhang,base+hh+p.roofOffset,p.hallRoof,p));
 // Solid gable infill follows the underside of the actual vaulted roof.
 for(const [edgeZ,thickness] of [[p.setback,it],[hallD,t]]){
 const roofDepth=hallD-p.setback+t+2*p.overhang;
 const v=(edgeZ-p.setback+p.overhang)/roofDepth;
 const profile:T.Vector2[]=[new T.Vector2(0,0),new T.Vector2(p.hallWidth,0)];
 for(let i=32;i>=0;i--)profile.push(new T.Vector2(p.hallWidth*i/32,p.roofOffset+roofHeight(p.hallRoof,i/32,v,p)));
 if(profile.some(q=>q.y>.001)){const clean=profile.filter((q,i)=>i===0||q.distanceTo(profile[i-1])>.0001);const g=new T.ExtrudeGeometry(new T.Shape(clean),{depth:thickness,bevelEnabled:false});g.translate(ox+hx,base+hh,edgeZ);add('wall',f,g);}
 }
 const wingTop=p.doubleHeight?(p.height+p.slab)*p.floors-p.slab:p.height;
 if((f===p.floors-1||p.doubleHeight)&&hh+p.roofOffset>wingTop){for(const x of [hx-it,he])wall(f,ox+x,p.setback,hallD-p.setback,hh-wingTop+p.roofOffset,it,'z',[],base+wingTop);}
 }
 if(p.rearRooms&&D-t-hallD>1.3){const rd=D-t-hallD;
 box('slab',f,ox+hx,base-p.slab,hallD+t,p.hallWidth,p.slab,rd-t);
 for(let i=0;i<p.rearRooms;i++){
 const rw=p.hallWidth/p.rearRooms;spaces.push({name:`REAR ${i+1}`,x:ox+hx+rw*i,z:hallD+t,w:rw,d:rd-t,floor:f,semi:false,unit});
 if(i>0)wall(f,ox+hx+rw*i-it/2,hallD+t,rd-t,p.height,it,'z',[{u:(rd-t)/2,w:Math.min(p.doorWidth,rd-t-.2),h:p.doorHeight,bottom:0,rise:.3,type:'door'}],base);
 }
 wall(f,ox+hx-it,D-t,p.hallWidth+2*it,p.height,t,'x',[],base);
 if(f===p.floors-1)add('roof',f,roofGeometry(ox+hx,hallD+t,p.hallWidth,rd-t,base+p.height,p.wingRoof,p));
 }
 }
 // Platforms and shallow stair flights are tangible site geometry.
 box('site',-1,ox+hx-it,0,-p.platform,p.hallWidth+2*it,Math.max(.03,p.elevation-p.slab),p.platform);
 if(p.elevation>0&&p.platform>0)for(let i=0;i<p.steps;i++)box('site',-1,ox+hx-it,0,-p.platform-(p.steps-i)*.28,p.hallWidth+2*it,Math.max(.01,p.elevation-p.slab)*(i+1)/(p.steps+1),.28);
 }
 const cw=Math.max(p.courtyardWidth,totalWidth),cx=(totalWidth-cw)/2,cd=p.courtyardDepth;
 box('site',-1,cx,-.12,-cd,cw,.12,cd);
 if(p.enclosure){wall(-1,cx,-cd,cd,p.courtyardWall,t,'z');wall(-1,cx+cw-t,-cd,cd,p.courtyardWall,t,'z');const entrance=Math.max(1.5,Math.min(cw-1.5,cw*p.entrance));box('site',-1,cx,0,-cd,entrance-.75,p.courtyardWall,t);box('site',-1,cx+entrance+.75,0,-cd,cw-entrance-.75,p.courtyardWall,t);}
 const built=spaces.reduce((s,r)=>s+r.w*r.d,0),semi=spaces.filter(s=>s.semi).reduce((a,r)=>a+r.w*r.d,0),liwan=spaces.filter(s=>s.name==='LIWAN').reduce((a,r)=>a+r.w*r.d,0);
 const builtFootprint=parts.filter(s=>s.kind==='slab').reduce((a,s)=>{s.geometry.computeBoundingBox();const b=s.geometry.boundingBox!;return a+(b.max.x-b.min.x)*(b.max.z-b.min.z);},0);
 const volume=spaces.reduce((a,r)=>a+r.w*r.d*(r.name==='LIWAN'?hallH:p.height),0);
 let vaultCapacity=0;
 for(const room of spaces){if(room.name!=='LIWAN'&&room.floor!==p.floors-1)continue;if(room.name==='LIWAN'&&!p.doubleHeight&&room.floor!==p.floors-1)continue;const roof=room.name==='LIWAN'?p.hallRoof:p.wingRoof;let sum=0;const samples=16;for(let j=0;j<samples;j++)for(let i=0;i<samples;i++)sum+=roofHeight(roof,(i+.5)/samples,(j+.5)/samples,p);vaultCapacity+=sum/(samples*samples)*room.w*room.d;}
 let shellVolume=0;
 const va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3();
 for(const part of parts.filter(p=>p.kind!=='site'&&p.floor>=0)){let signed=0;const pos=part.geometry.getAttribute('position'),index=part.geometry.getIndex(),n=index?index.count:pos.count;for(let i=0;i<n;i+=3){va.fromBufferAttribute(pos,index?index.getX(i):i);vb.fromBufferAttribute(pos,index?index.getX(i+1):i+1);vc.fromBufferAttribute(pos,index?index.getX(i+2):i+2);signed+=va.dot(vb.cross(vc))/6;}shellVolume+=Math.abs(signed);}
 const facadeOpenings=openings.filter(o=>o.axis==='x'&&o.z<.01&&o.floor>=0).reduce((a,o)=>a+o.w*(o.h-(o.type==='arch'?p.archRise*(1-Math.PI/4):.25*(1-Math.PI/4))),0);
 return {parts,spaces,openings,p,hallX:hx,hallEnd:he,stride,totalWidth,maxDepth:D,top:p.elevation+Math.max((p.height+p.slab)*p.floors,p.doubleHeight?hallH:p.hallHeight+(p.floors-1)*(p.height+p.slab))+p.vaultHeight*Math.max(1,p.domeRatio)+p.roofOffset+p.roofThickness,
 stats:{'Built area':builtFootprint,'Enclosed area':built-semi,'Semi-open area':semi,'Liwan area':liwan,'Courtyard area':cw*cd,'Interior volume':volume+vaultCapacity,'Building volume':volume+vaultCapacity+shellVolume,'Hall / wings':liwan/Math.max(1,built-liwan),'Facade porosity':Math.min(1,facadeOpenings/(totalWidth*p.height*p.floors)),'Interior / exterior':built/(cw*cd)}};
}
export type Segment=[number,number,number,number];
export function slice(geometry:T.BufferGeometry,axis:'x'|'y'|'z',at:number,project:(v:T.Vector3)=>[number,number]):Segment[]{
 const pos=geometry.getAttribute('position'),ix=geometry.getIndex(),length=ix?ix.count:pos.count,lines:Segment[]=[],seen=new Set<string>();
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
 for(let i=0;i<length;i+=3){a.fromBufferAttribute(pos,ix?ix.getX(i):i);b.fromBufferAttribute(pos,ix?ix.getX(i+1):i+1);c.fromBufferAttribute(pos,ix?ix.getX(i+2):i+2);
 const hit:T.Vector3[]=[];for(const [u,v] of [[a,b],[b,c],[c,a]]){const du=u[axis]-at,dv=v[axis]-at;if(Math.abs(du)<1e-7)hit.push(u.clone());if(du*dv<0)hit.push(u.clone().lerp(v,du/(du-dv)));}
 const unique=hit.filter((v,i)=>hit.findIndex(u=>u.distanceToSquared(v)<1e-12)===i);
 if(unique.length===2){const p=project(unique[0]),q=project(unique[1]);const keys=[p.map(n=>n.toFixed(5)).join(','),q.map(n=>n.toFixed(5)).join(',')].sort();const key=keys.join('|');if(!seen.has(key)){lines.push([...p,...q]);seen.add(key);}}
 }return lines;
}
export function closedPaths(segments:Segment[]):string {
 const key=(x:number,y:number)=>`${x.toFixed(4)},${y.toFixed(4)}`;
 const edges=new Map<string,{to:string,p:[number,number],id:number}[]>(),coords=new Map<string,[number,number]>();
 segments.forEach(([x,y,a,b],id)=>{const k=key(x,y),j=key(a,b);coords.set(k,[x,y]);coords.set(j,[a,b]);edges.set(k,[...(edges.get(k)||[]),{to:j,p:[a,b],id}]);edges.set(j,[...(edges.get(j)||[]),{to:k,p:[x,y],id}]);});
 const used=new Set<number>();let path='';
 segments.forEach(([x,y],id)=>{if(used.has(id))return;let k=key(x,y),start=k,steps=0;path+=`M${x} ${y}`;while(steps++<=segments.length){const e=edges.get(k)?.find(e=>!used.has(e.id));if(!e)break;used.add(e.id);path+=`L${e.p[0]} ${e.p[1]}`;k=e.to;if(k===start){path+='Z';break;}}});return path;
}
export function disposeModel(m:Model){m.parts.forEach(p=>p.geometry.dispose());}
