import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,stateFor,removePlayer } from "../src/game.js";
import { hospitalPlans,levels,hospitalClear } from "../src/hospital-plan.js";
import { actionAt,interact } from "../src/story.js";
import { distance,sight } from "../src/floor.js";
import { hospitalHideVisual,hospitalInspect } from "../src/hospital-hide-motion.js";
import { beginGhostInteraction,tickGhostInteraction } from "../src/ghost-interact.js";
import { attackYaw } from "../src/ghost-combat.js";
const input=(extra={})=>({yaw:0,pitch:0,forward:0,right:0,light:false,...extra});
const round=()=>newGame([0,1,2,3],{map:"hospital",ghostSlot:2,secondGhost:{slot:3,type:"doll"}});
const place=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const spot=kind=>levels.flatMap(f=>hospitalPlans[f].spots).find(q=>q.kind==="hide"&&q.shelter?.kind===kind);
function advance(g,t,map={}){
  for(let i=0;i<Math.ceil(t/.025);i++)step(g,Object.fromEntries(Object.entries(map).map(([slot,v])=>[slot,{...v}])),.025);
}
function enter(g,p,q){place(p,q);assert.equal(interact(g,p,true)?.kind,"hide");assert.equal(p.hospitalHide.phase,"enter");assert.equal(p.hidden,0);}
function hide(g,p,q){enter(g,p,q);advance(g,p.hospitalHide.duration+.025);assert.equal(p.hospitalHide.phase,"hidden");assert.equal(p.hidden,q.id);}
test("bed, car and cupboard use deterministic crouch/slide/door curves and fixed inside eye heights",()=>{
 for(const kind of ["bed","car","shelf"]){
  const g=round(),p=g.players[0],q=spot(kind);enter(g,p,q);const h=p.hospitalHide,initial=hospitalHideVisual(h);
  const midway=hospitalHideVisual({...h,remaining:h.duration*.45}),end=hospitalHideVisual({...h,phase:"hidden",remaining:0});
  assert.equal(initial.eye,1.57);assert.equal(initial.slide,0);assert.equal(end.x,h.x);assert.equal(end.z,h.z);
  assert.equal(end.eye,h.eye);assert.equal(end.door,0);assert.ok(midway.bend>.9);
  if(kind==="shelf"){assert.ok(midway.door>.90);assert.equal(midway.crawl,0);}
  else {assert.ok(midway.crawl>.9);assert.ok(end.eye<.40);}
  const ex={...h,phase:"exit",remaining:h.duration*.55};
  const leaving=hospitalHideVisual(ex);assert.ok(leaving.slide>0&&leaving.slide<1);
  const out=hospitalHideVisual({...ex,remaining:0});assert.equal(out.slide,0);assert.equal(out.eye,1.57);
  assert.equal(out.x,h.exit.x);assert.equal(out.z,h.exit.z);
 }
});
test("reserved entry is vulnerable, ignores stale actions, and concealment stays private to both hunters",()=>{
 const g=round(),p=g.players[0],other=g.players[1],q=spot("bed");
 enter(g,p,q);const initial=p.items.map(i=>({...i})),duration=p.hospitalHide.duration;
 place(other,q);assert.equal(interact(g,other,true),undefined);
 assert.equal(actionAt(g,p).kind,"busy");
 advance(g,duration*.55,{0:input({forward:1,right:1,run:true,light:true,skill:true,ward:true,drop:p.items[0].id,use:true})});
 assert.equal(p.hidden,0);assert.equal(p.hospitalHide.phase,"enter");assert.ok(hospitalClear(p.x,p.z,p.floor,g));
 assert.deepEqual(p.items,initial);assert.equal(p.light,false);
 advance(g,duration*.55);
 assert.equal(p.hidden,q.id);
 assert.deepEqual(stateFor(g,2).players[0],{hidden:true});
 assert.deepEqual(stateFor(g,3).players[0],{hidden:true});
 step(g,{0:input({use:true})},.025);assert.equal(p.hidden,0);assert.equal(p.hospitalHide.phase,"exit");
 const before={x:p.x,z:p.z},exitTime=p.hospitalHide.duration;
 advance(g,exitTime*.55,{0:input({use:true,forward:1,run:true,drop:p.items[0].id,skill:true})});
 assert.deepEqual({x:p.x,z:p.z},before);assert.equal(p.hospitalHide.phase,"exit");
 assert.deepEqual(p.items,initial);assert.ok(hospitalClear(p.x,p.z,p.floor,g));
 advance(g,exitTime*.55);assert.equal(p.hospitalHide,undefined);
 assert.equal(actionAt(g,p)?.kind,"hide");
});
test("actual ghost melee interrupts entry and exit, never grants relocation or free hiding",()=>{
 for(const phase of ["enter","exit"]){
  const g=round(),p=g.players[0],q=spot("bed"),hunter=g.ghost;
  if(phase==="enter")enter(g,p,q);
  else {hide(g,p,q);step(g,{0:input({use:true})},.025);}
  let seen;
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,at={x:p.x+Math.cos(a)*1.2,z:p.z+Math.sin(a)*1.2,floor:p.floor};
    if(hospitalClear(at.x,at.z,at.floor,g)&&sight(at,p,g)){seen=at;break;}
  }
  assert.ok(seen);place(hunter,seen);hunter.active=true;hunter.delay=0;
  const yaw=attackYaw(hunter,p)-Math.PI;
  step(g,{2:input({yaw,attack:true})},.025);
  advance(g,.65,{2:input({yaw})});
  assert.equal(p.lives,1,phase);
  assert.equal(p.hidden,0);assert.equal(p.hospitalHide,undefined);
  assert.ok(hospitalClear(p.x,p.z,p.floor,g));assert.ok(distance(p,seen)<2.0);
 }
});
test("inspection bends ghost, is cancellable without revealing occupants, and forces slow vulnerable exit",()=>{
 for(const slot of [2,3]){
  const g=round(),p=g.players[0],q=spot("shelf"),hunter=slot===2?g.ghost:g.partner;
  hide(g,p,q);place(hunter,q);hunter.active=true;hunter.delay=0;
  assert.ok(beginGhostInteraction(g,hunter,true));assert.equal(hospitalInspect(hunter.wardrobeSearch),0);
  tickGhostInteraction(g,hunter,.5);assert.ok(hospitalInspect(hunter.wardrobeSearch)>.75);
  tickGhostInteraction(g,hunter,.025,input({forward:1}));assert.equal(hunter.wardrobeSearch,undefined);
  assert.equal(p.hidden,q.id);
  assert.ok(beginGhostInteraction(g,hunter,true));
  tickGhostInteraction(g,hunter,1.25);assert.equal(p.hidden,0);
  assert.equal(p.hospitalHide.phase,"exit");assert.equal(p.ejections,1);assert.ok(hospitalClear(p.x,p.z,p.floor,g));
  advance(g,p.hospitalHide.duration+.025);assert.equal(p.hospitalHide,undefined);
 }
});
test("disconnect and timeout recover items and never leave a body trapped within a shelter",()=>{
 const g=round(),p=g.players[0],q=spot("car");
 hide(g,p,q);const light=p.items.find(i=>i.type==="light").id,ids=p.items.filter(i=>i.type!=="light").map(i=>i.id);removePlayer(g,0);assert.ok(!g.drops.some(d=>d.item.id===light));
 for(const id of ids){const d=g.drops.find(d=>d.item.id===id);assert.ok(d);assert.ok(hospitalClear(d.x,d.z,d.floor,g));}
 const h=round(),actor=h.players[0],site=spot("bed");
 hide(h,actor,site);actor.hideTime=actor.quiet+6-.02;step(h,{},.025);
 assert.equal(actor.hidden,0);assert.equal(actor.ejections,1);assert.equal(actor.hospitalHide.phase,"exit");
});
