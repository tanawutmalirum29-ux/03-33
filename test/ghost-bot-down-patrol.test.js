import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step } from "../src/game.js";
import { F1,F2 } from "../src/hospital-plan.js";
import { distance } from "../src/floor.js";
import { tickTeamSanity } from "../src/fear-awareness.js";
import { emitNoise,heardDirections } from "../src/hearing.js";

const dt=.025;
function fixture(map,perk="silent",controlled=false){
 const game=newGame(controlled?[0,1,2]:[0,1],{
  map,dormV2:map==="dorm",rescuePilot:true,investigation:true,ghostType:"warden",
  ghostPerk:perk,ghostSlot:controlled?2:null,spawnRandom:()=>.4
 });
 const h=game.ghost,[p,q]=Object.values(game.players);
 const [x,z,floor]=map==="dorm"?[8,-8,2]:[0,-1,F1];
 Object.assign(h,{x,z,floor,yaw:0,active:true,wakeRemaining:0,skillLock:0,recharge:20});
 Object.assign(p,{x,z:z+1.25,floor,shield:0,power:0,light:false,lives:1});
 // An unseen, healthy survivor can still rescue; their own noise is from
 // another floor, so it cannot account for this same-floor repeated trail.
 Object.assign(q,{x:-8,z:8,floor:map==="dorm"?1:F2,shield:60,power:0,light:false});
 return {game,h,p,q};
}
for(const map of ["dorm","hospital"])test(map+": a frightened survivor's heartbeat does not keep the bot at the knockdown",t=>{
 t.mock.method(Math,"random",()=>.4);
 const {game,h,p,q}=fixture(map);
 // Set up end-of-round low sanity through the real host fear calculation.
 for(let i=0;i<1700;i++)tickTeamSanity(game,.2);
 assert(game.teamSanity[0]<=10);
 for(let i=0;i<60&&!p.downed;i++)step(game,{},dt);
 assert(p.downed,"the autonomous hunter lands a real final-heart hit");
 assert.equal(h.catches,1);
 const wipeAt={x:h.x,z:h.z,floor:h.floor};
 let heard=false;
 for(let i=0;i<280;i++){
  step(game,{},dt);
  heard||=h.noises.some(c=>c.kind==="heartbeat"&&String(c.slot)==="0");
  assert(h.trail?.slot==null||String(h.trail.slot)!=="0","do not target repeated downed heartbeat cues");
 }
 assert(heard,"downed cues still exist; this reproduces the noisy case");
 assert(Math.hypot(h.x-wipeAt.x,h.z-wipeAt.z)>4||h.floor!==wipeAt.floor,"bot clears the site after the wipe");
 assert(p.downed,"no forced rescue, elimination, or deadline change");
 assert.equal(h.catches,1);
 // A new legitimate standing target in the same area still takes priority
 // over the anti-camp route, and resumes ordinary combat.
 Object.assign(h,{x:wipeAt.x,z:wipeAt.z,floor:wipeAt.floor,yaw:0,transit:null});
 Object.assign(q,{x:wipeAt.x,z:wipeAt.z+1.1,floor:wipeAt.floor,shield:0,power:0,light:false});
 for(let i=0;i<60&&h.catches<2;i++)step(game,{},dt);
 assert.equal(h.catches,2);
});

test("bot Listen does not use a downed person's crawl as a chase lead",()=>{
 const {game,h,p}=fixture("dorm","listen");
 h.perkRecharge=40;
 for(let i=0;i<60&&!p.downed;i++)step(game,{},dt);
 assert(p.downed);
 for(let i=0;i<125;i++)step(game,{},dt);
 Object.assign(h,{perkRecharge:0,recharge:10});
 assert(emitNoise(game,p,"voice",{slot:"0",level:.9}));
 for(let i=0;i<12;i++)step(game,{0:{yaw:0,forward:.5,right:0}},dt);
 assert.equal(h.listenUses||0,0);
 assert.equal(h.trail,null);
});

test("a human hunter can still hear a downed player's sound",()=>{
 const {game,h,p}=fixture("dorm","silent",true);
 step(game,{2:{yaw:-Math.PI,attack:true}},dt);
 for(let i=0;i<60&&!p.downed;i++)step(game,{2:{yaw:-Math.PI}},dt);
 assert(p.downed);
 for(let i=0;i<125;i++)step(game,{},dt);
 assert(emitNoise(game,p,"voice",{slot:"0",level:.9}));
 assert(heardDirections(h).some(c=>c.kind==="voice"));
});
