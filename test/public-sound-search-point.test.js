import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {emitNoise,heardDirections,publicSoundSearchPoint,hunterVisible} from "../src/hearing.js";
import {botCanFollowCue} from "../src/hunt-tuning.js";
import {clear} from "../src/floor.js";

function fixture(){
 const game=createBotArena({map:"hospital",mapScope:"auto",survivorCount:4,hunterCount:1,survivorsLevel:"easy",huntersLevel:"normal",survivors:[{role:"runner"},{role:"medic"},{role:"roman"},{role:"blind"}],hunters:[{role:"osman"}]});
 const g=game.ghost,p=game.players[3];
 Object.assign(g,{x:27.19578227,z:10.32621405,floor:10,active:true,delay:0,stun:0});
 Object.assign(p,{x:28.76683654,z:7.30011309,floor:10});
 return {game,g,p};
}
test("an ordinary wall-occluded footstep becomes only a public-sector search point",()=>{
 const {game,g,p}=fixture();
 assert(!hunterVisible(g,p,game));
 assert(emitNoise(game,p,"walk",{slot:"3"}));
 const cue=heardDirections(g)[0],target=publicSoundSearchPoint(game,g,cue);
 assert(target&&g.trail.anonymousSound);
 assert.equal(g.trail.slot,null);
 assert.deepEqual({x:g.trail.x,z:g.trail.z,floor:g.trail.floor},target);
 assert(clear(target.x,target.z,target.floor,true,true,game));
 assert(Math.hypot(target.x-p.x,target.z-p.z)>.6);
 assert(!Object.hasOwn(cue,"slot")&&!Object.hasOwn(cue,"x")&&!Object.hasOwn(cue,"z"));
 // Hidden movement cannot change a previously received sector or its target.
 p.x+=.2;p.z+=.1;
 assert.deepEqual(publicSoundSearchPoint(game,g,cue),target);
 // The source ID is available only for existing host cleanup, not tracking.
 p.downed={remaining:20};assert(!botCanFollowCue(game,g.trail));
});
test("visible source and real public sound retain normal range and host handling",()=>{
 const {game,g,p}=fixture();
 Object.assign(p,{x:g.x,z:g.z});
 assert(hunterVisible(g,p,game));
 assert(emitNoise(game,p,"walk",{slot:"3"}));
 assert.equal(g.trail.slot,"3");assert.equal(g.trail.x,p.x);assert(!g.trail.anonymousSound);
});
