import { beginAttack, attackYaw } from "../src/ghost-combat.js";
import test from "node:test";
import assert from "node:assert/strict";
import { newGame, stateFor, step } from "../src/game.js";
import { useRoomDoor } from "../src/room-door.js";
import { FEAR_RULES, ambientPool, fearConditions, initialFear, advanceFear, fearPresentation, witnessSequence } from "../src/fear.js";
const alone={eligible:true,lit:false,ambient:false,torch:false,companion:false},safe={...alone,lit:true,ambient:true};
const evolve=(state,seconds,conditions)=>{for(let t=0;t<seconds-1e-9;t+=.1)state=advanceFear(state,Math.min(.1,seconds-t),conditions);return state;};
test("fear's real light pools share the visible ceiling circuit, dark bedrooms and cross-floor lighting",()=>{
 const game=newGame([0]);
 const p=game.players[0];
 Object.assign(p,{x:0,z:-5.5,floor:3,light:false});
 assert(ambientPool(game,p)<FEAR_RULES.litPool);
 game.installed=1;assert(ambientPool(game,p)>FEAR_RULES.litPool);
 p.floor=2;assert(ambientPool(game,p)<FEAR_RULES.litPool);
 game.installed=2;assert(ambientPool(game,p)>FEAR_RULES.litPool);
 Object.assign(p,{x:-4,z:-9});assert(ambientPool(game,p)<FEAR_RULES.litPool);
 Object.assign(p,{x:7.1,z:3.5,floor:3});assert(ambientPool(game,p)>FEAR_RULES.litPool);
 Object.assign(p,{x:0,z:7,floor:3});assert.equal(ambientPool(game,p),0);
});
test("actual battery decides torch light; cloaked Blackout does not turn it off",()=>{
 const game=newGame([0],{careers:{0:"blind"},ghostType:"blackout"});
 const p=game.players[0];Object.assign(p,{x:-4,z:-9,floor:3,light:false});
 assert(!fearConditions(game,0).lit);
 assert(fearConditions(game,0,{light:true}).lit);
 p.light=true;const torch=p.items.find(i=>i.type==="light");torch.battery=0;
 assert(!fearConditions(game,0,{light:true}).lit);torch.battery=100;
 Object.assign(game.ghost,{x:-4,z:-8,floor:3,power:3,active:true});
 assert(fearConditions(game,0,{light:true}).lit);
 game.ghost.power=0;assert(fearConditions(game,0).lit);
});
test("only actually nearby, visible teammates soothe fear; closed door, other floor, hidden and eliminated do not",()=>{
 const game=newGame([0,1]),p=game.players[0],q=game.players[1];
 Object.assign(p,{x:-2.5,z:-9,floor:3,yaw:-Math.PI/2,pitch:0});
 Object.assign(q,{x:-1.3,z:-9,floor:3});
 assert(fearConditions(game,0).companion);
 assert(useRoomDoor(game,p));assert(!fearConditions(game,0).companion);assert(useRoomDoor(game,p));
 q.floor=2;assert(!fearConditions(game,0).companion);
 q.floor=3;q.hidden=301;assert(!fearConditions(game,0).companion);
 q.hidden=0;q.eliminated=true;assert(!fearConditions(game,0).companion);
 q.eliminated=false;q.camera=0;assert(!fearConditions(game,0).companion);
 p.camera=0;assert(!fearConditions(game,0).eligible);
});
test("fear grows only after fifteen accumulated dark seconds, issues limited breaths, and recovers after safe dwell",()=>{
 let state=evolve(initialFear(),15,alone);
 assert(state.level<1e-6);assert(!state.breath);
 state=evolve(state,85,alone);
 assert(Math.abs(state.level-.34)<1e-8);assert(state.breathWait>=0);
 const lit=evolve(state,5,safe);assert(Math.abs(lit.level-state.level)<1e-8);
 const recovered=evolve(lit,10,safe);assert(Math.abs(recovered.level-(state.level-.08))<1e-8);
 assert(recovered.alone>=99.9,"actual darkness exposure preserved across safe lamp");
 const again=evolve(recovered,4,alone);assert(Math.abs(again.level-(recovered.level+.016))<1e-8);
});
test("reduced effects keep readable cue but no shade or breath; pause, camera, hiding and fresh round do not leak cues",()=>{
 const state={alone:19,level:.8,breathWait:4,caption:1,breath:true};
 const normal=fearPresentation(state,false,true);assert(normal.opacity>0);assert(normal.breath);assert(normal.caption.includes("หายใจ"));
 const reduced=fearPresentation(state,true,true);assert.equal(reduced.opacity,0);assert(!reduced.breath);assert.equal(reduced.caption,normal.caption);
 assert.deepEqual(fearPresentation(state,false,false),{opacity:0,caption:"",breath:false});
 const paused=advanceFear(state,20,alone,{paused:true});assert.equal(paused.level,state.level);assert.equal(paused.caption,0);assert(!paused.breath);
 const hidden=advanceFear(state,1,alone,{suppress:true});assert.equal(hidden.level,state.level);assert.equal(hidden.alone,state.alone);assert.equal(hidden.safeTime,0);assert(!hidden.breath);
});
test("local fear calculation cannot mutate shared world, AI noises, timer, battery or private events",()=>{
 const game=newGame([0,1]);const original=structuredClone(game);
 let s=initialFear();
 for(let i=0;i<500;i++){s=advanceFear(s,.1,fearConditions(game,0));fearPresentation(s);}
 assert.deepEqual(game,original);assert.equal(game.ghost.noises.length,0);
});

