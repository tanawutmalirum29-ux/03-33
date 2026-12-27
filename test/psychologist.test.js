import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {activate,jobs} from "../src/abilities.js";
import {fearConditions,initialFear,advanceFear} from "../src/fear.js";
import {tickTeamSanity} from "../src/fear-awareness.js";
import {PSYCHOLOGIST,therapySilent} from "../src/psychologist-rules.js";
import {therapyBotReady,therapyReady,tickTherapy} from "../src/psychologist.js";
import {emitNoise,noiseLevel,heardDirections} from "../src/hearing.js";
import {startListen,tickListen,recordListenActivity} from "../src/listen-perk.js";
import {asHunter} from "../src/hunters.js";
import {heartbeatTarget,heartbeatProximityTarget,tickHeartbeat} from "../src/heartbeat.js";
import {sight,distance,clear} from "../src/floor.js";
import {questAlarm} from "../src/quest-alarm.js";
import {questFailures} from "../src/quest-completion.js";
import {skillPresentation} from "../src/skill-ui.js";
import {gameSoundCues,audioSnapshot} from "../src/audio.js";
import {createRoom,chooseAbilities,syncMembers} from "../src/room.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+" != "+b);
const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
function world(map){
 const g=newGame([0,1,2,3,8,9],{map,dormV2:map==="dorm",ghostSlot:8,secondGhost:{slot:9,type:"warden",perk:"listen"},ghostType:"warden",ghostPerk:"listen",careers:{0:"psychologist",1:"runner",2:"guard",3:"medic"}});
 const [p,q,r,s]=Object.values(g.players),h=g.ghost,k=g.partner;
 Object.assign(q,{x:p.x,z:p.z,floor:p.floor});s.floor=p.floor===3?2:12;
 if(s.floor===p.floor)s.floor=p.floor+1;
 // A teammate in a legal nearby room behind a real wall still receives
 // the radius, rather than an undocumented visibility restriction.
 let at;
 for(let d=2;d<=11&&!at;d+=.5)for(let i=0;i<48;i++){
  const a=i*Math.PI/24,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;
  const v={x,z,floor:p.floor,...(g.dorm?{v2:true}:{})};
  if(clear(x,z,p.floor,true,true,g)&&!sight(p,v,g)){at=v;break;}
 }
 assert(at,map+" actual wall fixture");Object.assign(r,at);
 for(const ghost of [h,k])Object.assign(ghost,{x:p.x,z:p.z,floor:p.floor,active:true,wakeRemaining:0,hearts:4,delay:0,stun:0,skillLock:0,perkRecharge:0});
 return {g,p,q,r,s,h,k};
}
const fearTicks=(g,seconds)=>{for(let t=0;t<seconds-1e-8;t+=.2)tickTeamSanity(g,Math.min(.2,seconds-t));};
const stepTicks=(g,seconds,dt=.025)=>{for(let t=0;t<seconds-1e-8;t+=dt)step(g,Object.fromEntries(Object.keys(g.players).map(id=>[id,{...idle}])),Math.min(dt,seconds-t));};
const wire=(g,slot)=>{const tx=new HospitalFrameSender(3),rx=new HospitalFrameReceiver(3),prepared=tx.prepare(JSON.stringify({type:"frame",game:stateFor(g,slot)}),100);assert(prepared);tx.commit(prepared,100);return rx.receive(prepared.packet).message.game;};

