import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {actionAt,interact} from "../src/story.js";
import {hospitalPlans,hospitalPlan,levels,hospitalClear,closedDoors} from "../src/hospital-plan.js";
import {hospitalTravel,startTravel} from "../src/hospital.js";
import {hospitalPassable} from "../src/floor.js";

const dt=.05,neutral=use=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use});
function fixture(){
  const original=Math.random;let x=2;
  Math.random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
  try{return newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:9,spawnRandom:()=>.5});}
  finally{Math.random=original;}
}
function advance(g,seconds){for(let i=0;i<Math.ceil(seconds/dt);i++)step(g,{},dt);}

test("all 135 active Full shelter prompts admit, conceal, then return a survivor to a collision-clear body tile",()=>{
  let total=0;const initial=fixture();
  assert.equal(levels.reduce((n,f)=>n+hospitalPlans[f].spots.filter(q=>q.kind==="hide").length,0),145);
  for(const f of levels)for(const q of hospitalPlan(initial.hospital,f).spots.filter(s=>s.kind==="hide")){
    const g=fixture(),p=g.players[0];g.installed=2;let approach=null;
    // Position fixtures, not live play: exercise the actual contextual
    // selection and host entry/exit rather than directly setting hidden.
    outer:for(const r of [0,.2,.4,.6,.8,1,1.2])for(let i=0;i<16;i++){
      const a=i*Math.PI/8,at={x:q.x+Math.sin(a)*r,z:q.z+Math.cos(a)*r,floor:f,yaw:a};
      if(!hospitalClear(at.x,at.z,f,g)||!hospitalPassable(at,q.shelter.exit,closedDoors(g,f)))continue;
      Object.assign(p,at);
      const act=actionAt(g,p);
      if(act?.kind==="hide"&&act.point.id===q.id){approach=at;break outer;}
    }
    assert.ok(approach,q.id);
    assert.equal(interact(g,p,true)?.kind,"hide",q.id);
    assert.ok(p.hospitalHide);
    advance(g,p.hospitalHide.duration+dt);
    assert.equal(p.hidden,q.id);
    assert.equal(p.hospitalHide.phase,"hidden");
    step(g,{0:neutral(true)},dt);
    assert.equal(p.hospitalHide?.phase,"exit",q.id);
    advance(g,p.hospitalHide.duration+dt);
    assert.equal(p.hidden,0);assert.equal(p.hospitalHide,undefined);
    assert.ok(hospitalClear(p.x,p.z,p.floor,g),q.id);
    total++;
  }
  assert.equal(total,135);
});
test("all vent and ramp host transitions land on safe body tiles; hunters cannot use vents",()=>{
  let total=0,denied=0;
  for(const f of levels)for(const q0 of hospitalPlans[f].ports.filter(p=>p.kind==="vent"||p.kind==="ramp"))for(const role of [0,9]){
    const g=fixture();g.installed=2;
    const p=role===9?g.ghost:g.players[0],q={...q0,floor:f};
    Object.assign(p,{x:q.x,z:q.z,floor:f});
    g.ghost.active=true;g.ghost.delay=0;
    if(role===9&&q.kind==="vent"){
      assert.equal(startTravel(g,p,true),false);denied++;continue;
    }
    assert.equal(hospitalTravel(g,p)?.kind,q.kind);
    assert.ok(startTravel(g,p,true));
    advance(g,p.transit.duration+.15);
    assert.equal(p.transit,undefined);assert.equal(p.floor,q.end.floor);
    assert.ok(Math.hypot(p.x-q.end.x,p.z-q.end.z)<.001);
    assert.ok(hospitalClear(p.x,p.z,p.floor,g));
    total++;
  }
  assert.equal(total,16);assert.equal(denied,8); // four two-way ducts and four ramp ends for both roles
});
