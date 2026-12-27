import * as T from "three";
import {shadowIndex,shadowChunkRevision,shadowRenderChunkCells,shadowSources,auditShadow,inspectShadowDash,SHADOW_CELL,SHADOW_DASH_DISTANCE,SHADOW_STEP,SHADOW_WIDTH,SHADOW_RADIUS,SHADOW_CHUNK_CELLS} from "./shadow-zone.js";
import {shadowStairSurfaces,shadowSurfaceHeight} from "./shadow-stairs.js";

export function createShadowVisual(scene){
 const group=new T.Group();group.name="shadow-zones-local";group.visible=false;scene.add(group);
 const plane=new T.PlaneGeometry(SHADOW_CELL,SHADOW_CELL);plane.rotateX(-Math.PI/2);
 const marker=new T.RingGeometry(.04,.085,8);marker.rotateX(-Math.PI/2);
 const mat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,side:T.DoubleSide});
 // Per-cell opacity from the host's actual collider band. Its two edges
 // are almost black, with a lighter translucent centre, never a green grid.
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace("#include <common>","#include <common>\nattribute float shadowAlpha; varying float vShadowAlpha;").replace("#include <begin_vertex>","#include <begin_vertex>\nvShadowAlpha=shadowAlpha;");
  shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\nvarying float vShadowAlpha;").replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.a*=vShadowAlpha;");
 };
 mat.customProgramCacheKey=()=>"shadow-real-band-v2";
 const chunkSize=SHADOW_CHUNK_CELLS*SHADOW_CELL,perChunk=SHADOW_CHUNK_CELLS**2,radiusChunks=6,slots=(radiusChunks*2+1)**2;
 const hiddenMatrix=new T.Matrix4().makeScale(0,0,0);
 const markMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide});
 const oldPathMat=new T.LineBasicMaterial({color:0xeba96b,transparent:true,opacity:.85,depthWrite:false});
 const pathMat=new T.LineBasicMaterial({color:0xbd7cf0,transparent:true,opacity:.85,depthWrite:false});
 const rangeGood=new T.LineBasicMaterial({color:0xb1ecff,transparent:true,opacity:.93,depthWrite:false});
 const rangeMiss=new T.LineBasicMaterial({color:0xff4b50,transparent:true,opacity:.93,depthWrite:false});
 const collisionMat=new T.LineBasicMaterial({color:0x69cfff,transparent:true,opacity:.78,depthWrite:false});
 const col=new T.Color(),dummy=new T.Object3D();
 // Reuse one fixed vertex buffer even while the camera aim or actor moves.
 const previewPositions=new T.BufferAttribute(new Float32Array(Math.ceil(SHADOW_DASH_DISTANCE/SHADOW_STEP)*2*3),3).setUsage(T.DynamicDrawUsage);
 const previewGeometry=new T.BufferGeometry().setAttribute("position",previewPositions);
 const rangeLine=new T.LineSegments(previewGeometry,rangeGood);rangeLine.name="shadow-dash-preview";
 rangeLine.frustumCulled=false;rangeLine.visible=false;group.add(rangeLine);
 const previewState={enabled:false};
 let tiles=null,stairsMesh=null,stairsKey="",marks=null,boxes=null,path=null,history=null,links=null,key="",pathKey="",auditKey="";
 const chunks=new Map(),freeSlots=[];
 let nextSlot=0,alpha=null;
 function destroyTiles(){
  if(tiles){tiles.removeFromParent();tiles.geometry.dispose();tiles.dispose();}
  tiles=null;alpha=null;chunks.clear();freeSlots.length=0;nextSlot=0;
 }
 function createTiles(){
  const geometry=plane.clone();
  alpha=new T.InstancedBufferAttribute(new Float32Array(slots*perChunk),1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("shadowAlpha",alpha);
  tiles=new T.InstancedMesh(geometry,mat,slots*perChunk);
  tiles.count=0;tiles.frustumCulled=false;tiles.instanceMatrix.setUsage(T.DynamicDrawUsage);tiles.setColorAt(0,col.setRGB(0,0,0));tiles.instanceColor.setUsage(T.DynamicDrawUsage);group.add(tiles);
 }
 function writeChunk(record,cells){
  const first=record.slot*perChunk;
  for(let j=0;j<perChunk;j++){
   const c=cells[j],i=first+j;
   if(!c){tiles.setMatrixAt(i,hiddenMatrix);alpha.setX(i,0);continue;}
   dummy.position.set(c.x,shadowSurfaceHeight(c)+.028,c.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();tiles.setMatrixAt(i,dummy.matrix);
   if(c.status==="valid"||c.status==="apron"){
    const t=T.MathUtils.clamp(c.bandDistance/(SHADOW_WIDTH+SHADOW_RADIUS),0,1),middle=Math.sin(Math.PI*t)**2;
    // Keep both borders dark; central floor texture remains visible.
    col.setRGB(.001,.002,.003);
    alpha.setX(i,.91-.50*middle);
   }else{col.setHex(0xf1c650);alpha.setX(i,.52);}
   tiles.setColorAt(i,col);
  }
  tiles.count=Math.max(tiles.count,first+perChunk);
  tiles.instanceMatrix.addUpdateRange(first*16,perChunk*16);tiles.instanceMatrix.needsUpdate=true;
  if(tiles.instanceColor){tiles.instanceColor.addUpdateRange(first*3,perChunk*3);tiles.instanceColor.needsUpdate=true;}
  alpha.addUpdateRange(first,perChunk);alpha.needsUpdate=true;
 }
 function clearChunk(record){
  const first=record.slot*perChunk;
  for(let j=0;j<perChunk;j++){tiles.setMatrixAt(first+j,hiddenMatrix);alpha.setX(first+j,0);}
  tiles.instanceMatrix.addUpdateRange(first*16,perChunk*16);tiles.instanceMatrix.needsUpdate=true;
  alpha.addUpdateRange(first,perChunk);alpha.needsUpdate=true;freeSlots.push(record.slot);
 }
 function updateNearby(g,p,idx,blocked){
  const cx=Math.floor(p.x/chunkSize),cz=Math.floor(p.z/chunkSize),desired=[],wanted=new Set();
  for(let x=cx-radiusChunks;x<=cx+radiusChunks;x++)for(let z=cz-radiusChunks;z<=cz+radiusChunks;z++){
   const k=x+":"+z;wanted.add(k);
   const dist=Math.hypot((x+.5)*chunkSize-p.x,(z+.5)*chunkSize-p.z);
   desired.push({x,z,k,dist});
  }
  // Retain every completed nearby chunk while walking. Only new or locally
  // changed chunks get replaced, after the replacement is fully computed.
  for(const [k,record] of chunks)if(!wanted.has(k)){clearChunk(record);chunks.delete(k);}
  desired.sort((a,b)=>a.dist-b.dist||a.x-b.x||a.z-b.z);
  const deadline=performance.now()+4;let worked=0;
  for(const q of desired){
   const revision=shadowChunkRevision(idx,q.x,q.z,g)+"|"+blocked,old=chunks.get(q.k);
   if(old?.revision===revision)continue;
   if(worked&&performance.now()>=deadline)break;
   const cells=shadowRenderChunkCells(g,idx,q.x,q.z);
   const record=old??{slot:freeSlots.length?freeSlots.pop():nextSlot++};
   writeChunk(record,cells);record.revision=revision;chunks.set(q.k,record);worked++;
  }
 }
 function updateStairs(g,p){
  const plan=shadowStairSurfaces(g,p);
  if(stairsKey!==plan.key){
   stairsKey=plan.key;
   if(stairsMesh){stairsMesh.removeFromParent();stairsMesh.geometry.dispose();stairsMesh.dispose();stairsMesh=null;}
   if(plan.surfaces.length){
    const strips=12,n=plan.surfaces.length*strips,geometry=plane.clone();
    const a=new T.InstancedBufferAttribute(new Float32Array(n),1);
    geometry.setAttribute("shadowAlpha",a);
    stairsMesh=new T.InstancedMesh(geometry,mat,n);stairsMesh.name="shadow-stair-treads";stairsMesh.frustumCulled=false;
    let i=0;
    for(const step of plan.surfaces)for(let j=0;j<strips;j++){
     const width=step.w/strips,t=(j+.5)/strips;
     // Exact top faces of the authored steps: the smooth actor incline
     // is intentionally not used because it lies below rendered treads.
     dummy.position.set(step.x-step.w/2+width*(j+.5),step.y+.027,step.z);
     dummy.rotation.set(0,0,0);dummy.scale.set(width/SHADOW_CELL,1,step.d/SHADOW_CELL);dummy.updateMatrix();
     stairsMesh.setMatrixAt(i,dummy.matrix);col.setRGB(.001,.002,.003);stairsMesh.setColorAt(i,col);a.setX(i,.91-.50*Math.sin(Math.PI*t)**2);i++;
    }
    stairsMesh.instanceMatrix.needsUpdate=true;stairsMesh.instanceColor.needsUpdate=true;a.needsUpdate=true;group.add(stairsMesh);
   }
  }
  if(stairsMesh)stairsMesh.visible=true;
 }
 const free=o=>{if(!o)return;o.removeFromParent();if(o.isInstancedMesh)o.dispose();else o.geometry.dispose();};
 function instances(points,geometry,material,palette){
  if(!points.length)return null;
  const m=new T.InstancedMesh(geometry,material,points.length);
  m.frustumCulled=false;
  for(let i=0;i<points.length;i++){const p=points[i];dummy.position.set(p.x,shadowSurfaceHeight(p)+.028,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);col.setHex(palette[p.status]??0x8a8a8a);m.setColorAt(i,col);}
  m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;group.add(m);return m;
 }
 function collision(g,floor){
  const points=[];
  for(const b of shadowSources(g,floor)){
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sz])=>{
    const x=sx*b.w/2,z=sz*b.d/2;
    return {x:b.x+x*b.cos-z*b.sin,z:b.z+x*b.sin+z*b.cos,floor,...(g.dorm?{v2:true}:{})};
   });
   for(let j=0;j<4;j++)for(const p of [corners[j],corners[(j+1)%4]])points.push(p.x,shadowSurfaceHeight(p)+.045,p.z);
  }
  if(!points.length)return null;
  const o=new T.LineSegments(new T.BufferGeometry().setAttribute("position",new T.Float32BufferAttribute(points,3)),collisionMat);group.add(o);return o;
 }
 function drawPath(path,material,name="shadow-debug-path"){
  const rows=[];
  for(let i=1;i<(path?.length??0);i++)for(const p of [path[i-1],path[i]])rows.push(p.x,shadowSurfaceHeight(p)+.028,p.z);
  if(!rows.length)return null;
  const o=new T.LineSegments(new T.BufferGeometry().setAttribute("position",new T.Float32BufferAttribute(rows,3)),material);o.name=name;group.add(o);return o;
 }
 function updatePreview(g,p,aim,revision,enabled,mapKey){
  if(!enabled){rangeLine.visible=false;previewState.enabled=false;return;}
  // Exact pose/aim, not a snapped grid cell: a centimetre at a doorway
  // can change the result. Skip work entirely on a stationary frame.
  const last=previewState;
  if(last.enabled&&last.mapKey===mapKey&&last.x===p.x&&last.z===p.z&&last.yaw===aim&&last.revision===revision)return;
  Object.assign(last,{enabled:true,mapKey,x:p.x,z:p.z,yaw:aim,revision});
  const preview=inspectShadowDash(g,p,aim),points=preview.path||[];
  let n=0;
  for(let i=1;i<points.length;i++)for(const q of [points[i-1],points[i]])previewPositions.setXYZ(n++,q.x,shadowSurfaceHeight(q)+.028,q.z);
  rangeLine.material=preview.success?rangeGood:rangeMiss;
  previewGeometry.setDrawRange(0,n);previewPositions.needsUpdate=true;rangeLine.visible=n>0;
 }
 return {
  hide(){group.visible=false;},
  update(g,p,view,viewerSlot){
   const own=!!g&&p?.type==="shadow"&&viewerSlot!=null&&p.slot===viewerSlot&&!g.result&&!p.transit&&p.hearts!==0;
   const flags=own&&g.practice?view.shadowDebug:null;
   const zones=!!(flags?.zones||flags?.audit),draw=own&&(p.shadowActive||zones||flags?.collision||flags?.dash);
   if(!draw){group.visible=false;updatePreview(g,p,0,"",false);return;}
   group.visible=true;
   const idx=shadowIndex(g,p.floor),revision=idx.signature,k=[idx.kind,p.floor].join("|");
   if(k!==key){
    key=k;destroyTiles();free(marks);free(boxes);marks=boxes=null;auditKey="";
   }
   if(zones||p.shadowActive){
    if(!tiles)createTiles();
    tiles.visible=true;updateNearby(g,p,idx,false);updateStairs(g,p);
   }else{if(tiles)tiles.visible=false;if(stairsMesh)stairsMesh.visible=false;}
   const ak=[k,revision,!!flags?.audit,!!flags?.collision].join("|");
   if(ak!==auditKey){
    auditKey=ak;free(marks);free(boxes);marks=boxes=null;
    // The playable overlay is identical in normal and practice modes.
    // Audit only marks invalid/problematic samples, never paints valid
    // shadow cells green over the actual black ground band.
    if(flags?.audit)marks=instances(auditShadow(g,p.floor).marks.filter(m=>m.status!=="valid"),marker,markMat,{missing:0xf04b4b,blocked:0xffc653,clipped:0xffc653});
    if(flags?.collision||flags?.audit)boxes=collision(g,p.floor);
   }
   // Preview is a pure local calculation over the collision-swept path. It
   // follows the actual tread/landing surfaces, never draws theoretical rays
   // over a void, and is automatically visible only in the owner's form.
   const range=!!(p.shadowActive&&!p.shadowRush),aim=view.shadowAimYaw??p.yaw;
   updatePreview(g,p,aim,revision,range,k);
   const previewKey=(flags?.dash||flags?.audit)?[p.floor,Math.round(p.x*20),Math.round(p.z*20),Math.round(aim*50),p.shadowDashSeq,revision,!!flags?.dash,!!flags?.audit].join("|"):"";
   if(previewKey!==pathKey){
    pathKey=previewKey;free(path);free(history);free(links);path=history=links=null;
    if(flags?.dash||flags?.audit){
      if(flags?.dash){const preview=inspectShadowDash(g,p,aim);path=drawPath(preview.path,pathMat);history=drawPath(p.shadowLastDash?.path,oldPathMat);}
      const endpoints=[];for(let i=0;i<16;i++){const result=inspectShadowDash(g,p,i*Math.PI/8);if(result.success)endpoints.push({...result.end,status:"link"});}
      links=instances(endpoints,marker,markMat,{link:0xc08efc});
    }
   }
  }
 };
}
