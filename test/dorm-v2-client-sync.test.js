import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, stateFor, removePlayer } from "../src/game.js";
import { actionAt, interact } from "../src/story.js";
import { visualHuman } from "../src/actor-motion.js";
import { audioSnapshot, gameSoundCues } from "../src/audio.js";
import { solveDormView } from "../src/dorm-ai.js";
import { activeAudits, available, complete, EARLIEST_ESCAPE, target, routes } from "../src/dorm-quests.js";
import { equipmentWorkVisible, drawerParentFor, drawerOpenedForView, exitVisualReady, localDormIncident } from "../src/dorm-scene.js";
import { dormClear, dormSight } from "../src/dorm-path.js";
import { cameras, doors, drawers, hides, curtains, cartPosition, sites } from "../src/dorm-plan.js";
import { doorState, doorClosed, forceRoomDoor } from "../src/room-door.js";
import { noiseLevel, emitNoise } from "../src/hearing.js";

const json=value=>JSON.parse(JSON.stringify(value));
const snapshot=(g,slot)=>json(stateFor(g,slot));
function world(extra={}){
  const g=newGame([0,1,2],{dormV2:true,ghostSlot:2,spawnRandom:()=>.37,...extra});
  g.ghost.wakeRemaining=5000;
  return g;
}
const tick=(g,slot=0,input={},dt=.025)=>step(g,{[slot]:{forward:0,right:0,yaw:g.players[slot]?.yaw||0,pitch:g.players[slot]?.pitch||0,...json(input)}},dt);
const moveTo=(p,q)=>Object.assign(p,q.stand,{yaw:Math.atan2(q.dx,q.dz),pitch:0});
function start(g,id,slot=0){
  moveTo(g.players[slot],target(g,id));
  assert.equal(actionAt(g,g.players[slot])?.idTask,id,id);
  tick(g,slot,{use:true});
  assert.equal(g.players[slot].work?.id,id,id);
}
function sameTeamObject(g,key){
  const a=snapshot(g,0),b=snapshot(g,1);
  assert.deepEqual(a.dorm[key],b.dorm[key],key+" same on two serialized clients");
  return a.dorm[key];
}
function cue(g,observer=1,slot=0){
  const s=snapshot(g,observer);
  return visualHuman(s.players[slot]);
}
// Find a reachable, correctly aimed interaction position via the shared
// authored geometry rather than relying on speculative coordinates.
function locate(g,q,kind,match=()=>true,slot=0,pitch=0){
  const p=g.players[slot];
  for(let r=.46;r<=1.75;r+=.08)for(let i=0;i<40;i++){
    const a=i*Math.PI/20,x=q.x+r*Math.cos(a),z=q.z+r*Math.sin(a);
    if(!dormClear(g,x,z,q.floor))continue;
    Object.assign(p,{x,z,floor:q.floor,yaw:Math.atan2(x-q.x,z-q.z),pitch,hidden:0,camera:null});
    const action=actionAt(g,p);
    if(action?.kind===kind&&match(action))return {action,point:{x,z,floor:q.floor,yaw:p.yaw,pitch}};
  }
  return null;
}
function solve(g,id,zone){
  if(routes.includes(id)){
    const p=g.players[0];moveTo(p,target(g,id));
    assert.equal(actionAt(g,p)?.kind,"dormOpen");tick(g,0,{use:true});
    assert.equal(p.exitPose?.id,id);
    for(let elapsed=0;elapsed<50-1e-8;elapsed+=.1)tick(g,0,{},.1);
    assert.equal(p.exitPose,undefined);assert.equal(g.exitOpenings[id].elapsed,50);
    assert.equal(exitVisualReady(snapshot(g,1),id),true);
    return;
  }
  start(g,id);
  const p=g.players[0],at=target(g,id),client={};
  moveTo(g.players[1],at);
  let phase=-1,lastStep=-1,attempts=0;
  for(let i=0;i<9000&&p.work;i++){
    const publicGame=snapshot(g,0);
    client.work=publicGame.players[0].work;
    const v=client.work;
    if(v.phaseIndex!==phase){
      phase=v.phaseIndex;
      const other=snapshot(g,1);
      assert.deepEqual(other.players[0].work,{id},"teammate has task ID but no answer or private board");
      assert.equal(other.players[0].animation.kind,p.animation.kind,id);
      assert.ok(["dormCable","dormTurn","dormArrange","dormScan"].includes(cue(g).action),id);
      if(["tools","spare","extra","breaker","frontKey","roofRelay","tape","report","footage"].includes(id)){
        assert.equal(equipmentWorkVisible(other,other.players[1],false,false,id,at),true,id);
        assert.equal(equipmentWorkVisible(other,other.players[1],true,false,id,at),false,id);
      }
      assert.equal(snapshot(g,2).players[0].work,undefined,id+" hunter cannot see a board");
    }
    assert.ok(v.step>=lastStep,"revisions monotonic across stages");lastStep=v.step;
    const packet=v.type==="circuit"&&!v.turns&&!v.busy&&zone!=null
      ?{session:v.session,step:v.step,button:zone}
      :solveDormView(publicGame,client,.025);
    if(packet)attempts++;
    tick(g,0,packet?{work:packet}:{});
  }
  assert.ok(attempts>0,id);
  assert.equal(p.work,undefined,id);
  const a=snapshot(g,0),b=snapshot(g,1);
  assert.deepEqual(a.dorm.done,b.dorm.done,id);
  assert.equal(b.players[0].work,undefined,id);
  assert.ok(a.dorm.done.includes(zone==null?id:"zone"+zone),id);
  if(["tools","spare","extra","breaker","frontKey","roofRelay","tape","report","footage"].includes(id))
    assert.equal(equipmentWorkVisible(b,b.players[1],false,false,id,at),false,id+" animation stops on completion");
}

