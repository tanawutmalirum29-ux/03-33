import {runShadowNetwork} from "./shadow-network-check.mjs";
// Local integration: real Dorm V2 Lobby and Durable Object signaling, 10
// separate connected participants, ordered RTC data-channel surrogate.
// Physical WAN, microphone media and native ICE are not covered.
import {build} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import assert from "node:assert/strict";
import {setMaxListeners} from "node:events";
import {Lobby} from "../src/online.js";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {target} from "../src/dorm-quests.js";
import {solveDormView} from "../src/dorm-ai.js";
import {clear} from "../src/floor.js";
import {actionAt} from "../src/story.js";
import {createHash} from "node:crypto";
import {runFirstAidNetwork} from "./first-aid-network-check.mjs";

import {createRoom,capacity,seatCount,seatIndex,seatToken,requestSeat,roomFor,syncMembers,roundHunters,canStart,changeDormMode} from "../src/room.js";
const {outputFiles}=await build({entryPoints:["worker/rooms.js"],bundle:true,write:false,format:"esm",platform:"neutral",external:["cloudflare:workers"]});
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:outputFiles[0].text,compatibilityDate:"2025-10-01",durableObjects:{ROOMS:"Room"},port:0}));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,ms=12000){let value,end=Date.now()+ms;while(Date.now()<end){if(value=fn())return value;await sleep(10);}throw Error("timed out");}
globalThis.window=new EventTarget();globalThis.document=new EventTarget();document.hidden=false;
// Eight separate browser documents in production; this surrogate shares
// a single Node EventTarget for their independent lifecycle listeners.
setMaxListeners(0,window,document);
globalThis.location=new URL("http://localhost/");
let signalSends=0,signalRequests=0;
class SignalSocket{
 static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
 constructor(url){
  this.readyState=0;this.closed=null;
  const path=new URL(url);
  signalRequests++;mf.dispatchFetch("http://localhost"+path.pathname+path.search,{headers:{Upgrade:"websocket"}}).then(res=>{
   assert.equal(res.status,101);this.ws=res.webSocket;
   this.ws.addEventListener("message",e=>this.onmessage?.(e));
   this.ws.addEventListener("close",e=>{this.readyState=3;this.onclose?.(e);});
   this.ws.addEventListener("error",e=>this.onerror?.(e));
   this.readyState=1;this.ws.accept();
   if(this.closed)this.close(...this.closed);
  }).catch(e=>{this.readyState=3;this.onerror?.(e);});
 }
 send(data){signalSends++;this.ws.send(data);}
 close(code=1000,reason=""){this.closed=[code,reason];if(this.ws){this.readyState=2;try{this.ws.close(code,reason);}catch{}}}
}
globalThis.WebSocket=SignalSocket;
const offers=new Map();
let binaryBytes=0,plainBytes=0,binaryCount=0,textCount=0,droppedFrames=0,corruptedFrames=0,droppedAcks=0;
// Deterministic, simulated link envelope; not a WebRTC congestion-control
// implementation. Host aggregate serialization includes estimated framing,
// 1.2% deterministic retransmissions, ordered latency and ±25ms jitter.
// The default matched run stays unchanged (immediate reliable surrogate).
let shaper=null;
class ShapedLink{
 constructor(){
  this.now=0;this.hostFree=0;this.guestFree=new Map();this.peerDue=new Map();this.queue=[];
  this.seed=4137;this.hostCost=0;this.hostPayload=0;this.retries=0;this.hostRetries=0;
  this.delays=[];this.maxBuffered=0;this.maxWait=0;this.delivered=0;
 }
 random(){return (this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296;}
 push(channel,target,data){
  const bytes=typeof data==="string"?Buffer.byteLength(data):data.byteLength;
  const host=!!channel.pc.host,loss=this.random()<.012;
  // Explicit estimate, not captured SCTP/DTLS bytes: 60 bytes per
  // 1200-byte packet + 32 bytes message framing, retransmit once on loss.
  const cost=(bytes+32+Math.ceil(bytes/1200)*60)*(loss?2:1);
  if(loss){this.retries++;if(host)this.hostRetries++;}
  if(host){this.hostCost+=cost;this.hostPayload+=bytes;}
  const start=Math.max(this.now,host?this.hostFree:this.guestFree.get(channel)||0),cap=112.5; // 900 Kbps, bytes/ms
  const finish=start+cost/cap;
  if(host)this.hostFree=finish;else this.guestFree.set(channel,finish);
  this.maxWait=Math.max(this.maxWait,start-this.now);
  const arrival=Math.max(this.peerDue.get(channel)||0,finish+55+(this.random()-.5)*50+(loss?70:0))+.001;
  this.peerDue.set(channel,arrival);channel.bufferedAmount+=bytes;
  this.maxBuffered=Math.max(this.maxBuffered,channel.bufferedAmount);
  this.queue.push({channel,target,data,bytes,finish,arrival,host,sentAt:this.now,drained:false});
 }
 advance(now){
  this.now=Math.max(this.now,now);
  for(const q of this.queue)if(!q.drained&&q.finish<=this.now){q.drained=true;q.channel.bufferedAmount=Math.max(0,q.channel.bufferedAmount-q.bytes);}
  const ready=this.queue.filter(q=>q.arrival<=this.now).sort((a,b)=>a.arrival-b.arrival);
  this.queue=this.queue.filter(q=>q.arrival>this.now);
  for(const q of ready){if(q.target.readyState==="open"){q.target.onmessage?.({data:q.data});if(q.host){this.delivered+=q.bytes;this.delays.push(q.arrival-q.sentAt);}}}
 }
 drain(){
  for(let i=0;i<20&&this.queue.length;i++)this.advance(Math.max(...this.queue.map(q=>q.arrival)));
  assert.equal(this.queue.length,0,"shaped queue did not drain");
 }
 stats(){
  const a=this.delays.slice().sort((x,y)=>x-y),p=q=>a[Math.floor((a.length-1)*q)]||0;
  return {capKbps:900,oneWayNominalMs:55,jitterMs:25,estimatedWireBytes:this.hostCost,hostPayloadBytes:this.hostPayload,
    retransmissions:this.retries,hostRetransmissions:this.hostRetries,deliveredHostPayloadBytes:this.delivered,
    p50DeliveryMs:+p(.5).toFixed(2),p95DeliveryMs:+p(.95).toFixed(2),maxBufferedBytes:this.maxBuffered,maxSerializationWaitMs:+this.maxWait.toFixed(2)};
 }
}
class DataChannel{
 constructor(pc){this.pc=pc;this.readyState="connecting";this.bufferedAmount=0;}
 connect(){if(this.readyState!=="connecting")return;this.readyState="open";this.pc.connectionState="connected";queueMicrotask(()=>this.onopen?.());}
 send(raw){
  if(this.readyState!=="open"||this.peer?.readyState!=="open")throw Error("closed channel");
  if(this.pc.host){
   if(typeof raw==="string"){textCount++;plainBytes+=Buffer.byteLength(raw);}
   else {binaryCount++;binaryBytes+=raw.byteLength;}
  }
  let data=typeof raw==="string"?raw:raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  // Explicit fault injection below is test-only. The real RTC channel
  // is reliable and ordered; the codec must still tolerate a lost frame,
  // missing key ACK, or malformed data without cascading stale state.
  if(this.pc.host&&typeof data!=="string"){
   if(this.dropFrame){this.dropFrame=false;droppedFrames++;return;}
   if(this.corruptFrame){this.corruptFrame=false;new Uint8Array(data)[16]^=0xff;corruptedFrames++;}
  }else if(!this.pc.host&&typeof data==="string"&&this.dropAck&&JSON.parse(data).type==="frame-ack"){
   this.dropAck=false;droppedAcks++;return;
  }
  const target=this.peer;
  if(shaper)shaper.push(this,target,data);else queueMicrotask(()=>{if(target.readyState==="open")target.onmessage?.({data});});
 }
 close(){
  if(this.readyState==="closed")return;
  this.readyState="closed";const target=this.peer;
  queueMicrotask(()=>this.onclose?.());
  if(target&&target.readyState!=="closed"){
   target.readyState="closed";queueMicrotask(()=>target.onclose?.());
  }
 }
}
class PeerConnection{
 constructor(){this.connectionState="new";this.iceGatheringState="complete";}
 createDataChannel(){this.host=true;return this.ch=new DataChannel(this);}
 async createOffer(){return {type:"offer",sdp:crypto.randomUUID()};}
 async setLocalDescription(d){this.localDescription=d;if(d.type==="offer")offers.set(d.sdp,this);}
 async setRemoteDescription(d){
  this.remoteDescription=d;
  if(d.type==="offer"){
   const host=offers.get(d.sdp);assert(host?.ch);
   this.host=false;this.ch=new DataChannel(this);this.ch.peer=host.ch;host.ch.peer=this.ch;
   this.ondatachannel?.({channel:this.ch});
  }else{
   assert(this.ch?.peer);this.ch.connect();this.ch.peer.connect();offers.delete(d.sdp);
  }
 }
 async createAnswer(){return {type:"answer",sdp:this.remoteDescription.sdp};}
 async addIceCandidate(){}
 getTransceivers(){return [];}
 close(){this.connectionState="closed";this.ch?.close();}
}
globalThis.RTCPeerConnection=PeerConnection;

const inputs={};let game;const woundedStress=process.argv.includes("--wounds"),stripCues=process.argv.includes("--without-cues");const autoDash=process.argv.includes("--dash");
const lobbies=[],guests=[],failure=[],room=createRoom("normal","host","dorm");
let host;
function broadcast(){if(!host)return;syncMembers(room,host.members());for(const slot of host.members())host.send({type:"room",room:roomFor(room,slot),slot},slot);}
async function guest(expectFull=false){
 const c={slot:null,room:null,frames:[],begins:[],errors:[]};
 c.lobby=new Lobby(false,"V2ROOM",{join(){},error:e=>c.errors.push(e),message(_from,msg){
  if(msg.type==="room"){c.slot=msg.slot;c.room=msg.room;}
  if(msg.type==="begin"){c.begins.push(msg);c.lobby.start();}
  if(msg.type==="frame")c.frames.push(msg);
 }});lobbies.push(c.lobby);
 if(expectFull){await until(()=>c.errors.length);assert.equal(c.slot,null);c.lobby.close();return c;}
 guests.push(c);await until(()=>c.slot!=null&&host.canStart());return c;
}
try{
 host=new Lobby(true,"V2ROOM",{map:"dorm",ready:broadcast,join:broadcast,leave(slot){if(game)removePlayer(game,slot);else broadcast();},mode(ok,mode){assert(ok);assert(changeDormMode(room,mode));broadcast();},error:e=>failure.push(e),message(slot,msg){if(msg.type==="input"){msg.input.use ||= inputs[slot]?.use;msg.input.work??=inputs[slot]?.work;msg.input.attack ||= inputs[slot]?.attack;msg.input.skill ||= inputs[slot]?.skill;inputs[slot]=msg.input;}else if(msg.type==="seat-move"){assert(requestSeat(room,slot,msg.index,msg.expected,msg.fromIndex).ok);broadcast();}}});lobbies.push(host);
 await until(()=>host.signalReady);assert.equal(host.limit,10);
 for(let i=1;i<=9;i++)await guest();
 await until(()=>host.connected().length===9&&host.connected().every(p=>p.baselineCodec));
 assert.equal(room.slots.length,10);assert.equal(capacity(room),10);assert.equal(seatCount(room),10);
 assert.equal(new Set(guests.map(c=>c.slot)).size,9);
 const over=await guest(true);assert(over.errors[0].includes("ห้องเต็ม"));
 const oldHost=host.socket;oldHost.close(1001,"network");await until(()=>host.socket!==oldHost&&host.signalReady&&host.canStart());assert.equal(host.limit,10);assert.equal(room.slots.length,10);
 const last=guests.at(-1),old=last.lobby.socket,peer=[...host.peers].find(([,p])=>p.slot===9)[0];
 old.close(1001,"network");await until(()=>last.lobby.socket!==old&&last.lobby.signalReady&&host.canStart());
 assert.equal(last.slot,9);assert.equal([...host.peers].find(([,p])=>p.slot===9)[0],peer);
 for(const slot of [8,9]){const c=guests.find(c=>c.slot===slot),i=slot;await until(()=>c.room?.dormV2);
 c.lobby.send({type:"seat-move",index:i,expected:seatToken(c.room,i),fromIndex:seatIndex(c.room,slot)});await until(()=>seatIndex(room,slot)===i);}
 assert(canStart(room));assert.equal(room.humanSeats.filter(i=>i!=null).length,8);
 assert.equal(roundHunters(room).ghostSlot,8);assert.equal(roundHunters(room).secondGhost.slot,9);
 assert(!host.requestDormMode(false));assert.deepEqual(failure,[]);
 assert(host.setEconomy(true));game=newGame(room.slots,{...room,...roundHunters(room),dormV2:true,rescuePilot:true});assert.equal(Object.keys(game.players).length,8);assert.equal(game.ghost.slot,8);assert.equal(game.partner.slot,9);host.start();for(const c of guests)host.send({type:"begin",game:stateFor(game,c.slot),round:1},c.slot);
 await until(()=>guests.every(c=>c.begins.length===1));
 if(process.argv.includes("--shadow")){
  await runShadowNetwork({game,host,guests,inputs,until,signalCounts:()=>({signalSends,signalRequests})});
 }else if(process.argv.includes("--first-aid")){
  await runFirstAidNetwork({game,host,guests,inputs,until,signalCounts:()=>({signalSends,signalRequests})});
 }else{

 // Dynamic representative gameplay; fixture placement shortens initial
 // walk to a real station and combat encounter, not an actual full round.
 const digest=m=>createHash("sha256").update(typeof m==="string"?m:JSON.stringify(m)).digest("hex");
 const expected=new Map(guests.map(c=>[c.slot,[]]));
 const seconds=Number(process.argv.find(x=>x.startsWith("--seconds="))?.slice(10)||30);assert(Number.isInteger(seconds)&&seconds>=30&&seconds<=180);shaper=new ShapedLink();const initial=binaryBytes+plainBytes;let prior=initial,lastSend=-Infinity,lastVoice=-Infinity,questPulses=0,attackIntents=0,rawReference=0,accepted=0,minInterval=Infinity,maxInterval=0,peak=0;
 const perSecond=[],moved=new Set(),pilot={},wounded=new Set();let maxWoundedWalking=0,maxMarks=0,maxHeartFields=0,rawCueBytes=0;let taskId="tools",taskStarted=false;let dashPrepared=false,dashHit=false;const taskSequence=["tools","breaker","roll","footage"];
 const neutral={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
 for(let tick=0;tick<seconds*40;tick++){
  const now=tick*25;shaper.advance(now);await Promise.resolve();
  if(tick%2===0){
   const commands=Object.fromEntries(room.slots.map(slot=>[slot,{...neutral,yaw:Math.sin(tick*.071+slot*1.1)*2.7,pitch:Math.cos(tick*.037+slot)*.65,forward:.55+.4*Math.sin(tick*.091+slot),right:.34*Math.cos(tick*.043+slot),run:slot%2===0,light:slot%3===0&&tick%80<40}]));
   if(tick<20)commands[1]={...neutral};
   if(tick===20){const a=target(game,"tools"),p=game.players[1];Object.assign(p,a.stand,{yaw:Math.atan2(a.dx,a.dz),pitch:0});assert.equal(actionAt(game,p)?.idTask,"tools");taskStarted=true;}
   if(seconds>30&&taskStarted&&game.dorm.done.includes(taskId)&&taskSequence.indexOf(taskId)<taskSequence.length-1){
    const next=taskSequence[taskSequence.indexOf(taskId)+1],a=target(game,next),p=game.players[1];
    // Real completed marker is required before moving to the next station.
    // If a dependency remains unavailable this dynamic fixture stops work.
    const prev={x:p.x,z:p.z,floor:p.floor,yaw:p.yaw,pitch:p.pitch};
    Object.assign(p,a.stand,{yaw:Math.atan2(a.dx,a.dz),pitch:0});
    if(actionAt(game,p)?.idTask===next)taskId=next;else {Object.assign(p,prev);taskStarted=false;}
   }
   if(tick>=20&&taskStarted&&!game.players[1].work&&!game.dorm.done.includes(taskId))commands[1]={...neutral,yaw:game.players[1].yaw,use:true};
   if(tick>20&&game.players[1].work){
    const p=game.players[1];pilot.work=stateFor(game,1).players[1].work;const work=solveDormView(game,pilot,.05);
    commands[1]={...neutral,yaw:p.yaw,...(work?{work}:{})};if(work)questPulses++;
   }
   if(tick===240||woundedStress&&[600,960].includes(tick)){
    const offset=tick===240?0:tick===600?2:4;
    for(const [hunter,slot,z] of [[game.ghost,2+offset,13],[game.partner,3+offset,10]]){
     const p=game.players[slot];Object.assign(hunter,{x:0,z,floor:1});Object.assign(p,{x:0,z:z+1.05,floor:1});
     commands[hunter.slot]={...neutral,yaw:Math.PI,...(autoDash&&hunter===game.ghost?{skill:true}:{attack:true})};commands[slot]={...neutral};attackIntents++;
    }
   }
   const encounter=[240,...(woundedStress?[600,960]:[])].find(t=>tick>t&&tick<t+40);
   if(encounter!=null){const offset=encounter===240?0:encounter===600?2:4;for(const slot of [2+offset,3+offset,8,9])commands[slot]={...neutral,yaw:slot>=8?Math.PI:0};}
   inputs[0]=commands[0];for(const c of guests)c.lobby.send({type:"input",input:commands[c.slot]});
  }
  const before=Object.fromEntries(Object.entries(game.players).map(([slot,p])=>[slot,[p.x,p.z]]));
  step(game,inputs,.025);
  if(game.ghost.attack?.fromDash){dashPrepared ||= game.ghost.attack.phase==="windup";dashHit ||= game.ghost.attack.outcome==="hit"&&game.ghost.attack.duration===2.8;}
  let walking=0;for(const [slot,p] of Object.entries(game.players)){const travel=Math.hypot(p.x-before[slot][0],p.z-before[slot][1]);if(travel>.001)moved.add(slot);if(p.lives===1&&p.hits>0){wounded.add(slot);if(travel>.001)walking++;}}maxWoundedWalking=Math.max(maxWoundedWalking,walking);
  if(now-lastVoice>=180){for(const c of guests)host.send({type:"voice-activity",round:1,speakers:tick%80<40?[]:[{slot:(c.slot+1)%10,level:2}]},c.slot,now);lastVoice=now;}
  if(now-lastSend>=host.frameInterval()){
   if(Number.isFinite(lastSend)){minInterval=Math.min(minInterval,now-lastSend);maxInterval=Math.max(maxInterval,now-lastSend);}
   lastSend=now;
   if(!droppedFrames&&tick>=40)host.connected().find(p=>p.slot===1).channel.dropFrame=true;
   if(!corruptedFrames&&tick>=160)host.connected().find(p=>p.slot===3).channel.corruptFrame=true;
   if(!droppedAcks&&tick>=80&&tick<120)guests[1].lobby.connected()[0].channel.dropAck=true;
   for(const c of guests){
    const msg={type:"frame",game:stateFor(game,c.slot)};
    if(woundedStress){
      const marks=msg.game.bloodMarks??[];
      for(const mark of marks)assert.deepEqual(Object.keys(mark).sort(),["alpha","floor","id","size","x","z"]);
      maxMarks=Math.max(maxMarks,marks.length);
      const hearts=Object.values(msg.game.players).filter(p=>Number.isFinite(p.heartbeat));
      for(const p of hearts){assert(p.heartbeat>=0&&p.heartbeat<=1);assert(Number.isInteger(p.heartbeat*64));assert(Number.isInteger(p.heartbeatPhase*64));if(p.heartbeatProximity!==undefined)assert(p.heartbeatProximity>=0&&p.heartbeatProximity<=1&&Number.isInteger(p.heartbeatProximity*64));}
      maxHeartFields=Math.max(maxHeartFields,hearts.length);
      const stripped={...msg,game:{...msg.game,players:Object.fromEntries(Object.entries(msg.game.players).map(([slot,{heartbeat,heartbeatPhase,heartbeatProximity,...p}])=>[slot,p]))}};
      delete stripped.game.bloodMarks;
      rawCueBytes+=Buffer.byteLength(JSON.stringify(msg))-Buffer.byteLength(JSON.stringify(stripped));
      if(stripCues)msg.game=stripped.game;
    }
    const raw=JSON.stringify(msg);if(host.send(msg,c.slot,now)){expected.get(c.slot).push(digest(raw));accepted++;rawReference+=Buffer.byteLength(raw);}
   }
  }
  if(tick%40===39){const size=binaryBytes+plainBytes-prior;prior=binaryBytes+plainBytes;perSecond.push(size*8/1000);}
 }
 shaper.drain();await Promise.resolve();shaper.drain();
 let received=0;for(const c of guests){const list=expected.get(c.slot);let at=0;for(const msg of c.frames){const next=list.indexOf(digest(msg),at);assert(next>=0,"out-of-order or wrong recipient frame");at=next+1;assert.equal(msg.game.roundOutcomeRoster,undefined);if(c.slot>=8){assert.equal(msg.game.ghost.slot,c.slot);assert.equal(msg.game.questView,undefined);}}assert(c.frames.length>=list.length*.8);received+=c.frames.length;}
 assert.equal(droppedFrames,1);assert.equal(corruptedFrames,1);assert.equal(droppedAcks,1);assert.ok(moved.size>=7);assert.ok(questPulses>0);assert.ok(game.ghost.attackSeq+game.partner.attackSeq>0);if(woundedStress){assert(wounded.size>=4);assert(maxWoundedWalking>=3);assert(maxMarks>=3);assert(maxHeartFields>=3);}
 if(autoDash){assert(dashPrepared,"Warden remote skill starts prepared auto attack");assert(dashHit,"Warden remote dash actually hits using fixed 2.8s recovery");assert.equal(game.ghost.attackSeq,1);}
 const stats=shaper.stats(),kbps=(binaryBytes+plainBytes-initial)*8/seconds/1000;
 console.log("DYNAMIC_NETWORK",JSON.stringify({seconds,connections:10,survivors:8,realHunters:2,payloadKbps:kbps,modeledWireKbps:stats.estimatedWireBytes*8/seconds/1000,rawReference,accepted,received,questPulses,completedTasks:game.dorm.done,movedSurvivors:moved.size,woundedStress,stripCues,actualWounded:[...wounded],maxWoundedWalking,maxMarksPerRecipient:maxMarks,maxHeartFieldsPerRecipient:maxHeartFields,rawCueBytes,attackIntents,autoDash,dashPrepared,dashHit,actualAttacks:game.ghost.attackSeq+game.partner.attackSeq,catches:game.ghost.catches+game.partner.catches,minInterval,maxInterval,peakSecondKbps:Math.max(...perSecond),link:stats,explicitFaults:[droppedFrames,corruptedFrames,droppedAcks]}));
 assert(kbps<=700,"payload exceeds economic target");
 // True mid-round data-channel closure is not the reversible lobby socket
 // reconnect tested above. Existing behavior replaces a lost hunter with
 // AI and leaves the other hunter/8 survivors intact.
 const departing=guests.find(c=>c.slot===9);departing.lobby.connected()[0].channel.close();
 await until(()=>host.connected().length===8&&game.partner.slot===null);
 assert.equal(game.ghost.slot,8);assert.equal(Object.keys(game.players).length,8);
 assert.equal(departing.lobby.connected().length,0);assert(departing.lobby.inGame);
 const untilClosed=await until(()=>departing.lobby.socket.readyState===3);
 console.log("MIDROUND_SLOT9_LOSS",JSON.stringify({remainingConnections:host.connected().length+1,primaryHunter:game.ghost.slot,secondaryHunter:game.partner.slot,privateOriginalHunter:game.roundOutcomeRoster?.hunters[1]?.slot,originalRosterStatus:game.roundOutcomeRoster?.hunters[1]?.status,midroundResumeSupported:false}));
 console.log("PASS 10 real connection slots: canonical dorm map, V1 mode rejected, 9 peers, 11th denied, highest slot9 resume, ghost8+9 seats, 8 survivors, no shrink, codec negotiation");
 }
}finally{for(const lobby of lobbies)lobby.close();await mf.dispose();}
