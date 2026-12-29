// Low barricade geometry, pooled per placed wall, and a depth-tested ghost
// preview only for Roman's local camera. Physical length comes from host data.
import * as T from "three";
import {ROMAN_WALL as R} from "./roman-wall-geometry.js";
import {chaseAt} from "./chase-plan.js";
import {samePhotoDimension} from "./world-dimension.js";
import {foldingPallet} from "./chase-visual.js";
import {height} from "./stairs.js";
import {boxBatch} from "./box-batch.js";

// Only the local aiming guide is unlit. Installed walls share the map's
// diffuse materials, including torch, emergency lights, fog and blackout.
const previewMat=new T.MeshBasicMaterial({color:0x64eab5,transparent:true,opacity:.25,depthWrite:false});
const previewLine=new T.LineBasicMaterial({color:0xaaffd3,transparent:true,opacity:.9});
const unit=new T.BoxGeometry(1,1,1);
const sealMat=new T.MeshBasicMaterial({color:0xc78aff,transparent:true,opacity:.55,depthWrite:false});
const edge=new T.EdgesGeometry(unit);
function solid(length,materials){
 const root=new T.Group(),{box,finish}=boxBatch(root,materials);
 const iron=0x394744,rust=0x784733,bolt=0x939086;
 const n=Math.ceil(length/1.28),span=(length-.10)/n;
 const grain=[0xe1d6bd,0xb9b99d,0xd7b995,0xbca58b];
 // Salvaged planks. Turn the long grain with the timber and hide
 // the joints under the posts, keeping the top free for vaulting.
 box(0,R.height-.038,0,length,.076,R.thickness,"plain",iron);
 box(0,.125,0,length,.075,.168,"plain",0x313935);
 for(let i=0;i<=n;i++){
  const x=(i-n/2)*span;
  box(x,.515,0,.081,.94,.184,"plain",iron);
  box(x,.043,0,.10,.086,R.thickness,"plain",0x282f2d);
  for(const y of [.17,.935]){
   box(x,y,0,.096,.082,.20,"plain",rust);
   box(x,y,0,.031,.031,.212,"plain",bolt,0,Math.PI/4);
  }
  if(i===n)break;
  const mid=x+span/2;
  for(let k=0;k<4;k++){
   box(mid,.265+k*.203,0,.194,span-.062,.116,"wood",grain[(i+k)%4],0,Math.PI/2);
  }
  const run=span-.16,rise=.688,angle=(i%2?-1:1)*Math.atan2(rise,run);
  for(const side of [-1,1]){
   const face=(z,y,w,h,d,color,tilt=0,offset=0)=>
    box(mid+offset,y,side*z,w,h,d,"plain",color,0,tilt);
   face(.072,.568,Math.hypot(run,rise)+.045,.084,.028,iron,angle);
   for(const end of [-1,1]){
    face(.09,.568+end*(i%2?-1:1)*rise/2,.026,.026,.012,bolt,angle,end*run/2);
   }
   // Short pieces of faded warning tape, never a luminous full-length rim.
   if(i===0||i===n-1){
    face(.059,.853,.288,.083,.004,0xba8944);
    for(const dx of [-.098,0,.098])face(.062,.853,.044,.077,.004,0x363631,side*-.50,dx);
   }
  }
 }
 finish();
 return root;
}
function removeWall(root){
 root.removeFromParent();
 root.traverse(mesh=>{if(mesh.isInstancedMesh){mesh.dispose();mesh.geometry.dispose();}});
}
function pose(root,game,w){
 const x=(w.ax+w.bx)/2,z=(w.az+w.bz)/2;
 root.position.set(x,height({x,z,floor:w.floor,...(game.dorm?{v2:true}:{})}),z);
 root.rotation.y=-Math.atan2(w.bz-w.az,w.bx-w.ax);
}
export function createRomanWallVisual(scene,materials){
 const walls=new Map(),seals=new Map(),preview=new T.Group();
 const mesh=new T.Mesh(unit,previewMat);mesh.position.y=R.height/2;mesh.scale.set(1,R.height,R.thickness);preview.add(mesh);
 const line=new T.LineSegments(edge,previewLine);line.position.y=R.height/2;line.scale.set(1,R.height,R.thickness);preview.add(line);
 // The upper wire guide identifies the complete lateral span even when
 // the player is looking straight ahead and the belt covers the low slab.
 const guide=new T.LineSegments(edge,previewLine);guide.name="placement-span-guide";guide.position.y=.84;guide.scale.set(1,1.68,.035);preview.add(guide);preview.visible=false;scene.add(preview);
 function hide(){preview.visible=false;for(const g of walls.values())g.visible=false;for(const g of seals.values())g.visible=false;}
 function update(game,viewer,prediction,allowPreview=true,dt=0){
  hide();if(!game||!viewer)return;
  const {pallets,windows}=chaseAt(game,viewer.floor);
  for(const [id,group] of seals)if(!(game.windowSeals?.[id]?.remaining>0)){group.removeFromParent();seals.delete(id);}
  for(const w of windows){
   if(!(game.windowSeals?.[w.id]?.remaining>0))continue;
   let g=seals.get(w.id);
   if(!g){
    g=new T.Group();g.name="windowSeal:"+w.id;
    // Purple translucent bars across the usable opening. Depth-tested, no
    // wallhack, and no extra physical collision beyond the existing sill.
    for(let i=0;i<4;i++){const bar=new T.Mesh(unit,sealMat);bar.position.set(0,w.sill+.16+i*.34,0);bar.scale.set(w.width,.07,.055);g.add(bar);}
    seals.set(w.id,g);scene.add(g);
   }
   pose(g,game,w);g.visible=true;
  }
  const striking=[game.ghost,game.partner].filter(a=>a?.breakWall&&!a.obscured&&a.floor===viewer.floor&&samePhotoDimension(viewer,a));
  const ids=new Set((game.romanWalls||[]).filter(w=>!w.pallet).map(w=>w.id));
  for(const w of pallets)ids.add(w.id);
  for(const [id,g] of walls)if(!ids.has(id)){removeWall(g);walls.delete(id);}
  for(const w of pallets){
   let g=walls.get(w.id);
   if(!g){g=foldingPallet(w,materials);pose(g,game,w);walls.set(w.id,g);scene.add(g);}
   g.userData.sync(game.pallets?.[w.id],striking.find(a=>a.breakWall.id===w.id),dt,viewer.worldId||0);g.visible=true;
  }
  for(const w of game.romanWalls||[]){
   if(w.pallet||w.floor!==viewer.floor)continue;
   let g=walls.get(w.id);
   const length=Math.hypot(w.bx-w.ax,w.bz-w.az);
   if(g&&Math.abs((g.userData.length||0)-length)>.0001){removeWall(g);walls.delete(w.id);g=null;}
   if(!g){g=solid(length,materials);g.userData.length=length;g.name="romanWall:"+w.id;walls.set(w.id,g);scene.add(g);}
   pose(g,game,w);g.visible=true;
  }
  if(allowPreview&&prediction&&prediction.floor===viewer.floor){
   const length=Math.hypot(prediction.bx-prediction.ax,prediction.bz-prediction.az);mesh.scale.x=length;line.scale.x=length;guide.scale.x=length;pose(preview,game,prediction);preview.visible=true;
  }
 }
 return {hide,update};
}
