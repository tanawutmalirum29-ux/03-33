import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {clear,sight} from "../src/floor.js";
import {cursedDollStatus,cursedDollsFor,sanitizeDollCommand} from "../src/cursed-doll.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {heartbeatProximityTarget} from "../src/heartbeat.js";
import {fearConditions} from "../src/fear.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
const neutral={yaw:Math.PI,pitch:0,forward:0,right:0,run:false,light:false};
function world(map){
 const g=newGame([0,1,8,9],{map,dormV2:map==="dorm",ghostSlot:8,ghostType:"cursedDoll",secondGhost:{slot:9,type:"cursedDoll"},spawnRandom:()=>.42});
 const base=map==="dorm"?{x:0,z:12.8,floor:1,v2:true}:{x:0,z:46,floor:11};
 const second=map==="dorm"?{x:0,z:12.8,floor:2,v2:true}:{x:0,z:0,floor:12};
 for(const [actor,at] of [[g.ghost,base],[g.partner,second]])Object.assign(actor,{...at,active:true,wakeRemaining:0,yaw:0,delay:0,skillLock:30});
 Object.assign(g.players[0],{...base,x:base.x+4,z:base.z,shield:0});
 Object.assign(g.players[1],{...base,x:base.x-5,z:base.z,shield:0});
 assert(clear(base.x,base.z,base.floor,true,true,g));assert(clear(second.x,second.z,second.floor,true,true,g));
 return g;
}
const tick=(g,seconds,slot=8,action={})=>{
 let first=true;
 for(let i=0;i<seconds-1e-8;i+=.05){step(g,{[slot]:{...neutral,...(first?action:{})}},Math.min(.05,seconds-i));first=false;}
};
const cmd=(g,index,seq,slot=8)=>tick(g,.05,slot,{dollAction:{index,seq}});
const at=p=>[p.x,p.z,p.floor];
for(const map of ["dorm","hospital"])test(map+" actual host: first 20s lock, second actual melee hit, cross-floor swap & private signal",()=>{
 const g=world(map),h=g.ghost,other=g.partner,p=g.players[0],start=at(h);
 // Timer penalty or guest fields cannot unlock first skill.
 g.seconds-=90;
 cmd(g,0,1);assert(!cursedDollStatus(g,h)[0].placed);
 cmd(g,1,2);assert(cursedDollStatus(g,h)[1].locked);
 tick(g,19.8);assert(!cursedDollStatus(g,h)[0].ready);
 tick(g,.15);assert(cursedDollStatus(g,h)[0].ready);
 cmd(g,0,1);assert(!cursedDollStatus(g,h)[0].placed,"stale sequence");
 cmd(g,0,3);const first=cursedDollsFor(g,h)[0];assert(first);assert.equal(first.floor,h.floor);
 assert(cursedDollStatus(g,h)[0].placed);
 assert(cursedDollStatus(g,h)[1].locked);
 assert(!cursedDollStatus(g,other)[0].placed);
 // Other hunter's attack must not unlock own second doll. The other
 // cannot acquire a copy of the first doll or its private proximity.
 assert.equal(stateFor(g,9).ghost.cursedDollUI[0].placed,false);
 assert.equal(stateFor(g,0).ghost.cursedDollUI,undefined);
 assert.equal(stateFor(g,8).partner.cursedDollUI,undefined);
 // Hit an actual survivor with real attack windup/strike.
 Object.assign(p,{x:h.x,z:h.z+1.4,floor:h.floor,shield:0});
 assert(sight(h,p,g));
 tick(g,.5,8,{attack:true});assert.equal(p.lives,1);
 assert(!cursedDollStatus(g,h)[1].locked);assert(cursedDollStatus(g,other)[1].locked);
 cmd(g,1,4);assert(!cursedDollStatus(g,h)[1].placed,"cannot place during wipe");
 tick(g,3);
 Object.assign(p,{x:h.x+4,z:h.z,floor:h.floor});
 const candidate=map==="dorm"?{x:0,z:12.8,floor:2}:{x:0,z:0,floor:12};
 // Move the other hunter away; don't land inside their body.
 other.x+=2.5;Object.assign(h,candidate);
 assert(clear(h.x,h.z,h.floor,true,true,g));
 cmd(g,1,5);assert(cursedDollStatus(g,h)[1].placed);
 const old=at(h),before=cursedDollsFor(g,h).find(d=>d.id===first.id);
 cmd(g,0,6);
 assert.equal(h.cursedSwapRemaining,1);
 const mid=()=>stateFor(g,8);
 const selected=()=>mid().cursedDolls.find(d=>d.id===first.id);
 assert.equal(selected().swapRemaining,1);
 assert(!mid().cursedDolls.find(d=>d.id!==first.id)?.swapRemaining);
 assert(cursedDollStatus(g,h).every(s=>!s.ready));
 tick(g,.5,8,{attack:true,forward:1,perk:true});
 assert(Math.abs(h.cursedSwapRemaining-.5)<1e-8);
 assert.equal(h.cursedSwapRemaining,selected().swapRemaining);
 assert(!h.attack);
 assert.deepEqual(at(h),old);assert.deepEqual(at(selected()),at(before));
 const packet=new HospitalFrameSender().prepare(JSON.stringify({type:"frame",game:mid()}),1);
 const decoded=new HospitalFrameReceiver().receive(packet.packet).message.game;
 assert.equal(decoded.ghost.cursedSwapRemaining,decoded.cursedDolls.find(d=>d.id===first.id).swapRemaining);
 tick(g,.499);assert.deepEqual(at(h),old);
 tick(g,.001);
 assert(!h.cursedSwapRemaining&&!selected().swapRemaining);
 assert.deepEqual(at(h),at(before));assert.deepEqual(at(cursedDollsFor(g,h).find(d=>d.id===first.id)),old);
 assert.equal(h.motion,0);
 assert(cursedDollStatus(g,h).every(s=>s.remaining>9.8));
 const after=at(h);cmd(g,1,7);assert.deepEqual(at(h),after);
 tick(g,10);assert(cursedDollStatus(g,h).every(s=>s.remaining===0));
 cmd(g,1,8);tick(g,1);assert.equal(h.floor,candidate.floor);
 // Stationary doll proximity is private and can detect hidden same-floor
 // humans, but the marker is not a hunter for heartbeats/fear.
 const d=cursedDollsFor(g,h).find(q=>q.id===first.id);
 Object.assign(p,{x:d.x+.2,z:d.z,floor:d.floor,hidden:1});
 h.floor=map==="dorm"?4:13;other.floor=h.floor;
 const near=cursedDollStatus(g,h)[0].signal;assert(near>.9);
 const secondPlayer=g.players[1],prevFloor=secondPlayer.floor;
 secondPlayer.floor=h.floor;
 p.downed={remaining:10};assert.equal(cursedDollStatus(g,h)[0].signal,0);
 assert.equal(stateFor(g,8).ghost.cursedDollUI[0].signal,0);
 p.downed=null;assert.equal(cursedDollStatus(g,h)[0].signal,near);
 secondPlayer.floor=prevFloor;
 assert.equal(heartbeatProximityTarget(g,p),0);assert.equal(fearConditions(g,0).nearby,false);
 p.floor=h.floor;assert.equal(cursedDollStatus(g,h)[0].signal,0);
 const own=stateFor(g,8);assert(own.ghost.cursedDollUI);
 const human=stateFor(g,0);assert(!human.ghost.cursedDollUI&&!human.partner.cursedDollUI);
 assert(!JSON.stringify(human).includes('"signal"'));
 for(const snapshot of [own,human,stateFor(g,9)]){
  const tx=new HospitalFrameSender(),rx=new HospitalFrameReceiver();const packet=tx.prepare(JSON.stringify({type:"frame",game:snapshot}),1);assert(packet);const decoded=rx.receive(packet.packet);assert.deepEqual(decoded.message.game.cursedDolls,snapshot.cursedDolls);assert.deepEqual(decoded.message.game.ghost.cursedDollUI,snapshot.ghost.cursedDollUI);
 }
});
test("strict remote intent rejects supplied positions, extra fields, arbitrary slot and replay",()=>{
 const raw={...neutral,dollAction:{index:0,seq:1}};
 assert.deepEqual(sanitizeRemoteInput(raw).dollAction,{index:0,seq:1});
 for(const bad of [{index:1,seq:2,x:0},{index:1,seq:2,floor:13},{index:2,seq:2},{index:0,seq:-1},{index:0,seq:2,owner:9},[0,2]])assert.equal(sanitizeDollCommand(bad),null);
});