test("actual host boards and 50s openings from serialized owner input, secondary client actor state and private hunter redaction",()=>{
  const g=world();
  solve(g,"tools");solve(g,"extra");solve(g,"breaker",0);solve(g,"roll");solve(g,"footage");solve(g,"photo");
  solve(g,"spare");solve(g,"breaker",4);solve(g,"breaker",2);
  for(const id of ["bell1","bell2","bell3","safe","unlock","tape","roofRelay"])solve(g,id);
  // Additional scale evidence is a documented prerequisite fixture here;
  // the 24 distinct audit boards are covered by the public-board tests.
  for(const id of activeAudits(g))assert.equal(complete(g,id),true,id);
  solve(g,"report");solve(g,"frontKey");solve(g,"front");solve(g,"rearKey");solve(g,"rear");solve(g,"fireKey");solve(g,"fire");
  assert.equal(g.result,"","opening does not automatically escape anyone");
  assert.equal(sameTeamObject(g,"power"),21);
  for(const id of routes)assert.ok(sameTeamObject(g,"done").includes(id));
});

test("serialized circuit phase and step survive movement, ally pickup, cancel, and disconnect; stale owner packet rejected",()=>{
  const g=world();assert.equal(complete(g,"tools"),true);
  start(g,"breaker");let owner=snapshot(g,0).players[0].work;
  tick(g,0,{work:{session:owner.session,step:owner.step,button:0}});
  tick(g,0,{},.4);
  owner=snapshot(g,0).players[0].work;
  const stale={session:owner.session,step:owner.step,button:0,gesture:{kind:"turn",direction:1}};
  tick(g,0,{work:stale});
  tick(g,0,{},.4);
  const saved=snapshot(g,0).players[0].work;
  assert.equal(saved.step,owner.step+1);
  tick(g,0,{forward:1});
  assert.equal(snapshot(g,1).players[0].work,undefined);
  start(g,"breaker",1);
  const resumed=snapshot(g,1).players[1].work;
  assert.notEqual(resumed.session,saved.session);
  assert.deepEqual(resumed.turns,saved.turns);
  assert.equal(resumed.step,saved.step);
  tick(g,1,{work:stale});assert.equal(snapshot(g,1).players[1].work.step,saved.step);
  tick(g,1,{work:{session:resumed.session,step:resumed.step,button:-1}});
  assert.equal(snapshot(g,0).players[1].work,undefined);
  start(g,"breaker",0);removePlayer(g,0);
  assert.equal(snapshot(g,1).players[0],undefined);
  start(g,"breaker",1);
  const latest=snapshot(g,1).players[1].work;
  assert.deepEqual(latest.turns,saved.turns);assert.equal(latest.step,saved.step);
  assert.equal(g.dorm.requiredTasks,18,"disconnect does not change required core work");
});

