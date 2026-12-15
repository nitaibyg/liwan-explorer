import {useMemo} from 'react';
import * as T from 'three';
import {type Model,type Segment,slice,closedPaths} from './geometry';
export interface DrawingOptions {floor:number;cutHeight:number;section:number;sectionAxis:'x'|'z';elevation:'South'|'North'|'East'|'West';dimensions:boolean;labels:boolean;roof:boolean;}
const linePath=(ss:Segment[])=>ss.map(s=>`M${s[0]} ${s[1]}L${s[2]} ${s[3]}`).join('');
function Dimension({x1,y1,x2,y2,label,offset=.7}:{x1:number;y1:number;x2:number;y2:number;label:string;offset?:number}){
 const horizontal=Math.abs(y2-y1)<.01;
 return <g className="dim" stroke="#757b76" strokeWidth=".016" fill="none">{horizontal?<><path d={`M${x1} ${y1}v${offset+.15}m0 -.15H${x2}m0 .15V${y2}`}/><path d={`M${x1-.08} ${y1+offset+.08}l.16 -.16M${x2-.08} ${y1+offset+.08}l.16 -.16`}/><text x={(x1+x2)/2} y={y1+offset-.12}>{label}</text></>:<><path d={`M${x1} ${y1}h${offset+.15}m-.15 0V${y2}m.15 0H${x2}`}/><text transform={`translate(${x1+offset+.3} ${(y1+y2)/2}) rotate(-90)`}>{label}</text></>}</g>;
}
function Scale({x,y}:{x:number;y:number}){return <g transform={`translate(${x} ${y})`}><path d="M0 0H4M0 -.1V.1M2 -.1V.1M4 -.1V.1" fill="none" stroke="#383e39" strokeWidth=".035"/><path d="M0 0H2" stroke="#383e39" strokeWidth=".1"/><text x="0" y=".42" className="scale-text">0</text><text x="2" y=".42" className="scale-text">2</text><text x="4" y=".42" className="scale-text">4 m</text></g>}
function projectedEdges(m:Model,axis:'x'|'z',side:number,sectionAt?:number):string{
 const output:Segment[]=[];
 const parts=m.parts.filter(p=>p.kind!=='site'&&p.kind!=='glass');
 const meshes=parts.map(p=>new T.Mesh(p.geometry,new T.MeshBasicMaterial({side:T.DoubleSide})));
 meshes.forEach(o=>o.updateMatrixWorld());
 const ray=new T.Raycaster(),direction=axis==='z'?new T.Vector3(0,0,-side):new T.Vector3(-side,0,0);
 for(const part of parts){const edges=new T.EdgesGeometry(part.geometry,24),a=edges.getAttribute('position');
 for(let i=0;i<a.count;i+=2){const v=new T.Vector3().fromBufferAttribute(a,i),w=new T.Vector3().fromBufferAttribute(a,i+1),mid=v.clone().add(w).multiplyScalar(.5);
 if(sectionAt!==undefined){if(side*(mid[axis]-sectionAt)>0)continue;}
 else {const origin=mid.clone();origin[axis]=side*1000;ray.set(origin,direction);const first=ray.intersectObjects(meshes,false)[0];if(first&&first.point.distanceTo(mid)>.06)continue;}
 output.push(axis==='z'?[v.x,-v.y,w.x,-w.y]:[v.z,-v.y,w.z,-w.y]);
 }edges.dispose();}
 meshes.forEach(m=>(m.material as T.Material).dispose());return linePath(output);
}
export function Drawing({model:m,type,options:o,id}:{model:Model;type:'plan'|'section'|'elevation';options:DrawingOptions;id?:string}){
 const data=useMemo(()=>{
 if(type==='plan'){
 const at=m.p.elevation+o.floor*(m.p.height+m.p.slab)+o.cutHeight;
 return {paths:m.parts.filter(p=>p.kind==='wall'&&p.floor===o.floor).map(p=>closedPaths(slice(p.geometry,'y',at,v=>[v.x,v.z]))),outline:'',width:m.totalWidth,height:m.maxDepth,base:0};
 }
 const isSection=type==='section',axis=isSection?o.sectionAxis:(o.elevation==='South'||o.elevation==='North'?'z':'x');
 const max=axis==='z'?m.maxDepth:m.totalWidth,at=o.section*max;
 const project=(v:T.Vector3):[number,number]=>axis==='z'?[v.x,-v.y]:[v.z,-v.y];
 const paths=isSection?m.parts.filter(p=>(o.roof||p.kind!=='roof')&&p.kind!=='site').map(p=>closedPaths(slice(p.geometry,axis,at,project))):[];
 const side=isSection?-1:(o.elevation==='South'||o.elevation==='West'?-1:1);
 return {paths,outline:projectedEdges(m,axis,side,isSection?at:undefined),width:axis==='z'?m.totalWidth:m.maxDepth,height:m.top,base:-m.top};
 },[m,type,o.floor,o.cutHeight,o.section,o.sectionAxis,o.elevation,o.roof]);
 const margin=type==='plan'?2.3:1.8;
 const viewBox=type==='plan'?`${-margin} ${-margin} ${data.width+margin*2} ${data.height+margin*2+1.2}`:`${-margin} ${data.base-margin} ${data.width+margin*2} ${data.height+margin*2+1}`;
 return <svg id={id} className={`architectural-drawing ${type}`} xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} role="img" aria-label={type==='plan'?'Geometric architectural floor plan':type==='section'?'Mesh intersection architectural section':`${o.elevation} elevation`}>
 <rect x="-1000" y="-1000" width="2000" height="2000" fill="#f8f7f3"/>
 {type==='plan'?<>
 <g fill="none" stroke="#9aa097" strokeWidth=".025" strokeDasharray=".14 .11">{m.spaces.filter(s=>s.floor===o.floor).map((s,i)=><rect key={i} x={s.x} y={s.z} width={s.w} height={s.d}/>)}</g>
 <g fill="#363d36" stroke="#363d36" strokeWidth=".015" fillRule="evenodd">{data.paths.map((p,i)=><path key={i} d={p}/>)}</g>
 <g fill="none" stroke="#575f54" strokeWidth=".025">{m.openings.filter(a=>a.floor===o.floor&&a.bottom<m.p.elevation+o.floor*(m.p.height+m.p.slab)+o.cutHeight&&a.bottom+a.h>m.p.elevation+o.floor*(m.p.height+m.p.slab)+o.cutHeight).map((a,i)=>{
 const {x,z,w,axis,type}=a,t=(axis==='z'?m.p.partition:m.p.wall);
 if(type==='window')return <path key={i} d={axis==='x'?`M${x-w/2} ${z+t/2}h${w}m${-w} -.07h${w}`:`M${x+t/2} ${z-w/2}v${w}m-.07 ${-w}v${w}`}/>;
 if(type==='arch')return <path key={i} strokeDasharray=".12 .1" d={`M${x-w/2} ${z+t/2}h${w}`}/>;
 return <g key={i} transform={`translate(${x} ${z}) rotate(${axis==='x'?0:90})`}><path d={`M${-w/2} 0v${w}A${w} ${w} 0 0 0 ${w/2} 0`} strokeWidth=".022"/><path d={`M${-w/2} 0v${w}`} strokeWidth=".04"/></g>;
 })}</g>
 {o.labels&&<g className="room-labels">{m.spaces.filter(s=>s.floor===o.floor).map((s,i)=><g key={i}><text x={s.x+s.w/2} y={s.z+s.d/2-.08}>{s.name}</text><text className="area-label" x={s.x+s.w/2} y={s.z+s.d/2+.35}>{(s.w*s.d).toFixed(1)} m²</text></g>)}</g>}
 <g stroke="#869b68" strokeWidth=".035" fill="none" strokeDasharray=".2 .1">{o.sectionAxis==='z'?<path d={`M-1 ${o.section*m.maxDepth}H${m.totalWidth+1}`}/>:<path d={`M${o.section*m.totalWidth} -1V${m.maxDepth+1}`}/>}</g>
 <g className="section-label"><text x={o.sectionAxis==='z'?-.75:o.section*m.totalWidth} y={o.sectionAxis==='z'?o.section*m.maxDepth-.2:-.9}>A</text><text x={o.sectionAxis==='z'?m.totalWidth+.75:o.section*m.totalWidth} y={o.sectionAxis==='z'?o.section*m.maxDepth-.2:m.maxDepth+1.35}>A</text></g>
 {o.dimensions&&<><Dimension x1={0} y1={m.maxDepth+.25} x2={m.totalWidth} y2={m.maxDepth+.25} label={`${m.totalWidth.toFixed(2)} m`}/><Dimension x1={m.totalWidth+.2} y1={0} x2={m.totalWidth+.2} y2={m.maxDepth} label={`${m.maxDepth.toFixed(2)} m`}/><Dimension x1={m.hallX} y1={-.3} x2={m.hallEnd} y2={-.3} offset={-1} label={`${m.p.hallWidth.toFixed(2)}`}/></>}
 <g transform={`translate(${m.totalWidth+.8} -1.25) rotate(${-m.p.orientation})`}><path d="M0 .6V-.3L-.13 0M0 -.3L.13 0" stroke="#58654e" strokeWidth=".035" fill="none"/><text y="-.5" className="scale-text">N</text></g>
 <Scale x={0} y={m.maxDepth+2.15}/>
 </>:<>
 <path d={data.outline} fill="none" stroke={type==='section'?'#adb1a8':'#555e52'} strokeWidth={type==='section'?'.018':'.026'}/>
 <g fill="#3e453d" stroke="#30372e" strokeWidth=".02" fillRule="evenodd">{data.paths.map((p,i)=><path key={i} d={p}/>)}</g>
 <path d={`M-1 0H${data.width+1}`} stroke="#596052" strokeWidth=".045"/>
 {Array.from({length:m.p.floors},(_,i)=>{const level=m.p.elevation+i*(m.p.height+m.p.slab);return <g key={i} stroke="#8a9086" strokeWidth=".015"><path d={`M-.6 ${-level}H${data.width+.6}`} strokeDasharray=".15 .1"/><text x="-.65" y={-level-.12} className="level-label">+{level.toFixed(2)}</text></g>;})}
 {o.dimensions&&<Dimension x1={data.width+.1} y1={-m.p.elevation} x2={data.width+.1} y2={-(m.p.elevation+m.p.height)} label={`${m.p.height.toFixed(2)} m`}/>}
 <Scale x={0} y={.85}/>
 </>}
 </svg>;
}