for(const map of ["dorm","hospital"])test(map+" bot uses real placement after unlock and attack; follows only button signal when idle",()=>{
 const g=world(map),h=g.ghost,p=g.players[0],other=g.partner;
 h.slot=null;other.type="warden";other.active=false;other.wakeRemaining=999;
 const base={x:h.x,z:h.z,floor:h.floor};
 // The stationary human is on another floor while the bot patrols.
 p.floor=map==="dorm"?4:13;g.players[1].floor=p.floor;
 tick(g,19);assert(!cursedDollStatus(g,h)[0].placed);
 // Start on a safe authored point after time unlock; use the real bot tick.
 Object.assign(h,base,{yaw:0,trail:null,search:null,noises:[],roam:null});
 tick(g,3);assert(cursedDollStatus(g,h)[0].placed);assert(cursedDollStatus(g,h)[1].locked);
 const marker=cursedDollsFor(g,h)[0];
 // Genuine close-range visible attack, not a test-only state change.
 Object.assign(h,base,{yaw:0,trail:null,search:null,noises:[],roam:null});
 Object.assign(p,{x:h.x,z:h.z+1.4,floor:h.floor,shield:0});
 tick(g,.65);assert.equal(p.lives,1);assert(!cursedDollStatus(g,h)[1].locked);
 p.floor=map==="dorm"?4:13;g.players[1].floor=p.floor;
 tick(g,12);assert(cursedDollStatus(g,h)[1].placed);
 // Move the idle hunter to a different legal floor; the sole available
 // clue is the private doll glow. Exact position is not used as a target.
 const far=map==="dorm"?{x:0,z:12.8,floor:2}:{x:0,z:0,floor:12};
 Object.assign(h,far,{yaw:0,trail:null,search:null,noises:[],roam:null,huntRest:0});
 Object.assign(p,{x:marker.x+.8,z:marker.z,floor:marker.floor,hidden:1,shield:0});
 assert(cursedDollStatus(g,h)[0].signal>.45);
 const seq=h.cursedSwapSeq||0;
 tick(g,3);assert((h.cursedSwapSeq||0)>seq);assert.equal(h.floor,marker.floor);
 const last=h.cursedSwapSeq;tick(g,2);assert.equal(h.cursedSwapSeq,last,"shared cooldown prevents bounce");
});

for(const map of ["dorm","hospital"])test(map+" swap cancels on stun or blocked destination without spending the cooldown",()=>{
 const g=world(map),h=g.ghost;
 tick(g,20.1);cmd(g,0,1);
 const marker=cursedDollsFor(g,h)[0],old=at(h);
 cmd(g,0,2);tick(g,.4);assert(h.cursedSwapRemaining>0);
 h.stun=.4;tick(g,.5);
 assert(!h.cursedSwapRemaining&&!h.cursedSwapSeq);
 assert(!cursedDollsFor(g,h)[0].swapRemaining);
 assert(cursedDollStatus(g,h)[0].ready);
 cmd(g,0,3);tick(g,.6);
 Object.assign(g.players[0],{x:marker.x,z:marker.z});
 tick(g,.4);assert(!h.cursedSwapRemaining&&!h.cursedSwapSeq);
 assert.deepEqual(at(h),old);assert.deepEqual(at(cursedDollsFor(g,h)[0]),at(marker));
 assert.equal(cursedDollStatus(g,h)[0].remaining,0);
});
