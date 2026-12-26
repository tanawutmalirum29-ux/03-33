import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {voiceActivityFor,speechEchoes,sanitizeSpeakers} from "../src/voice-activity.js";
import {createVision} from "../src/vision.js";
import {Scene,PerspectiveCamera,Vector4,Group,Mesh} from "three";
import {sight} from "../src/floor.js";

const samples=[{slot:0,level:.12},{slot:1,level:.12},{slot:2,level:.1},{slot:3,level:.9}];
function scenario(job="blind"){
 const game=newGame([0,1,2,3],{ghostSlot:2,botSlots:[3],careers:{0:job}});
 Object.assign(game.players[0],{x:0,z:-6,floor:3});
 Object.assign(game.players[1],{x:0,z:-9,floor:3});
 Object.assign(game.players[3],{x:0,z:-7,floor:3});
 Object.assign(game.ghost,{x:0,z:-8,floor:3,active:true,delay:0});
 return game;
}
test("lobby indicators are speaking slots only, game packets are audience-filtered and anonymous by slot",()=>{
 const g=scenario();
 assert.deepEqual(voiceActivityFor(null,0,samples,[0,1,2]).map(s=>s.slot),[0,1,2]);
 const a=voiceActivityFor(g,0,samples,[0,1,2,3]);
 assert.deepEqual(a.map(s=>s.slot),[1,2]);assert(a.every(s=>Object.keys(s).length===2));
 g.players[1].hidden=301;assert.deepEqual(voiceActivityFor(g,0,samples,[0,1,2]).map(s=>s.slot),[2]);
 g.players[0].hidden=302;assert.deepEqual(voiceActivityFor(g,0,samples,[0,1,2]),[]);
 g.players[0].hidden=0;g.players[0].eliminated=true;assert.deepEqual(voiceActivityFor(g,0,samples,[0,1,2]),[]);
 assert.deepEqual(sanitizeSpeakers([{slot:1,level:2,x:1},{slot:1,level:1},{slot:12,level:2},{slot:2,level:42}]),[{slot:1,level:2}]);
});
test("speech echo is audible and local only: no hidden, distant, other-floor, bot or inactive ghost disclosure",()=>{
 const g=scenario(),p=g.players[0],speaker=g.players[1];
 const a=voiceActivityFor(g,0,samples,[0,1,2,3]),e=speechEchoes(g,p,a);
 assert.deepEqual(e.map(x=>x.slot),[1,2]);
 assert(e.every(v=>v.radius>=3&&v.radius<=4.4+1e-8));
 assert.equal(speechEchoes(g,g.players[1],a).length,0);
 speaker.floor=2;assert(!speechEchoes(g,p,a).some(s=>s.slot===1));
 speaker.floor=3;speaker.z=-19;assert(!speechEchoes(g,p,a).some(s=>s.slot===1));
 speaker.z=-9;speaker.hidden=301;assert(!speechEchoes(g,p,a).some(s=>s.slot===1));
 g.ghost.active=false;assert.equal(speechEchoes(g,p,a).length,0);
});
test("ghost receives voice indicator only for visible human, normal names remain sight-gated",()=>{
 const g=scenario("runner");
 assert(voiceActivityFor(g,2,samples,[0,1,2]).some(s=>s.slot===1));
 g.players[1].z=-17;assert(!voiceActivityFor(g,2,samples,[0,1,2]).some(s=>s.slot===1));
 g.players[1].z=-9;g.players[1].x=4;
 assert.equal(sight(g.players[0],g.players[1]),false);
 assert(!voiceActivityFor(g,0,samples,[0,1,2]).some(s=>s.slot===1));
 g.players[0].job="blind";
 const audible=voiceActivityFor(g,0,samples,[0,1,2]);
 assert(audible.some(s=>s.slot===1));
 assert(speechEchoes(g,g.players[0],audible).some(s=>s.slot===1));
});
test("audible blind speech updates local wall uniforms and only the speaking silhouette; stop clears them",()=>{
 const g=scenario(),p=g.players[0],speaker=g.players[1];
 const u={pulse:{value:new Vector4()},blind:{value:0}};
 const v=createVision(new Scene(),new PerspectiveCamera(),u);
 const e=speechEchoes(g,p,voiceActivityFor(g,0,samples,[0,1,2]));v.update(p,e);
 assert.equal(u.voicePulses.value[0].x,speaker.x);assert(u.voicePulses.value[0].w>0);
 const obj=new Group(),mesh=new Mesh();obj.add(mesh);
 v.actor(obj,g,p,speaker,false,true);assert(obj.visible&&mesh.material.colorWrite);
 assert(!mesh.material.depthTest);
 v.update(p,[]);assert(u.voicePulses.value.every(v=>v.w===0));
 v.actor(obj,g,p,speaker,false,false);assert(obj.getObjectByName("blind-impression").visible);assert(mesh.material.depthTest&&mesh.material.opacity<1);
 v.update(null);assert(u.voicePulses.value.every(v=>v.w===0));
});
