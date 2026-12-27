import assert from "node:assert/strict";
import {step} from "../src/game.js";
import {hospitalClear,elevation,hospitalStairAt} from "../src/hospital-plan.js";
import {height} from "../src/stairs.js";
export function walkStair(game,actor,slot,port,{reverse=false}={}){
  const c=port.core,side=Math.sign(port.x-c.x),floor=actor.floor,dt=.025;
  const stepTo=(x,z)=>{
    for(let i=0;i<360&&Math.hypot(actor.x-x,actor.z-z)>.075;i++){
      const d=Math.hypot(actor.x-x,actor.z-z),oldY=height(actor),oldFloor=actor.floor;
      step(game,{[slot]:{yaw:Math.atan2(actor.x-x,actor.z-z),pitch:0,forward:Math.min(1,d/.13),right:0}},dt);
      assert.ok(!actor.transit,"walking must not create a travel animation");
      assert.ok(hospitalClear(actor.x,actor.z,actor.floor,game));
      assert.ok(Math.abs(height(actor)-oldY)<.25,"discontinuous stair elevation");
      if(actor.floor!==oldFloor)assert.ok(Math.abs(c.dir*(actor.z-c.z))>=4.24,"floor changed off landing");
    }
    assert.ok(Math.hypot(actor.x-x,actor.z-z)<.12,`blocked ${c.id} (${actor.x},${actor.z}) -> (${x},${z}), floor ${actor.floor}`);
  };
  stepTo(c.x+side*1.35,c.z+c.dir*2);
  assert.ok(hospitalStairAt(actor));
  const position=[actor.x,actor.z,height(actor)];
  for(let i=0;i<12;i++)step(game,{[slot]:{yaw:2.4,pitch:.3,forward:0,right:0,use:true}},dt);
  assert.deepEqual([actor.x,actor.z,height(actor)],position,"no forced travel/menu on stairs");
  if(reverse){stepTo(port.x,port.z);assert.equal(actor.floor,floor);return;}
  stepTo(c.x+side*1.35,c.z+c.dir*5.5);
  assert.ok(Math.abs(height(actor)-(elevation(floor)+elevation(port.to))/2)<.01);
  stepTo(c.x-side*1.35,c.z+c.dir*5.5);
  assert.equal(actor.floor,port.to);
  stepTo(port.end.x,port.end.z);
  assert.equal(height(actor),elevation(port.to));
  assert.ok(!hospitalStairAt(actor));
}
