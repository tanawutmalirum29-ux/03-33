import test from "node:test";
import assert from "node:assert/strict";
import {
  createRoom, syncMembers, seatAt, seatIndex, seatToken, ghostCard, hunterCard,
  requestSeat, replySeatRequest, chooseAbilities, chooseGhostPerk, chooseHumanPerk,
  chooseName, addGhostBot, roomFor, roundHunters, canStart, changeLiveMap
} from "../src/room.js";

const move=(r,id,index,t=1000)=>requestSeat(r,id,index,seatToken(r,index),seatIndex(r,id),t);
const choice=card=>[card.ghostType,card.ghostRandom,card.ghostPerk];
const pick=(r,id,type,perk)=>{
  chooseAbilities(r,id,null,type);
  assert(chooseGhostPerk(r,id,perk));
};
const guests=Array.from({length:9},(_,i)=>i+1);
for(const map of ["dorm","hospital"]){
  test(map+": owner moves between vacant ghost seats without changing selected model, random or perk",()=>{
    for(const slot of [0,1,9]){
      const r=createRoom("normal","host",map);
      syncMembers(r,slot===0?[1]:[slot]);
      assert(move(r,slot,8).ok);
      pick(r,slot,"warden","restless");
      assert.equal(move(r,slot,9).status,"moved");
      assert.equal(seatAt(r,8),undefined);assert.equal(seatAt(r,9),slot);
      assert.deepEqual(choice(hunterCard(r,slot)),["warden",false,"restless"]);
      assert.deepEqual(choice(roomFor(r,slot).second),["warden",false,"restless"]);
      assert.equal(roomFor(r,slot===0?1:0).second.ghostPerk,undefined);
      assert.equal(roundHunters(r).ghostType,"warden");assert.equal(roundHunters(r).ghostPerk,"restless");
      pick(r,slot,"random","trace");
      assert(move(r,slot,8).ok);
      assert.deepEqual(choice(r),["warden",true,"trace"]);
      assert.equal(roundHunters(r,()=>.99).ghostType,"shadow");
      assert.equal(roundHunters(r,()=>.99).ghostPerk,"trace");
      assert.equal(seatAt(r,9),undefined);assert(canStart(r));
    }
  });
  test(map+": occupied ghost swap requires consent and keeps both private loadouts in a 10-player room",()=>{
    for(const [a,b] of [[8,9],[0,9]]){
      const r=createRoom("normal","host",map);syncMembers(r,guests);
      // With a waiting real slot, occupy G2 first to free a human card.
      assert(move(r,b,9).ok);assert(move(r,a,8).ok);syncMembers(r,guests);
      chooseName(r,a,"Alpha");chooseName(r,b,"Beta");
      pick(r,a,"blackout","restless");chooseAbilities(r,b,null,"cursedDoll");pick(r,b,"random","trace");
      const first=choice(r),second=choice(r.second);
      const pending=move(r,a,9);
      assert.equal(pending.status,"requested");assert.deepEqual(choice(r),first);assert.deepEqual(choice(r.second),second);assert(!canStart(r));
      assert(!replySeatRequest(r,2,pending.request.id,"accept",1001).ok);
      assert(replySeatRequest(r,b,pending.request.id,"accept",1002).ok);
      syncMembers(r,guests);
      assert.equal(seatAt(r,8),b);assert.equal(seatAt(r,9),a);
      assert.deepEqual(choice(r),second);assert.deepEqual(choice(r.second),first);
      assert.equal(r.names[a],"Alpha");assert.equal(r.names[b],"Beta");
      assert.equal(r.humanSeats.filter(s=>s!=null).length,8);assert(canStart(r));
      const aView=roomFor(r,a),bView=roomFor(r,b),human=roomFor(r,r.humanSeats[0]);
      assert.equal(aView.second.ghostPerk,"restless");assert.equal(aView.ghostPerk,undefined);
      assert.equal(bView.ghostPerk,"trace");assert.equal(bView.second.ghostPerk,undefined);
      assert.equal(human.ghostPerk,undefined);assert.equal(human.second.ghostPerk,undefined);
      const resolved=roundHunters(r,()=>0);
      const gameById={ [resolved.ghostSlot]:[resolved.ghostType,resolved.ghostPerk], [resolved.secondGhost.slot]:[resolved.secondGhost.type,resolved.secondGhost.perk] };
      assert.deepEqual(gameById[a],["blackout","restless"]);
      assert.deepEqual(gameById[b],["warden","trace"]);
      assert(changeLiveMap(r,0,map==="dorm"?"hospital":"dorm"));
      assert.deepEqual(choice(hunterCard(r,a)),first);assert.deepEqual(choice(hunterCard(r,b)),second);
    }
  });
  test(map+": moving into ghost AI seat preserves owner and displaced bot models",()=>{
    const r=createRoom("normal","host",map);syncMembers(r,[1,2]);
    assert(move(r,1,8).ok);pick(r,1,"shadow","restless");
    assert(addGhostBot(r,0,9));chooseAbilities(r,0,null,"cursedDoll",9);
    assert(move(r,1,9).ok);
    assert.equal(seatAt(r,8),null);assert.equal(seatAt(r,9),1);
    assert.deepEqual(choice(r),["cursedDoll",false,"lightborn"]);
    assert.deepEqual(choice(r.second),["shadow",false,"restless"]);
    assert.deepEqual(r.botSlots,[]);assert(canStart(r));
    assert.equal(roundHunters(r).ghostType,"cursedDoll");
  });
  test(map+": changing side restores only own saved preferences, not prior occupant's private perk",()=>{
    const r=createRoom("normal","host",map);syncMembers(r,[1,2]);
    chooseAbilities(r,1,"medic",null);assert(chooseHumanPerk(r,1,"economy"));
    assert(move(r,1,8).ok);pick(r,1,"blackout","restless");
    assert(move(r,1,1).ok);
    assert.equal(r.careers[1],"medic");assert.equal(r.humanPerks[1],"economy");
    assert(!("ghostChoices" in roomFor(r,0)));assert(!("ghostChoices" in roomFor(r,1)));
    assert(move(r,2,8).ok);assert.equal(r.ghostPerk,"lightborn");
    pick(r,2,"cursedDoll","trace");
    const o=move(r,1,8,2000);
    assert.equal(o.status,"requested");assert(replySeatRequest(r,2,o.request.id,"accept",2001).ok);
    assert.deepEqual(choice(r),["blackout",false,"restless"]);
    assert(move(r,2,9,2002).ok);
    assert.deepEqual(choice(r.second),["cursedDoll",false,"trace"]);
    assert(move(r,2,2,2003).ok);
    syncMembers(r,[1],3000);syncMembers(r,[1,2],3001);
    assert.equal(r.ghostChoices?.[2],undefined);
    assert(move(r,2,9,3002).ok);
    assert.equal(r.second.ghostPerk,"lightborn");
  });
}
