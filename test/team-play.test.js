import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer } from "../src/game.js";
import { addItem, drainLight, dropItem } from "../src/inventory.js";
import { applyTeamMessage as send, createTeamState, nearbyTeammates, teamFor, tickTeam } from "../src/team-play.js";

const setup = () => {
  const g=newGame([0,1,2,3,4],{ghostSlot:4,botSlots:[3]});
  g.team=createTeamState();
  for (const [id,p] of Object.entries(g.players)) Object.assign(p,{x:Number(id)*.4,z:-2,floor:3,hidden:0,camera:null});
  return g;
};
test("legacy orders rejected for every participant and cannot leave a stale reservation",()=>{
 const g=setup();
 for(const sender of [0,1,3,4])for(const kind of ["follow","stay","help","search","approve","cancel"]){
   assert.equal(send(g,sender,{type:"order",bot:3,kind}).ok,false);
 }
 g.botMode="assistant";g.team.orders[3]={kind:"stay",owner:0};g.team.waiting[3]={kind:"fuse"};
 tickTeam(g,.025);assert.equal(g.botMode,"free");assert.deepEqual(g.team.orders,{});assert.deepEqual(g.team.waiting,{});
});
test("short cue belongs to actual sender, expires before map marker, never exposes survivor pings to ghost",async()=>{
 const {activeCallout,CALLOUT_SECONDS}=await import("../src/team-play.js"),g=setup();
 const p=send(g,1,{type:"ping",kind:"rally",owner:0}).ping;
 assert.equal(p.owner,1);assert.equal(activeCallout(g,0,1).text,"รวมตรงนี้");
 assert.equal(activeCallout(g,0,0),null);assert.equal(activeCallout(g,4,1),null);
 tickTeam(g,CALLOUT_SECONDS);assert.equal(activeCallout(g,0,1),null);assert(g.team.pings[1]);
});
test("temporary pings replace per sender, are rate limited, and never reach ghost/spectators",()=>{
  const g=setup();
  assert.equal(send(g,4,{type:"ping",kind:"danger"}).ok,false);
  assert.equal(send(g,0,{type:"ping",kind:"danger",x:Infinity}).ok,false);
  const p=send(g,0,{type:"ping",kind:"danger"}).ping;
  assert.equal(p.floor,3);assert.equal(p.expires,6);
  assert.equal(send(g,0,{type:"ping",kind:"rally"}).reason,"cooldown");
  tickTeam(g,6);assert.equal(g.team.pings[0],undefined);
  assert.equal(send(g,0,{type:"ping",kind:"item",x:14,z:-9,floor:2}).ok,true);
  assert.equal(teamFor(g,4),null);
  assert.equal(teamFor(g,3),null);
  assert.equal(teamFor(g,1).pings[0].kind,"item");
  g.players[0].eliminated=true;tickTeam(g,0);
  assert.equal(teamFor(g,0),null);assert.equal(g.team.pings[0],undefined);
});
test("offer reserves exact non-light item once; recipient accepts; flashlight stays with its owner",()=>{
  const g=setup(), a=g.players[0], b=g.players[1];
  const light=a.items.find(i=>i.type==="light"),item=a.items.find(i=>i.type==="ward");light.battery=75;
  assert.deepEqual(nearbyTeammates(g,0),[1,2,3]);
  assert.equal(send(g,0,{type:"offer",to:1,itemId:light.id}).reason,"light-locked");
  const request={type:"offer",to:1,itemId:item.id};
  const offer=send(g,0,request).offer;
  assert.ok(offer);
  assert.equal(send(g,0,{...request,to:2}).reason,"reserved");
  assert.equal(send(g,2,{type:"accept",id:offer.id}).reason,"not-recipient");
  assert.equal(Object.keys(teamFor(g,2).offers).length,0);
  a.light=true; // Explicitly switch on before draining; new rounds start off.
  drainLight(a,5);assert.equal(light.battery,70);
  assert.equal(send(g,1,{type:"accept",id:offer.id,battery:180}).ok,true);
  assert.equal(b.items.find(i=>i.id===item.id),item);
  assert.equal(light.battery,70);
  assert(a.items.includes(light));assert(!a.items.includes(item));
  assert.equal(send(g,1,{type:"accept",id:offer.id}).ok,false);
  assert.equal(a.light,true);
});
test("offers revalidate range, floor, visibility, ownership, capacity, expiry and cleanup",()=>{
  const g=setup(), a=g.players[0], b=g.players[1];
  const id=a.items.find(i=>i.type==="ward").id;
  const make=()=>send(g,0,{type:"offer",to:1,itemId:id}).offer;
  let o=make();b.floor=2;
  assert.equal(send(g,1,{type:"accept",id:o.id}).ok,false);assert.ok(a.items.some(i=>i.id===id));b.floor=3;
  o=make();b.hidden=1;tickTeam(g,0);assert.equal(g.team.offers[0],undefined);b.hidden=0;
  o=make();while(b.items.length<4)addItem(g,"ward",b);
  assert.equal(send(g,1,{type:"accept",id:o.id}).ok,false);b.items.splice(2);
  o=make();assert.equal(send(g,1,{type:"reject",id:o.id}).ok,true);
  o=make();tickTeam(g,12);assert.equal(g.team.offers[0],undefined);
  o=make();dropItem(g,a,id);tickTeam(g,0);assert.equal(g.team.offers[0],undefined);
  assert.ok(g.drops.some(d=>d.item.id===id));
  const other=addItem(g,"key",a).id;
  o=send(g,0,{type:"offer",to:1,itemId:other}).offer;
  assert.ok(o);
  removePlayer(g,0);tickTeam(g,0);assert.equal(g.team.offers[0],undefined);
  assert.ok(g.drops.some(d=>d.item.id===other));
  g.result="lost";tickTeam(g,0);assert.deepEqual(g.team.waiting,{});
});
test("a nearby bot can make an offer only in response to a human's item request",()=>{
  const g=setup(), bot=g.players[3], human=g.players[0], item=bot.items.find(i=>i.type==="ward");
  const request={type:"requestItem",from:3,itemId:item.id};
  assert.equal(send(g,0,{...request,from:1}).ok,false);
  const o=send(g,0,request).offer;
  assert.equal(o.from,3);assert.equal(o.to,0);assert.equal(o.itemId,item.id);
  assert.equal(send(g,1,request).reason,"reserved");
  assert.equal(send(g,1,{type:"accept",id:o.id}).ok,false);
  assert.equal(send(g,0,{type:"accept",id:o.id}).ok,true);
  assert.ok(human.items.includes(item));assert.ok(!bot.items.includes(item));
});
test("item transfer cannot cross a close wall or the locked CCTV door",()=>{
  const g=setup(), a=g.players[0], b=g.players[1];
  const offer=()=>send(g,0,{type:"offer",to:1,itemId:a.items.find(i=>i.type==="ward").id});
  Object.assign(a,{x:1.5,z:-4,floor:3});
  Object.assign(b,{x:2.3,z:-4,floor:3});
  assert.equal(offer().reason,"out-of-reach");
  Object.assign(a,{x:15.5,z:-9,floor:2});
  Object.assign(b,{x:16.6,z:-9,floor:2});
  g.installed=1;assert.equal(offer().reason,"out-of-reach");
  g.installed=2;assert.equal(offer().ok,true);
});

