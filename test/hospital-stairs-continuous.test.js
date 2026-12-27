import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,step} from '../src/game.js';
import {B,F1,F2,ROOF,cores,levels,hospitalPlans,hospitalClear,hospitalStairAt} from '../src/hospital-plan.js';
import {hospitalObjectiveInput,hospitalHunt} from '../src/hospital-bot.js';
import {distance,sight} from '../src/floor.js';
import {height} from '../src/stairs.js';
const dt=.025;
const place=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const port=(floor,to,core)=>({...hospitalPlans[floor].ports.find(q=>q.kind==='stairs'&&q.to===to&&q.core.id===core),floor});
test('ordinary pilot and hunter AI navigate all stair cores in both directions without a Use request',()=>{
 for(const c of cores)for(const [floor,to] of [[B,F1],[F1,B],[F1,F2],[F2,F1],[F2,ROOF],[ROOF,F2]]){
  const q=port(floor,to,c.id),g=newGame([0],{map:'hospital',ghostSlot:8,questEnabled:false}),p=g.players[0];
  place(p,q);const target={...q.end};
  for(let i=0;i<500&&(p.floor!==to||Math.hypot(p.x-target.x,p.z-target.z)>.12);i++){
   const input=hospitalObjectiveInput(g,0,p,target,dt);
   assert.ok(!input.use,'AI must not request stair use');step(g,{0:input},dt);assert.ok(!p.transit);
  }
  assert.equal(p.floor,to,`${c.id} survivor ${floor}->${to}`);assert.ok(Math.hypot(p.x-target.x,p.z-target.z)<.2,`${c.id} survivor ${floor}->${to} pos ${p.x},${p.z} target ${target.x},${target.z}`);
  const h=newGame([0],{map:'hospital',ghostSlot:8,questEnabled:false}),ghost=h.ghost;
  place(ghost,q);ghost.active=true;ghost.delay=0;ghost.roam={...target};ghost.roamClock=60;
  for(let i=0;i<500&&(ghost.floor!==to||Math.hypot(ghost.x-target.x,ghost.z-target.z)>.92);i++){
    ghost.roam={...target};ghost.roamClock=60;
    hospitalHunt(h,[],dt,1);assert.ok(!ghost.transit);
  }
  assert.equal(ghost.floor,to,`${c.id} hunter ${floor}->${to}`);assert.ok(Math.hypot(ghost.x-target.x,ghost.z-target.z)<1.0);
 }
});
test('landing permits cross-floor sight and hearing only between adjoining lanes of the same physical flight pair',()=>{
 const c=cores[0],p={x:c.x-.7,z:c.z+c.dir*5.5,floor:F1},g={x:c.x+.7,z:p.z,floor:F2};
 assert.ok(hospitalStairAt(p));assert.ok(hospitalClear(p.x,p.z,p.floor));assert.equal(height(p),height(g));
 assert.ok(distance(p,g)<1.5);assert.ok(sight(p,g));
 const wrong={...g,floor:F1};assert.equal(distance(p,wrong),Infinity);assert.equal(sight(p,wrong),false);
 const opposite={...g,z:c.z+c.dir*2};const lower={...p,z:opposite.z};assert.equal(sight(lower,opposite),false);
});
