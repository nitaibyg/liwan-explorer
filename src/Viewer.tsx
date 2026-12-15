import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {Model} from './geometry';
export interface ViewerOptions {roof:boolean;floor:number;allFloors:boolean;projection:'Axonometric'|'Perspective'|'Top';mode:'Study model'|'White model'|'Wireframe'|'Limestone'|'Concrete'|'Clay';walk:boolean;eye:number;fov:number;sectional:boolean;section:number;sectionAxis:'x'|'z';}
export interface ViewerAPI {png:()=>string;group:()=>T.Group|null;home:()=>void;}
interface Runtime {renderer:T.WebGLRenderer;scene:T.Scene;group:T.Group;orbit:OrbitControls;perspective:T.PerspectiveCamera;ortho:T.OrthographicCamera;camera:T.Camera;model?:Model;options:ViewerOptions;home:()=>void;}
export function Viewer({model,options,api,onWalkExit}:{model:Model;options:ViewerOptions;api:React.RefObject<ViewerAPI|null>;onWalkExit:()=>void}){
 const host=useRef<HTMLDivElement>(null),rt=useRef<Runtime|null>(null),[error,setError]=useState(''),[locked,setLocked]=useState(false);
 const latest=useRef({model,options,onWalkExit});latest.current={model,options,onWalkExit};
 useEffect(()=>{
 const el=host.current!;let renderer:T.WebGLRenderer;
 try{renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:false});}catch{setError('WebGL is unavailable. The geometric drawings and exports remain available; enable hardware acceleration for 3D.');return;}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor('#eaece6');renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;el.appendChild(renderer.domElement);
 const scene=new T.Scene();const group=new T.Group();scene.add(group);
 scene.add(new T.HemisphereLight(0xffffff,0xa3aa94,2.6));const sun=new T.DirectionalLight(0xfff9e9,3.4);sun.position.set(-20,35,-20);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-45;sun.shadow.camera.right=45;sun.shadow.camera.top=40;sun.shadow.camera.bottom=-40;sun.shadow.camera.far=120;sun.shadow.normalBias=.035;sun.shadow.bias=-.0001;sun.shadow.radius=4;scene.add(sun);
 const ground=new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshStandardMaterial({color:'#e6e8df',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.14;ground.receiveShadow=true;scene.add(ground);
 const grid=new T.GridHelper(180,180,'#cbd0c3','#dce0d5');grid.position.y=-.13;(grid.material as T.Material).transparent=true;(grid.material as T.Material).opacity=.5;scene.add(grid);
 const perspective=new T.PerspectiveCamera(40,1,.05,1000),ortho=new T.OrthographicCamera(-15,15,15,-15,.05,1000);
 const orbit=new OrbitControls(ortho,renderer.domElement);orbit.enableDamping=true;orbit.dampingFactor=.08;orbit.maxPolarAngle=Math.PI*.485;orbit.minDistance=1;orbit.maxDistance=160;orbit.minZoom=.25;orbit.maxZoom=6;
 renderer.domElement.tabIndex=0;
 const r:Runtime={renderer,scene,group,orbit,perspective,ortho,camera:ortho,options:latest.current.options,home:()=>{}};rt.current=r;
 r.home=()=>{const m=latest.current.model,span=Math.max(m.totalWidth,m.maxDepth+m.p.courtyardDepth),target=new T.Vector3(0,1.6,-1);orbit.target.copy(target);const pos=new T.Vector3(-span*.95,span*.85,-span*1.05);r.camera.position.copy(pos);r.camera.lookAt(target);ortho.zoom=1;const aspect=el.clientWidth/el.clientHeight,size=span*.78;ortho.left=-size*aspect;ortho.right=size*aspect;ortho.top=size;ortho.bottom=-size;ortho.updateProjectionMatrix();orbit.update();};
 const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h);perspective.aspect=w/h;perspective.updateProjectionMatrix();const mid=(ortho.top-ortho.bottom)/2;ortho.left=-mid*w/h;ortho.right=mid*w/h;ortho.updateProjectionMatrix();};const observer=new ResizeObserver(resize);observer.observe(el);resize();r.home();
 const keys=new Set<string>();const down=(e:KeyboardEvent)=>{if((e.target as HTMLElement)?.matches('input,select,textarea'))return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){keys.add(e.code);if(r.options.walk)e.preventDefault();}if(e.code==='Escape'&&r.options.walk)latest.current.onWalkExit();};const up=(e:KeyboardEvent)=>keys.delete(e.code);window.addEventListener('keydown',down);window.addEventListener('keyup',up);const blur=()=>keys.clear();window.addEventListener('blur',blur);
 let looking=false,lastX=0,lastY=0;
 const click=()=>{if(r.options.walk){renderer.domElement.focus();setLocked(true);}};
 const lookStart=(e:PointerEvent)=>{if(!r.options.walk)return;looking=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);click();};
 const lookMove=(e:PointerEvent)=>{if(!r.options.walk||!looking)return;const angles=new T.Euler().setFromQuaternion(perspective.quaternion,'YXZ');angles.y-=(e.clientX-lastX)*.004;angles.x=Math.max(-Math.PI*.47,Math.min(Math.PI*.47,angles.x-(e.clientY-lastY)*.004));perspective.quaternion.setFromEuler(angles);lastX=e.clientX;lastY=e.clientY;};
 const lookEnd=()=>{looking=false;};
 renderer.domElement.addEventListener('click',click);renderer.domElement.addEventListener('pointerdown',lookStart);renderer.domElement.addEventListener('pointermove',lookMove);renderer.domElement.addEventListener('pointerup',lookEnd);renderer.domElement.addEventListener('pointercancel',lookEnd);
 const ray=new T.Raycaster(),clock=new T.Clock();let frame=0;
 const animate=()=>{frame=requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);if(r.options.walk&&r.model){
 let x=0,z=0;if(keys.has('KeyW')||keys.has('ArrowUp'))z++;if(keys.has('KeyS')||keys.has('ArrowDown'))z--;if(keys.has('KeyD')||keys.has('ArrowRight'))x++;if(keys.has('KeyA')||keys.has('ArrowLeft'))x--;
 const forward=new T.Vector3();perspective.getWorldDirection(forward);forward.y=0;forward.normalize();const right=forward.clone().cross(new T.Vector3(0,1,0));const move=forward.multiplyScalar(z).addScaledVector(right,x).normalize().multiplyScalar(dt*2.8);
 const obstacles=group.children.filter(c=>c.userData.kind==='wall');
 for(const axis of ['x','z'] as const){const step=move[axis];if(!step)continue;const direction=new T.Vector3();direction[axis]=Math.sign(step);let blocked=false;
 for(const h of [0,-r.options.eye+.65]){const origin=perspective.position.clone();origin.y+=h;ray.set(origin,direction);ray.far=Math.abs(step)+.18;if(ray.intersectObjects(obstacles,false).length){blocked=true;break;}}
 if(!blocked)perspective.position[axis]+=step;
 }
 }else if(!r.options.walk)orbit.update();renderer.render(scene,r.camera);};animate();
 api.current={png:()=>{const w=el.clientWidth,h=el.clientHeight,ratio=renderer.getPixelRatio();renderer.setPixelRatio(2);renderer.setSize(w*2,h*2,false);renderer.render(scene,r.camera);const data=renderer.domElement.toDataURL('image/png');renderer.setPixelRatio(ratio);renderer.setSize(w,h);return data;},group:()=>group,home:r.home};
 return()=>{cancelAnimationFrame(frame);observer.disconnect();orbit.dispose();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);renderer.domElement.removeEventListener('click',click);renderer.domElement.removeEventListener('pointerdown',lookStart);renderer.domElement.removeEventListener('pointermove',lookMove);renderer.domElement.removeEventListener('pointerup',lookEnd);renderer.domElement.removeEventListener('pointercancel',lookEnd);group.children.forEach(c=>{if(c instanceof T.Mesh)(c.material as T.Material).dispose();if(c instanceof T.LineSegments){c.geometry.dispose();(c.material as T.Material).dispose();}});ground.geometry.dispose();(ground.material as T.Material).dispose();grid.geometry.dispose();(grid.material as T.Material).dispose();renderer.dispose();el.removeChild(renderer.domElement);rt.current=null;api.current=null;};
 },[]);
 useEffect(()=>{
 const r=rt.current;if(!r)return;
 while(r.group.children.length){const o=r.group.children[0];r.group.remove(o);if(o instanceof T.Mesh)(o.material as T.Material).dispose();else if(o instanceof T.LineSegments){o.geometry.dispose();(o.material as T.Material).dispose();}}
 const colors={'Study model':'#eee9d8','White model':'#fafafa','Wireframe':'#89947f','Limestone':'#c6b796','Concrete':'#b3b6ae','Clay':'#bc8265'};
 const rotation=model.p.orientation*Math.PI/180;const matrix=new T.Matrix4().makeRotationY(rotation);
 const clipping=options.sectional?[new T.Plane(options.sectionAxis==='z'?new T.Vector3(0,0,1):new T.Vector3(1,0,0),-(options.sectionAxis==='z'?model.maxDepth:model.totalWidth)*options.section).applyMatrix4(new T.Matrix4().makeTranslation(-model.totalWidth/2,0,-model.maxDepth/2)).applyMatrix4(matrix)]:[];
 for(const p of model.parts){
 const visible=(options.roof||p.kind!=='roof')&&(options.allFloors||p.floor<=options.floor);
 if(!visible)continue;
 const material=new T.MeshStandardMaterial({color:p.kind==='site'?'#d5d8c9':colors[options.mode],roughness:.92,metalness:0,wireframe:options.mode==='Wireframe',side:T.DoubleSide,clippingPlanes:clipping,clipShadows:true,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
 const mesh=new T.Mesh(p.geometry,material);mesh.userData={kind:p.kind,floor:p.floor};mesh.castShadow=true;mesh.receiveShadow=true;r.group.add(mesh);
 if(options.mode!=='Wireframe'){const edges=new T.LineSegments(new T.EdgesGeometry(p.geometry,25),new T.LineBasicMaterial({color:'#626b58',transparent:true,opacity:.23,clippingPlanes:clipping}));r.group.add(edges);}
 }
 r.group.position.set(-model.totalWidth/2,0,-model.maxDepth/2);r.group.rotation.y=rotation;
 // Rotate about the building centre, including the translation.
 r.group.position.applyMatrix4(matrix);r.group.updateMatrixWorld(true);r.model=model;
 },[model,options.roof,options.mode,options.floor,options.allFloors,options.sectional,options.section,options.sectionAxis]);
 useEffect(()=>{
 const r=rt.current;if(!r)return;const wasWalk=r.options.walk;r.options=options;
 r.perspective.fov=options.fov;r.perspective.updateProjectionMatrix();
 if(options.walk){r.camera=r.perspective;r.orbit.enabled=false;
 if(!wasWalk){const pos=new T.Vector3(model.hallX+model.p.hallWidth/2-model.totalWidth/2,model.p.elevation+options.eye+options.floor*(model.p.height+model.p.slab),-model.maxDepth/2-1.5);pos.applyAxisAngle(new T.Vector3(0,1,0),model.p.orientation*Math.PI/180);r.perspective.position.copy(pos);const target=new T.Vector3(model.hallX+model.p.hallWidth/2-model.totalWidth/2,pos.y,model.hallX?model.maxDepth/2:0);target.applyAxisAngle(new T.Vector3(0,1,0),model.p.orientation*Math.PI/180);r.perspective.lookAt(target);}
 else r.perspective.position.y=model.p.elevation+options.eye+options.floor*(model.p.height+model.p.slab);
 }else{setLocked(false);r.orbit.enabled=true;const camera=options.projection==='Perspective'?r.perspective:r.ortho;if(r.orbit.object!==camera||wasWalk){r.camera=camera;r.orbit.object=camera;r.home();}else r.camera=camera;
 if(options.projection==='Top'){r.camera.position.set(0,Math.max(30,model.totalWidth*2),-.001);r.orbit.target.set(0,0,0);r.camera.lookAt(0,0,0);r.orbit.update();}}
 },[options.projection,options.walk,options.eye,options.fov,options.floor,model.p.elevation]);
 return <div ref={host} className="three-host" data-testid="three-viewport">{error&&<div className="webgl-error">{error}</div>}{options.walk&&<><div className="walk-hint">{locked?'WASD to walk · Drag to look · Esc to leave':'Click to enter · WASD to walk · Drag to look'}</div>{locked&&<span className="crosshair">+</span>}</>}</div>;
}
