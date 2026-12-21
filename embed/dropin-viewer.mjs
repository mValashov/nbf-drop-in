// 3D view of a Drop In layout for the product-page widget (embed/nbf.js): the sections (GLB) and simple stand-in
// tables on a soft floor shadow, turned with a finger or the mouse. On top of the canvas: dimension lines in inches,
// a + at every free end of a buildable sofa, and a click on a section picks it.
import * as THREE from '../vendor/three/three.module.min.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/libs/meshopt_decoder.module.js';

const CM=0.01,YAW=-0.55,PITCH=0.42,FOV=30,IN=v=>Math.round(v/CM/2.54);

export function webglAvailable(){
 try{const c=document.createElement('canvas');return Boolean(c.getContext('webgl2')||c.getContext('webgl'));}catch{return false;}
}

export function createViewer(host,{base,modules,upholstery={},onPick,onSlot,onChange,onTarget,onWheel}={}){
 const canvas=document.createElement('canvas');canvas.className='three-canvas';host.append(canvas);
 const layer=document.createElement('div');layer.className='ov';host.append(layer);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.setClearColor(0xffffff,0);
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
 const scene=new THREE.Scene();
 scene.add(new THREE.HemisphereLight(0xfffaf2,0xb9ad9a,1.35));
 const sun=new THREE.DirectionalLight(0xfff4e2,2.1);sun.position.set(-4,9,6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:0.5,far:30});sun.shadow.bias=-0.0004;sun.shadow.radius=4;scene.add(sun);
 const fill=new THREE.DirectionalLight(0xe8f0ff,0.55);fill.position.set(6,5,-6);scene.add(fill);
 // A soft studio around the sofa for reflections (vinyl) and even light: a grey room with two big light panels.
 {const pm=new THREE.PMREMGenerator(renderer),room=new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(20,10,20),new THREE.MeshBasicMaterial({color:0x8d8a86,side:THREE.BackSide})));
  const panel=(w,h,x,y,z,ry,rx,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide}));m.position.set(x,y,z);m.rotation.set(rx,ry,0);room.add(m);};
  panel(8,5,-3,4.8,3,0,Math.PI/2,0xffffff);panel(6,4,-9.8,2.5,2,Math.PI/2,0,0xf2f0ec);panel(5,3,6,3,-9.8,0,0,0xd8dde6);
  scene.environment=pm.fromScene(room,0.04).texture;scene.environmentIntensity=0.55;pm.dispose();}
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.ShadowMaterial({opacity:0.16}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const camera=new THREE.PerspectiveCamera(FOV,1,0.05,80);
 let root=null,box=new THREE.Box3(),yaw=YAW,pitch=PITCH,zoom=1,fit=4,token=0,frame=0,dead=false;
 let offset={x:0,z:0},current=null,dimsOn=true,dimGroup=null,outline=null,hoverBox=null,labels=[],markers=null,ghost=null,ghostToken=0;
 // Dashed floor marks extend an end. Round buttons point to joints from outside the sofa.
 // Pointing at a mark or a section makes it the target: the wheel changes it, a click places or picks.
 let inView=false,hideTimer=0,target=null,wheelAt=0,wheelSum=0,cursor={x:0,y:0};
 let dragging=false,markStates=null,flashUntil=0,fade=0,fadeFrame=0,bubbles=[];
 const marksOn=()=>Boolean(markers)&&(dragging||current?.marksShown||Boolean(current?.pending)||performance.now()<flashUntil);
 function applyMarks(){
  const on=marksOn();cancelAnimationFrame(fadeFrame);
  for(const b of bubbles)b.el.disabled=!on||dragging;
  if(!markers){draw();return;}
  if(on){fade=1;markers.visible=true;setFade();draw();return;}
  if(!markers.visible){setFade();draw();return;}
  // fade out over a third of a second
  const t0=performance.now(),from=fade,step=()=>{fade=Math.max(0,from-(performance.now()-t0)/350);setFade();
   if(fade>0)fadeFrame=requestAnimationFrame(step);else{markers.visible=false;setFade();draw();}};step();
 }
 function setFade(){if(markers)for(const m of markers.children)m.material.opacity=(m.userData.base??m.material.opacity)*fade;
  for(const b of bubbles)b.el.style.opacity=b.line.style.opacity=fade;draw();}
 function flash(ms){flashUntil=performance.now()+ms;applyMarks();setTimeout(applyMarks,ms+20);}
 function enterView(){clearTimeout(hideTimer);inView=true;}
 function leaveView(){clearTimeout(hideTimer);hideTimer=setTimeout(()=>{inView=false;setTarget(null);},300);}

 // ---------- models ----------
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),models=new Map();
 const load=kind=>{
  if(!models.has(kind))models.set(kind,loader.loadAsync(new URL(modules[kind].glb,base).href).then(g=>{g.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return g.scene;}));
  return models.get(kind);
 };
 const tints=new Map(),averages=new Map();
 // Upholstery: one tileable set per type (fabric, vinyl), laid on UV0 of the seat; the GLB's baked shadows (aoMap) stay.
 const texLoader=new THREE.TextureLoader(),uphTex={};
 const texReady=Promise.all(Object.entries(upholstery).flatMap(([type,u])=>['color','normal','rough'].filter(k=>u[k]).map(k=>texLoader.loadAsync(new URL(u[k],base).href).then(t=>{
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(k==='color')t.colorSpace=THREE.SRGBColorSpace;(uphTex[type]??={})[k]=t;}).catch(()=>{})))) ;
 const lookOf=t=>typeof t==='string'||!t?{tint:t||null,type:'fabric'}:t;
 function upholstered(material,look){
  const u=upholstery[look.type],tx=uphTex[look.type];if(!u||!tx?.color)return look.tint?tinted(material,look.tint):material;
  const key=material.uuid+look.type+look.tint;if(tints.has(key))return tints.get(key);
  const target=new THREE.Color(look.tint||'#9a9a98'),mean=new THREE.Color().setRGB(u.mean??0.8,u.mean??0.8,u.mean??0.8,THREE.SRGBColorSpace).r;
  const m=new THREE.MeshPhysicalMaterial({name:material.name,map:tx.color,normalMap:tx.normal||null,normalScale:new THREE.Vector2(u.normalScale??0.35,u.normalScale??0.35),
   roughness:u.roughness??0.9,roughnessMap:tx.rough||null,metalness:0,aoMap:material.aoMap||null,aoMapIntensity:1,envMapIntensity:u.env??0.6});
  m.color.setRGB(Math.min(4,target.r/mean),Math.min(4,target.g/mean),Math.min(4,target.b/mean));
  if(u.sheen){m.sheen=u.sheen;m.sheenRoughness=u.sheenRoughness??0.5;m.sheenColor=target.clone().lerp(new THREE.Color(1,1,1),0.25);}
  if(u.clearcoat){m.clearcoat=u.clearcoat;m.clearcoatRoughness=u.clearcoatRoughness??0.3;}
  tints.set(key,m);return m;
 }
 function average(texture){
  if(averages.has(texture.uuid))return averages.get(texture.uuid);
  const out=new THREE.Color(1,1,1);
  try{const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(texture.image,0,0,16,16);
   const d=x.getImageData(0,0,16,16).data,v=new THREE.Color();let r=0,g=0,b=0;
   for(let i=0;i<d.length;i+=4){v.setRGB(d[i]/255,d[i+1]/255,d[i+2]/255,THREE.SRGBColorSpace);r+=v.r;g+=v.g;b+=v.b;}
   const n=d.length/4;out.setRGB(r/n,g/n,b/n);}catch{}
  averages.set(texture.uuid,out);return out;
 }
 function tinted(material,color){
  const key=material.uuid+color;if(tints.has(key))return tints.get(key);
  const m=material.clone(),target=new THREE.Color(color);
  if(m.map){const a=average(m.map),k=(t,v)=>Math.min(12,t/Math.max(v,0.004));m.color.setRGB(k(target.r,a.r),k(target.g,a.g),k(target.b,a.b));}else m.color.copy(target);
  tints.set(key,m);return m;
 }
 function paint(group,kind,tint){
  const names=modules[kind].paint||[];
  const look=lookOf(tint);
  group.traverse(o=>{if(!o.isMesh)return;const material=o.userData.unpainted||o.material;if(!names.includes(material.name))return;o.userData.unpainted=material;o.material=upholstered(material,look);});
 }
 // One section: laid with its longer side along the module's, scaled to the footprint, on the floor, turned clockwise
 // (plan) about its footprint and moved to the part's place.
 function piece(source,part){
  const [w,d]=modules[part.kind].sizeCm,m=source.clone(true),holder=new THREE.Group(),g=new THREE.Group();holder.add(m);
  let size=new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
  if((size.x>size.z)!==(w>d)){m.rotation.y+=Math.PI/2;m.updateMatrixWorld(true);size=new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());}
  holder.scale.set(w*CM/size.x,1,d*CM/size.z);holder.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(holder);holder.position.set(-b.min.x,-b.min.y,-b.min.z);g.add(holder);
  const angle=((part.rot||0)%360)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const corners=[[0,0],[w,0],[w,d],[0,d]].map(([x,y])=>[x*c-y*s,x*s+y*c]);
  g.position.set((part.x-Math.min(...corners.map(v=>v[0])))*CM,0,(part.y-Math.min(...corners.map(v=>v[1])))*CM);g.rotation.y=-angle;
  g.userData.partId=part.id;
  return g;
 }
 // Stand-in tables until NBF sends table models: a white top on black steel, or an upholstered cube.
 const steel=new THREE.MeshStandardMaterial({color:0x1d1d1f,roughness:0.45,metalness:0.6});
 const stone=new THREE.MeshStandardMaterial({color:0xeeece7,roughness:0.35,metalness:0});
 function table(t,tint){
  const g=new THREE.Group(),W=t.w*CM,D=t.d*CM,H=t.h*CM,add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;};
  if(t.kind==='cube'){
   const cloth=new THREE.MeshStandardMaterial({color:new THREE.Color(tint||'#6a3e2a'),roughness:0.75});
   add(new THREE.BoxGeometry(W,H-0.12,D),cloth,W/2,0.09+(H-0.12)/2,D/2);
   add(new THREE.BoxGeometry(W,0.025,D),stone,W/2,H-0.0125,D/2);
   for(const [x,z] of [[0.03,0.03],[W-0.03,0.03],[0.03,D-0.03],[W-0.03,D-0.03]])add(new THREE.BoxGeometry(0.025,0.09,0.025),steel,x,0.045,z);
  }else if(t.kind==='coffee'){
   add(new THREE.BoxGeometry(W,0.03,D),stone,W/2,H-0.015,D/2);
   const r=0.012;for(const [x,z] of [[0.04,0.04],[W-0.04,0.04],[0.04,D-0.04],[W-0.04,D-0.04]])add(new THREE.BoxGeometry(r*2,H-0.03,r*2),steel,x,(H-0.03)/2,z);
   add(new THREE.BoxGeometry(W-0.08,0.02,0.02),steel,W/2,0.06,0.04);add(new THREE.BoxGeometry(W-0.08,0.02,0.02),steel,W/2,0.06,D-0.04);
  }else{
   add(new THREE.BoxGeometry(W,0.03,D),stone,W/2,H-0.015,D/2);
   const posts=t.kind==='pedestal2'?[D*0.28,D*0.72]:[D/2];
   for(const z of posts){add(new THREE.CylinderGeometry(0.03,0.03,H-0.03,20),steel,W/2,(H-0.03)/2,z);
    add(new THREE.BoxGeometry(W*0.8,0.03,0.05),steel,W/2,0.015,z);add(new THREE.BoxGeometry(0.05,0.03,Math.min(D,W)*0.8),steel,W/2,0.015,z);}
  }
  g.position.set(t.x*CM,0,t.y*CM);
  return g;
 }
 const footprint=s=>{const all=[...s.parts,...(s.tables||[])];return {x0:Math.min(...all.map(p=>p.x)),y0:Math.min(...all.map(p=>p.y)),x1:Math.max(...all.map(p=>p.x+p.w)),y1:Math.max(...all.map(p=>p.y+p.d))};};
 // The whole layout, centred on the origin by its footprint; resolves once every section's model is in.
 async function build(s,tint){
  await texReady;
  const sources=await Promise.all(s.parts.map(p=>load(p.kind)));
  const group=new THREE.Group();
  s.parts.forEach((p,i)=>{const g=piece(sources[i],p);paint(g,p.kind,tint);group.add(g);});
  (s.tables||[]).forEach(t=>group.add(table(t,lookOf(tint).tint)));
  const f=footprint(s),o={x:(f.x0+f.x1)/2*CM,z:(f.y0+f.y1)/2*CM};
  group.position.set(-o.x,0,-o.z);group.updateMatrixWorld(true);
  return {group,offset:o};
 }
 // ---------- camera ----------
 const dirOf=(y,p)=>new THREE.Vector3(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p));
 // Solve the horizontal and vertical perspective limits for the eight box corners.
 function frameFor(cam,b,margin=0.8,vertical=margin*0.9,dir=dirOf(YAW,PITCH)){
  const center=b.getCenter(new THREE.Vector3()),right=new THREE.Vector3().crossVectors(cam.up,dir).normalize();
  const up=new THREE.Vector3().crossVectors(dir,right),m=cam.projectionMatrix.elements;
  let distance=0.5;
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
   const v=new THREE.Vector3(x,y,z).sub(center);
   distance=Math.max(distance,v.dot(dir)+Math.max(Math.abs(v.dot(right))*m[0]/margin,Math.abs(v.dot(up))*m[5]/vertical));
  }
  return distance;
 }
 const reach=32,buttonMargin=22;
 function place(){
  const target=box.isEmpty()?new THREE.Vector3():box.getCenter(new THREE.Vector3()),dir=dirOf(yaw,pitch);
  let distance=fit*zoom;
  // Leave room for the controls only while editing. The inspection view keeps the requested zoom.
  if(current?.seams?.length&&(current.marksShown||dragging)){
   const pad=reach+buttonMargin,w=host.clientWidth,h=host.clientHeight;
   if(w>2*pad&&h>2*pad)distance=Math.max(distance,frameFor(camera,box,1-2*pad/w,1-2*pad/h,dir));
  }
  camera.position.copy(target).addScaledVector(dir,distance);camera.lookAt(target);camera.updateMatrixWorld();
 }
 function resize(){
  const w=host.clientWidth||1,h=host.clientHeight||1;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  if(root)fit=frameFor(camera,framingBox(),(host.clientWidth||999)<520?0.86:0.72);place();draw();
 }
 function draw(){if(dead||frame)return;frame=requestAnimationFrame(()=>{frame=0;renderer.render(scene,camera);overlay();});}
 new ResizeObserver(resize).observe(host);

 // ---------- dimensions, + and the picked section ----------
 const world=(xcm,ycm,y)=>new THREE.Vector3(xcm*CM-offset.x,y,ycm*CM-offset.z);
 const DIM=0xb0532c;
 function dims(){
  if(dimGroup){scene.remove(dimGroup);dimGroup=null;}
  labels.forEach(l=>l.el.remove());labels=[];
  if(!dimsOn||!root||!current)return;
  const b=box,g=new THREE.Group(),mat=new THREE.LineBasicMaterial({color:DIM,depthTest:false,transparent:true});
  const gap=0.16,tick=0.06,y0=0.004,lines=[];
  const seg=(a,c)=>lines.push(a.x,a.y,a.z,c.x,c.y,c.z);
  // Width along the front, depth along the right, height up the front right corner.
  const fz=b.max.z+gap,rx=b.min.x-gap;
  seg(new THREE.Vector3(b.min.x,y0,fz),new THREE.Vector3(b.max.x,y0,fz));
  for(const x of [b.min.x,b.max.x]){seg(new THREE.Vector3(x,y0,fz-tick),new THREE.Vector3(x,y0,fz+tick));seg(new THREE.Vector3(x,y0,b.max.z+0.02),new THREE.Vector3(x,y0,fz));}
  seg(new THREE.Vector3(rx,y0,b.min.z),new THREE.Vector3(rx,y0,b.max.z));
  for(const z of [b.min.z,b.max.z]){seg(new THREE.Vector3(rx-tick,y0,z),new THREE.Vector3(rx+tick,y0,z));seg(new THREE.Vector3(b.min.x-0.02,y0,z),new THREE.Vector3(rx,y0,z));}
  const hx=b.max.x+gap,hz=b.max.z+gap;
  seg(new THREE.Vector3(hx,0,hz),new THREE.Vector3(hx,b.max.y,hz));
  for(const y of [0,b.max.y])seg(new THREE.Vector3(hx-tick*0.7,y,hz),new THREE.Vector3(hx+tick*0.7,y,hz));
  seg(new THREE.Vector3(b.max.x,b.max.y,b.max.z),new THREE.Vector3(hx,b.max.y,hz));
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
  const ls=new THREE.LineSegments(geo,mat);ls.renderOrder=10;g.add(ls);scene.add(g);dimGroup=g;
  const size=b.getSize(new THREE.Vector3());
  const label=(text,at,cls)=>{const el=document.createElement('span');el.className='dim '+cls;el.textContent=text;layer.append(el);labels.push({el,at});};
  label('W '+IN(size.x)+'″',new THREE.Vector3((b.min.x+b.max.x)/2,y0,fz),'w');
  label('D '+IN(size.z)+'″',new THREE.Vector3(rx,y0,(b.min.z+b.max.z)/2),'d');
  label('H '+IN(size.y)+'″',new THREE.Vector3(hx,b.max.y/2,hz),'h');
 }
 // The dashed end footprints follow the floor in perspective.
 const endTexture=(()=>{
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.strokeStyle='#fff';x.fillStyle='#fff';x.lineCap='round';
  x.lineWidth=7;x.setLineDash([22,16]);x.beginPath();x.roundRect(14,14,228,228,26);x.stroke();x.setLineDash([]);x.lineWidth=12;x.beginPath();x.moveTo(128,92);x.lineTo(128,164);x.moveTo(92,128);x.lineTo(164,128);x.stroke();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
 })();
 const MARK=0x8a7d70,HOT=0xb0532c;
 function slots(){
  if(markers){scene.remove(markers);markers=null;}
  bubbles.forEach(b=>{b.el.remove();b.line.remove();});bubbles=[];
  const ends=current?.slots||[],seams=current?.seams||[];
  if(ends.length||seams.length){
   markers=new THREE.Group();markers.renderOrder=2;markers.visible=fade>0;
   const flat=(w,d,key,x,y,lift)=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w*CM,d*CM),new THREE.MeshBasicMaterial({map:endTexture,color:MARK,transparent:true,opacity:0.85,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.copy(world(x,y,lift));m.userData.slotKey=key;m.renderOrder=2;
    const fill=new THREE.Mesh(new THREE.PlaneGeometry(w*CM*0.9,d*CM*0.9),new THREE.MeshBasicMaterial({color:HOT,transparent:true,opacity:0,depthWrite:false}));
    fill.rotation.x=-Math.PI/2;fill.position.copy(world(x,y,lift-0.001));fill.userData.slotKey=key;fill.userData.fill=true;
    markers.add(fill,m);
   };
   for(const s of ends)flat(s.w-6,s.d-6,s.key,s.x+s.w/2,s.y+s.d/2,0.004);
   for(const s of seams){
    const el=document.createElement('button'),line=document.createElement('i');
    el.type='button';el.className='bubble';el.dataset.key='seam3d-'+s.key;el.setAttribute('aria-label',s.label);
    el.style.visibility='hidden';line.className='seam-line';line.hidden=true;
    el.addEventListener('pointerenter',e=>{
     if(dragging||pointers.size||e.pointerType!=='mouse')return;
     cancelAnimationFrame(hoverFrame);hoverFrame=0;
     cursor={x:e.clientX,y:e.clientY};setTarget({slot:s.key});
    });
    el.addEventListener('pointerleave',()=>{if(target?.slot===s.key)setTarget(null);});
    el.addEventListener('click',()=>{setTarget(null);onSlot?.(s.key);});
    layer.append(line,el);bubbles.push({key:s.key,el,line,edge:s.edge,at:world(s.x,s.y,0)});
   }
   scene.add(markers);
  }
  paintMarks();applyMarks();
 }
 // The target mark turns the accent colour and fills; a section under the pointer gets a light outline.
 const BLUE=0x3f7fe0;
 function paintMarks(){
  for(const b of bubbles){const st=markStates?.[b.key]||((target?.slot===b.key||current?.pending===b.key)?'hot':null);b.el.dataset.state=st||'';b.line.classList.toggle('hot',st==='hot');}
  if(markers)for(const m of markers.children){
   const k=m.userData.slotKey,st=markStates?.[k]||((target?.slot===k||current?.pending===k)?'hot':null);
   if(m.userData.fill){m.material.color.setHex(st==='no'?BLUE:HOT);m.userData.base=st==='hot'?0.2:st==='no'?0.07:st==='ok'?0.08:0;}
   else{m.material.color.setHex(st==='no'?BLUE:st?HOT:MARK);m.userData.base=st==='no'?0.75:st?1:0.85;}
   m.material.opacity=m.userData.base*fade;
  }
  glow();
 }
 function setTarget(t,force){
  const same=(t?.slot||t?.part||null)===(target?.slot||target?.part||null);
  target=t;if(!same||force){paintMarks();onTarget?.(t?{...t}:null);}
  draw();
 }
 // A see-through stand-in for the piece a mark would add, in its real place and turn.
 async function preview(parts){
  const mine=++ghostToken;
  if(!parts?.length){if(ghost){scene.remove(ghost);ghost=null;draw();}return;}
  const sources=await Promise.all(parts.map(p=>load(p.kind)));if(mine!==ghostToken||dead)return;
  if(ghost)scene.remove(ghost);
  ghost=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color:0xc8734e,transparent:true,opacity:0.42,depthWrite:false,roughness:0.8});
  parts.forEach((p,i)=>{const g=piece(sources[i],p);g.traverse(o=>{if(o.isMesh){o.material=mat;o.castShadow=false;o.receiveShadow=false;}});ghost.add(g);});
  ghost.position.set(-offset.x,0,-offset.z);ghost.renderOrder=3;scene.add(ghost);draw();
 }
 function glow(){
  if(!root)return;
  for(const g of root.children){
   const id=g.userData.partId;if(id===undefined)continue;
   const level=0;
   g.traverse(o=>{if(!o.isMesh)return;
    if(level){if(!o.userData.own){o.userData.base=o.material;o.material=o.material.clone();o.userData.own=true;}
     o.material.emissive?.setHex(HOT);if(o.material.emissive)o.material.emissiveIntensity=level;}
    else if(o.userData.own){o.material.dispose();o.material=o.userData.base;o.userData.own=false;}});
  }
  draw();
 }
 let selMark=null;
 const selTex=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle='rgba(255,255,255,0.22)';x.beginPath();x.roundRect(10,10,236,236,28);x.fill();x.strokeStyle='#fff';x.lineWidth=12;x.beginPath();x.roundRect(10,10,236,236,28);x.stroke();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
 function highlight(){
  glow();
  if(selMark){scene.remove(selMark);selMark=null;}
  const id=current?.pick;if(!id||!root)return;
  const g=root.children.find(c=>c.userData.partId===id);if(!g)return;
  const b=new THREE.Box3().setFromObject(g),w=b.max.x-b.min.x+0.07,d=b.max.z-b.min.z+0.07;
  selMark=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:selTex,color:HOT,transparent:true,depthWrite:false}));
  selMark.rotation.x=-Math.PI/2;selMark.position.set((b.min.x+b.max.x)/2,0.003,(b.min.z+b.max.z)/2);selMark.renderOrder=1;scene.add(selMark);
  draw();
 }
 function overlay(){
  const w=host.clientWidth,h=host.clientHeight;
  const put=(el,at)=>{const v=at.clone().project(camera),x=(v.x+1)/2*w,y=(1-v.y)/2*h;el.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-50%)';el.style.visibility=v.z<1?'visible':'hidden';};
  labels.forEach(l=>put(l.el,l.at));
  if(w&&h&&bubbles.length&&markers?.visible)positionSeams(w,h);
 }
 // Attach each group of controls to a projected outside edge. A supporting edge has every
 // corner of the sofa on the same side, so a stem pointing outwards cannot cross the model.
 function positionSeams(w,h){
  const screen=p=>{const q=p.clone().project(camera);return new THREE.Vector2((q.x+1)*w/2,(1-q.y)*h/2);};
  const corners=[];
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])
   corners.push(screen(new THREE.Vector3(x,y,z)));
  const center=screen(box.getCenter(new THREE.Vector3()));
  const edges=[];
  for(const edge of ['row','left','right']){
   const group=bubbles.filter(b=>b.edge===edge);if(!group.length)continue;
   const axis=edge==='row'?'x':'z',cross=axis==='x'?'z':'x';
   const outer=edge==='right'?box.max:box.min,inner=outer===box.max?box.min:box.max;
   let best=null;
   for(const side of [outer,inner])for(const height of [box.max.y,box.min.y]){
    const point=value=>{const p=new THREE.Vector3();p[axis]=value;p[cross]=side[cross];p.y=height;return screen(p);};
    const a=point(box.min[axis]),d=point(box.max[axis]).sub(a).normalize();
    if(!d.lengthSq())continue;
    const n=new THREE.Vector2(-d.y,d.x);
    if(n.dot(center)>n.dot(a))n.negate();
    if(corners.some(p=>n.dot(p)>n.dot(a)+0.01))continue;
    const anchors=group.map(b=>point(b.at[axis]));
    const cost=(side===outer?0:2)+(height===box.max.y?0:1);
    if(!best||cost<best.cost)best={cost,d,n,anchors};
   }
   // Viewed end-on from below the backrest, neither long edge is on the silhouette.
   // Stack its controls along the outside of the visible end face instead.
   if(!best){
    const sign=Math.sign(cross==='x'?Math.cos(yaw):-Math.sin(yaw));
    const n=new THREE.Vector2(edge==='right'?sign:-sign,0);
    const d=new THREE.Vector2(0,Math.sign(axis==='x'?Math.sin(yaw):Math.cos(yaw)));
    const limit=Math.max(...corners.map(p=>n.dot(p)));
    const anchors=group.map(b=>{
     const mid=b.at.clone();mid.y=box.max.y/2;
     const p=screen(mid);return p.addScaledVector(n,limit-n.dot(p));
    });
    best={anchors,d,n};
   }
   group.forEach((b,i)=>{
    b.anchor=best.anchors[i];b.pos=b.anchor.clone().addScaledVector(best.n,reach);b.dir=best.d;
    edges.push(b);
   });
  }
  // Slide neighbours along their edge so that even at a shallow angle the buttons stay in order.
  const gap=36;
  for(let pass=0;pass<20;pass++){
   let moved=false;
   for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
    const a=edges[i],b=edges[j],delta=b.pos.clone().sub(a.pos);
    const same=a.edge===b.edge,dist=same?delta.dot(a.dir):delta.length();
    if(dist>=gap-0.1)continue;
    const push=(gap-dist)/2;
    if(same){a.pos.addScaledVector(a.dir,-push);b.pos.addScaledVector(b.dir,push);}
    else{
     delta.normalize();
     a.pos.addScaledVector(a.dir,-push*delta.dot(a.dir));
     b.pos.addScaledVector(b.dir,push*delta.dot(b.dir));
    }
    moved=true;
   }
   if(!moved)break;
  }
  for(const b of edges){
   const {x,y}=b.pos,to=b.anchor.clone().sub(b.pos);
   const space=Math.min(44,...edges.filter(q=>q!==b).map(q=>q.pos.distanceTo(b.pos)));
   b.el.style.visibility='visible';b.el.style.setProperty('--space',Math.floor(space)+'px');
   b.el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
   b.line.hidden=false;b.line.style.width=Math.max(0,to.length()-4)+'px';
   b.line.style.transform='translate('+x+'px,'+(y-0.5)+'px) rotate('+Math.atan2(to.y,to.x)+'rad)';
  }
 }
 function framingBox(){
  const b=box.clone();if(!current)return b;
  for(const s of current.slots||[]){b.expandByPoint(world(s.x,s.y,0));b.expandByPoint(world(s.x+s.w,s.y+s.d,0));}
  if(dimsOn)b.expandByVector(new THREE.Vector3(0.22,0,0.22));
  return b;
 }

 // ---------- turning and picking ----------
 const pointers=new Map();let moved=0;
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;});
 let hoverFrame=0;
 // What is under a point: a mark (when shown) or a section, whichever is nearer.
 function hitAt(cx,cy){
  if(!root)return null;
  const r=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height*2-1)),camera);
  const objs=[...root.children];if(marksOn()&&!dragging)objs.push(...markers.children.filter(m=>!m.userData.fill&&m.userData.slotKey));
  for(const h of ray.intersectObjects(objs,true)){
   if(h.object.userData.slotKey)return {slot:h.object.userData.slotKey};
   let o=h.object;while(o&&o.userData.partId===undefined&&o!==root)o=o.parent;
   if(o&&o.userData.partId!==undefined)return current?.pickable?{part:o.userData.partId}:null;
  }
  return null;
 }
 host.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')enterView();});
 canvas.addEventListener('pointermove',e=>{
  cursor={x:e.clientX,y:e.clientY};
  if(!pointers.size&&e.pointerType==='mouse'&&root){enterView();
   if(!hoverFrame){hoverFrame=requestAnimationFrame(()=>{hoverFrame=0;setTarget(hitAt(cursor.x,cursor.y));});}}
  const last=pointers.get(e.pointerId);if(!last)return;
  moved+=Math.abs(e.clientX-last.x)+Math.abs(e.clientY-last.y);
  if(pointers.size===2){const [a,b]=[...pointers.values()];pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const [c,d]=[...pointers.values()];
   const before=Math.hypot(a.x-b.x,a.y-b.y),after=Math.hypot(c.x-d.x,c.y-d.y);if(before>0){zoom=Math.min(1.8,Math.max(0.45,zoom*before/after));place();draw();onChange?.();}return;}
  if(moved>6&&target)setTarget(null);
  yaw-=(e.clientX-last.x)*0.008;pitch=Math.min(1.35,Math.max(0.06,pitch+(e.clientY-last.y)*0.006));
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});place();draw();onChange?.();
 });
 const up=e=>{
  const was=pointers.has(e.pointerId);pointers.delete(e.pointerId);
  if(!was||moved>6||e.type==='pointercancel'||!root)return;
  const hit=hitAt(e.clientX,e.clientY);
  if(hit?.slot)return onSlot?.(hit.slot,{x:e.clientX,y:e.clientY},e.pointerType);
  if(current?.pickable)onPick?.(hit?.part??null);
 };
 canvas.addEventListener('pointerup',up);host.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')leaveView();});canvas.addEventListener('pointercancel',up);
 // The wheel on a mark or a section steps through the pieces (one step per notch, as in a building game); elsewhere it zooms.
 host.addEventListener('wheel',e=>{
  e.preventDefault();
  if(target){
   const now=performance.now();if(now-wheelAt>260)wheelSum=0;wheelSum+=e.deltaY;
   if(now-wheelAt>160&&Math.abs(wheelSum)>=8){wheelAt=now;const dir=wheelSum>0?1:-1;wheelSum=0;onWheel?.({...target},dir);}
   return;
  }
  zoom=Math.min(1.8,Math.max(0.45,zoom*Math.exp(e.deltaY*0.0012)));place();draw();onChange?.();
 },{passive:false});
 return {
  // Shows a layout {parts, tables, slots, pick, pickable} in a fabric tint; the latest call wins. Returns its size in inches.
  async show(s,tint){
   const mine=++token,{group,offset:o}=await build(s,tint);if(mine!==token||dead)return null;
   const same=current&&root&&current.key===s.key;
   if(root)scene.remove(root);root=group;scene.add(root);offset=o;current=s;box=new THREE.Box3().setFromObject(root);
   if(!same){fit=frameFor(camera,framingBox(),(host.clientWidth||999)<520?0.86:0.72);}
   place();dims();slots();highlight();if(target&&inView)setTarget(hitAt(cursor.x,cursor.y),true);draw();
   const size=box.getSize(new THREE.Vector3());return {w:IN(size.x),d:IN(size.z),h:IN(size.y)};
  },
  // Only the pick or the + changed: no reload of the models.
  update(s){if(!root)return;current={...current,...s};slots();highlight();if(target)setTarget(hitAt(cursor.x,cursor.y),true);draw();},
  // Colours for the marks while a piece is dragged ({key:'ok'|'no'|'hot'}), or null; on=true shows them.
  setMarkStates(states,on){markStates=states;dragging=Boolean(on);place();paintMarks();applyMarks();},
  // Every mark's centre on screen (client px).
  marks(){if(!markers)return [];const r=canvas.getBoundingClientRect();return [...bubbles.map(b=>{const q=b.el.getBoundingClientRect();return {key:b.key,x:q.left+q.width/2,y:q.top+q.height/2};}),...markers.children.filter(m=>!m.userData.fill&&m.userData.slotKey).map(m=>{const p=m.position.clone().project(camera);return {key:m.userData.slotKey,x:r.left+(p.x+1)/2*r.width,y:r.top+(1-p.y)/2*r.height};})];},
  // Show the marks for a moment, as a hint.
  flash(ms=2500){flash(ms);},
  // The see-through piece for a mark (parts in the layout's cm), or none.
  preview(parts){return preview(parts);},
  // Where a mark is on screen, for a chooser on a phone.
  markRect(key){const bb=bubbles.find(b=>b.key===key);if(bb)return bb.el.getBoundingClientRect();const m=markers?.children.find(o=>o.userData.slotKey===key&&!o.userData.fill);if(!m)return null;const v=m.position.clone().project(camera),r=host.getBoundingClientRect();return {left:r.left+(v.x+1)/2*r.width-20,top:r.top+(1-v.y)/2*r.height-20,width:40,height:40};},
  reframe(){if(!root)return;fit=frameFor(camera,framingBox(),(host.clientWidth||999)<520?0.86:0.72);place();draw();},
  setDims(on){dimsOn=on;dims();if(root){fit=frameFor(camera,framingBox(),(host.clientWidth||999)<520?0.86:0.72);place();}draw();},
  // A still of another layout from the default angle, for a size card; the view is left as it was.
  async snapshot(s,tint,width=360,height=220){
   const {group}=await build(s,tint);if(dead)return null;
   const shot=new THREE.PerspectiveCamera(FOV,width/height,0.05,80),b=new THREE.Box3().setFromObject(group);
   const dist=frameFor(shot,b,0.86),target=b.getCenter(new THREE.Vector3());
   shot.position.copy(target).addScaledVector(dirOf(YAW,PITCH),dist);shot.lookAt(target);
   return still(group,shot,width,height);
  },
  // The current view at a large size, without the dimension lines and the pick: for Render and the PDF.
  async still(width=1600,height=1200){
   if(!root)return null;const shot=camera.clone();shot.aspect=width/height;shot.updateProjectionMatrix();
   return still(null,shot,width,height);
  },
  reset(){yaw=YAW;pitch=PITCH;zoom=1;place();draw();},
  get turned(){return yaw!==YAW||pitch!==PITCH||zoom!==1;},
  destroy(){dead=true;renderer.dispose();canvas.remove();layer.remove();}
 };
 function still(group,shot,width,height){
  const hidden=[dimGroup,markers,ghost,selMark].filter(Boolean).map(o=>[o,o.visible]);hidden.forEach(([o])=>o.visible=false);renderer.setClearColor(0xffffff,1);
  if(group){if(root)root.visible=false;scene.add(group);}
  const size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio();
  renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.render(scene,shot);const url=canvas.toDataURL('image/jpeg',0.9);
  renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);
  if(group){scene.remove(group);if(root)root.visible=true;}
  hidden.forEach(([o,was])=>o.visible=was);renderer.setClearColor(0xffffff,0);renderer.render(scene,camera);
  return url;
 }
}