test("door open/close state, collision and near-only audio match on serialized clients",()=>{
  const g=world(),p=g.players[0],q=doors.find(d=>d.number===201);
  const found=locate(g,q,"roomDoor",a=>a.number===q.number);
  assert.ok(found,"reachable room door");
  Object.assign(g.players[1],found.point);
  const before=snapshot(g,1),audioBefore=audioSnapshot(before,before.players[1]);
  Object.assign(g.ghost,{active:true,wakeRemaining:0,delay:0,stun:0,x:p.x+2,z:p.z,floor:p.floor});
  tick(g,0,{use:true});
  assert.equal(snapshot(g,2).ghost.heard.kind,"door");
  const after=snapshot(g,1),audioAfter=audioSnapshot(after,after.players[1]);
  assert.equal(doorClosed(after,q.number),true);
  assert.equal(doorClosed(snapshot(g,0),q.number),true);
  assert.equal(doorState(after,q.number).seq,1);
  assert.equal(dormClear(after,q.x,q.z,q.floor),false);
  assert.ok(gameSoundCues(audioBefore,audioAfter).includes("wardrobeClose"));
  assert.ok(!gameSoundCues(audioAfter,audioAfter).includes("wardrobeClose"),"same snapshot does not replay event");
  const distant={...after.players[1],floor:3};
  assert.ok(!gameSoundCues(audioSnapshot(before,distant),audioSnapshot(after,distant)).includes("wardrobeClose"));
  // If the original user closed from inside, they may still open the latch.
  tick(g,0,{use:true});
  assert.equal(doorClosed(snapshot(g,1),q.number),false);
  assert.equal(doorState(snapshot(g,0),q.number).seq,2);
});

test("drawer searches and hiding state synchronize to survivors but hidden object identity is private to hunter",()=>{
  const g=world(),p=g.players[0];
  p.items=[];
  let found;
  for(const q of drawers){
    found=locate(g,q,"searchDrawer",a=>a.index===q.index,0,-.7);
    if(found)break;
  }
  assert.ok(found,"reachable drawer");
  const index=found.action.index;
  assert.equal(interact(g,p)?.kind,"searchDrawer");
  assert.ok(sameTeamObject(g,"opened").includes(index));
  assert.equal(sameTeamObject(g,"sound").kind,"storage");
  assert.equal(cue(g).action,"toggle");
  assert.equal(drawerOpenedForView(snapshot(g,0),index,false,false),true);
  assert.equal(drawerOpenedForView(snapshot(g,1),index,false,false),true);
  assert.equal(drawerOpenedForView(snapshot(g,2),index,true,false),false);
  assert.equal(drawerOpenedForView(snapshot(g,1),index,false,true),false);
  assert.ok(drawers.every(q=>drawerParentFor(q)), "all 84 render faces have a physical parent");
  for(const key of ["opened","supplies","wardCaches","sound"])assert.equal(snapshot(g,2).dorm[key],undefined,key);
  // Use the public action rather than setting the hidden number directly.
  for(const kind of ["closet","underbed"]){
    let hiding;
    for(const q of hides.filter(s=>kind==="closet"?s.number<1000:s.number>=1000)){
      hiding=locate(g,q,"hide",a=>a.number===q.number);
      if(hiding)break;
    }
    assert.ok(hiding,kind);
    const previous=snapshot(g,0);
    assert.equal(interact(g,p)?.kind,"hide");
    const own=snapshot(g,0),ally=snapshot(g,1),ghost=snapshot(g,2);
    assert.equal(own.players[0].hidden,hiding.action.number);
    assert.equal(ally.players[0].hidden,hiding.action.number);
    assert.deepEqual(ghost.players[0],{hidden:true});
    assert.equal(visualHuman(ally.players[0]).hidden,true);
    assert.ok(gameSoundCues(audioSnapshot(previous,previous.players[0]),audioSnapshot(own,own.players[0])).includes("wardrobeOpen"));
    assert.equal(actionAt(g,p)?.kind,"leave");
    tick(g,0,{use:true}); // actual host updateHiding consumes the leave tap
    assert.equal(snapshot(g,1).players[0].hidden,0);
    assert.equal(cue(g).action,"leave");
  }
});

