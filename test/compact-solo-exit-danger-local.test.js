import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {hospitalObjectiveInput} from "../src/hospital-bot.js";
import {hospitalEscapePlans} from "../src/hospital.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {heartbeatProximityTarget} from "../src/heartbeat.js";
import {distance,sight} from "../src/floor.js";
test("fragile Expert solo sees strong heartbeat and a visible approach before melee distance",()=>{
 const g=createBotArena({map:"hospital",mapScope:"compact",survivorCount:1,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",survivors:[{role:"runner"}],hunters:[{role:"warden"}]});
 completeCaseFixture(g.hospital);
 const plan=hospitalEscapePlans(g.hospital)[0],p=g.players[0],h=g.ghost;
 g.hospital.routeProgress[0]=plan.prep.length;
 Object.assign(p,{x:-.18,z:54.95,floor:11,lives:1,selfRevives:2,shield:0,recharge:0,exitPose:{id:0,elapsed:8}});
 Object.assign(h,{x:0,z:48.4,floor:11,active:true,delay:0,stun:0,frozen:false,skillLock:0});
 g.exitOpenings[0]={owner:0,elapsed:8,open:false,point:plan.exit};
 assert(distance(p,h)>5.4&&distance(p,h)<7.8&&sight(p,h,g));
 p.heartbeatProximity=heartbeatProximityTarget(g,p);assert(p.heartbeatProximity>=.4);
 const cmd=hospitalObjectiveInput(g,0,p,plan.exit,.025);
 assert(Math.hypot(cmd.forward,cmd.right)>.12||cmd.skill,"ordinary escape input should release opening");
 // A fresh fixture without cue or with remaining self revive must retain
 // the ordinary range; no hidden-position reading or timing change.
 const c=createBotArena({map:"hospital",mapScope:"compact",survivorCount:1,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",survivors:[{role:"runner"}],hunters:[{role:"warden"}]});
 completeCaseFixture(c.hospital);const q=c.players[0],gg=c.ghost,other=hospitalEscapePlans(c.hospital)[0];
 Object.assign(q,{x:p.x,z:p.z,floor:p.floor,lives:1,selfRevives:1,shield:0,exitPose:{id:0,elapsed:8},heartbeatProximity:p.heartbeatProximity});
 Object.assign(gg,{x:h.x,z:h.z,floor:h.floor,active:true,delay:0,stun:0,frozen:false,skillLock:0});
 const keep=hospitalObjectiveInput(c,0,q,other.exit,.025);
 assert.equal(Math.hypot(keep.forward,keep.right),0);
});
