import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {captureRiftAction,mergeRiftActions,riftActionMatches,sanitizeRiftAction} from "../src/velcross-input.js";
import {expireRemoteInput,canCoalesceInput} from "../src/remote-input.js";
const idle={yaw:0,pitch:0,forward:0,right:0};
function setup(){
 const game=newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:1,ghostType:"velcross",spawnRandom:()=>.5});
 const g=game.ghost;Object.assign(g,{active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,pitch:0,yaw:0,x:-22.5,z:-15.5,floor:3});
 for(const p of Object.values(game.players))Object.assign(p,{x:-15,z:-10,floor:3,shield:0,lives:2});
 const tick=(input={...idle})=>step(game,{0:{...idle},1:input,2:{...idle}},.025);
 const captured=(yaw=-Math.PI,pitch=0)=>captureRiftAction(g,{yaw,pitch});
 const deliver=(cmd,frame={...idle})=>tick({...frame,riftActions:mergeRiftActions([],cmd)});
 return {game,g,tick,captured,deliver};
}
test("remote envelope is bounded intent only, never movement destination or hidden payload",()=>{
 const a={stage:"a",revision:0,yaw:-Math.PI,pitch:-.65};
 const input=sanitizeRemoteInput({...idle,riftAction:a});assert.deepEqual(input.riftAction,a);assert(!canCoalesceInput(input));
 assert.equal(sanitizeRemoteInput({...idle,riftActions:[a]}).riftActions,undefined);
 for(const raw of [{...a,x:99},{...a,stage:"teleport"},{...a,revision:-1},{...a,yaw:NaN},{...a,pitch:Infinity}]){
  assert.equal(sanitizeRiftAction(raw),null);assert.equal(sanitizeRemoteInput({...idle,riftAction:raw}).riftAction,undefined);
 }
 assert.equal(mergeRiftActions([a],{...a,yaw:0}).length,1);
 const queued={1:{...idle,riftActions:[a]}},received=new Map([["1",12]]);
 assert(expireRemoteInput(queued,received,1,513));assert.equal(queued[1],undefined);
});
test("queued A keeps original aim, repeated A is not B, valid next-stage aim and third tap need live near-A validation",()=>{
 const {g,tick,captured,deliver}=setup(),start={x:g.x,z:g.z};
 const a=captured(-Math.PI,-.65);
 assert.equal(a.stage,"a");assert(riftActionMatches(g,a));
 // A first and then a new motion packet facing the opposite way:
 // inbox retains the staged edge, latest locomotion aim does not replace it.
 let queue=mergeRiftActions([],sanitizeRemoteInput({...idle,riftAction:a}).riftAction);
 queue=mergeRiftActions(queue,sanitizeRemoteInput({...idle,yaw:0}).riftAction);
 tick({...idle,riftActions:queue});
 assert(g.velcrossRift.a.z>start.z+1);assert(Math.abs(g.velcrossRift.a.x-start.x)<1e-6);
 const first={...g.velcrossRift.a};
 deliver(a);assert(!g.velcrossRift.b);assert.deepEqual(g.velcrossRift.a,first);
 // Raw remote boolean cannot be reinterpreted as the next stage.
 tick({...idle,skill:true});assert(!g.velcrossRift.b);
 Object.assign(g,first);
 const b=captured(-Math.PI,0);assert.equal(b.stage,"b");deliver(b);
 assert(g.velcrossRift.b.z>first.z+7.9);
 Object.assign(g,g.velcrossRift.b);
 const launch=captured();assert.equal(launch.stage,"launch");deliver(launch);
 assert(!g.velcrossDash);assert.equal(g.velcrossNotice.kind,"near-a");
 Object.assign(g,first);deliver(captured());assert(g.velcrossDash);
});
test("dash attack locks captured aim despite newer opposite movement frame and replay cannot swing twice",()=>{
 const {game,g,tick,deliver,captured}=setup();
 deliver(captured(-Math.PI,-.65));const a={...g.velcrossRift.a};Object.assign(g,a);
 deliver(captured(-Math.PI,0));deliver(captured());assert(g.velcrossDash);
 Object.assign(game.players[0],{x:a.x,z:a.z+6,floor:a.floor,shield:0});
 const attack=captured(-Math.PI,0);assert.equal(attack.stage,"attack");
 deliver(attack,{...idle,yaw:0});
 assert(g.attack&&Math.cos(g.attack.yaw)>.99);
 for(let i=0;i<40&&g.velcrossDash;i++)deliver(attack,{...idle,yaw:0});
 assert.equal(game.players[0].lives,1);assert.equal(g.attackSeq,1);assert.equal(g.recharge,24);
});
test("obstructed queued aim is rejected live and stale revisions cannot resurrect a fresh rift",()=>{
 const {game,g,tick,deliver,captured}=setup(),a=captured(-Math.PI,-.65);
 game.romanWalls=[{id:88,floor:g.floor,ax:-24,az:g.z+1,bx:-21,bz:g.z+1,pallet:true}];
 deliver(a);assert.equal(g.velcrossRift,undefined);assert.equal(g.velcrossNotice.kind,"blocked");
 game.romanWalls=[];deliver(a);assert.equal(g.velcrossRift,undefined);
 g.skillLock=1;
 const fresh=captured(-Math.PI,-.65),queued={...idle,riftActions:mergeRiftActions([fresh],{...fresh,revision:fresh.revision+1,stage:"b"})};
 tick(queued);g.skillLock=0;tick(queued);assert.equal(g.velcrossRift,undefined);
 deliver(captured(-Math.PI,-.65));assert(g.velcrossRift.a);
});
