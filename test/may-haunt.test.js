import test from "node:test";
import assert from "node:assert/strict";
import { newGame, stateFor, step } from "../src/game.js";
import { clear, desk, sight } from "../src/floor.js";
import { bit, storageFor } from "../src/storage.js";
import { actionAt } from "../src/story.js";
import { notifyNoteHaunt, tickHaunts, hauntFor, mayVisible, mayAt, hauntCue, HAUNT_RULES, MAY_RULES } from "../src/haunt-events.js";
import { makeMay, poseMay } from "../src/haunt-visuals.js";

function world(number=301){
 const g=newGame([0,1,2],{ghostSlot:2,careers:{0:"runner"}});
 const r=desk(number),p=g.players[0];g.noteRooms=[301,302,303];g.keyRoom=305;
 g.fuses[0].taken=true;g.stage="search";
 Object.assign(p,{x:r.wing+r.side*4.6,z:r.z,floor:Math.floor(number/100),yaw:-r.side*Math.PI/2,pitch:number===201?-1:0,light:false,shield:0});
 Object.assign(g.players[1],{x:14.2,z:-18,floor:p.floor===3?2:3});
 Object.assign(g.ghost,{x:r.wing?0:14.2,z:-2,floor:p.floor,active:true,delay:0});
 if(number===208)Object.assign(p,{x:r.wing+r.side*3.8,z:r.z-2.15});
 g[storageFor(number)]|=bit(number);
 tickHaunts(g,.025);tickHaunts(g,4.2);
 assert.equal(actionAt(g,p)?.kind,"note");
 return g;
}
function read(g){
 const p=g.players[0],action=actionAt(g,p);assert.equal(action.kind,"note");
 step(g,{0:{yaw:p.yaw,pitch:p.pitch,light:false,forward:0,right:0,run:false,use:true}},.025);
 assert(g.notes[action.i]);return action;
}
function faceDoor(g,number=301){const p=g.players[0],r=desk(number);p.yaw+=Math.PI;p.pitch=0; tickHaunts(g,.025);assert.equal(hauntFor(g,0),null);p.x=r.wing+r.side*3.7;p.z=r.z;tickHaunts(g,.025);return hauntFor(g,0);}
test("real note read and turn toward door arms one private May event on either floor",()=>{
 for(const n of [301,201,208]){
   const g=world(n),p=g.players[0];read(g);assert.equal(hauntFor(g,0),null);
   if(n===208){const r=desk(n);Object.assign(p,{x:r.wing+r.side*4.6,z:r.z});}
   const e=faceDoor(g,n);assert.equal(e?.kind,"may",String(n));assert.equal(e.room,n);assert.equal(e.floor,p.floor);
   assert.equal(hauntCue(e).sound,"hauntMayKnock");assert.equal(stateFor(g,1).haunt,null);assert.equal(stateFor(g,2).haunt,null);
   const remote=structuredClone(stateFor(g,0));assert.deepEqual(hauntFor(remote,0),e);assert.equal(hauntFor(remote,1),null);
   assert.equal(mayAt(e),null);tickHaunts(g,1.7);
   const v=mayVisible(g,0);assert(v&&sight(p,v.at));assert(clear(v.at.x,v.at.z,v.at.floor));
   assert.equal(p.lives,2);assert.equal(g.ghost.noises.some(n=>String(n.kind).startsWith("haunt")),false);
 }
});
test("May follows an already published same-wing clue direction, never changes state or emits noises",()=>{
 const g=world();g.installed=2;g.stage="key";g.investigation={teamSize:1,progress:{key:1},records:[]};
 // Solo key's second documented clue is 306, north of room 301.
 const a=read(g);const before=JSON.stringify(g);const e=faceDoor(g);assert(e&&e.toZ<e.fromZ);
 g.players[0].yaw-=Math.PI;g.players[0].x=JSON.parse(before).players[0].x;assert.equal(JSON.stringify(g),before);
 assert(g.notes[a.i]);assert.equal(hauntFor(g,0)?.kind,"may");assert.deepEqual(g.ghost.noises,JSON.parse(before).ghost.noises); // only the original real page interaction
 for(let i=0;i<20;i++){const at=mayAt({...e,age:.7+i*.11});if(at)assert(clear(at.x,at.z,at.floor));}
});
test("no uncollected/forged note, ordinary clue, expired arm, blocked gaze or companion",()=>{
 const g=world();assert.equal(notifyNoteHaunt(g,0,{kind:"note",i:0,number:301}),false);
 assert.equal(notifyNoteHaunt(g,0,{kind:"clue",i:0,number:301}),false);assert.equal(faceDoor(g),null);
 for(const alter of [
  g=>g.players[0].shield=5,g=>g.players[0].hidden=301,g=>g.players[0].camera=0,
  g=>Object.assign(g.players[1],{x:-4.4,z:-2,floor:3}),
  g=>Object.assign(g.ghost,{x:-4.4,z:-2,floor:3}),g=>g.ghost.active=false,
 ]){const g=world();read(g);alter(g);assert.equal(faceDoor(g),null);}
 const expired=world();read(expired);tickHaunts(expired,MAY_RULES.armed+.1);assert.equal(faceDoor(expired),null);
});
test("nearby companion and room exit cancel immediately; no repeat in same match",()=>{
 for(const alter of [
  g=>g.players[0].floor=2,g=>g.players[0].camera=0,g=>g.players[0].hidden=301,
  g=>Object.assign(g.players[1],{x:-4.4,z:-2,floor:3}),g=>g.result="lost",
 ]){const g=world();read(g);assert(faceDoor(g));alter(g);tickHaunts(g,.025);assert.equal(hauntFor(g,0),null);}
 const g=world();const a=read(g);assert(faceDoor(g));tickHaunts(g,4);assert.equal(hauntFor(g,0),null);
 tickHaunts(g,HAUNT_RULES.cooldown);assert.equal(notifyNoteHaunt(g,0,a),false);assert.equal(hauntFor(g,0),null);
});
test("child uses separate reusable arms/legs and a bounded floor pose",()=>{
 const root=makeMay(()=>({part(){},box(){},ball(){},wire(){},finish(){}}));
 assert.equal(root.userData.arms.length,2);assert.equal(root.userData.legs.length,2);
 const at={x:1.25,z:-2,floor:2,yaw:Math.PI,phase:Math.PI/2};
 poseMay(root,at,-3.8);assert(root.position.y>=-3.8&&root.position.y<-3.75);
 assert.notEqual(root.userData.arms[0].rotation.x,root.userData.arms[1].rotation.x);
 assert.notEqual(root.userData.legs[0].rotation.x,root.userData.legs[1].rotation.x);
});

test("May's anonymous child-sized impression never gets the cane x-ray",async()=>{
 const {createVision}=await import("../src/vision.js");
 const {Group,Mesh,Scene,PerspectiveCamera,Vector4}=await import("three");
 const vision=createVision(new Scene(),new PerspectiveCamera(),{pulse:{value:new Vector4()},blind:{value:0}});
 const g=world(),p=g.players[0];p.job="blind";p.power=8;p.echo={x:p.x,z:p.z,floor:p.floor};
 const obj=new Group();obj.userData.blindSize=[.85,1.52,.67];const body=new Mesh();obj.add(body);
 const at={x:-2.7,z:-2,floor:3};
 vision.actor(obj,{players:{},ghost:g.ghost},p,at,false);
 const haze=obj.getObjectByName("blind-impression");assert(haze.visible&&haze.material.depthTest);
 assert.equal(haze.geometry.parameters.height,1.52);assert.equal(body.material.colorWrite,false);
});