test("curtain and cart use shared authoritative transforms and cart collision pauses on an occupant",()=>{
  const g=world(),p=g.players[0];
  const c=curtains[0],found=locate(g,c,"curtain",a=>a.idCurtain===c.id);
  assert.ok(found);
  assert.equal(interact(g,p)?.kind,"curtain");
  assert.ok(sameTeamObject(g,"curtains").includes(c.id));
  assert.equal(sameTeamObject(g,"sound").kind,"paper");
  assert.equal(cue(g).action,"dormArrange");
  assert.deepEqual(snapshot(g,2).dorm.curtains,snapshot(g,1).dorm.curtains);
  assert.equal(interact(g,p)?.kind,"curtain");
  assert.ok(!sameTeamObject(g,"curtains").includes(c.id));
  const trolley=cartPosition(g.dorm);const handle=locate(g,trolley,"cart");
  assert.ok(handle);
  assert.equal(interact(g,p)?.kind,"cart");
  assert.equal(sameTeamObject(g,"cartMoved"),true);
  assert.equal(cue(g).action,"pump");
  tick(g,0,{},.2);
  const partial=sameTeamObject(g,"cartZ");
  assert.ok(partial>0&&partial<3);
  Object.assign(g.players[1],{x:trolley.x,z:partial+.75,floor:1});
  tick(g,0,{},.2);
  const stopped=sameTeamObject(g,"cartZ");assert.ok(stopped<partial+.2);
  Object.assign(g.players[1],{x:-18,z:13,floor:1});
  for(let i=0;i<50;i++)tick(g);
  assert.equal(sameTeamObject(g,"cartZ"),3);
  assert.equal(snapshot(g,2).dorm.cartZ,3);
  assert.equal(dormClear(snapshot(g,0),trolley.x,3,1),false);
  assert.equal(sameTeamObject(g,"sound").kind,"device");
});

test("CCTV camera switch/leave audio cues and remote observation use actual channel state",()=>{
  const g=world(),p=g.players[0];
  assert.equal(complete(g,"tools"),true);assert.equal(complete(g,"breaker",0),true);assert.equal(complete(g,"footage"),true);
  moveTo(p,sites.CCTV);
  const prev=snapshot(g,0);
  assert.equal(interact(g,p)?.kind,"camera");
  const started=snapshot(g,0);
  assert.equal(started.players[0].camera,0);
  assert.equal(snapshot(g,1).players[0].camera,0);
  assert.equal(cue(g).action,"camera");
  assert.ok(gameSoundCues(audioSnapshot(prev,prev.players[0]),audioSnapshot(started,started.players[0])).includes("cameraOn"));
  tick(g,0,{channel:-1});
  const channel=snapshot(g,0);
  assert.equal(channel.players[0].camera,cameras.length-1);
  assert.equal(snapshot(g,1).players[0].camera,cameras.length-1);
  assert.ok(gameSoundCues(audioSnapshot(started,started.players[0]),audioSnapshot(channel,channel.players[0])).includes("cameraChannel"));
  // Every physical V2 feed must remain selectable; a camera switch is
  // a viewport change, never a player teleport or a skill/action bypass.
  const at={x:p.x,z:p.z,floor:p.floor},count=cameras.length;
  assert.equal(count,12);
  const viewers=[];
  for(let i=0;i<count;i++){
    tick(g,0,{channel:1,forward:1,right:1,run:true,light:true,skill:true,drop:true});
    assert.equal(p.camera,i);assert.equal(snapshot(g,1).players[0].camera,i);
    assert.deepEqual({x:p.x,z:p.z,floor:p.floor},at);
    assert.equal(p.light,false);
    const {floor,name,x,y,z,yaw,pitch}=cameras[i];
    assert.equal(floor,1+Math.floor(i/3));assert.equal(name,["ปีก A","ปีก B","ทางเหนือ"][i%3]);
    assert([x,y,z,yaw,pitch].every(Number.isFinite));assert(dormClear(g,x,z,floor,.04),"physical lens clearance "+i);
    viewers.push(i);
  }
  assert.equal(new Set(viewers).size,count);
  assert.equal(actionAt(g,p)?.kind,"stopCamera");
  tick(g,0,{use:true});
  const ended=snapshot(g,0);
  assert.equal(snapshot(g,1).players[0].camera,null);
  assert.ok(gameSoundCues(audioSnapshot(channel,channel.players[0]),audioSnapshot(ended,ended.players[0])).includes("cameraOff"));
});

