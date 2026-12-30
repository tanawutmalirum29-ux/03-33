import test from "node:test";
import assert from "node:assert/strict";
import {newGame,stateFor,step} from "../src/game.js";
import {chaseAt} from "../src/chase-plan.js";
import {normalizeMinorPerks} from "../src/minor-perks.js";
import {tickHunterMinor,trackHunterMinor,hunterMinorView,movementSkillEnded,rewardMovementHit} from "../src/hunter-minor-tactics.js";

const see=()=>true,dark=()=>false;
function setup(perks){
 const game=newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:0,ghostType:"velcross",ghostMinorPerks:perks});
 const g=game.ghost,p=game.players[1];
 Object.assign(g,{active:true,hearts:4,delay:0,stun:0,skillLock:0,x:0,z:0,yaw:0,floor:3,motionX:0,motionZ:2});
 Object.assign(p,{floor:3,x:0,z:4,motionX:0,motionZ:2,hidden:false,downed:false});
 game.players[2].floor=4;
 return {game,g,p};
}
test("two transferable slots; last observed direction only, never hidden coordinates or actor id",()=>{
 assert.deepEqual(normalizeMinorPerks("hunters",["predatorInstinct","noEscape","killingRhythm"]),["predatorInstinct","noEscape"]);
 assert.equal(normalizeMinorPerks("survivors",["killingRhythm"]).length,0);
 const {game,g,p}=setup(["predatorInstinct","noEscape"]);
 trackHunterMinor(game,g,see,see);
 p.x=91;p.z=90;p.motionX=-12;p.motionZ=0;
 trackHunterMinor(game,g,dark,see);
 assert.deepEqual(hunterMinorView(game,g),{predator:{direction:0,remaining:1.2}});
 assert.deepEqual(stateFor(game,0).hunterMinor,{predator:{direction:0,remaining:1.2}});
 assert.equal(stateFor(game,1).hunterMinor,undefined);
 tickHunterMinor(g,1.2);
 assert.equal(hunterMinorView(game,g),null);
 Object.assign(p,{x:0,z:4,motionX:0,motionZ:2});
 trackHunterMinor(game,g,see,see);trackHunterMinor(game,g,dark,see);
 assert.equal(hunterMinorView(game,g),null);
 tickHunterMinor(g,24);
 trackHunterMinor(game,g,see,see);trackHunterMinor(game,g,dark,see);
 assert(hunterMinorView(game,g).predator);
 g.floor=2;tickHunterMinor(g,.01);
 assert.equal(hunterMinorView(game,g),null);
});
test("no escape marks only a witnessed static window/pallet during actual pursuit; expires in three seconds",()=>{
 const {game,g,p}=setup(["noEscape"]);
 const map=chaseAt(game,3),w=map.windows[0],pallet=map.pallets[0];assert(w&&pallet);
 trackHunterMinor(game,g,see,see);
 p.vault={wallId:w.id};
 trackHunterMinor(game,g,see,see);
 assert.deepEqual(hunterMinorView(game,g),{escape:{x:w.x,z:w.z,floor:3,kind:"window",remaining:3}});
 tickHunterMinor(g,3);
 assert.equal(hunterMinorView(game,g),null);
 p.vault=null;trackHunterMinor(game,g,see,see);
 game.pallets={[pallet.id]:{floor:3,ownerSlot:"1",ownerWorld:0}};
 trackHunterMinor(game,g,see,see);assert.equal(hunterMinorView(game,g),null);
 tickHunterMinor(g,17);trackHunterMinor(game,g,see,see);
 // Existing event no longer qualifies after cooldown: no retrospective clue.
 assert.equal(hunterMinorView(game,g),null);
 const unseen=setup(["noEscape"]);trackHunterMinor(unseen.game,unseen.g,see,see);
 unseen.p.vault={wallId:w.id};trackHunterMinor(unseen.game,unseen.g,dark,see);
 assert.equal(hunterMinorView(unseen.game,unseen.g),null);
 const drop=setup(["noEscape"]);trackHunterMinor(drop.game,drop.g,see,see);
 drop.game.pallets={[pallet.id]:{floor:3,ownerSlot:"1",ownerWorld:0}};
 trackHunterMinor(drop.game,drop.g,see,see);
 assert.equal(hunterMinorView(drop.game,drop.g).escape.kind,"pallet");
});
test("killing rhythm one genuine hit window, only its own skill's clock",()=>{
 const {g}=setup(["killingRhythm"]);g.recharge=24;g.perkRecharge=60;
 movementSkillEnded(g);tickHunterMinor(g,.75);
 assert(rewardMovementHit(g));assert.equal(g.recharge,18);assert.equal(g.perkRecharge,60);
 assert.equal(rewardMovementHit(g),false);assert.equal(g.recharge,18);
 movementSkillEnded(g,"perkRecharge");tickHunterMinor(g,1);
 assert.equal(rewardMovementHit(g),false);assert.equal(g.perkRecharge,60);
 movementSkillEnded(g,"perkRecharge");assert(rewardMovementHit(g));assert.equal(g.perkRecharge,45);
 movementSkillEnded(g);g.stun=.1;tickHunterMinor(g,.1);
 assert.equal(rewardMovementHit(g),false);
});
test("real Velcross host attack reduces own cooldown after legitimate dash contact, no damage on miss",()=>{
 const game=newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:0,ghostType:"velcross",ghostMinorPerks:["killingRhythm"]});
 const g=game.ghost;Object.assign(g,{active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,pitch:0,yaw:0,x:-22.5,z:-15.5,floor:3});
 for(const p of Object.values(game.players))Object.assign(p,{x:-15,z:-10,floor:3,shield:0,lives:2});
 const tick=(actions={})=>step(game,{0:{yaw:-Math.PI,pitch:0,forward:0,right:0,...actions},1:{yaw:0,pitch:0,forward:0,right:0},2:{yaw:0,pitch:0,forward:0,right:0}},.025);
 tick({skill:true,pitch:-.65});const a={...g.velcrossRift.a};Object.assign(g,a);tick({skill:true});
 Object.assign(game.players[1],{x:a.x,z:a.z+6,floor:a.floor});tick({skill:true});tick({attack:true});
 for(let i=0;i<40&&g.velcrossDash;i++)tick({attack:true});
 assert.equal(game.players[1].lives,1);assert.equal(g.recharge,18);
});
