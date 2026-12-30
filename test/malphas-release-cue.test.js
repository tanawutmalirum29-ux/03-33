import test from "node:test";
import assert from "node:assert/strict";
import {actorSight,clear} from "../src/floor.js";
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
test("render-only strike pose dedupes and expires; no prompts or world mutation",()=>{
 const {game,h,press,tick}=fixture(),old=stateFor(game,2),present=createMalphasCuePresenter(),camera={mode:1,yaw:0,pitch:0};
 press("start");tick({},.25);press("release");
 const [{cue}]=drainMalphasReleaseCues(game),msg={type:"malphas-release",round:42,cue};
 const before=JSON.stringify(old),accept=(message=msg,time=1000,view=camera)=>present.accept(message,old,old.players[2],42,time,view);
 const pose=(time,view=camera)=>present.modelState(old,old.players[2],42,time,view,0,old.ghost);
 assert(accept());const release=pose(1000);assert.equal(release.attack.phase,"strike");assert.equal(release.malphasCharge,null);
 assert(pose(1050).attack.remaining<release.attack.remaining);
 assert.equal(JSON.stringify(old),before);assert.equal(release.yaw,old.ghost.yaw);assert.equal(release.x,old.ghost.x);
 assert(!accept(msg,1001));present.suspend();assert.equal(pose(1002),old.ghost);
 assert(!accept(msg,1002));assert(!accept({...msg,round:41},1003));
 present.reset(42);assert(accept(msg,2000));assert.equal(pose(2100).attack.phase,"strike");assert.equal(pose(2200),old.ghost);
 present.reset(42);assert(accept(msg,2300));assert.equal(pose(2310,{...camera,yaw:Math.PI}),old.ghost);assert.equal(pose(2320),old.ghost);
 tick({},.35);const final=stateFor(game,2);present.reset(44);assert(!present.accept({...msg,round:44},final,final.players[2],44,3000,camera));
 present.reset(45);assert(!present.accept({...msg,round:45},old,{...old.players[2],hidden:true},45,4000,camera));
 assert(present.accept({...msg,round:45,cue:{...cue,seq:cue.seq+1}},old,old.players[2],45,4001,camera));
 assert(!present.accept({...msg,round:45},old,old.players[2],45,4002,camera));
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

test("structural wall blocks both host release and guest pose even when camera points at hunter",()=>{
 const {game,h,press,tick}=fixture(),p=game.players[2],camera={mode:1,yaw:0,pitch:0};
 Object.assign(h,{x:-20,z:-12});Object.assign(p,{x:-20,z:-9,yaw:0});
 assert(clear(h.x,h.z,h.floor,true,true,game)&&clear(p.x,p.z,p.floor,true,true,game));
 assert(!actorSight(game,p,h));assert(!malphasReleaseCouldSee(game,h,p,camera));
 press("start");tick({},.25);const old=stateFor(game,2);press("release");assert(h.attack.charged);assert.equal(drainMalphasReleaseCues(game).length,0);
 const other=fixture();other.press("start");other.tick({},.25);other.press("release");
 const [{cue}]=drainMalphasReleaseCues(other.game),present=createMalphasCuePresenter();
 assert(!present.accept({type:"malphas-release",round:9,cue},old,old.players[2],9,10,camera));
});
