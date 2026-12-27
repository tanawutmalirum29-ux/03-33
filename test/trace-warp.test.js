import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {createTraceVisual} from "../src/trace-perk-visual.js";
import {height} from "../src/stairs.js";

function fixture(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),fx=createTraceVisual(scene,null);
  const g={slot:1,hearts:4,floor:1,v2:true,x:8,z:5,perk:"trace",traceArrivalSeq:0};
  const game={dorm:{},ghost:g};
  const models=[new T.Group(),new T.Group()];
  function draw(t,{owner=true,quiet=false,allowed=true}={}){
    const self=owner?g:{job:"runner",floor:1,x:8,z:9};
    fx.update(game,self,{reduceHaunt:quiet,suppressHaunt:owner},camera,allowed,t);
    for(const [i,h] of [game.ghost,game.partner].entries()){
      if(!h)continue;
      const model=models[i];
      model.position.set(h.x,height(h),h.z);
      model.rotation.set(0,0,0);
      fx.body(i,h,model,owner&&i===0,t);
    }
  }
  const visible=name=>scene.children.filter(q=>q.name==="trace."+name&&q.visible);
  return {game,g,fx,draw,visible,model:models[0]};
}
const cast=()=>({x:11,z:-13.87,floor:1,seq:1,duration:1.5,remaining:.2,v2:true});

test("Trace does not start a landing when a channel ends without host confirmation",()=>{
  const {g,draw,visible,model}=fixture();
  g.traceChannel=cast();
  draw(2);
  assert.ok(model.position.y>height(g));
  assert.equal(visible("edge").length,1);
  assert.equal(visible("warning").length,1);
  draw(2.01,{owner:false});
  assert.equal(visible("edge").length,0);
  assert.equal(visible("hunter").length,0);
  assert.equal(visible("warning").length,1);
  delete g.traceChannel;
  draw(2.2);
  assert.equal(visible("hunter").length+visible("warning").length,0);
  assert.equal(model.position.y,height(g));
});

test("Trace drops once, plants the ring at the accepted landing and lets the hunter move off it",()=>{
  const {g,draw,visible,model}=fixture();
  g.traceChannel=cast();draw(0);
  delete g.traceChannel;
  Object.assign(g,{x:10.22,z:-13.87,traceArrivalSeq:1});
  draw(.2);
  assert.ok(model.position.y-height(g)>.25);
  assert.equal(visible("hunter")[0].position.x,10.22);
  g.x+=.8;draw(.54);
  assert.equal(visible("hunter")[0].position.x,10.22);
  assert.equal(model.position.x,g.x);
  assert.equal(model.position.y,height(g));
  assert.ok(model.rotation.x>0);
  draw(1.1);
  assert.equal(visible("hunter").length+visible("edge").length,0);
  draw(3);assert.equal(visible("hunter").length,0);
});

test("Trace has independent landing records for both hunters and respects hidden and reduced effects",()=>{
  const {g,game,draw,visible,model}=fixture();
  game.partner={...g,slot:2,x:4};
  draw(0);
  g.traceArrivalSeq=game.partner.traceArrivalSeq=1;
  draw(.1,{owner:false});
  assert.deepEqual(visible("hunter").map(q=>q.position.x),[8,4]);
  assert.equal(visible("edge").length,0);
  model.visible=false;draw(.11,{owner:false});
  assert.deepEqual(visible("hunter").map(q=>q.position.x),[4]);
  model.visible=true;draw(.12,{quiet:true});
  assert.equal(visible("edge").length,0);
  assert.equal(model.position.y,height(g));
  assert.ok(visible("hunter").every(q=>q.children.filter(n=>n.visible).length===1));
  draw(.13,{allowed:false});
  assert.equal(visible("hunter").length,0);
  game.result={};draw(.2);
  assert.equal(visible("hunter").length,0);
});

test("Trace never replays history after joining, respawning, reappearing or changing rounds",()=>{
  const {g,draw,visible,fx}=fixture();
  g.traceArrivalSeq=4;draw(0);
  assert.equal(visible("hunter").length,0);
  g.respawnSeq=1;g.traceArrivalSeq++;draw(.1);
  assert.equal(visible("hunter").length,0);
  g.obscured=true;draw(.2);
  g.obscured=false;g.traceArrivalSeq++;draw(.3);
  assert.equal(visible("hunter").length,0);
  fx.observe(null,.4);g.traceArrivalSeq++;draw(.5);
  assert.equal(visible("hunter").length,0);
});
