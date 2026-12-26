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
