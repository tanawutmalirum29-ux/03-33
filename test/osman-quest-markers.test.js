import test from "node:test";
import assert from "node:assert/strict";
import {newGame,stateFor,botView,step} from "../src/game.js";
import {createBotArena} from "../src/bot-arena.js";
import {cameraControl,resetOsmanCooldown,beginOsmanCapture,advanceOsmanWorld,osmanState,withOsmanMap,osmanReturnSkill,osmanBotGoal} from "../src/osman-world.js";
import {publishQuestCompletion,publishQuestFailure,questMarkers,tickQuestCompletions,QUEST_COMPLETION_TTL} from "../src/quest-completion.js";
import {liveMapData} from "../src/live-minimap.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
import {target} from "../src/dorm-quests.js";
import {hospitalPlan} from "../src/hospital-plan.js";
const prepare=(g,h)=>{
 const c=g.photoCameras[0];Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,delay:0,skillLock:0,stun:0,frozen:false});
 resetOsmanCooldown(g,h);assert(beginOsmanCapture(g,h,c.id));advanceOsmanWorld(g,1.5);
 const w=osmanState(g).world;h.worldId=w.id;return w;
};
function authored(g,floor){
 if(g.dorm){const a=target(g,"tools"),b=target(g,"roll");return [a,b].map(({x,z,floor})=>({x,z,floor}));}
 return hospitalPlan(g.hospital,floor).rooms.slice(0,2).map(r=>({...r.station}));
}
for(const map of ["dorm","hospital"])for(const index of [0,1])test(map+" live real quest marks survive photo projection for Osman seat "+index,()=>{
 const g=newGame([0,1,8,9],{map,dormV2:true,mapScope:"full",ghostSlot:8,ghostType:index?"warden":"osman",secondGhost:{slot:9,type:index?"osman":"warden"}});
 const h=index?g.partner:g.ghost,other=index?g.ghost:g.partner,w=prepare(g,h);
 const [a,b]=authored(g,h.floor);
 assert.notDeepEqual(a,b);
 assert(publishQuestCompletion(g,a));assert(publishQuestFailure(g,b,0));
 const before=questMarkers(g);
 // A photo map can neither mint nor refresh real-world alerts.
 withOsmanMap(g,h,()=>{assert.equal(publishQuestCompletion(g,a),false);assert.equal(publishQuestFailure(g,b,0),false);});
 assert.deepEqual(questMarkers(g),before);
 const v=stateFor(g,h.slot);
 assert.equal(v.osman.inside,true);assert.deepEqual(questMarkers(v),before);
 assert.equal(v.questFailures[0].slot,undefined);
 assert.equal(v.questFailureSeq,undefined);assert.equal(v.questCompletionSeq,undefined);
 // A real teammate sees the ordinary anonymous marks too; survivors
 // (including an actor inside the photograph) never receive coordinates.
 assert.deepEqual(questMarkers(stateFor(g,other.slot)),before);
 g.players[1].worldId=w.id;
 for(const n of [0,1]){const view=stateFor(g,n);assert.equal(view.questCompletionNotices,undefined);assert.equal(view.questFailures,undefined);}
 assert.deepEqual(liveMapData(v,{...v.ghost,floor:b.floor}).quest.filter(x=>x.kind==="failure"),[{x:b.x,z:b.z,floor:b.floor,kind:"failure"}]);
 const sender=new HospitalFrameSender(1),receiver=new HospitalFrameReceiver(1);
 const send=()=>{const raw=JSON.stringify({type:"frame",game:stateFor(g,h.slot)});const packet=sender.prepare(raw,0);sender.commit(packet,0);const response=receiver.receive(packet.packet);if(response.ack)sender.ack(response.ack,1);return response.message.game;};
 assert.deepEqual(questMarkers(send()),before);
 // Moving the player cannot move the mark; timer and return preserve TTL.
 g.players[0].x+=7;tickQuestCompletions(g,2);
 assert(questMarkers(stateFor(g,h.slot)).every(q=>q.ttl===QUEST_COMPLETION_TTL-2));
 assert(osmanReturnSkill(g,h,{valid:()=>true}));
 assert.equal(stateFor(g,h.slot).osman.inside,false);assert.equal(questMarkers(stateFor(g,h.slot)).length,2);
 tickQuestCompletions(g,6);assert.deepEqual(questMarkers(stateFor(g,h.slot)),[]);
});
for(const map of ["dorm","hospital"])test(map+" expert Osman can Flip Back toward only a fresh nearby anonymous real quest event",()=>{
 const g=createBotArena({map,mapScope:"full",survivorCount:4,hunterCount:1,huntersLevel:"expert",survivorsLevel:"hard",hunters:[{role:"osman",perk:"silent"}]},()=>.5);
 const h=g.ghost,w=prepare(g,h),mark={x:h.x+2,z:h.z,floor:h.floor};
 assert(publishQuestFailure(g,mark,0));
 assert.equal(botView(g,h,null).questFailures[0].slot,undefined);
 const visible={x:h.x+.9,z:h.z,floor:h.floor,worldId:w.id,echo:true,echoHearts:2};
 assert(!osmanBotGoal(g,h,[visible])?.questMarker);
 h.trail={ttl:2};assert(!osmanBotGoal(g,h,[])?.questMarker);delete h.trail;
 const goal=osmanBotGoal(g,h,[]);assert(goal?.portal&&goal.questMarker);
 const x=h.x,z=h.z;assert(osmanReturnSkill(g,h));assert(Math.hypot(h.x-x,h.z-z)<1.5,"return at current position, not at mark");
 h.osmanRecoverUntil=0;h.osmanExitRecovery=0;
 const search=osmanBotGoal(g,h,[]);assert(search?.questMarker&&!search.portal);
 assert.equal(search.point.floor,mark.floor);
 tickQuestCompletions(g,8);advanceOsmanWorld(g,8);
 assert(!osmanBotGoal(g,h,[])?.questMarker);
});

for(const map of ["dorm","hospital"])test(map+" host-driven expert Osman flips back at his actual position on a live nearby quest mark",()=>{
 const g=createBotArena({map,mapScope:"full",survivorCount:2,hunterCount:1,huntersLevel:"expert",survivorsLevel:"hard",hunters:[{role:"osman",perk:"silent"}]},()=>.5);
 const h=g.ghost,c=g.photoCameras[0];
 for(const p of Object.values(g.players))Object.assign(p,{floor:map==="dorm"?(c.floor===1?2:1):(c.floor===11?12:11)});
 prepare(g,h);const x=h.x,z=h.z;
 assert(publishQuestCompletion(g,{x:x+1.5,z,floor:h.floor}));
 for(let i=0;i<12&&h.worldId;i++)step(g,{},.025);
 assert.equal(h.worldId,0);assert(h.osmanReturnCard);
 assert(Math.hypot(h.x-x,h.z-z)<1.5);
});
