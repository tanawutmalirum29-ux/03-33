import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {createTraceVisual} from "../src/trace-perk-visual.js";

test("guest warning expires even if interpolation repeatedly reuses a stalled snapshot",()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),visual=createTraceVisual(scene,null);
 const self={job:"runner",floor:1,x:0,z:0},view={};
 const warning={seq:1,x:2,z:3,floor:1,remaining:1.5,duration:1.5,v2:true};
 const projection=[warning],guest={dorm:{},traceWarnings:projection};
 const visible=()=>scene.children.filter(q=>q.isGroup&&q.visible).length;
 // Snapshot may first be observed during cutscene/CCTV.
 visual.observe(guest,10);
 visual.update({...guest},self,view,camera,true,10.1);assert.equal(visible(),1);
 visual.update({...guest},self,view,camera,true,11.49);assert.equal(visible(),1);
 visual.update({...guest},self,view,camera,true,11.5);assert.equal(visible(),0);
 visual.update({...guest},self,view,camera,true,20);assert.equal(visible(),0);
 // A newly delivered frame may update its authoritative remaining time;
 // interpolation of its shallow copies does not refresh that local deadline.
 const fresh={...guest,traceWarnings:[{...warning,seq:2,remaining:.25}]};
 visual.update(fresh,self,view,camera,true,21);assert.equal(visible(),1);
 visual.update({...fresh},self,view,camera,true,21.26);assert.equal(visible(),0);
});

test("host warning remains entirely governed by live authoritative channel",()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),visual=createTraceVisual(scene,null);
 const self={job:"runner",floor:1,x:0,z:0};
 const hunter={slot:null,traceChannel:{seq:1,x:2,z:3,floor:1,remaining:1.5,duration:1.5,v2:true}};
 const game={dorm:{},ghost:hunter};
 const visible=()=>scene.children.filter(q=>q.isGroup&&q.visible).length;
 visual.update(game,self,{},camera,true,10);assert.equal(visible(),1);
 visual.update(game,self,{},camera,true,20);assert.equal(visible(),1);
 hunter.traceChannel.remaining=0;visual.update(game,self,{},camera,true,20.1);assert.equal(visible(),0);
});

function incomingBanner(){
 const alert={hidden:true};
 const fx=createTraceVisual(new T.Scene(),{getElementById:id=>id==="traceIncoming"?alert:null});
 return (game,player,t=0)=>{fx.observe(game,t,player);return !alert.hidden;};
}

test("the 3 m Trace alert follows the local body, including in hiding, and either hunter",()=>{
 const shown=incomingBanner(),player={job:"medic",floor:1,x:2,z:4};
 const channel={x:2,z:1,floor:1,remaining:1.5,duration:1.5,seq:2};
 const game={ghost:{traceChannel:{...channel,floor:2,seq:1}},partner:{traceChannel:channel}};
 assert.ok(shown(game,player));
 assert.ok(!shown(game,{...player,z:4.001}));
 assert.ok(!shown(game,{...player,x:4.5,z:3.5}));
 assert.ok(shown(game,{...player,hidden:2,camera:1}));
 assert.ok(!shown(game,{...player,floor:3}));
 assert.ok(!shown(game,{...player,eliminated:true}));
 assert.ok(!shown(game,{...player,escaped:true}));
 assert.ok(!shown(game,{...player,transit:{}}));
 assert.ok(!shown(game,game.ghost));
 assert.ok(!shown(game,null));
 assert.ok(shown(game,player));
 delete game.partner.traceChannel;
 assert.ok(!shown(game,player));
});

test("the hospital alert ends at the same deadline as the circle, even on a stalled connection",()=>{
 const shown=incomingBanner(),player={job:"runner",floor:11,x:2,z:1};
 const w={floor:11,x:2,z:1,remaining:1.5,duration:1.5,seq:1};
 const game={traceWarnings:[w,{...w,x:6,seq:2}]};
 assert.ok(!shown(game,{...player,x:10},10));
 assert.ok(shown({...game},player,11.49));
 assert.ok(!shown({...game},player,11.5));
 assert.ok(shown({traceWarnings:[{...w,seq:3}]},player,14));
 assert.ok(!shown({traceWarnings:[]},player,14.1));
 assert.ok(!shown({traceWarnings:[w],result:{}},player,14.2));
 assert.ok(!shown(null,null,14.3));
});
