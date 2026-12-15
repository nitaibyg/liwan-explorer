export type Roof = 'Flat' | 'Barrel vault' | 'Cross vault' | 'Dome' | 'Pitched';
export interface Params {
 width:number; depth:number; height:number; floors:number; wall:number; partition:number; slab:number; elevation:number;
 hallWidth:number; hallDepth:number; hallHeight:number; hallPosition:number; setback:number; openness:number; arches:number; archWidth:number; archHeight:number; archRise:number; pier:number; roofOffset:number;
 leftWidth:number; rightWidth:number; leftDepth:number; rightDepth:number; leftRooms:number; rightRooms:number; partitionPosition:number; doorPosition:number; doorWidth:number; doorHeight:number; windows:number; windowWidth:number; windowHeight:number; windowPosition:number; rearRooms:number; symmetry:boolean;
 hallRoof:Roof; wingRoof:Roof; vaultHeight:number; curvature:number; roofOrientation:number; roofThickness:number; domeRatio:number; overhang:number;
 courtyardWidth:number; courtyardDepth:number; courtyardWall:number; enclosure:boolean; entrance:number; platform:number; steps:number; orientation:number;
 bays:number; units:number; doubleHeight:boolean; axis:boolean; boundaries:number;
}
export const defaults:Params={width:14,depth:9,height:3.6,floors:1,wall:.45,partition:.3,slab:.22,elevation:.45,hallWidth:4,hallDepth:8.55,hallHeight:3.6,hallPosition:0,setback:0,openness:1,arches:1,archWidth:3.5,archHeight:3.05,archRise:1.15,pier:.35,roofOffset:0,leftWidth:4.25,rightWidth:4.25,leftDepth:9,rightDepth:9,leftRooms:2,rightRooms:2,partitionPosition:.5,doorPosition:.5,doorWidth:1,doorHeight:2.4,windows:2,windowWidth:.95,windowHeight:1.4,windowPosition:.5,rearRooms:0,symmetry:true,hallRoof:'Barrel vault',wingRoof:'Flat',vaultHeight:1.2,curvature:1,roofOrientation:0,roofThickness:.2,domeRatio:1,overhang:.12,courtyardWidth:17,courtyardDepth:7,courtyardWall:1.25,enclosure:false,entrance:.5,platform:.8,steps:3,orientation:0,bays:1,units:1,doubleHeight:false,axis:false,boundaries:1};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export const limits:Partial<Record<keyof Params,[number,number,number]>>={width:[6,24,.1],depth:[4,20,.1],height:[2.5,6,.05],floors:[1,3,1],wall:[.2,1,.05],partition:[.15,.6,.05],slab:[.12,.5,.01],elevation:[0,1.5,.05],hallWidth:[1.5,12,.1],hallDepth:[2,20,.1],hallHeight:[2.5,9,.05],hallPosition:[-.8,.8,.05],setback:[0,3,.1],openness:[0,1,.05],arches:[1,5,1],archWidth:[.6,6,.1],archHeight:[1.8,5,.05],archRise:[.1,2.5,.05],pier:[.15,1,.05],roofOffset:[0,2,.05],leftWidth:[1.2,10,.1],rightWidth:[1.2,10,.1],leftDepth:[3,20,.1],rightDepth:[3,20,.1],leftRooms:[1,4,1],rightRooms:[1,4,1],partitionPosition:[.25,.75,.05],doorPosition:[.2,.8,.05],doorWidth:[.65,1.8,.05],doorHeight:[1.9,3,.05],windows:[0,4,1],windowWidth:[.4,1.8,.05],windowHeight:[.5,2.4,.05],windowPosition:[.15,.85,.05],rearRooms:[0,3,1],vaultHeight:[.25,3,.05],curvature:[.5,2,.05],roofOrientation:[0,1,1],roofThickness:[.1,.6,.02],domeRatio:[.4,1.8,.05],overhang:[0,.8,.05],courtyardWidth:[6,36,.5],courtyardDepth:[2,16,.5],courtyardWall:[.4,2.5,.05],entrance:[.1,.9,.05],platform:[0,2,.1],steps:[1,8,1],orientation:[0,355,5],bays:[1,4,1],units:[1,3,1],boundaries:[0,1,.05]};
export function normalize(raw:Params):Params {
 const p={...defaults,...raw};
 for(const [key,range] of Object.entries(limits)) {const k=key as keyof Params; const [lo,hi,step]=range!; let v=Number(p[k]);if(!Number.isFinite(v))v=Number(defaults[k]);if(step===1)v=Math.round(v);(p as any)[k]=clamp(v,lo,hi);}
 for(const k of ['hallRoof','wingRoof'] as const)if(!['Flat','Barrel vault','Cross vault','Dome','Pitched'].includes(p[k]))p[k]=defaults[k];
 for(const k of ['symmetry','doubleHeight','enclosure','axis'] as const)p[k]=Boolean(p[k]);
 p.width=Math.max(p.width,2*p.wall+2*p.partition+3.6);
 const available=p.width-2*p.wall-2*p.partition;
 p.hallWidth=clamp(p.hallWidth,1.2,available-2.4);
 const wings=available-p.hallWidth;
 p.leftWidth=p.symmetry?wings/2:clamp(wings*(.5+p.hallPosition*.45),1.2,wings-1.2);p.rightWidth=wings-p.leftWidth;
 p.leftDepth=clamp(p.leftDepth,3,p.depth);p.rightDepth=p.symmetry?p.leftDepth:clamp(p.rightDepth,3,p.depth);
 const roomLimit=(depth:number)=>Math.max(1,Math.floor((depth+(p.bays-1)*2.4-2*p.wall+p.partition)/(1.1+p.partition)));
 p.leftRooms=Math.min(p.leftRooms,roomLimit(p.leftDepth));p.rightRooms=p.symmetry?p.leftRooms:Math.min(p.rightRooms,roomLimit(p.rightDepth));
 const partitionMin=Math.max(...[p.leftRooms===2?p.leftDepth:100,p.rightRooms===2?p.rightDepth:100].map(d=>(1.1+p.partition/2)/(d+(p.bays-1)*2.4-2*p.wall)));
 if(p.leftRooms===2||p.rightRooms===2)p.partitionPosition=clamp(p.partitionPosition,Math.min(.5,partitionMin),Math.max(.5,1-partitionMin));
 p.hallDepth=clamp(p.hallDepth,Math.min(2.5,p.depth-.2),p.depth-p.wall);
 p.setback=Math.min(p.setback,p.hallDepth-1.8);
 p.doorHeight=Math.min(p.doorHeight,p.height-.25);
 p.archHeight=Math.min(p.archHeight,p.hallHeight-.15);p.archRise=Math.min(p.archRise,p.archHeight-.5);
 return p;
}
export function change(p:Params,key:keyof Params,value:any):Params{
 const next={...p,[key]:value};
 if(key==='leftWidth'||key==='rightWidth'){
  const other=key==='leftWidth'?'rightWidth':'leftWidth';
  next.width=2*p.wall+2*p.partition+p.hallWidth+Number(value)+(p.symmetry?Number(value):p[other]);
  next.hallPosition=p.symmetry?0:((key==='leftWidth'?Number(value):p.leftWidth)/(Number(value)+p[other])-.5)/.45;
 }
 if(key==='depth'){if(p.leftDepth===p.depth)next.leftDepth=value;if(p.rightDepth===p.depth)next.rightDepth=value; if(p.hallDepth>=p.depth-p.wall-.01)next.hallDepth=Number(value)-p.wall;}
 if(p.symmetry&&key==='leftDepth')next.rightDepth=value;
 if(key==='hallPosition'&&Number(value)!==0)next.symmetry=false;
 return normalize(next);
}
export const presets:{name:string;note:string;values:Partial<Params>}[]=[
 {name:'Traditional Liwan',note:'Three parts. One shared threshold.',values:{}},
 {name:'Extended Liwan',note:'A deeper sequence of inhabited bays.',values:{depth:14,leftDepth:14,rightDepth:14,hallDepth:13.55,leftRooms:3}},
 {name:'Enclosed central hall',note:'The threshold becomes an interior.',values:{openness:0,hallRoof:'Cross vault',rearRooms:1,hallDepth:6}},
 {name:'Courtyard house',note:'An outdoor room completes the house.',values:{enclosure:true,courtyardDepth:9,courtyardWidth:18,courtyardWall:1.7,hallRoof:'Cross vault'}},
 {name:'Asymmetrical Liwan',note:'A balanced type, deliberately displaced.',values:{symmetry:false,hallPosition:-.4,rightDepth:6,rightRooms:1,leftRooms:3}},
 {name:'Double-height Liwan',note:'A vertical space between inhabited wings.',values:{floors:2,doubleHeight:true,hallHeight:3.6,hallRoof:'Barrel vault',wingRoof:'Flat'}},
 {name:'Contemporary Liwan',note:'A generous hall and a lighter boundary.',values:{width:19,hallWidth:8,wall:.25,partition:.2,hallRoof:'Flat',wingRoof:'Flat',windows:3,archRise:.15,arches:2,archWidth:3.5,boundaries:.65}},
 {name:'Spatial experiment',note:'Repeated halls, independent volumes.',values:{symmetry:false,hallPosition:.35,units:2,bays:2,hallRoof:'Dome',wingRoof:'Barrel vault',rightDepth:6,hallWidth:5,openness:.7,roofOffset:.6}}
];
