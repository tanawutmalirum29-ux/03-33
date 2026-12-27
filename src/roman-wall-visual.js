// Low barricade geometry, pooled per placed wall, and a depth-tested ghost
// preview only for Roman's local camera. Physical length comes from host data.
import * as T from "three";
import {ROMAN_WALL as R} from "./roman-wall-geometry.js";
import {height} from "./stairs.js";
const metal=new T.MeshBasicMaterial({color:0x3b4b4c});
const board=new T.MeshBasicMaterial({color:0x755b37});
const rim=new T.MeshBasicMaterial({color:0xc29b58});
const strip=new T.MeshBasicMaterial({color:0x263232});
const previewMat=new T.MeshBasicMaterial({color:0x64eab5,transparent:true,opacity:.25,depthWrite:false});
const previewLine=new T.LineBasicMaterial({color:0xaaffd3,transparent:true,opacity:.9});
const guideEdge=new T.EdgesGeometry(unit);
const unit=new T.BoxGeometry(1,1,1);
const edge=new T.EdgesGeometry(unit);
function box(root,x,y,z,w,h,d,m){
 const o=new T.Mesh(unit,m);o.position.set(x,y,z);o.scale.set(w,h,d);root.add(o);return o;
}
function solid(length){
 const root=new T.Group();
 box(root,0,.56,0,length,.88,.16,board);
 box(root,0,R.height-.055,0,length,.11,R.thickness,rim);
 box(root,0,.17,0,length,.13,.22,metal);
 const n=Math.max(1,Math.ceil(length/1.1));
 for(let i=0;i<=n;i++){
  const x=(i/n-.5)*Math.max(0,length-.12);box(root,x,.53,0,.085,1.0,.22,metal);
 }
 for(let i=0;i<n;i++){
  const x=((i+.5)/n-.5)*length,span=length/n;
  for(const sign of [-1,1]){
   const o=box(root,x,.57,sign*.092,Math.hypot(span*.86,.56),.063,.026,strip);
   o.rotation.z=(i%2?1:-1)*Math.atan2(.56,span*.86);
  }
 }
 return root;
}
function pose(root,game,w){
 const x=(w.ax+w.bx)/2,z=(w.az+w.bz)/2;
 root.position.set(x,height({x,z,floor:w.floor,...(game.dorm?{v2:true}:{})}),z);
 root.rotation.y=-Math.atan2(w.bz-w.az,w.bx-w.ax);
}
export function createRomanWallVisual(scene){
 const walls=new Map(),preview=new T.Group();
 const mesh=box(preview,0,R.height/2,0,1,R.height,R.thickness,previewMat);
 const line=new T.LineSegments(edge,previewLine);line.position.y=R.height/2;line.scale.set(1,R.height,R.thickness);preview.add(line);
 // The upper wire guide identifies the complete lateral span even when
 // the player is looking straight ahead and the belt covers the low slab.
 const guide=new T.LineSegments(guideEdge,previewLine);guide.name="placement-span-guide";guide.position.y=.84;guide.scale.set(1,1.68,.035);preview.add(guide);preview.visible=false;scene.add(preview);
 function hide(){preview.visible=false;for(const g of walls.values())g.visible=false;}
 function update(game,viewer,prediction,allowPreview=true){
  hide();if(!game||!viewer)return;
  const ids=new Set((game.romanWalls||[]).map(w=>w.id));
  for(const [id,g] of walls)if(!ids.has(id)){g.removeFromParent();walls.delete(id);}
  for(const w of game.romanWalls||[]){
   if(w.floor!==viewer.floor)continue;
   let g=walls.get(w.id);
   const length=Math.hypot(w.bx-w.ax,w.bz-w.az);
   if(g&&Math.abs((g.userData.length||0)-length)>.0001){g.removeFromParent();walls.delete(w.id);g=null;}
   if(!g){g=solid(length);g.userData.length=length;g.name="romanWall:"+w.id;walls.set(w.id,g);scene.add(g);}
   pose(g,game,w);g.visible=true;
  }
  if(allowPreview&&prediction&&prediction.floor===viewer.floor){
   const length=Math.hypot(prediction.bx-prediction.ax,prediction.bz-prediction.az);mesh.scale.x=length;line.scale.x=length;guide.scale.x=length;pose(preview,game,prediction);preview.visible=true;
  }
 }
 return {hide,update};
}