test("host hears near same-floor object sound, not distant/cross-floor, and hunter view has directional-only redaction",()=>{
  const g=world(),p=g.players[0],h=g.ghost;
  Object.assign(h,{active:true,wakeRemaining:0,delay:0,stun:0,x:-18,z:0,floor:1});
  Object.assign(p,{x:-19,z:0,floor:1});
  const near={x:-19,z:0,floor:1,v2:true},far={...near,z:19},other={...near,floor:2};
  assert.ok(noiseLevel(g,near,"device")>0);
  assert.equal(noiseLevel(g,far,"device"),0);
  assert.equal(noiseLevel(g,other,"device"),0);
  assert.equal(emitNoise(g,other,"device"),false);
  assert.equal(emitNoise(g,near,"device",{slot:0}),true);
  const hunter=snapshot(g,2);
  assert.equal(hunter.ghost.heard.kind,"device");
  assert.ok(Number.isFinite(hunter.ghost.heard.bearing));
  assert.ok(Number.isFinite(hunter.ghost.heard.rangeRatio));
  for(const key of ["x","z","floor","slot"])assert.equal(hunter.ghost.heard[key],undefined,key);
  const ai=world({ghostSlot:null});Object.assign(ai.ghost,{active:true,wakeRemaining:0,delay:0,stun:0,x:-18,z:0,floor:1});
  assert.equal(emitNoise(ai,near,"device",{slot:0}),true);
  assert.equal(ai.ghost.trail.x,near.x);
  assert.equal(ai.ghost.trail.z,near.z);
  assert.equal(ai.ghost.trail.floor,near.floor);
});

test("50s opening and individual escape serialize consistently for both survivors",()=>{
  const g=world(),p=g.players[0];
  g.dorm.done.push("report","frontKey","rearKey","fireKey");g.dorm.power=21;
  moveTo(p,target(g,"front"));
  for(const id of routes)assert.equal(exitVisualReady(snapshot(g,1),id),false);
  assert.equal(actionAt(g,p)?.kind,"dormOpen");assert.equal(interact(g,p)?.kind,"dormOpen");
  for(let elapsed=0;elapsed<24-1e-8;elapsed+=.1)tick(g,0,{},.1);
  const a=snapshot(g,0),b=snapshot(g,1),hunter=snapshot(g,2);
  assert.equal(a.exitOpenings.front.elapsed,24);assert.deepEqual(a.exitOpenings.front,b.exitOpenings.front);
  assert.equal(hunter.exitOpenings.front.owner,undefined);
  assert.equal(interact(g,p)?.kind,"exitCancel");
  const q=g.players[1];moveTo(q,target(g,"front"));
  tick(g,1,{use:true});
  for(let elapsed=0;elapsed<26-1e-8;elapsed+=.1)tick(g,1,{},.1);
  assert.equal(q.escaped,undefined);assert.equal(exitVisualReady(snapshot(g,1),"front"),true);
  for(const id of ["rear","fire"])assert.equal(exitVisualReady(snapshot(g,1),id),false);
  assert.equal(actionAt(g,p)?.kind,"dormEscape");assert.equal(interact(g,p)?.kind,"dormEscape");
  assert.deepEqual(snapshot(g,1).dorm.escapedSlots,["0"]);
  assert.equal(snapshot(g,1).players[0].escaped,true);
  assert.equal(snapshot(g,1).players[1].escaped,undefined);
  assert.equal(snapshot(g,2).players[0].escaped,true);
  assert.equal(g.result,"");
});