for(const map of ["dorm","hospital"])test(map+": passive applies to actual host fear; real cast restores 50 points of private state to self and radial teammates",()=>{
 const {g,p,q,r,s,h,k}=world(map);fearTicks(g,60);
 assert.equal(g.teamSanity[0],32.5);assert.equal(g.teamSanity[1],10);
 assert.equal(fearConditions(g,0).lossMultiplier,.75);
 const beforeR=g.teamSanity[2],beforeS=g.teamSanity[3];
 step(g,{0:{...idle,skill:true},1:{...idle}},.025);
 assert.equal(g.teamSanity[0],82.5);assert.equal(g.teamSanity[1],60);assert.equal(g.teamSanity[2],Math.min(100,beforeR+50));assert.equal(g.teamSanity[3],beforeS);
 near(p.therapyRemaining,4.5);near(q.therapyRemaining,4.5);near(r.therapyRemaining,4.5);assert.equal(s.therapyRemaining,undefined);
 near(p.recharge,45);near(p.power,4.5);assert.equal(skillPresentation(p).remaining,null);
 assert(!sight(p,r,g));assert(distance(p,r)<=12);
 assert.equal(wire(g,0).players[1].therapyRemaining,4.5);
 assert.equal(wire(g,1).teamSanity[0],82.5);
 assert.equal(wire(g,8).players[0].therapyRemaining,undefined);
 assert.equal(wire(g,9).players[0].therapyRemaining,undefined);
 assert(heartbeatProximityTarget(g,p)>0,"red proximity remains");
 assert(heartbeatTarget(g,p)>0,"own audio remains");
 // Private authority continues from restored value on following samples.
 h.active=k.active=false;fearTicks(g,.2);assert(g.teamSanity[0]>=82.5&&g.teamSanity[1]>=60);
});

test("passive reduces both witness and capped continuous loss by 25%, never changes actual safe recovery",()=>{
 const start={...initialFear(),level:.5,alone:15,safeTime:5};
 const base={eligible:true,lit:false,ambient:false,torch:false,companion:false,ghostRate:.015,lastHeart:true,witness:0};
 near(advanceFear(start,.2,{...base,lossMultiplier:.75}).level,.503);
 near(advanceFear(start,0,{...base,witness:1,lossMultiplier:.75}).level,.56);
 near(advanceFear(start,.2,{...base,ambient:true,lit:true,ghostRate:0,lastHeart:false,lossMultiplier:.75}).level,.4984);
});

for(const map of ["dorm","hospital"])test(map+": 4.5s applies only to selected source, stale sound/radar gone, explicit voice and visual quest marks remain",()=>{
 const {g,p,q,r,s,h,k}=world(map);fearTicks(g,40);
 // Old source-attributed sound and actual listening marks created in
 // host authority before the treatment. A future entrant is unrelated.
 for(const ghost of [h,k])asHunter(g,ghost,()=>{
  assert(startListen(g));assert(recordListenActivity(g,q,"movement"));tickListen(g,.1);assert(ghost.listenMarks.length);
 });
 assert(emitNoise(g,q,"run",{slot:1}));assert(h.noises.some(n=>n.kind==="run"));
 h.slot=null;assert(emitNoise(g,q,"heartbeat",{slot:1,bpm:150}));assert(h.trail);
 step(g,{0:{...idle,skill:true}},.025);
 assert(p.therapyRemaining>0&&q.therapyRemaining>0);
 for(const ghost of [h,k]){assert(!(ghost.noises||[]).some(n=>String(n.slot)==="1"));assert.equal(ghost.listenMarks.length,0);}
 assert(!h.trail||String(h.trail.slot)!=="1","stale audible AI trail removed");
 h.slot=8;
 // All direct and stationary-source gameplay sounds blocked, including
 // explicit supplied levels; voice and unaffected late entrant remain.
 for(const kind of ["walk","run","door","storage","drop","pickup","device","paper","bell","cane","skill","heartbeat","fear"]){
  assert.equal(noiseLevel(g,q,kind),0,kind);
  assert(!emitNoise(g,q,kind,{slot:1,level:1}),kind);
  assert(!emitNoise(g,{x:q.x,z:q.z,floor:q.floor},kind,{slot:1}),kind+" station");
 }
 assert(!recordListenActivity(g,q,"movement"));assert(recordListenActivity(g,q,"voice"));
 assert(emitNoise(g,q,"voice",{slot:1,level:.5}));
 Object.assign(s,{x:p.x,z:p.z,floor:p.floor});assert(!therapySilent(s,"walk"));
 assert(emitNoise(g,s,"walk",{slot:3}));assert(h.noises.some(n=>String(n.slot)==="3"));
 questAlarm(g,{x:q.x,z:q.z,floor:q.floor},1);
 assert(questFailures(g).at(-1).quiet);assert(!h.noises.some(n=>n.kind==="questFail"));
 questAlarm(g,{x:s.x+.1,z:s.z,floor:s.floor},3);
 assert(!questFailures(g).at(-1).quiet);assert(h.noises.some(n=>n.kind==="questFail"));
 // Exact duration from activation, independent of the actor slot order.
 stepTicks(g,4.475);assert(therapySilent(p,"run")&&therapySilent(q,"run"));
 stepTicks(g,.025);assert(!therapySilent(p,"run")&&!therapySilent(q,"run"));
 assert(emitNoise(g,q,"run",{slot:1,level:.5}));
});

