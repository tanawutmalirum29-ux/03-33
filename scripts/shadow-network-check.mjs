import assert from "node:assert/strict";
import {step,stateFor} from "../src/game.js";
import {shadowCells,inShadowZone,inspectShadowDash} from "../src/shadow-zone.js";
export async function runShadowNetwork({game,host,guests,inputs,until,signalCounts}){
 await until(()=>[host,...guests.map(c=>c.lobby)].every(l=>l.socket.readyState===3));
 const before=signalCounts(),g=game.ghost,owner=guests.find(c=>c.slot===g.slot),victim=game.players[1],viewer=guests.find(c=>c.slot===1);
 assert(owner);assert(viewer);Object.assign(g,{type:"shadow",active:true,delay:0,wakeRemaining:0,skillLock:0,stun:0,recharge:0});
 Object.assign(game.partner,{active:true,delay:999,wakeRemaining:0});
 let lane;
 for(const p of shadowCells(game,g,{radius:7}).slice(0,4000)){
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])if(inShadowZone(game,p)&&(()=>{const r=inspectShadowDash(game,p,yaw);return r.success&&!r.slid&&Math.abs(r.distance-1.8)<1e-6})()){lane={x:p.x,z:p.z,floor:p.floor,yaw};break;}
  if(lane)break;
 }
 assert(lane);Object.assign(g,lane);const start={x:g.x,z:g.z,floor:g.floor};const idle={yaw:g.yaw-Math.PI,pitch:0,forward:0,right:0,run:false,light:false};
 // Place a survivor on the proven lane: a dash must not hit them.
 Object.assign(victim,{...start,lives:2,hits:0,shield:0});let now=performance.now();
 async function pulse(extra={}){
  inputs[0]={...idle};owner.lobby.send({type:"input",input:{...idle,...extra}});await Promise.resolve();step(game,inputs,.025);now+=25;
  for(const c of [owner,viewer])host.send({type:"frame",game:stateFor(game,c.slot)},c.slot,now);
  await Promise.resolve();await Promise.resolve();
 }
 const near=game.hospital?{x:42.585,z:-16.92,floor:12}:{x:4.42,z:-13.8,floor:2};
 const far=game.hospital?{...near,x:42.586}:{...near,x:4.419};
 Object.assign(g,near);await pulse({skill:true,x:999,z:999,shadowTarget:{x:0,z:0}});assert(g.shadowRush?.entry);
 for(let i=0;i<6;i++)await pulse();
 assert(g.shadowActive&&g.shadowLastDash?.entry&&g.shadowLastDash.success&&g.recharge===0);
 assert(Math.hypot(g.x-near.x,g.z-near.z)<=1.5);assert(owner.frames.some(f=>f.game.ghost.shadowRush?.entry));
 const entryDistance=g.shadowLastDash.distance;
 await pulse({use:"shadow:cancel"});Object.assign(g,far,{recharge:0,shadowReform:0,shadowGap:0});
 await pulse({skill:true});assert.equal(g.shadowReason,"no-near-wall");assert(!g.shadowActive);assert(g.recharge>=19.9);assert.equal(g.x,far.x);
 Object.assign(g,lane,{recharge:0,shadowReform:0,shadowGap:0});
 await pulse({skill:true});assert(g.shadowActive);
 await pulse({use:"shadow:dash",x:999,z:999,shadowLastDash:{success:false}});
 for(let i=0;i<5;i++)await pulse();
 assert(g.shadowActive);assert(g.shadowLastDash?.success);assert(Math.abs(g.shadowLastDash.distance-1.8)<1e-6);assert.equal(victim.lives,2);
 assert(owner.frames.some(f=>f.game.ghost.shadowActive));
 assert(owner.frames.every(f=>f.game.ghost.shadowLastDash===undefined));
 assert(viewer.frames.every(f=>f.game.ghost.shadowLastDash===undefined));
 await pulse({use:"shadow:cancel"});assert(!g.shadowActive);assert(g.shadowReform>0);assert(g.recharge>=19.9);
 for(let i=0;i<12;i++)await pulse();assert.equal(g.shadowReform,0);
 assert(owner.frames.some(f=>f.game.ghost.recharge>19));
 const at=game.hospital?{x:45.95,z:-29.35,floor:12,yaw:Math.PI/12}:{x:-3.95,z:-15.55,floor:2,yaw:Math.PI/3};
 Object.assign(g,at,{recharge:0,shadowReform:0,shadowGap:0});await pulse({skill:true,yaw:at.yaw-Math.PI});assert(g.shadowActive);
 for(let i=0;i<20;i++){await pulse({yaw:at.yaw-Math.PI,forward:1});assert(g.shadowActive);assert(inShadowZone(game,g));}
 const slideDistance=Math.hypot(g.x-at.x,g.z-at.z);assert(slideDistance>.5);assert.equal(g.recharge,0);
 await pulse({yaw:at.yaw-Math.PI,forward:1,attack:true});assert(!g.shadowActive&&g.shadowReform>0&&!g.attack);
 for(let i=0;i<10;i++)await pulse({yaw:at.yaw-Math.PI});assert.equal(g.attack?.phase,"windup");
 const chain=game.hospital?{x:44.45,z:-32.55,floor:12,yaw:Math.PI}:{x:-7.95,z:-14.15,floor:2,yaw:Math.PI*3/2};
 Object.assign(g,chain,{recharge:0,shadowReform:0,shadowGap:0,attack:null,windup:0});
 await pulse({skill:true,yaw:chain.yaw-Math.PI});assert(g.shadowActive);
 const held={yaw:chain.yaw-Math.PI,right:-1,shadowHold:true};
 await pulse({...held,use:"shadow:dash"});for(let i=0;i<5;i++)await pulse(held);
 assert(g.shadowLastDash.success);const stop={x:g.x,z:g.z};
 for(let i=0;i<4;i++){await pulse(held);assert(Math.hypot(g.x-stop.x,g.z-stop.z)<1e-8);}
 for(let i=0;i<6;i++)await pulse(held);assert(g.shadowLastDash.success&&g.shadowActive);
 for(let i=0;i<5;i++)await pulse({yaw:chain.yaw-Math.PI});assert(!g.shadowRush);
 assert.deepEqual(signalCounts(),before);
 console.log("SHADOW_NETWORK_PASS",JSON.stringify({map:game.hospital?"hospital":"dorm",connections:guests.length+1,entryDistance,farCooldown:true,slideDistance,attackFromShadow:true,heldWalkGapDrift:0,chainAccepted:true,distance:g.shadowLastDash.distance,success:g.shadowLastDash.success,lives:victim.lives,cooldown:g.recharge,extraSignalingRequests:0,extraSignalingSends:0}));
}