test("actual hunter hit clears serialized work and object motion; teammate resumes the same revision",()=>{
  const g=world(),p=g.players[0],at=target(g,"tools");
  start(g,"tools");
  const v=snapshot(g,0).players[0].work;
  const button=v.buttons.findIndex(label=>v.readout.endsWith(label));
  tick(g,0,{work:{session:v.session,step:v.step,button,gesture:{kind:"dock"}}});
  tick(g,0,{},.15);
  assert.equal(snapshot(g,0).players[0].work.count,1);
  Object.assign(g.ghost,{active:true,wakeRemaining:0,delay:0,stun:0,x:p.x+1,z:p.z,floor:p.floor});
  for(let i=0;i<24;i++)tick(g,2,{attack:i===0,yaw:Math.PI/2});
  assert.equal(p.hits,1);
  assert.equal(snapshot(g,1).players[0].work,undefined);
  start(g,"tools",1);
  assert.equal(snapshot(g,1).players[1].work.count,1);
  assert.equal(snapshot(g,0).players[1].work.id,"tools");
});

test("forced room-door warning and open event update two client views and their collision without extra transitions",()=>{
  const g=world(),p=g.players[0],q=doors.find(d=>d.number===201);
  const found=locate(g,q,"roomDoor",a=>a.number===q.number);
  assert.ok(found);
  tick(g,0,{use:true});
  assert.equal(doorClosed(snapshot(g,1),q.number),true);
  Object.assign(g.ghost,{active:true,wakeRemaining:0,delay:0,stun:0,frozen:false,x:q.x+.55,z:q.z,floor:q.floor});
  // This fixture calls the same door-force host mechanism in normal 25 ms
  // substeps, while avoiding movement/attack interference.
  assert.equal(forceRoomDoor(g,g.ghost,.025,q),false);
  assert.equal(doorState(snapshot(g,0),q.number).event,"warning");
  assert.deepEqual(doorState(snapshot(g,0),q.number),doorState(snapshot(g,1),q.number));
  for(let i=1;i<80;i++)forceRoomDoor(g,g.ghost,.025,q);
  assert.equal(doorClosed(snapshot(g,0),q.number),false);
  assert.equal(doorState(snapshot(g,1),q.number).event,"force");
  assert.equal(doorState(snapshot(g,1),q.number).seq,3);
});

test("local haunt presentation observes serialized age, range, floor, reduced effects and hunter privacy",()=>{
  const g=world(),at=sites[202];
  g.team.time=10;g.dorm.incident={site:202,time:9.5,cue:"hauntGlass",text:"มีเงาในกระจก"};
  moveTo(g.players[0],at);moveTo(g.players[1],at);
  const own=snapshot(g,0),peer=snapshot(g,1);
  assert.equal(localDormIncident(own,own.players[0],false,false).age,.5);
  assert.equal(localDormIncident(peer,peer.players[1],false,false).site,202);
  assert.equal(localDormIncident(peer,peer.players[1],false,false,true),null);
  assert.equal(localDormIncident(peer,{...peer.players[1],floor:1},false,false),null);
  assert.equal(localDormIncident(peer,{...peer.players[1],x:at.x+15},false,false),null);
  assert.equal(localDormIncident(snapshot(g,2),snapshot(g,2).ghost,true,false),null);
  g.team.time=13;
  assert.equal(localDormIncident(snapshot(g,0),snapshot(g,0).players[0],false,false),null);
});
