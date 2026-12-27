import assert from "node:assert/strict";
import {step,stateFor} from "../src/game.js";
import {takeMedkitCache} from "../src/medkit-cache.js";
export async function runFirstAidNetwork({game,host,guests,inputs,until,signalCounts}){
  // 10 real Lobby instances, room signaling sockets closed, only the
  // ordered RTC transport surrogate carries first-aid traffic.
  await until(()=>[host,...guests.map(c=>c.lobby)].every(l=>l.socket.readyState===3));
  const before=signalCounts();
  const m=game.players[1],q=game.players[2],medic=guests.find(c=>c.slot===1),patient=guests.find(c=>c.slot===2);
  const ghostClients=guests.filter(c=>[game.ghost.slot,game.partner.slot].includes(c.slot));
  const at=game.hospital?{x:0,z:.4,floor:11}:{x:0,z:14,floor:1};
  Object.assign(m,at,{job:"medic"});Object.assign(q,at,{x:.7,lives:1,hits:1,downCount:2});
  for(const g of [game.ghost,game.partner])Object.assign(g,{active:true,delay:999,wakeRemaining:0});
  assert(takeMedkitCache(game,m,game.firstAid.points[0]));const item=m.items.find(i=>i.type==="medkit");
  const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
  let now=performance.now(),steps=0;
  async function pulse(a={},b={}){
   inputs[0]={...idle};medic.lobby.send({type:"input",input:{...idle,...a}});patient.lobby.send({type:"input",input:{...idle,...b}});
   await Promise.resolve();step(game,inputs,.05);now+=50;steps++;
   if(steps%2===0){for(const c of [medic,patient,...ghostClients])host.send({type:"frame",game:stateFor(game,c.slot)},c.slot,now);}
   await Promise.resolve();await Promise.resolve();
  }
  const start=()=>pulse({use:"heal:start:2:"+item.id});
  await start();assert(m.firstAidPose&&q.firstAidPose);
  for(let i=0;i<40;i++)await pulse();
  await pulse({}, {forward:1});assert(!m.firstAidPose&&!q.firstAidPose);
  const saved=game.firstAid.progress["2:"+item.id];assert(saved>=1.9&&saved<=2.1);
  await start();assert(m.firstAidPose.progress>=saved);
  for(let i=0;i<200&&!m.firstAidPose.challenge;i++)await pulse();
  assert(m.firstAidPose.challenge);await pulse({}, {use:"heal:cancel"});assert(!m.firstAidPose);
  assert(game.questFailures.length===1);await pulse();await pulse();
  for(const h of ghostClients){assert(h.frames.some(f=>f.game.questFailures?.length===1));assert(h.frames.every(f=>f.game.firstAid===undefined));}
  // Direct inventory/progress/heart fields sent by the guest are discarded.
  await pulse({use:"heal:success:2",lives:2,progress:60,items:[]});assert.equal(q.lives,1);assert(m.items.includes(item));
  for(let i=0;i<40;i++)await pulse();
  await start();assert(m.firstAidPose);
  let successes=0,lastSeq=0;
  for(let i=0;i<2000&&q.lives<2;i++){
   const c=medic.frames.at(-1)?.game.players[1].firstAidPose?.challenge;
   if(c&&c.seq!==lastSeq&&c.elapsed/1.8>=c.start+.04&&c.elapsed/1.8<c.end-.045){lastSeq=c.seq;successes++;await pulse({use:"heal:hit:"+c.seq});}
   else await pulse();
  }
  await pulse();await pulse();
  assert.equal(q.lives,2);assert.equal(q.downCount,2);assert(!m.items.includes(item));
  assert(patient.frames.some(f=>f.game.players[2].lives===2));
  assert(medic.frames.some(f=>f.game.players[1].firstAidPose?.role==="medic"));
  assert(successes>0);const after=signalCounts();assert.deepEqual(after,before);
  console.log("FIRST_AID_NETWORK_PASS",JSON.stringify({map:game.hospital?"hospital":"dorm",connections:guests.length+1,guestMedic:1,guestPatient:2,successes,simulatedSeconds:steps*.05,lives:q.lives,downCount:q.downCount,extraSignalingRequests:after.signalRequests-before.signalRequests,extraSignalingSends:after.signalSends-before.signalSends}));
}
