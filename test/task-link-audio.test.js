import test from "node:test";
import assert from "node:assert/strict";
import {taskLinkSoundCues,ownTaskLinkAudio} from "../src/task-link-audio.js";
const silence={id:null,active:false,sent:0,shock:0};
const joined={id:"0:a:b",active:true,sent:0,shock:0};
const pulses={...joined,sent:1};
test("engineer link connect + each earned assistance cue plays only on transition",()=>{
 assert.deepEqual(taskLinkSoundCues(silence,joined),["taskLinkJoin"]);
 assert.deepEqual(taskLinkSoundCues(joined,joined),[]);
 assert.deepEqual(taskLinkSoundCues(joined,pulses),["taskLinkPulse"]);
 assert.deepEqual(taskLinkSoundCues(pulses,pulses),[]);
 assert.deepEqual(taskLinkSoundCues(pulses,{...pulses,sent:2,active:false}),["taskLinkPulse","taskLinkBreak"]);
});
test("shock emits one distinct electrical arc, not duplicate break sound; no replay while cooldown ages",()=>{
 const shocked={...pulses,active:false,shock:5};
 assert.deepEqual(taskLinkSoundCues(pulses,shocked),["taskLinkShock"]);
 assert.deepEqual(taskLinkSoundCues(shocked,{...shocked,shock:4.99}),[]);
 assert.deepEqual(taskLinkSoundCues(shocked,silence),[]);
});
test("local audio looks only at the owning engineer and does not query remote links for a hunter",()=>{
 const actor={job:"engineer"},ghost={type:"warden"},game={players:{0:actor}};
 let calls=0;const view=(world,slot,options)=>{calls++;assert.equal(slot,"0");assert(options.presentationOnly);return {links:[
  {owner:1,source:{id:"other"},target:{id:"foo"},applied:2},
  {owner:0,source:{id:"a"},target:{id:"b"},applied:1}],shock:0};};
 assert.equal(ownTaskLinkAudio(game,ghost,true,view),null);assert.equal(calls,0);
 assert.deepEqual(ownTaskLinkAudio(game,actor,false,view),pulses);assert.equal(calls,1);
});
