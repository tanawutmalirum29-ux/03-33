import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {createMalphasCuePresenter,drainMalphasReleaseCues,localMalphasReleaseCue,malphasReleaseCouldSee} from "../src/malphas-release-cue.js";
const idle={yaw:0,pitch:0,viewMode:1,viewYaw:0,viewPitch:0,forward:0,right:0};
function fixture(secondary=false){
 const game=newGame([0,1,2,3,4,5],{map:"dorm",dormV2:true,ghostSlot:0,ghostType:secondary?"warden":"malphas",...(secondary?{secondGhost:{slot:1,type:"malphas"}}:{}),careers:{2:"raven"},spawnRandom:()=>.5});
 const h=secondary?game.partner:game.ghost;
 Object.assign(h,{x:-22.5,z:-15.5,floor:3,active:true,wakeRemaining:0,delay:0,stun:0,skillLock:0,yaw:0,pitch:0});
 if(secondary)Object.assign(game.ghost,{...h,x:-15,z:-5,floor:4,type:"warden",slot:0,secondary:false,active:false});
 Object.assign(game.players[2],{x:h.x,z:h.z+1.5,floor:3,yaw:0,shield:0});
 Object.assign(game.players[3],{x:h.x,z:h.z+2.5,floor:3,yaw:Math.PI,shield:0});
 Object.assign(game.players[4],{x:h.x,z:h.z+1.5,floor:4,yaw:0,shield:0});
 Object.assign(game.players[5],{x:h.x,z:h.z+1.5,floor:3,yaw:0,worldId:77,shield:0});
 if(!secondary)Object.assign(game.players[1],{x:-15,z:-10,floor:4,shield:0});
 const slot=h.slot;
 const tick=(cmd={},dt=.025,viewer={})=>step(game,{[slot]:{...idle,yaw:-Math.PI,...cmd},2:{...idle,...viewer},3:{...idle,yaw:Math.PI,viewYaw:Math.PI},4:{...idle},5:{...idle}},dt);
 const press=(kind,viewer={})=>tick({malphasActions:[{kind,revision:h.malphasChargeSeq||0,yaw:-Math.PI,pitch:0}]},.025,viewer);
 return {game,h,tick,press};
}
for(const secondary of [false,true])test((secondary?"secondary":"primary")+" release sends exactly one small cue only to eligible visible same-world/floor front recipient",()=>{
 const {game,h,tick,press}=fixture(secondary);press("start");assert.equal(drainMalphasReleaseCues(game).length,0);
 tick({},.3);assert.equal(drainMalphasReleaseCues(game).length,0);press("release");
 const e=drainMalphasReleaseCues(game);assert.equal(e.length,1);assert.deepEqual(e[0].slots,[2]);
 const cue=e[0].cue;assert.equal(cue.source,secondary?1:0);assert.deepEqual(Object.keys(cue).sort(),["contactAt","floor","releaseAt","seq","source","world"]);
 assert(cue.contactAt>cue.releaseAt);assert.equal(drainMalphasReleaseCues(game).length,0);
 assert.deepEqual(localMalphasReleaseCue(game,2),cue);assert.equal(localMalphasReleaseCue(game,3),null);
 tick({},.35);assert.equal(localMalphasReleaseCue(game,2),null);assert.equal(drainMalphasReleaseCues(game).length,0);
});
test("ordinary attack, cancelled hold, and physically occluded/hidden recipient never produce cue",()=>{
 const f=fixture();f.tick({attack:true});f.tick({},.6);assert.equal(drainMalphasReleaseCues(f.game).length,0);
 const g=fixture();g.press("start");g.press("cancel");assert.equal(drainMalphasReleaseCues(g.game).length,0);
 const h=fixture();h.game.romanWalls=[{id:93,floor:3,ax:-25,az:h.h.z+.75,bx:-20,bz:h.h.z+.75,pallet:true}];
 // A pallet may be visually low; also hide the only otherwise eligible
 // survivor to ensure the host cannot emit a cue for a concealed body.
 h.game.players[2].hidden=true;h.press("start");h.tick({},.25);h.press("release");assert.equal(drainMalphasReleaseCues(h.game).length,0);
});
test("presentation dedupes round/source/sequence, ignores stale complete snapshot, never mutates simulation",()=>{
 const {game,h,press,tick}=fixture(),old=stateFor(game,2),el={hidden:true,textContent:""},present=createMalphasCuePresenter(el);
 press("start");tick({},.25);press("release");
 const [{cue}]=drainMalphasReleaseCues(game),msg={type:"malphas-release",round:42,cue};
 const before=JSON.stringify(old);assert(present.accept(msg,old,old.players[2],42,1000));assert(!el.hidden);assert.equal(JSON.stringify(old),before);
 assert(!present.accept(msg,old,old.players[2],42,1001));present.suspend();assert(el.hidden);
 assert(!present.accept(msg,old,old.players[2],42,1002));assert(!present.accept({...msg,round:41},old,old.players[2],42,1003));
 present.reset(43);assert(present.accept({...msg,round:43},old,old.players[2],43,2000));
 assert(present.sync(old,old.players[2],43,2139));assert(!present.sync(old,old.players[2],43,2140));
 tick({},.35);const final=stateFor(game,2);present.reset(44);assert(!present.accept({...msg,round:44},final,final.players[2],44,3000));
 // No hidden viewer replay and same-source old seq blocked by a newer seq.
 present.reset(45);assert(!present.accept({...msg,round:45},old,{...old.players[2],hidden:true},45,4000));
 assert(present.accept({...msg,round:45,cue:{...cue,seq:cue.seq+1}},old,old.players[2],45,4001));
 assert(!present.accept({...msg,round:45},old,old.players[2],45,4002));
});
test("decoupled third-person camera must actually see the release, not merely face with the body",()=>{
 const {game,h,press,tick}=fixture(),p=game.players[2];
 p.z=h.z+5;p.yaw=0; // body faces the attacker, independent camera looks away
 assert(malphasReleaseCouldSee(game,h,p,{mode:1,yaw:0,pitch:0}));
 assert(!malphasReleaseCouldSee(game,h,p,{mode:3,yaw:Math.PI,pitch:0}));
 assert(!malphasReleaseCouldSee(game,h,p,{mode:"free",yaw:Math.PI,pitch:0}));
 press("start",{viewMode:3,viewYaw:Math.PI,viewPitch:0});tick({},.25,{viewMode:3,viewYaw:Math.PI,viewPitch:0});
 press("release",{viewMode:3,viewYaw:Math.PI,viewPitch:0});assert.equal(drainMalphasReleaseCues(game).length,0);
 const unknown=fixture();const noView={viewMode:undefined,viewYaw:undefined,viewPitch:undefined};
 unknown.press("start",noView);unknown.tick({},.25,noView);unknown.press("release",noView);
 assert.equal(drainMalphasReleaseCues(unknown.game).length,0,"missing optical metadata never falls back to body yaw");
});
test("guest optical check refuses a stale obscured/cloaked hunter even with a forged clear camera angle",()=>{
 const {game,h}=fixture(),p=game.players[2],camera={mode:1,yaw:0,pitch:0};
 assert(malphasReleaseCouldSee(game,h,p,camera));
 for(const state of [{obscured:true},{hidden:true},{cloaked:true},{active:false}]){
   assert(!malphasReleaseCouldSee(game,{...h,...state},p,camera));
 }
});
