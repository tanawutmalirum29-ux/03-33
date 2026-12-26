import test from "node:test";
import assert from "node:assert/strict";
import {expireRemoteInput,expireRemoteInputs,noteRemoteInput,REMOTE_INPUT_TTL_MS} from "../src/remote-input.js";
import {newGame,step} from "../src/game.js";
test("remote hospital receipt timeout discards stale movement and pending edges before merge, never host slot",()=>{
 const times=new Map(),i={0:{forward:1},1:{forward:1,use:true,attack:true},2:{right:1}};
 noteRemoteInput(times,1,100);noteRemoteInput(times,2,400);
 expireRemoteInputs(i,times,100+REMOTE_INPUT_TTL_MS);
 assert.ok(i[1]);assert.ok(i[2]);assert.ok(i[0]);
 assert.ok(expireRemoteInput(i,times,1,601));
 assert.equal(i[1],undefined);
 assert.ok(i[2]);assert.ok(i[0]);
 // Fresh packet merges nothing with expired use/attack; receipt reset uses host time.
 noteRemoteInput(times,1,601);i[1]={forward:0,use:false};
 expireRemoteInputs(i,times,650);assert.equal(i[1].use,false);
 assert.equal(i[1].attack,undefined);
});
test("actual host engine movement stops after missing remote packets and resumes on a fresh packet",()=>{
 const g=newGame([0,1],{map:"hospital",ghostSlot:null});
 const p=g.players[1];Object.assign(p,{x:0,z:0,floor:11,yaw:0});
 const i={1:{yaw:0,pitch:0,forward:1,right:0,run:false,light:true,lightLife:p.lightLife||0}},t=new Map();
 noteRemoteInput(t,1,0);
 for(let n=0;n<20;n++)step(g,i,.025);
 const z=p.z;assert(z<0);
 // Test receipt expiration at 501ms; no synthetic movement input.
 expireRemoteInputs(i,t,501);
 for(let n=0;n<80;n++)step(g,i,.025);
 assert.equal(p.z,z);assert.equal(p.motion,0);
 assert.equal(p.light,true);
 i[1]={yaw:0,pitch:0,forward:1,right:0,run:false,light:true,lightLife:p.lightLife||0};
 noteRemoteInput(t,1,2501);expireRemoteInputs(i,t,2502);step(g,i,.025);
 assert.ok(p.z<z);
});
