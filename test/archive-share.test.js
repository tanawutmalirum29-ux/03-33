import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer, stateFor, step } from "../src/game.js";
import { applyTeamMessage, archiveShareChoices, activeCallout, teamFor, tickTeam, TEAM_RULES, CALLOUT_SECONDS } from "../src/team-play.js";
import { desk } from "../src/floor.js";
import { terminal, atTerminal } from "../src/cameras.js";
import { questView,questBotRequest } from "../src/quest-work.js";
import { interact } from "../src/story.js";

const dt=.025;
const send=(g,slot,clip,extra={})=>applyTeamMessage(g,slot,{type:"archivePing",clip,...extra});
function setup(mode=true){
 const g=newGame([0,1,2,3],{ghostSlot:3,botSlots:[2],investigation:true,archiveMode:mode});
 Object.assign(g,{stage:"bells",installed:2,order:[310,308,311],archiveSeen:[false,false,false]});
 g.fuses.forEach(f=>f.taken=true);
 g.ghost.active=false;g.ghost.delay=999;
 Object.assign(g.players[0],{floor:2,x:terminal.x-1.6,z:terminal.z,yaw:-Math.PI/2,pitch:0});
 Object.assign(g.players[1],{floor:3,x:14.2,z:-9,yaw:0,pitch:0});
 return g;
}
test("a finished clip can be shared from the actual terminal with only host-authoritative coordinates",()=>{
 const g=setup(),p=g.players[0];
 assert(atTerminal(g,p));interact(g,p);
 for(let n=0;questView(g,p)&&n<2400;n++)step(g,{0:{yaw:p.yaw,pitch:p.pitch,forward:0,right:0,run:false,light:false,use:questBotRequest(g,p)}},dt);
 assert.equal(p.camera,0);
 step(g,{0:{yaw:-Math.PI/2,pitch:0,forward:0,right:0,light:false,channel:2}},dt);
 assert.equal(p.camera,8);assert.equal(archiveShareChoices(g,0).length,0);
 for(let n=0;n<161;n++)step(g,{},dt);
 assert.deepEqual(archiveShareChoices(g,0),[{index:0,room:310}]);
 assert(!send(g,0,1).ok);
 const marker=send(g,0,0,{roomNumber:311,room:311,x:-999,z:999,floor:2,owner:1}).ping,r=desk(310);
 assert.deepEqual([marker.owner,marker.kind,marker.roomNumber,marker.clip,marker.floor,marker.x,marker.z],[0,"archive",310,0,3,r.wing+r.side*4.5,r.z]);
 assert.equal(activeCallout(g,1,0).text,"กริ่ง 1 · 310");
 assert.deepEqual(stateFor(g,1).team.pings[0],marker);
 assert.equal(stateFor(g,3).team,null);
 assert.equal(activeCallout(g,3,0),null);assert.equal(activeCallout(g,2,0),null);
 assert.deepEqual(g.archiveSeen,[true,false,false]);assert.equal(g.rung,0);
});
test("unknown indices, arbitrary ordinary ping kind and ineligible viewers cannot send an archive marker",()=>{
 const g=setup();g.archiveSeen=[true,false,false];
 for(const invalid of [-1,3,.1,"0",null,undefined])assert(!send(g,0,invalid).ok);
 assert(!applyTeamMessage(g,0,{type:"ping",kind:"archive",x:0,z:0,floor:3}).ok);
 assert(!send(g,0,1).ok);
 assert(!send(g,2,0).ok);assert(!send(g,3,0).ok);
 for(const state of [{eliminated:true},{downed:{remaining:5}},{hidden:1},{camera:0}]){
  const backup={...g.players[0]};Object.assign(g.players[0],state);assert(!send(g,0,0).ok);Object.assign(g.players[0],backup);
 }
 removePlayer(g,1);assert.equal(archiveShareChoices(g,0).length,0);assert(!send(g,0,0).ok);
});
test("journal can share previously watched team clips on either route; the one sender marker is rate limited",()=>{
 for(const mode of [false,true]){
  const g=setup(mode);g.archiveSeen=[true,true,true];g.players[1].camera=null;
  assert.deepEqual(archiveShareChoices(g,1).map(r=>r.room),[310,308,311]);
  assert(send(g,1,0).ok);
  assert.equal(send(g,1,1).reason,"cooldown");tickTeam(g,TEAM_RULES.pingCooldown);
  assert(send(g,1,1).ok);
  assert.equal(Object.keys(g.team.pings).length,1);
  assert.equal(activeCallout(g,0,1).text,"กริ่ง 2 · 308");
  tickTeam(g,CALLOUT_SECONDS);assert(!activeCallout(g,0,1));assert(g.team.pings[1]);
  tickTeam(g,TEAM_RULES.ping);assert(!g.team.pings[1]);
 }
});
test("played bells, stage change, disconnect and end remove obsolete markers without changing archive records",()=>{
 const g=setup();g.archiveSeen=[true,true,true];assert(send(g,0,0).ok);
 g.rung=1;tickTeam(g,0);assert(!g.team.pings[0]);assert.deepEqual(archiveShareChoices(g,0).map(r=>r.index),[1,2]);assert(!send(g,0,0).ok);
 tickTeam(g,2);assert(send(g,0,1).ok);g.stage="key";tickTeam(g,0);assert(!g.team.pings[0]);assert(!send(g,0,2).ok);
 g.stage="bells";tickTeam(g,2);assert(send(g,1,2).ok);removePlayer(g,1);assert(!g.team.pings[1]);
 assert.deepEqual(g.archiveSeen,[true,true,true]);
 g.result="won";assert(!send(g,0,2).ok);assert(!teamFor(g,0));
});
