import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,canWard} from "../src/game.js";
import {hunters,asHunter} from "../src/hunters.js";
import {hunterDead,HUNTER_HEARTS,HUNTER_RESPAWN_SECONDS,hunterRespawnPoint} from "../src/ghost-health.js";
import {clear,distance,sight} from "../src/floor.js";
import {dormClear,dormRoute} from "../src/dorm-path.js";
import {cctvUnlocked} from "../src/power.js";
import {addItem,wardCount} from "../src/inventory.js";
import {ghostCanSee,hunterVisible,emitNoise,heardDirections} from "../src/hearing.js";
import {stunGhost} from "../src/abilities.js";
import {attackTarget} from "../src/ghost-combat.js";
import {voiceGain} from "../src/voice.js";
import {useRoomDoor,doorClosed,ROOM_DOOR} from "../src/room-door.js";

const dt=.025,idle={yaw:0,pitch:0,forward:0,right:0,light:false,run:false};
const at=(p,x,z,floor)=>Object.assign(p,{x,z,floor,yaw:0,pitch:0});
function world(dormV2=false,pair=false){
  const slots=[0,1,2,3,8,...(pair?[9]:[])];
  const g=newGame(slots,{dormV2,ghostSlot:8,secondGhost:pair?{slot:9,type:"doll",perk:"listen"}:null,careers:{3:"guard"},rescuePilot:true});
  const x=dormV2?8:0,f=dormV2?2:3;
  at(g.ghost,x,-9,f);Object.assign(g.ghost,{active:true,wakeRemaining:0});
  if(pair){at(g.partner,-8,9.8,3);Object.assign(g.partner,{active:true,wakeRemaining:0});}
  for(const p of Object.values(g.players)){
    at(p,x,-5,f);
    if(!wardCount(p))assert.ok(addItem(g,"ward",p),"fixture ward");
  }
  return g;
}
const pos=h=>[h.x,h.z,h.floor];
function tick(g,commands={},n=1,interval=dt){
  for(let i=0;i<n;i++){
    const input=Object.fromEntries([...Object.keys(g.players),...hunters(g).map(h=>h.slot)].map(slot=>[slot,{...idle,...(i===0?commands[slot]:{})}]));
    step(g,input,interval);
  }
}
const ready=g=>tick(g,{},Math.ceil((Math.max(...hunters(g).map(h=>h.stun||0))+1.1)/dt));
function hitWard(g,h,slot){
  const p=g.players[slot];
  // All hit fixtures are actual walkable same-floor corridor positions,
  // with authoritative ordinary inventory and aim checks.
  at(p,h.x,h.z+4,h.floor);
  assert.ok(clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g));
  assert.ok(sight(p,h,g));
  assert.ok(canWard(p,h,g));
  tick(g,{[slot]:{ward:true}});
  assert.ok(p.wardHit);
}
function assertRespawn(g,h){
  const deadAt=pos(h),seq=h.deathSeq;
  assert.equal(h.hearts,0);assert.equal(h.active,false);
  assert.equal(h.respawnRemaining,HUNTER_RESPAWN_SECONDS);
  assert.equal(g.result,"");
  // Dead hunters cannot move, attack, apply a perk or search. Neither
  // visible players nor stored/received sound are exposed during death.
  const p=g.players[0];
  assert.equal(ghostCanSee(h,p,g),false);
  assert.equal(hunterVisible(h,p,g),false);
  assert.equal(asHunter(g,h,()=>attackTarget(g)),null);
  assert.equal(asHunter(g,h,()=>stunGhost(g,10)),false);
  emitNoise(g,p,"run",{slot:0});
  assert.deepEqual(heardDirections(h),[]);
  assert.equal(voiceGain(g,0,h.slot),0);assert.equal(voiceGain(g,h.slot,0),0);
  assert.equal(stateFor(g,h.slot).players[0].obscured,true);
  assert.equal(stateFor(g,0)[h.secondary?"partner":"ghost"].hearts,0);
  for(let i=0;i<399;i++){
    tick(g,{[h.slot]:{attack:true,skill:true,perk:true,use:true,forward:1,run:true}});
    assert.equal(h.active,false,"respawn before 10s");
    assert.deepEqual(pos(h),deadAt);
  }
  assert.ok(Math.abs(h.respawnRemaining-dt)<1e-8);
  tick(g,{[h.slot]:{attack:true,skill:true,perk:true,use:true,forward:1,run:true}});
  assert.equal(h.active,true);assert.equal(h.hearts,HUNTER_HEARTS);assert.equal(h.respawnRemaining,0);
  assert.equal(h.respawnSeq,1);assert.equal(h.deathSeq,seq);
  assert.equal(h.attack,null,"no death-buffered attack");
  assert.notDeepEqual(pos(h),deadAt);
  assert.ok(clear(h.x,h.z,h.floor,g.stage!=="search",cctvUnlocked(g),g));
  assert.ok(Object.values(g.players).every(p=>p.eliminated||distance(p,h)>=.6));
}