test("visible nearby ghost raises fear even in light and with a friend, while a hidden or cross-floor ghost cannot",()=>{
 const g=newGame([0,1,2],{ghostSlot:2,ghostType:"blackout"}),p=g.players[0],q=g.players[1],h=g.ghost;
 Object.assign(p,{x:0,z:-8,floor:3,light:true});Object.assign(q,{x:0,z:-6,floor:3});
 Object.assign(h,{active:true,x:0,z:-11,floor:3,delay:0,stun:0,power:0});
 const near=fearConditions(g,0);assert(near.nearby&&near.lit&&near.companion);
 const fear=evolve(initialFear(),4,near);assert(fear.level>=.039&&fear.level<=.0601);assert(!fear.breath);
 h.power=4;assert(!fearConditions(g,0).nearby);h.power=0;h.floor=2;assert(!fearConditions(g,0).nearby);
 Object.assign(p,{x:-4,z:-9});Object.assign(h,{x:0,z:-11,floor:3});assert(!fearConditions(g,0).nearby);
 const noDanger=fearConditions(g,0);assert(!noDanger.nearby);assert(evolve(fear,4,noDanger).level===fear.level,"torch-only does not recover");
});
test("last heart raises fear in darkness without changing speed, and light still helps",()=>{
 const g=newGame([0],{careers:{0:"runner"}}),p=g.players[0];Object.assign(p,{x:-4,z:-9,floor:3,lives:1,hits:1,light:false});
 const a=fearConditions(g,0);assert(a.lastHeart&&!a.lit);
 const s=evolve(initialFear(),6,a);assert(Math.abs(s.level-.012)<1e-8);
 p.light=true;assert(Math.abs(evolve(s,2,fearConditions(g,0)).level-.016)<1e-8,"torch alone prevents darkness, not last-heart stress");
});
test("actual host impact sends a one-shot witness token only to visible teammates, not victims, hidden, distant or opposite-floor players, or ghost",()=>{
 const g=newGame([0,1,2,3,4],{ghostSlot:4,rescuePilot:true}),p=g.players[0],q=g.players[1],r=g.players[2],s=g.players[3],h=g.ghost;
 Object.assign(p,{x:0,z:-8,floor:3});Object.assign(q,{x:0,z:-6,floor:3});
 Object.assign(r,{x:0,z:-6,floor:2});Object.assign(s,{x:14.2,z:-11,floor:3});
 Object.assign(h,{active:true,x:0,z:-8.5,floor:3,delay:0,yaw:0});
 h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;step(g,{},.025);
 assert(!p.downed);assert.equal(p.lives,1);assert.equal(witnessSequence(g,1),1);
 assert.equal(witnessSequence(g,0),0);assert.equal(witnessSequence(g,2),0);assert.equal(witnessSequence(g,3),0);
 assert(!Object.hasOwn(stateFor(g,4),"fearWitness"));
 const view=stateFor(g,1);assert.equal(view.fearWitness,1);assert.equal(stateFor(g,2).fearWitness,0);
 const conditions=fearConditions(view,1),first=advanceFear(initialFear(),0,conditions);assert(first.level>=FEAR_RULES.witnessRise);
 const next=advanceFear(first,0,conditions);assert.equal(next.level,first.level);
 const suppressed=advanceFear(initialFear(),0,conditions,{suppress:true});assert.equal(advanceFear(suppressed,0,conditions).level,0);
 const paused=advanceFear(initialFear(),0,conditions,{paused:true});assert.equal(advanceFear(paused,0,conditions).level,0);
});
