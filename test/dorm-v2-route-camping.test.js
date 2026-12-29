import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer, stateFor } from "../src/game.js";
import { attackRules, attackTarget } from "../src/ghost-combat.js";
import { sites } from "../src/dorm-plan.js";
import { dormRoute, dormClear } from "../src/dorm-path.js";
import { routes, target, EARLIEST_ESCAPE, available, objectives, finishDormEscape } from "../src/dorm-quests.js";
import { dormAction, dormUse } from "../src/dorm-play.js";
import { distance } from "../src/floor.js";
import { actionAt, interact } from "../src/story.js";

const routeLength=path=>path.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-path[i-1].x,p.z-path[i-1].z,(p.floor-path[i-1].floor)*3.8):0,0);
// Shortest horizontal distance to a route segment on the camper's floor.
// Inter-floor transitions do not give a stationary ghost melee across a floor.
const segmentDistance=(q,a,b)=>{
  if(q.floor!==a.floor||q.floor!==b.floor)return Infinity;
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(q.x-a.x-t*dx,q.z-a.z-t*dz);
};
const prepared=()=>{
  const g=newGame([0,1,2,3],{dormV2:true,ghostSlot:3,rescuePilot:true});
  g.dorm.done.push("unlock","report","frontKey","rearKey","fireKey",...routes);
  g.dorm.power=63;
  for(const id of routes)g.exitOpenings[id]={elapsed:50,open:true,owner:null,point:target(g,id)};
  g.team.time=EARLIEST_ESCAPE;
  g.ghost.active=true;g.ghost.wakeRemaining=0;
  return g;
};

test("front/rear have comparable total preparation travel; roof is the shortest prepared escape from 312",()=>{
  const g=prepared(),lobby=sites["ล็อบบี้"].stand,upstairs=sites[312].stand;
  const prep=id=>{
    const key=target(g,id+"Key").stand,gate=target(g,id).stand;
    const first=dormRoute(g,lobby,key),second=dormRoute(g,key,gate);
    assert.ok(first.length&&second.length,id);
    return routeLength(first)+routeLength(second);
  };
  const distanceFrom=(from,id)=>{
    const path=dormRoute(g,from,target(g,id).stand);
    assert.ok(path.length,id);
    return routeLength(path);
  };
  assert.ok(Math.abs(prep("front")-prep("rear"))<5);
  assert.ok(distanceFrom(lobby,"front")<distanceFrom(lobby,"rear"));
  assert.ok(distanceFrom(upstairs,"fire")<distanceFrom(upstairs,"front"));
  assert.ok(distanceFrom(upstairs,"fire")<distanceFrom(upstairs,"rear"));
});
test("camping any one gate leaves paths from lobby outside melee reach to the two alternatives",()=>{
  const g=prepared(),lobby=sites["ล็อบบี้"].stand;
  for(const camping of routes){
    const gate=target(g,camping).stand;
    assert.ok(dormClear(g,gate.x,gate.z,gate.floor));
    for(const choice of routes.filter(id=>id!==camping)){
      const to=target(g,choice).stand,path=dormRoute(g,lobby,to);
      assert.ok(path.length,choice);
      const min=Math.min(...path.slice(1).map((b,i)=>segmentDistance(gate,path[i],b)));
      // The 2.2m max authored melee reach plus 1.85m interaction range
      // accommodates a camp stance displaced towards a gate approach.
      assert.ok(min>Math.max(...["warden","doll","blackout"].map(type=>attackRules({type}).reach))+1.85,
        camping+" -> "+choice+" distance "+min);
    }
  }
});
for(const camping of routes)test("host accepts an alternative gate while "+camping+" is camped without moving or escaping other players",()=>{
  const g=prepared(),p=g.players[0],q=g.players[1],r=g.players[2];
  Object.assign(g.ghost,target(g,camping).stand,{yaw:0});
  const [first,second]=routes.filter(id=>id!==camping);
  assert.ok(available(g,first));assert.ok(available(g,second));
  assert.equal(objectives(g).length,3);
  // A controlled geometry/outcome fixture, not a no-teleport balance run.
  Object.assign(p,target(g,first).stand,{pitch:0});
  Object.assign(q,target(g,second).stand,{pitch:0});
  Object.assign(r,target(g,camping).stand,{pitch:0});
  assert.ok(distance(p,g.ghost)>attackRules(g.ghost).reach);
  assert.ok(distance(q,g.ghost)>attackRules(g.ghost).reach);
  assert.equal(attackTarget(g)?.[0],"2");
  // The camped survivor is downed and cannot claim a win from their gate.
  r.downed={remaining:2,progress:0,helper:null};
  assert.equal(finishDormEscape(g,r,camping),false);
  assert.equal(dormAction(g,p).kind,"dormEscape");
  dormUse(g,p,{kind:"dormEscape",idTask:first});
  assert.equal(p.escapeRoute,first);assert.deepEqual(g.dorm.escapedSlots,["0"]);
  assert.equal(g.result,"");assert.equal(q.escaped,undefined);assert.equal(r.escaped,undefined);
  assert.equal(dormAction(g,q).kind,"dormEscape");
  dormUse(g,q,{kind:"dormEscape",idTask:second});
  assert.equal(q.escapeRoute,second);assert.equal(g.result,"");
  assert.deepEqual(g.dorm.escapedSlots,["0","1"]);
  assert.equal(stateFor(g,3).players[0].escaped,true);
  assert.equal(stateFor(g,0).players[1].escapeRoute,second);
  // Disconnecting someone still inside cannot erase a registered escape.
  removePlayer(g,2);
  assert.equal(g.result,"won");assert.equal(g.dorm.exit,first);
});

