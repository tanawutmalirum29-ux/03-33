import test from "node:test";
import assert from "node:assert/strict";
import {createRoom,addBot,removeBot,addGhostBot,seatIndex,chooseRole,chooseAbilities,chooseBotCareer,resolveGhostType,syncMembers} from "../src/room.js";
import {seatPermission} from "../src/lobby-ui.js";
import {Lobby} from "../src/online.js";
import {newGame} from "../src/game.js";

test("host can configure only bots and remove a specific seat; guest can choose only own role",()=>{
 const r=createRoom();syncMembers(r,[1]);assert(addBot(r));assert(addBot(r));
 const [a,b]=r.botSlots;
 assert(!chooseBotCareer(r,1,a,"medic"));assert(!chooseBotCareer(r,0,1,"blind"));
 assert(chooseBotCareer(r,0,a,"guard"));assert.equal(r.careers[a],"guard");
 assert(removeBot(r,a));assert.deepEqual(r.botSlots,[b]);assert(r.slots.includes(1));
 assert(!removeBot(r,1));assert(!removeBot(r,0));
 const guestOwn=seatIndex(r,1);
 assert.equal(seatPermission(r,1,guestOwn).mode,"configure");assert.equal(seatPermission(r,1,0).mode,"swap");
 assert.equal(seatPermission(r,0,guestOwn).action,"kick");
 assert.equal(seatPermission(r,1,guestOwn).action,"");
 assert.equal(seatPermission(r,0,0).action,"");
 assert.equal(seatPermission(r,0,2).action,"add");assert.equal(seatPermission(r,0,3).action,"remove");
});
test("ghost and host bot allow random; nobody else changes it; rules forced to original story and rescue",()=>{
 const r=createRoom();syncMembers(r,[1,2]);r.rescuePilot=false;r.archiveMode=true;syncMembers(r,[1,2]);
 assert(r.rescuePilot&&!r.archiveMode);
 chooseAbilities(r,1,null,"random");assert(!r.ghostRandom);
 assert(addGhostBot(r));chooseAbilities(r,0,null,"random");assert(r.ghostRandom);
 assert.equal(resolveGhostType(r,()=>0),"warden");assert.equal(resolveGhostType(r,()=>.99),"blackout");
 chooseRole(r,2,"ghost");chooseAbilities(r,1,null,"doll");assert(r.ghostRandom);
 chooseAbilities(r,2,null,"doll");assert(!r.ghostRandom);assert.equal(resolveGhostType(r),"doll");
 assert.equal(seatPermission(r,1,4).mode,"swap");assert.equal(seatPermission(r,2,4).mode,"configure");
 const g=newGame(r.slots,{...r,investigation:true});assert(g.rescuePilot&&!g.archiveMode);
});
test("kick host only, no kick own slot or bot, closes exactly selected peer and blocks late signal",()=>{
 const messages=[],removed=[],signals=[];
 const peer={slot:1,channel:{readyState:"open"}},other={slot:2,channel:{readyState:"open"}};
 const mock={host:true,inGame:false,closed:false,signalReady:true,relay:(id,type)=>signals.push([id,type]),peers:new Map([["peer",peer],["other",other]]),kicked:new Set(),send:(m,s)=>messages.push([m,s]),remove:id=>{removed.push(id);mock.peers.delete(id);}};
 const kick=Lobby.prototype.kick;
 assert(!kick.call(mock,0));assert(!kick.call(mock,4));
 mock.host=false;assert(!kick.call(mock,1));mock.host=true;
 mock.signalReady=false;assert(!kick.call(mock,1));mock.signalReady=true;
 assert(kick.call(mock,1));assert.deepEqual(removed,["peer"]);assert(mock.peers.has("other"));
 assert(mock.kicked.has("peer"));assert.deepEqual(messages,[[{type:"kicked"},1]]);assert.deepEqual(signals,[["peer","kick"]]);
 mock.inGame=true;assert(!kick.call(mock,2));assert(kick.call(mock,2,true));
});