test("lobby class, cooldown, bot selection, eligible state and unlimited future casts",()=>{
 const room=createRoom();syncMembers(room,[1]);chooseAbilities(room,0,"psychologist");assert.equal(room.careers[0],"psychologist");
 assert.equal(jobs.psychologist.name,"นักจิตวิทยา");
 const {g,p,q}=world("dorm");fearTicks(g,60);
 assert(therapyBotReady(g,p,{...idle}));
 for(const state of [{hidden:301},{downed:{}},{guardDaze:1},{camera:0},{transit:{}},{adrenalinePending:true},{eliminated:true},{recharge:1}]){
  const saved={...p};Object.assign(p,state);assert(!therapyReady(g,p));activate(g,p);assert(!p.therapyRemaining);for(const k of Object.keys(state)){if(k in saved)p[k]=saved[k];else delete p[k];}
 }
 activate(g,p);assert.equal(p.recharge,45);assert.equal(q.therapyRemaining,4.5);
 const old=g.teamSanity[0];activate(g,p);assert.equal(g.teamSanity[0],old);
 // Uninterrupted game clock and ordinary cooldown/perk path.
 g.ghost.active=g.partner.active=false;g.ghost.wakeRemaining=g.partner.wakeRemaining=999;
 stepTicks(g,45,.1);near(p.recharge,0);activate(g,p);assert.equal(p.recharge,45);assert.equal(p.therapyRemaining,4.5);
 removePlayer(g,1);assert.equal(g.players[1],undefined);assert.equal(g.teamSanity[1],undefined);
});

test("a real autonomous psychologist bot uses Therapy through ordinary host input when fear is low",()=>{
 const {g,p,q,h,k}=world("dorm");fearTicks(g,60);
 g.ghost.active=g.partner.active=false;g.ghost.wakeRemaining=g.partner.wakeRemaining=999;
 p.bot=true;
 // Autonomous survivor input is used; no forged client skill command.
 for(let i=0;i<20&&!p.therapyRemaining;i++)step(g,{},.025);
 assert(p.therapyRemaining>0);assert(p.recharge>44);assert(q.therapyRemaining>0);
});

test("local direct door/switch and own therapy feedback respect exact provenance",()=>{
 const {g,p,h}=world("dorm");
 const before=audioSnapshot(g,h,{ghost:true});
 const after={...before,nearbyDoors:[{number:303,seq:2,event:"open",therapyMuted:true}],roomDoorAudible:true,roomDoorSeq:2,roomDoorEvent:"open",roomDoorMuted:true,roomLightMask:1,nearbyLightBits:1,therapyMutedLightBits:1};
 const base={...before,nearbyDoors:[{number:303,seq:1,event:"close"}],roomDoorSeq:1,roomLightMask:0};
 assert(!gameSoundCues(base,after).some(k=>["doorOpen","switch"].includes(k)));
 const normal={...after,nearbyDoors:[{number:303,seq:2,event:"open"}],roomDoorMuted:false,therapyMutedLightBits:0};
 assert(gameSoundCues(base,normal).includes("doorOpen"));assert(gameSoundCues(base,normal).includes("switch"));
 assert(gameSoundCues({...base,ghost:false},{...after,ghost:false}).includes("doorOpen"));
 const own=audioSnapshot(g,p,{ghost:false});activate(g,p);assert(gameSoundCues(own,audioSnapshot(g,p,{ghost:false})).includes("skillPsychologist"));
});
