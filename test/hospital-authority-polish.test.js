import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor} from "../src/game.js";
import {actionAt} from "../src/story.js";
import {questView,questBotRequest} from "../src/quest-work.js";
import {hospitalDependencyTasks,hospitalTaskId,chapters,hospitalCaseComplete,hospitalEscapePlans,escapeTasks,MINIMUM_ESCAPE_SECONDS} from "../src/hospital.js";
import {hospitalPlans,F1,F2,B,ROOF,hospitalClear} from "../src/hospital-plan.js";
import {applyTeamMessage} from "../src/team-play.js";
import {sanitizeRemoteInput} from "../src/online.js";

const dt=.05;
const idle=(extra={})=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,...extra});
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const tick=(g,controls={})=>step(g,Object.fromEntries(Object.entries(g.players).map(([slot,p])=>[slot,idle(controls[slot]??{})])),dt);
const node=(g,c,i)=>hospitalDependencyTasks(g.hospital).find(n=>n.chapter===c&&n.index===i).task;
function solveAt(g,slot,q){
 const p=g.players[slot];put(p,q);
 tick(g,{[slot]:{use:true}});
 assert.equal(questView(g,p)?.id,hospitalTaskId(g,q),JSON.stringify({q,action:actionAt(g,p)}));
 for(let i=0;i<1800&&questView(g,p);i++)tick(g,{[slot]:{use:questBotRequest(g,p)}});
 assert.equal(questView(g,p),null);
}
const setup=()=>newGame([0,1,2],{map:"hospital",questEnabled:true,ghostSlot:8,spawnRandom:()=>.5});
const fuse=p=>p.items.find(q=>q.type==="fuse");
function twoFuses(){
 const g=setup();solveAt(g,0,node(g,0,1));solveAt(g,0,node(g,1,0));solveAt(g,1,node(g,1,1));
 assert(g.fuses.every(f=>f.taken));assert.equal(g.installed,0);
 const [a,b]=Object.values(g.players);
 put(a,{x:0,z:0,floor:F1});put(b,{x:0,z:1,floor:F1});
 return {g,a,b,first:fuse(a),second:fuse(b)};
}
// Station positions are explicit fixtures; normal host interactions and
// minigame pulses create both actual narrative fuses. No invented items.
test("same survivor cannot take a second real hospital fuse by pickup or direct offer; first install frees one slot",()=>{
 const {g,a,b,first,second}=twoFuses();
 const msg={type:"offer",to:0,itemId:second.id};
 assert.equal(applyTeamMessage(g,1,msg).ok,false,"direct transfer must not bypass one-fuse rule");
 tick(g,{1:{drop:second.id,yaw:0}});
 const dropped=g.drops.find(d=>d.item.id===second.id);assert(dropped);assert(!fuse(b));
 put(a,dropped);
 const action=actionAt(g,{...a,pitch:-1});
 assert.match(action.text,/ถือฟิวส์ทีละตัว/);
 tick(g,{0:{pitch:-1,use:second.id}});tick(g,{0:{pitch:-1,use:true}});
 assert.deepEqual(a.items.filter(q=>q.type==="fuse").map(q=>q.id),[first.id]);
 assert(g.drops.some(d=>d.item.id===second.id));
 solveAt(g,0,chapters[2][0]);assert.equal(g.installed,1);assert(!fuse(a));
 put(a,dropped);tick(g,{0:{pitch:-1,use:second.id}});assert.equal(fuse(a),second);
 solveAt(g,0,chapters[2][0]);assert.equal(g.installed,2);assert(!fuse(a));
 assert(g.hospital.log.some(([c,i])=>c===2&&i===0));
});
test("valid one-fuse transfer retains exact ID; two concurrent offers cannot create a double carrier",()=>{
 const {g,a,b,first,second}=twoFuses(),c=g.players[2];
 put(c,{x:.5,z:.5,floor:F1});
 const offerA=applyTeamMessage(g,0,{type:"offer",to:2,itemId:first.id}).offer;
 const offerB=applyTeamMessage(g,1,{type:"offer",to:2,itemId:second.id}).offer;
 assert(offerA&&offerB);assert(applyTeamMessage(g,2,{type:"accept",id:offerA.id}).ok);
 assert.equal(fuse(c),first);assert(!fuse(a));
 assert.equal(applyTeamMessage(g,2,{type:"accept",id:offerB.id}).ok,false);assert.equal(fuse(b),second);
 assert.equal(c.items.filter(q=>q.type==="fuse").length,1);
 solveAt(g,2,chapters[2][0]);assert.equal(g.installed,1);assert(!fuse(c));
 put(c,{x:.5,z:.5,floor:F1});
 const fresh=applyTeamMessage(g,1,{type:"offer",to:2,itemId:second.id}).offer;
 assert(fresh);assert(applyTeamMessage(g,2,{type:"accept",id:fresh.id}).ok);assert.equal(fuse(c),second);
 solveAt(g,2,chapters[2][0]);assert.equal(g.installed,2);
});
