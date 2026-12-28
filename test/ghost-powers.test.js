import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,stateFor,RULES,beamHits,canWard } from "../src/game.js";
import { activate,guardCanStun,stunGhost,ghosts } from "../src/abilities.js";
import { isCloaked, cloakSound } from "../src/ghost-powers.js";
import { attackReady } from "../src/ghost-combat.js";
import { addItem,wardCount } from "../src/inventory.js";
import { clear } from "../src/floor.js";
import { revealed,nearbyGhost } from "../src/echo.js";
const idle={yaw:Math.PI,pitch:0,forward:0,right:0,light:false,run:false};
function fixture(type="warden"){
 const g=newGame([0,1,2],{ghostSlot:2,ghostType:type,careers:{0:"guard",1:"blind"},rescuePilot:true});
 Object.assign(g.ghost,{x:0,z:-12,floor:3,yaw:0,active:true,skillLock:0});
 Object.assign(g.players[0],{x:0,z:-9,floor:3,yaw:0});
 Object.assign(g.players[1],{x:14.2,z:-9,floor:2});
 return g;
}
function tick(g,seconds,change={},survivor=null){
 for(let i=0;i<Math.ceil(seconds/.025);i++)step(g,{2:{...idle,...(i===0?change:{})},...(survivor?{0:{...idle,...(i===0?survivor:{}),yaw:survivor.yaw??0,light:!!survivor.light}}:{})},.025);
}
test("Warden dash prepares, locks bearing, only auto-strike may wound at actual contact",()=>{
 const game=fixture(),g=game.ghost,p=game.players[0];
 tick(game,.25,{skill:true});assert.equal(g.z,-12);assert.equal(g.dash.phase,"windup");assert(!attackReady(g));
 tick(game,.2,{yaw:0,attack:true});assert(g.z>-12);assert(Math.abs(g.x)<1e-7);assert.equal(g.yaw,Math.PI*2);
 tick(game,.8,{yaw:Math.PI/2});assert(g.z>-12&&g.z<-9);assert(Math.abs(g.x)<1e-7);
 assert.equal(game.ghost.catches,1);assert.equal(g.attack.outcome,"hit");assert.equal(p.lives,1);assert(!p.downed);assert.equal(g.floor,3);assert(!g.dash);assert(g.recharge>16);
});
test("Warden dash stops at a solid barrier, pauses .8s, and stun cancels its motion",()=>{
 const game=fixture(),g=game.ghost;
 Object.assign(g,{x:0,z:-7});
 tick(game,.05,{skill:true,yaw:-Math.PI/2});
 tick(game,.6);
 assert(g.dash?.phase==="impact");assert(g.x<2);assert(clear(g.x,g.z,g.floor,true,true,game));
 const pos={x:g.x,z:g.z};tick(game,.3,{forward:1,run:true,attack:true});
 assert.equal(g.x,pos.x);assert.equal(g.z,pos.z);assert(!attackReady(g));
 stunGhost(game,5);assert(!g.dash);assert.equal(g.stun,5);tick(game,.2,{forward:1});assert.equal(g.x,pos.x);
});
test("Doll passive multiplies stun by .4, leaves a one-second immunity and has no active skill",()=>{
 const game=fixture("doll"),g=game.ghost;
 assert(ghosts.doll.passive);activate(game,g);assert.equal(g.recharge,0);assert.equal(g.power,0);
 stunGhost(game,5);assert.equal(g.stun,2);
 stunGhost(game,3);assert.equal(g.stun,2,"weaker guard stun does not shorten existing ward");
 tick(game,2.025);assert.equal(g.stun,0);assert(g.stunRest>0);
 assert.equal(stunGhost(game,5),false);assert.equal(g.stun,0);
 tick(game,1.05);assert.equal(g.stunRest,0);assert.equal(stunGhost(game,3),true);assert(Math.abs(g.stun-1.2)<1e-9);
});
test("Blackout cloak redacts exact positions, gives only soft footstep clue, and disables beam/guard while active",()=>{
 const game=fixture("blackout"),g=game.ghost,p=game.players[0];p.light=true;
 assert(beamHits(game,p));assert(guardCanStun(game,p));
 tick(game,.025,{skill:true},{yaw:0,light:true});assert(isCloaked(g));assert(!g.frozen);assert(!beamHits(game,p));assert(!guardCanStun(game,p));
 const state=stateFor(game,0),far=stateFor(game,1);
 for(const s of [state,far]){assert(s.ghost.cloaked);assert(!("x" in s.ghost));assert(!("z" in s.ghost));assert(!("floor" in s.ghost));assert(!("yaw" in s.ghost));assert(!("trail" in s.ghost));}
 assert.equal(stateFor(game,2).ghost.x,g.x);assert(!revealed(game,game.players[1]));assert(!nearbyGhost(game,p));
 tick(game,.5,{forward:1}); // hold movement each simulation step below
 for(let i=0;i<Math.ceil(.8/(RULES.ghostSpeed*.025));i++)step(game,{2:{...idle,forward:1}},.025);
 const cue=cloakSound(game,p);assert(cue&&cue.distance>=2);
 assert.deepEqual(Object.keys(stateFor(game,0).ghost.cloakSound).sort(),["distance","id"]);
 assert.equal(stateFor(game,1).ghost.cloakSound,null);
 tick(game,.4);assert.equal(cloakSound(game,p),null,"no stale movement cue");
 tick(game,6);assert(!isCloaked(g));assert(Number.isFinite(stateFor(game,0).ghost.x));
});
test("Blackout attack reveals first; mis-aimed ward is consumed, aimed ward cancels cloak",()=>{
 const game=fixture("blackout"),g=game.ghost,p=game.players[0];
 activate(game,g);assert(isCloaked(g));
 const count=wardCount(p);tick(game,.025,{}, {yaw:Math.PI,ward:true});assert.equal(wardCount(p),count-1);assert(isCloaked(g));assert.equal(g.stun,0);
 addItem(game,"ward",p);assert(!canWard(p,g,game));
 tick(game,.025,{}, {yaw:0,ward:true});assert.equal(wardCount(p),0);assert(!isCloaked(g));assert(g.stun>3.4&&g.stun<=3.5);
 const game2=fixture("blackout"),g2=game2.ghost;
 activate(game2,g2);tick(game2,.025,{attack:true});assert(!isCloaked(g2));assert.equal(g2.attack.phase,"windup");assert.equal(g2.catches,0);
});

