// Supplement the existing capture drill with actual photo-world combat.
// Fixture opens a lawful shutter and crosses the real portal before starting
// the autonomous chase. Only the survivor is given ordinary stationary input.
// No live player data is used by the bot; no hits are injected.
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {clear,sight,distance} from "../src/floor.js";
import {cameraControl,cameraPortal,resetOsmanCooldown,beginOsmanCapture,advanceOsmanWorld,crossOsmanPortal,osmanState} from "../src/osman-world.js";
const dt=.025,rand=Math.random;
try{
 for(const map of ["dorm","hospital"])for(const level of ["hard","expert"])for(let i=0;i<4;i++){
   const seed=90200+(map==="hospital"?50:0)+i;let s=seed;
   Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
   const g=newGame([0],{map,dormV2:true,ghostType:"osman",difficulty:level,careers:{0:"medic"},mapScope:"full",spawnRandom:()=>.35});
   const h=g.ghost,p=g.players[0],c=g.photoCameras[i],q=cameraPortal(c);
   Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,skillLock:0,delay:0});
   const start={...q,x:q.x+.2*Math.sin(c.yaw),z:q.z+.2*Math.cos(c.yaw)};
   const at=[1.6,-1.6,.8,-.8].map(d=>({...q,x:start.x+Math.cos(c.yaw)*d,z:start.z-Math.sin(c.yaw)*d})).find(a=>clear(a.x,a.z,a.floor,true,true,g)&&sight(start,a,g));
   assert(at,"No legal visible echo pose "+c.id);
   Object.assign(p,at,{shield:0});resetOsmanCooldown(g,h);
   assert(beginOsmanCapture(g,h,c.id));advanceOsmanWorld(g,1.55);
   Object.assign(h,start);assert(crossOsmanPortal(g,h,{...q,x:q.x-.2*Math.sin(c.yaw),z:q.z-.2*Math.cos(c.yaw)}));
   const row={map,level,camera:c.id,seed,startDistance:distance(start,at),echoDown:false,returned:false};
   for(let tick=1;tick<=10/dt;tick++){
     step(g,{0:{yaw:p.yaw,forward:0,right:0,light:false}},dt);
     const e=osmanState(g).world?.echoes.get("0"),t=+(tick*dt).toFixed(3);
     if(e?.downed&&!row.echoDown){row.echoDown=true;row.downAt=t;row.realLivesAtDown=p.lives;}
     if(row.echoDown&&!h.worldId){row.returned=true;row.returnAt=t;break;}
   }
   console.log(JSON.stringify(row));
 }
}finally{Math.random=rand;}
