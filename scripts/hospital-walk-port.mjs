// Continue a walk from an actual landing. Lifts must be called and
// physically boarded. Only a ramp or vent starts travel at the prompt.
import assert from "node:assert/strict";
import {step} from "../src/game.js";
import {hospitalClear} from "../src/hospital-plan.js";
import {hospitalTravel,startTravel,liftDoorOpen} from "../src/hospital.js";
import {walkStair} from "../test/hospital-stairs-walk-fixture.js";

export function walkPort(g,p,slot,q,destination){
  const dt=.025;
  if(q.kind==="stairs"){
    walkStair(g,p,slot,q);
    assert.equal(p.floor,q.to);
    return "arrived";
  }
  if(q.kind==="vent"&&slot){
    assert.equal(startTravel(g,p,true),false);
    return "denied";
  }
  if(q.kind==="lift"||q.kind==="ramp"){
    assert.equal(hospitalTravel(g,p)?.kind,"locked");
    g.installed=2;
  }
  assert.equal(hospitalTravel(g,p)?.port,q);
  if(q.kind==="lift"){
    assert.equal(startTravel(g,p,"lift:"+destination),false);
    const open=()=>liftDoorOpen(g.hospital,q.id,p.floor)===1;
    if(!open())assert(startTravel(g,p,true));
    for(let i=0;i<600&&!open();i++)step(g,{},dt);
    assert(open());
    for(let i=0;i<90&&p.z<25;i++){
      step(g,{[slot]:{yaw:Math.PI,pitch:0,forward:1,right:0}},dt);
      assert(hospitalClear(p.x,p.z,p.floor,g));
    }
    assert.equal(hospitalTravel(g,p)?.kind,"lift");
    assert.equal(hospitalTravel(g,p)?.port,q);
  }
  assert(startTravel(g,p,q.kind==="lift"?"lift:"+destination:true));
  for(let i=0;i<700&&p.transit;i++)step(g,{},dt);
  assert(!p.transit&&p.floor===(q.end?.floor??destination)&&hospitalClear(p.x,p.z,p.floor,g));
  if(q.kind==="vent"){
    assert.equal(p.yaw,-q.dir*Math.PI/2);
    assert.equal(hospitalTravel(g,p).port.dir,-q.dir);
  }
  return "arrived";
}
