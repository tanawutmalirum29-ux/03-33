import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor} from "../src/game.js";
import {activeLight,addItem,issueInitialLight,nearbyDrop,pickUpDrop} from "../src/inventory.js";
import {actionAt,interact} from "../src/story.js";
import {drawers} from "../src/dorm-plan.js";
import {clear,sight} from "../src/floor.js";
import {applyTeamMessage} from "../src/team-play.js";
const idle={yaw:0,pitch:0,forward:0,right:0,light:false,run:false};
test("all initial survivors including bots get exactly one distinct flashlight; no map/drawer spare caches",()=>{
 for(let n=1;n<=8;n++)for(const v2 of [false,true]){
   const count=v2?n:Math.min(4,n),slots=Array.from({length:count+1},(_,i)=>i);
   const g=newGame(slots,{dormV2:v2,investigation:!v2,ghostSlot:count,botSlots:[1,3,5,7]});
   const lights=Object.values(g.players).map(p=>{
     assert.equal(p.items.filter(i=>i.type==="light").length,1);assert.equal(activeLight(p).battery,180);
     assert.equal(addItem(g,"light",p),null);assert.equal(issueInitialLight(g,p),null);
     return activeLight(p).id;
   });
   assert.equal(new Set(lights).size,count);assert(!g.drops.some(d=>d.item.type==="light"));
   if(v2){
     assert.deepEqual(g.dorm.supplies,g.dorm.wardCaches);assert.equal(g.dorm.wardCaches.length,Math.min(4,2+Math.floor(n/2)));
   }
 }
});
test("actual V2 drawer search supplies finite medkits and original wards, never a replacement flashlight",()=>{
 const g=newGame([0,1],{dormV2:true,ghostSlot:1,spawnRandom:()=>.3}),p=g.players[0];
 const torch=activeLight(p);
 step(g,{0:{...idle,drop:torch.id}},.025);assert(!activeLight(p));
 const wardIndex=g.dorm.wardCaches[0];
 const targets=[wardIndex,...drawers.filter(d=>!g.dorm.wardCaches.includes(d.index)).slice(0,8).map(d=>d.index)];
 for(const index of targets){
   const q=drawers[index];let access=null;
   for(let r=.4;r<=1.35&&!access;r+=.15)for(let i=0;i<24&&!access;i++){
     const a=i*Math.PI/12,x=q.x+Math.sin(a)*r,z=q.z+Math.cos(a)*r;
     if(!clear(x,z,q.floor,true,true,g))continue;
     const view={...p,x,z,floor:q.floor,yaw:Math.atan2(x-q.x,z-q.z),pitch:-.7};
     const prompt=actionAt(g,view);
     if(prompt?.kind==="searchDrawer"&&prompt.index===index)access=view;
   }
   assert(access,"authored drawer "+index+" reachable");
   Object.assign(p,{x:access.x,z:access.z,floor:access.floor,yaw:access.yaw,pitch:access.pitch});
   const before=p.items.length,medkit=g.firstAid.points.includes("dorm:"+index);
   step(g,{0:{...idle,yaw:p.yaw,pitch:p.pitch,use:true}},.025);
   assert(g.dorm.opened.includes(index));assert.equal(p.items.length,before+(index===wardIndex||medkit?1:0));
   assert(!activeLight(p));
   if(p.items.length>=3){const box=p.items.find(i=>i.type==="medkit");if(box)step(g,{0:{...idle,drop:box.id}},.025);}
 }
});
test("both maps reject malicious old light pickup/offer/reissue after destruction and disconnect never drops light",()=>{
 for(const v2 of [false,true]){
  const g=newGame([0,1,2],{dormV2:v2,ghostSlot:2}),a=g.players[0],b=g.players[1],torch=activeLight(a),other=activeLight(b);
  Object.assign(b,{x:a.x+.2,z:a.z,floor:a.floor});
  assert(!applyTeamMessage(g,0,{type:"offer",to:1,itemId:torch.id}).ok);
  const epoch=a.lightEpoch??a.hits;
  step(g,{0:{...idle,light:true,drop:torch.id,lightLife:epoch}},.025);
  assert.equal(a.lightEpoch,epoch+1);assert(!a.light&&!activeLight(a));
  g.drops.push({x:a.x,z:a.z,floor:a.floor,item:torch});
  assert(!nearbyDrop(g,a));assert(!pickUpDrop(g,a,torch.id));assert(!pickUpDrop(g,b,torch.id));
  step(g,{0:{...idle,light:true,lightLife:epoch,use:torch.id,items:[{...torch,battery:180}],battery:180}},.025);
  assert(!a.light&&!activeLight(a));assert(!addItem(g,"light",a));
  assert.equal(activeLight(b),other);
  removePlayer(g,1);
  assert(!g.drops.some(d=>d.item.id===other.id));assert(g.drops.some(d=>d.item.type==="ward"));
 }
});