// The regular interaction dispatcher prioritises rescuing a nearby downed
// friend. At every gate, a survivor may instead walk around that player to
// a legal approach outside rescue reach (still inside gate interaction range).
test("downed teammate at gate does not force a standing survivor to rescue first",()=>{
  const positions={front:[-1.8,23.05],fire:[25,3.85],rear:[-1.8,-23.65]};
  for(const id of routes){
    const g=prepared(),p=g.players[0],q=g.players[1],gate=target(g,id);
    Object.assign(q,gate.stand,{downed:{remaining:3,progress:0,helper:null}});
    Object.assign(p,gate.stand,{pitch:0});
    assert.equal(actionAt(g,p)?.kind,"rescue",id);
    const [x,z]=positions[id];
    Object.assign(p,{x,z,yaw:Math.atan2(x-gate.x,z-gate.z)});
    assert.ok(dormClear(g,x,z,p.floor),id);
    assert.equal(actionAt(g,p)?.kind,"dormEscape",id);
    interact(g,p);
    assert.equal(p.escaped,true,id);
    assert.equal(q.escaped,undefined,id);
    assert.ok(q.downed,id);
    assert.equal(g.result,"");
  }
});

test("host escape rechecks the selected route's key and power, even in an inconsistent completed-route fixture",()=>{
  for(const id of routes){
    const g=prepared(),p=g.players[0];
    Object.assign(p,target(g,id).stand);
    // Defensive invariant: host never generates this malformed state.
    g.dorm.done=g.dorm.done.filter(job=>job!==id+"Key");
    assert.equal(finishDormEscape(g,p,id),false,id);
    assert.equal(g.result,"");
    g.dorm.done.push(id+"Key");
    if(id==="front"){
      g.dorm.power=0;
      assert.equal(finishDormEscape(g,p,id),false);
      g.dorm.power=1;
    }
    assert.equal(finishDormEscape(g,p,id),true,id);
  }
});

test("expert bot abandons repeatedly observed open-gate pressure for a prepared alternate even after sight is lost",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {dormSurvivor,observeDormBotAllocation}=await import("../src/dorm-ai.js");
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard"});
 game.dorm.done.push("report","frontKey","rearKey","fireKey");game.dorm.power=63;
 game.exitOpenings.front={elapsed:50,open:true,owner:null,point:target(game,"front")};
 game.exitOpenings.rear={elapsed:25,open:false,owner:null,point:target(game,"rear")};
 const p=game.players[0],h=game.ghost;
 Object.assign(p,{x:0,z:17.5,floor:1,shield:0,items:[]});
 Object.assign(h,{x:0,z:22,floor:1,active:true,wakeRemaining:0,delay:0,stun:0,frozen:false});
 const {sight}=await import("../src/floor.js");assert(sight(p,h,game));
 dormSurvivor(game,p,.025);game.team.time+=2;dormSurvivor(game,p,.025);
 // The hunter is no longer observable; only the previous sighting may
 // influence the choice. No synthetic gate progress or rescue is awarded.
 h.active=false;Object.assign(p,{x:0,z:11.5,floor:1});game.team.time+=6;
 dormSurvivor(game,p,.025);
 assert.equal(observeDormBotAllocation(game,p).key,"rear");
 assert.equal(game.exitOpenings.rear.elapsed,25);
 assert.equal(p.escaped,undefined);
});