test("a real player may pass an exact item to a nearby bot who accepts on the host",()=>{
 const g=setup(),a=g.players[0],b=g.players[3],item=a.items.find(i=>i.type==="ward");
 const r=send(g,0,{type:"offer",to:3,itemId:item.id});assert(r.ok&&r.accepted);
 assert(b.items.includes(item)&&!a.items.includes(item));assert.equal(item.type,"ward");
 assert(!send(g,0,{type:"offer",to:3,itemId:item.id}).ok);
});

test("light transfer is rejected for human and bot requests, and forged stale offers are discarded",()=>{
 const g=setup(),a=g.players[0],b=g.players[1],bot=g.players[3],light=a.items.find(i=>i.type==="light"),botLight=bot.items.find(i=>i.type==="light");
 assert.equal(send(g,0,{type:"offer",to:1,itemId:light.id}).reason,"light-locked");
 assert.equal(send(g,0,{type:"offer",to:3,itemId:light.id}).reason,"light-locked");
 assert.equal(send(g,0,{type:"requestItem",from:3,itemId:botLight.id}).reason,"light-locked");
 g.team.offers[0]={id:123,from:0,to:1,itemId:light.id,type:"light",expires:g.team.time+20};
 assert(!send(g,1,{type:"accept",id:123}).ok);
 assert(a.items.includes(light));assert(!b.items.includes(light));assert(bot.items.includes(botLight));
});

test("downed real player may send only a host-position rescue SOS; it follows crawl and disappears on revive",async()=>{
 const {newGame,stateFor}=await import("../src/game.js"),{beginDown,finishDown}=await import("../src/rescue.js"),{applyTeamMessage,activeCallout,tickTeam}=await import("../src/team-play.js"),{liveMapData}=await import("../src/live-minimap.js");
 const g=newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:2,rescuePilot:true});
 const a=g.players[0],b=g.players[1];
 assert(!applyTeamMessage(g,0,{type:"requestRescue"}).ok);
 assert(beginDown(g,a,{x:a.x,z:a.z,floor:a.floor}));
 assert(!applyTeamMessage(g,0,{type:"requestRescue",x:100}).ok);
 assert(!applyTeamMessage(g,0,{type:"ping",kind:"danger"}).ok);
 assert(applyTeamMessage(g,0,{type:"requestRescue"}).ok);
 assert(!applyTeamMessage(g,0,{type:"requestRescue"}).ok);
 assert.equal(activeCallout(g,1,0).text,"ขอความช่วยเหลือ");
 assert.equal(stateFor(g,2).team,null);
 b.floor=a.floor;assert.equal(liveMapData(stateFor(g,1),b,null).rescues.length,1);
 a.x+=.2;tickTeam(g,.1);assert.equal(g.team.pings[0].x,a.x);
 assert(finishDown(g,a));tickTeam(g,0);assert.equal(g.team.pings[0],undefined);
});