for(const dormV2 of [false,true])test((dormV2?"V2 pair":"classic")+": four actual talisman hits, exact 10-second respawn, other hunter independent",()=>{
  const g=world(dormV2,dormV2),h=g.ghost,other=g.partner;
  assert.equal(h.hearts,4);assert.equal(h.respawnSeq,0);assert.equal(h.deathSeq,0);
  if(other)assert.equal(other.hearts,4);
  for(let i=0;i<4;i++){
    hitWard(g,h,i);
    assert.equal(h.hearts,3-i);
    if(other)assert.equal(other.hearts,4);
    if(i<3)ready(g);
  }
  assertRespawn(g,h);
  if(other){assert.equal(other.hearts,4);assert.equal(other.respawnSeq,0);assert.equal(other.active,true);}
});

test("actual second-hunter guard dash deals half a heart, wards and guard trigger the same lethal timer",()=>{
  const g=world(true,true),h=g.partner,primary=g.ghost;
  at(h,8,-9,2);at(primary,-8,9.8,3);
  // Three valid wards leave one heart; two lawful physical guard dashes
  // reduce it by half each. Cooldowns/uses still obey the normal rules.
  for(let i=0;i<3;i++){hitWard(g,h,i);assert.equal(h.hearts,3-i);ready(g);}
  const guard=g.players[3];
  function dash(){
    at(guard,h.x,h.z+4,h.floor);
    tick(g,{3:{skill:true}});
    for(let i=0;i<28&&guard.guardDash;i++)tick(g);
    assert.equal(guard.guardHit,true);
  }
  dash();assert.equal(h.hearts,.5);assert.equal(primary.hearts,4);
  // Wait out both actual skill cooldown and stun protection, not a reset.
  tick(g,{},Math.ceil((guard.recharge+1.1)/dt));
  dash();assert.equal(h.hearts,0);assert.equal(guard.guardUses,2);
  assertRespawn(g,h);assert.equal(primary.hearts,4);assert.equal(primary.respawnSeq,0);
});

test("missed, blocked, protected and already-stunned wards never damage; other stuns are not ward damage",()=>{
  for(const mode of ["miss","wall","gold","dash","immune","stunned"]){
    const g=world(true,true),h=g.partner,p=g.players[0];at(g.ghost,-8,9.8,3);
    at(p,8,-5,2);at(h,8,-9,2);
    if(mode==="miss")p.yaw=Math.PI;
    if(mode==="wall"){at(p,-12,-6.75,2);at(h,-13.25,-6.75,2);p.yaw=Math.PI/2;assert(!sight(p,h,g));}
    if(mode==="gold")h.goldTime=5;
    if(mode==="dash"){h.type="warden";h.dash={phase:"travel",remaining:1,yaw:Math.PI,distance:7,floor:h.floor};}
    if(mode==="immune")h.stunRest=1;
    if(mode==="stunned")h.stun=1;
    assert.equal(canWard(p,h,g),false,mode);
    tick(g,{0:{ward:true,yaw:p.yaw}});
    assert.equal(p.wardHit,false,mode);assert.equal(h.hearts,4,mode);
  }
  const g=world(),h=g.ghost;
  assert.equal(stunGhost(g,2),true);
  assert.equal(h.hearts,4,"ordinary stun helper does not damage");
  const guard=g.players[3];at(guard,h.x,h.z+4,h.floor);
  tick(g,{3:{skill:true,yaw:Math.PI}},28);
  assert.equal(h.hearts,4,"missed guard no damage");
});