test("dash cannot cross a locked bedroom door, CCTV shutter, or change floor on stairs",async()=>{
 const {useRoomDoor,doorClosed}=await import("../src/room-door.js");
 const {stairs,point}=await import("../src/stairs.js");
 const game=fixture(),g=game.ghost,p=game.players[0];
 Object.assign(p,{x:-2.5,z:-9,floor:3,yaw:-Math.PI/2});
 Object.assign(g,{x:-1.3,z:-9,floor:3,yaw:-Math.PI/2});
 assert(useRoomDoor(game,p));assert(doorClosed(game));
 tick(game,.65,{skill:true,yaw:Math.PI/2});
 assert(g.dash?.phase==="impact");assert(g.x>-1.9);assert(doorClosed(game));
 const other=fixture(),h=other.ghost;
 Object.assign(h,{x:16.5,z:-9,floor:2,yaw:-Math.PI/2});
 other.installed=1;tick(other,.65,{skill:true,yaw:Math.PI/2});
 assert(h.dash?.phase==="impact");assert(h.x>16);assert.equal(h.floor,2);
 const stair=fixture(),j=stair.ghost;
 Object.assign(j,point(stairs[0],-.91,1.8),{floor:3});
 const initial={x:j.x,z:j.z};tick(stair,.65,{skill:true,yaw:Math.PI});
 assert(j.dash?.phase==="impact");assert.equal(j.x,initial.x);assert.equal(j.z,initial.z);assert.equal(j.floor,3);
});

 test("Warden resists stun and beam only during travel, not windup or impact",()=>{
  const game=fixture(),g=game.ghost,p=game.players[0];tick(game,.1,{skill:true});assert.equal(g.dash.phase,"windup");assert(stunGhost(game,5));assert(!g.dash);
  g.stun=0;g.recharge=0;tick(game,1.65);assert(attackReady(g));
  p.z=-5;tick(game,.45,{skill:true});assert.equal(g.dash.phase,"travel");p.light=true;assert(!beamHits(game,p));assert(!stunGhost(game,5));assert(!guardCanStun(game,p));
  const count=wardCount(p);tick(game,.025,{}, {yaw:0,light:true,ward:true});assert.equal(wardCount(p),count-1);assert.equal(g.stun,0);assert.equal(g.dash.phase,"travel");tick(game,.8);assert(!g.dash);assert(stunGhost(game,5));
 });

test("Warden AI only commits a fixed seven-metre dash toward a clear fleeing target",async()=>{
 const {tacticalDashYaw}=await import("../src/ghost-powers.js");
 const game=fixture(),g=game.ghost,p=game.players[0];
 g.slot=null;
 Object.assign(g,{x:0,z:-12,floor:3});Object.assign(p,{x:0,z:-8.4,floor:3,yaw:Math.PI,motion:RULES.walk});
 assert.equal(tacticalDashYaw(game,p),0);
 p.yaw=0;assert.equal(tacticalDashYaw(game,p),null,"target moving toward ghost");
 p.yaw=Math.PI;p.motion=.5;assert.equal(tacticalDashYaw(game,p),null,"slow target would be overshot");
 Object.assign(g,{x:0,z:-9});Object.assign(p,{x:3.6,z:-9,floor:3,yaw:-Math.PI/2,motion:RULES.walk});
 assert.equal(tacticalDashYaw(game,p),null,"do not dash into the end wall");
 g.slot=2;assert.equal(tacticalDashYaw(game,p),null,"manual skill is not constrained by AI rule");
});
