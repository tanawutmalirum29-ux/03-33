import * as T from "three";
import {shadowCellStream,shadowRevision,shadowSources,auditShadow,inspectShadowDash,SHADOW_CELL} from "./shadow-zone.js";
import {height} from "./stairs.js";

export function createShadowVisual(scene){
 const group=new T.Group();group.name="shadow-zones-local";group.visible=false;scene.add(group);
 const plane=new T.PlaneGeometry(SHADOW_CELL,SHADOW_CELL);plane.rotateX(-Math.PI/2);
 const marker=new T.RingGeometry(.04,.085,8);marker.rotateX(-Math.PI/2);
 const mat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.32,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,side:T.DoubleSide});
 const markMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide});
 const oldPathMat=new T.LineBasicMaterial({color:0xeba96b,transparent:true,opacity:.85,depthWrite:false});
 const pathMat=new T.LineBasicMaterial({color:0xbd7cf0,transparent:true,opacity:.85,depthWrite:false});
 const collisionMat=new T.LineBasicMaterial({color:0x69cfff,transparent:true,opacity:.78,depthWrite:false});
 const col=new T.Color(),dummy=new T.Object3D();
 let tiles=null,marks=null,boxes=null,path=null,history=null,links=null,key="",pathKey="",stream=null,tileCount=0;
 const free=o=>{if(!o)return;o.removeFromParent();if(o.isInstancedMesh)o.dispose();else o.geometry.dispose();};
 function instances(points,geometry,material,palette){
  if(!points.length)return null;
  const m=new T.InstancedMesh(geometry,material,points.length);
  m.frustumCulled=false;
  for(let i=0;i<points.length;i++){const p=points[i];dummy.position.set(p.x,height(p)+.028,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);col.setHex(palette[p.status]??0x60e7b6);m.setColorAt(i,col);}
  m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;group.add(m);return m;
 }
 function collision(g,floor){
  const points=[];
  for(const b of shadowSources(g,floor)){
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sz])=>{
    const x=sx*b.w/2,z=sz*b.d/2;
    return {x:b.x+x*b.cos-z*b.sin,z:b.z+x*b.sin+z*b.cos,floor,...(g.dorm?{v2:true}:{})};
   });
   for(let j=0;j<4;j++)for(const p of [corners[j],corners[(j+1)%4]])points.push(p.x,height(p)+.045,p.z);
  }
  if(!points.length)return null;
  const o=new T.LineSegments(new T.BufferGeometry().setAttribute("position",new T.Float32BufferAttribute(points,3)),collisionMat);group.add(o);return o;
 }
 function drawPath(path,material){
  const rows=[];
  for(let i=1;i<(path?.length??0);i++)for(const p of [path[i-1],path[i]])rows.push(p.x,height(p)+.06,p.z);
  if(!rows.length)return null;
  const o=new T.LineSegments(new T.BufferGeometry().setAttribute("position",new T.Float32BufferAttribute(rows,3)),material);group.add(o);return o;
 }
 return {
  hide(){group.visible=false;},
  update(g,p,view){
   const own=!!g&&p?.type==="shadow"&&!g.result&&!p.transit&&p.hearts!==0;
   const flags=own&&g.practice?view.shadowDebug:null;
   const full=!!(flags?.zones||flags?.audit),draw=own&&(p.shadowActive||full||flags?.collision||flags?.dash);
   if(!draw){group.visible=false;return;}
   group.visible=true;
   const revision=shadowRevision(g,p.floor),k=[p.floor,revision,full,!!flags?.audit,!!flags?.collision,!!p.shadowActive,full?"all":Math.floor(p.x/4),full?"all":Math.floor(p.z/4)].join("|");
   if(k!==key){
    key=k;free(tiles);free(marks);free(boxes);tiles=marks=boxes=null;stream=null;tileCount=0;
    if(full||p.shadowActive){
     // Grow the actual floor overlay progressively instead of blocking a
     // gameplay frame to classify thousands of cells. The host never waits.
     stream=shadowCellStream(g,{...p},{all:full,radius:8,blocked:!!flags?.audit,priority:true});
     tiles=new T.InstancedMesh(plane,mat,full?260000:30000);tiles.count=0;tiles.frustumCulled=false;tiles.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(tiles);
    }
    if(flags?.audit)marks=instances(auditShadow(g,p.floor).marks,marker,markMat,{valid:0x38d77d,missing:0xf04b4b,blocked:0xffc653,clipped:0xffc653});
    if(flags?.collision||flags?.audit)boxes=collision(g,p.floor);
   }
   if(stream&&tiles){
    const deadline=performance.now()+3,first=tileCount;let next;
    do{
     next=stream.next();if(next.done){stream=null;break;}
     const p=next.value;if(!p||tileCount>=tiles.instanceMatrix.count)continue;
     dummy.position.set(p.x,height(p)+.028,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();tiles.setMatrixAt(tileCount,dummy.matrix);col.setHex(p.status==="valid"?0x4dd7a1:0xf1c650);tiles.setColorAt(tileCount,col);tileCount++;
    }while(performance.now()<deadline);
    tiles.count=tileCount;if(tileCount>first){tiles.instanceMatrix.addUpdateRange(first*16,(tileCount-first)*16);tiles.instanceMatrix.needsUpdate=true;if(tiles.instanceColor){tiles.instanceColor.addUpdateRange(first*3,(tileCount-first)*3);tiles.instanceColor.needsUpdate=true;}}
   }
   const previewKey=(flags?.dash||flags?.audit)?[p.floor,Math.round(p.x*20),Math.round(p.z*20),Math.round(p.yaw*50),p.shadowDashSeq,revision].join("|"):"";
   if(previewKey!==pathKey){
    pathKey=previewKey;free(path);free(history);free(links);path=history=links=null;
    if(flags?.dash||flags?.audit){
      if(flags?.dash){const preview=inspectShadowDash(g,p,p.yaw);path=drawPath(preview.path,pathMat);history=drawPath(p.shadowLastDash?.path,oldPathMat);}
      const endpoints=[];for(let i=0;i<16;i++){const result=inspectShadowDash(g,p,i*Math.PI/8);if(result.success)endpoints.push({...result.end,status:"link"});}
      links=instances(endpoints,marker,markMat,{link:0xc08efc});
    }
   }
  }
 };
}