test("death cancels transient ability state but preserves spent uses and running cooldown",()=>{
  const g=world(true,true),h=g.partner;at(h,8,-9,2);at(g.ghost,-8,9.8,3);
  h.type="blackout";h.perk="listen";h.hearts=1;h.power=2;h.recharge=18;h.perkRecharge=23;h.listenUses=2;
  h.listenTime=3;h.listenMarks=[{x:8,z:-5,floor:2}];h.trail={x:8,z:-5,floor:2};
  h.attack={phase:"windup",remaining:.2,yaw:0};h.frozen=true;
  hitWard(g,h,0);
  assert.equal(h.power,0);assert.equal(h.listenTime,0);assert.deepEqual(h.listenMarks,[]);
  assert.equal(h.attack,null);assert.equal(h.frozen,false);assert.equal(h.trail,null);
  assert.equal(h.listenUses,2);
  const cooldown=h.recharge,perk=h.perkRecharge;
  assertRespawn(g,h);
  assert.equal(h.listenUses,2);
  assert.ok(Math.abs(h.recharge-(cooldown-10))<1e-8);
  assert.ok(Math.abs(h.perkRecharge-(perk-10))<1e-8);
});

test("random respawn uses only real map candidates and works with a locked 312 / CCTV",()=>{
  for(const dormV2 of [false,true]){
    const g=world(dormV2,dormV2),h=g.ghost,seen=new Set();
    for(let i=0;i<16;i++){
      const q=hunterRespawnPoint(g,h,()=>i/16);
      assert.ok(q);
      assert.ok(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));
      assert.ok(Object.values(g.players).every(p=>distance(p,q)>=.6));
      if(dormV2){
        assert.ok(dormClear(g,q.x,q.z,q.floor));
        assert.ok(dormRoute(g,{x:-8,z:-9.8,floor:2,v2:true},q).length);
      }
      seen.add(JSON.stringify(q));
    }
    assert.ok(seen.size>5,"not a fixed respawn position");
  }
});


test("two hunters die on different host ticks and independently respawn ten seconds after their own lethal hit",()=>{
  const g=world(true,true),a=g.ghost,b=g.partner;
  at(a,8,-9,2);at(b,-8,-9,3);a.hearts=b.hearts=1;
  hitWard(g,a,0);assert.equal(a.respawnRemaining,10);assert.equal(b.hearts,1);
  tick(g,{},80);
  assert.ok(Math.abs(a.respawnRemaining-8)<1e-8);
  hitWard(g,b,1);assert.equal(b.respawnRemaining,10);
  // The second death tick is not deducted from B, but A's timer advances.
  assert.ok(Math.abs(a.respawnRemaining-7.975)<1e-8);
  tick(g,{},319);
  assert.equal(a.active,true);assert.equal(a.hearts,4);
  assert.equal(b.active,false);assert.ok(Math.abs(b.respawnRemaining-2.025)<1e-8);
  tick(g,{},81);
  assert.equal(b.active,true);assert.equal(b.hearts,4);
  assert.equal(a.respawnSeq,1);assert.equal(b.respawnSeq,1);
  assert.ok(distance(a,b)>=.6);
});

test("dead hunter no longer obstructs physical door, while ordinary inactive spawn still does",()=>{
  const g=world(),h=g.ghost,p=g.players[0];
  // A real lethal ward, then position the inert fixture exactly on the
  // door threshold to exercise its occupancy rule independently.
  h.hearts=1;hitWard(g,h,0);
  at(h,ROOM_DOOR.x,ROOM_DOOR.z,ROOM_DOOR.floor);
  at(p,-2.5,-9,3);p.yaw=-Math.PI/2;
  for(const q of Object.values(g.players))if(q!==p)at(q,0,2,3);
  assert.equal(h.hearts,0);assert.equal(h.active,false);
  assert.ok(useRoomDoor(g,p));assert.ok(doorClosed(g));
  assert.ok(useRoomDoor(g,p));assert.equal(doorClosed(g),false);
  h.hearts=4;h.respawnRemaining=0;h.active=false;h.wakeRemaining=5;
  assert.equal(useRoomDoor(g,p),false,"ordinary initial inactive hunter still occupies doorway");
});
