import {runMalphasNetwork} from "./malphas-network-check.mjs";
import {runRavenNetwork} from "./raven-network-check.mjs";
// --compact forces the offline prototype only for the local frame smoke test.
// Neither the real lobby nor its signaling service selects a different map.
import {hospitalCompact} from "../src/map-scope.js";
import {hospitalCaseProgress,hospitalEscapePlans} from "../src/hospital.js";
import {workerBuild,workerRuntime} from "./worker-runtime.mjs";
import {runShadowNetwork} from "./shadow-network-check.mjs";
import {runFirstAidNetwork} from "./first-aid-network-check.mjs";
// Local integration: 8 instances of the REAL Lobby class and the actual
// Miniflare Durable Object signaling service. The RTC data channel is an
// in-memory, reliable ordered surrogate: this does not claim ICE, mobile
// hardware, actual audio, or cross-network connectivity.
// Full round (accelerated deterministic 40Hz host, 20Hz controls):
//   node scripts/check-hospital-network.mjs --economy --stress --shaped --full-round [--all-human]
// The full-round mode uses legal movement/quest/attack intentions from the
// existing objective steering helper, never teleports or forces a result.
// A 900 Kbps modeled link leaves 100 Kbps headroom under a 1 Mbps plan;
// framing/retry amounts are estimates, not captured real RTC media bytes.
// --disconnect-check verifies naturally carried items drop on real channel
// close, separately from the sustained eight-connection round.
// --watchdog-check --all-human verifies the actual Lobby input receipt
// boundary with a controlled lost-packet interval and fresh packet. Voice tests
// are standalone mock mic lifecycle tests; speech indicator packets count
// toward transport, but microphone media does not.
import { build } from "esbuild";
import {expireRemoteInput,expireRemoteInputs,noteRemoteInput,REMOTE_INPUT_TTL_MS} from "../src/remote-input.js";
import { Miniflare,convertV4MiniflareOptions } from "miniflare";
import assert from "node:assert/strict";
import { setMaxListeners } from "node:events";
import { Lobby } from "../src/online.js";
import { createRoom, syncMembers, roomFor, requestSeat, seatIndex, seatToken, addGhostBot, roundHunters, resolveHumanPerks, canStart } from "../src/room.js";
import { newGame, stateFor, step, removePlayer } from "../src/game.js";
import { chapters,currentTasks,escapeTasks,hospitalTaskId } from "../src/hospital.js";
import { hospitalObjectiveInput,hospitalWaypoint } from "../src/hospital-bot.js";
import { ghostCanSee } from "../src/hearing.js";
import { createHash } from "node:crypto";
import { questBotRequest } from "../src/quest-work.js";
import { B,F1,F2,ROOF,hospitalPlans,hospitalClear } from "../src/hospital-plan.js";

const {outputFiles}=await build({entryPoints:["worker/rooms.js"],...workerBuild});
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:outputFiles[0].text,...workerRuntime,port:0}));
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

const fullRound=process.argv.includes("--full-round"),disconnectCheck=process.argv.includes("--disconnect-check"),watchdogCheck=process.argv.includes("--watchdog-check");
const lobbies=[],failure=[],room=createRoom("normal","Host","hospital");
const allHuman=process.argv.includes("--all-human"),economy=process.argv.includes("--economy"),stress=process.argv.includes("--stress"),shaped=process.argv.includes("--shaped");
assert(!shaped||economy,"--shaped requires --economy");
const ten=process.argv.includes("--ten"),guestCount=ten?9:7,ghostSlots=ten?[8,9]:[6,7];
assert(!ten||!allHuman,"10 real clients require 8 survivors + 2 hunters");
const compact=process.argv.includes("--compact");
if(compact)assert(!fullRound&&!economy&&!disconnectCheck&&!process.argv.includes("--shadow")&&!process.argv.includes("--first-aid"),"Use --compact with the frame or watchdog smoke test");
const code="MED987",guests=[],inputs={};let game=null,host;
const remoteAt=new Map();let remoteNow=0;
const digest=msg=>createHash("sha256").update(typeof msg==="string"?msg:JSON.stringify(msg)).digest("hex");
const hostEvents={
 map:"hospital",
 ready:()=>broadcast(),join:()=>broadcast(),leave:slot=>{if(game)removePlayer(game,slot);else broadcast()},error:text=>failure.push(text),
 message(slot,msg){
  if(msg?.type==="input"){
    if(watchdogCheck){
     expireRemoteInput(inputs,remoteAt,slot,remoteNow);
     noteRemoteInput(remoteAt,slot,remoteNow);
     // Match actual main.js pending edge merge, not a parallel mechanism.
     for(const name of ["use","ward","drop","channel","skill"])msg.input[name] ||= inputs[slot]?.[name];
     msg.input.attack=msg.input.attack===true||inputs[slot]?.attack===true;
     msg.input.perk=[game?.ghost,game?.partner].some(g=>g?.slot===slot)&&(msg.input.perk===true||inputs[slot]?.perk===true);
    }
    inputs[slot]=msg.input;
  }
  if(!game&&msg?.type==="seat-move"){
   const result=requestSeat(room,slot,msg.index,msg.expected,msg.fromIndex);assert(result.ok);
   broadcast();
  }
 }
};
function broadcast(){
 if(!host||game)return;
 syncMembers(room,host.members());
 for(const slot of host.members())host.send({type:"room",room:roomFor(room,slot),slot},slot);
}
try{
 host=new Lobby(true,code,hostEvents);lobbies.push(host);
 await until(()=>host.signalReady);
 assert.ok(host.setEconomy(economy));assert.equal(host.snapshot().economy,economy);
 for(let i=1;i<=guestCount;i++){
  const client={slot:null,room:null,frames:[],results:[],begins:[],malphasCues:[],expected:[],next:0,received:0};
  client.lobby=new Lobby(false,code,{voiceSession:()=>{},join:()=>{},error:text=>failure.push(text),
   message(_from,msg){
    if(msg.type==="room"){client.slot=msg.slot;client.room=msg.room;}
    if(msg.type==="begin"){client.begins.push(msg);client.lobby.start();}
    if(msg.type==="frame"){if(fullRound){const key=digest(msg),i=client.expected.indexOf(key,client.next);if(i<0){failure.push("wrong snapshot "+client.slot);return;}client.next=i+1;client.received++;client.frames[0]=msg;}else client.frames.push(msg);}
    if(msg.type==="result")client.results.push(msg);
    if(msg.type==="malphas-release")client.malphasCues.push(msg);
   }});
  lobbies.push(client.lobby);guests.push(client);
  await until(()=>client.slot!=null&&client.room?.slots.length===i+1&&host.canStart());
 }
 await until(()=>host.connected().length===guestCount&&host.connected().every(p=>p.baselineCodec));
 assert.deepEqual(new Set(guests.map(c=>c.slot)),new Set(Array.from({length:guestCount},(_,i)=>i+1)));
 assert.equal(room.slots.length,guestCount+1);
 // A full-room guest reclaims its original highest-numbered actor.
 const last=guests.at(-1),slot=last.slot,oldSocket=last.lobby.socket;
 const oldPeer=[...host.peers].find(([,p])=>p.slot===slot)?.[0];
 oldSocket.close(1001,"network");
 await until(()=>last.lobby.socket!==oldSocket&&last.lobby.signalReady&&host.canStart()&&host.connected().every(p=>p.baselineCodec));
 assert.equal(last.slot,slot);
 assert.equal([...host.peers].find(([,p])=>p.slot===slot)?.[0],oldPeer);
 addGhostBot(room,0,8);addGhostBot(room,0,9);broadcast();
 for(const [slot,index] of allHuman?[]:[[ghostSlots[0],8],[ghostSlots[1],9]]){
  const c=guests.find(c=>c.slot===slot);assert(c);
  await until(()=>c.room.ghostEnabled&&c.room.second.ghostEnabled);
  c.lobby.send({type:"seat-move",index,expected:seatToken(c.room,index),fromIndex:seatIndex(c.room,slot)});
  await until(()=>seatIndex(room,slot)===index);
 }
 assert.ok(canStart(room));assert.equal(room.slots.length,guestCount+1);
 // Deterministic simulation decisions; real signal identities still use crypto.randomUUID.
 let simulationSeed=2046;
 Math.random=()=>((simulationSeed=(Math.imul(simulationSeed,1664525)+1013904223)>>>0)/4294967296);
 game=newGame(room.slots,{...room,mapScope:compact?"compact":"full",...roundHunters(room),humanPerks:resolveHumanPerks(room),rescuePilot:true,investigation:true});
 assert.equal(Object.keys(game.players).length,allHuman||ten?8:6);
 assert.equal(game.ghost.slot,allHuman?null:ghostSlots[0]);assert.equal(game.partner.slot,allHuman?null:ghostSlots[1]);
 host.start();
 for(const c of guests)host.send({type:"begin",game:stateFor(game,c.slot),slot:c.slot,round:1},c.slot);
 await until(()=>guests.every(c=>c.begins.length===1));
 const requestsAtBegin=signalRequests;
 if(compact)for(const c of guests){
  const {hospital:h,seconds}=c.begins[0].game;
  assert.equal(h.profileId,hospitalCompact.profileId);
  assert.equal(h.profileVersion,hospitalCompact.profileVersion);
  assert.equal(seconds,hospitalCompact.seconds);
  assert.equal(hospitalCaseProgress(h).total,10);
  assert.equal(hospitalEscapePlans(h).length,2);
 }
 if(process.argv.includes("--malphas")){
  await runMalphasNetwork({game,host,guests,inputs,until});
 }else if(process.argv.includes("--raven")){
  await runRavenNetwork({game,host,guests,inputs,until,signalCounts:()=>({signalSends,signalRequests})});
 }else if(process.argv.includes("--shadow")){
  await runShadowNetwork({game,host,guests,inputs,until,signalCounts:()=>({signalSends,signalRequests})});
 }else if(process.argv.includes("--first-aid")){
  await runFirstAidNetwork({game,host,guests,inputs,until,signalCounts:()=>({signalSends,signalRequests})});
 }else{
 // Exercise the actual channel message boundary instead of calling game.step
 // with attacker-controlled JSON directly; one valid movement for every slot.
 const control={yaw:0,pitch:0,forward:0,right:.5,run:false,crouch:false,light:false,lightLife:0};
 for(const c of guests)c.lobby.send({type:"input",input:{...control,slot:0,x:999,lives:99}});
 await until(()=>Object.keys(inputs).length===guestCount);
 assert.equal(inputs[0],undefined);assert.equal(inputs[guestCount].slot,undefined);assert.equal(inputs[guestCount].x,undefined);
 const lastInput=inputs[guestCount];
 last.lobby.send({type:"input",input:{...control,right:Infinity}});await sleep(10);
 assert.equal(inputs[guestCount],lastInput);
 let rawReference=0,packedReference=0,frameCount=0,voiceCount=0;
 const startBinary=binaryBytes,startCount=binaryCount,startPlain=plainBytes;
 let dataSeconds=1,peakSecondKbps=0,events={};
 if(watchdogCheck){
  assert(allHuman);assert.equal(REMOTE_INPUT_TTL_MS,500);
  const peer=guests[0],actor=game.players[peer.slot],start=[actor.x,actor.z];
  const moving={...control,right:0,forward:1,light:true};
  peer.lobby.send({type:"input",input:moving});
  await until(()=>inputs[peer.slot]?.forward===1);
  for(let tick=0;tick<=20;tick++){remoteNow=tick*25;expireRemoteInputs(inputs,remoteAt,remoteNow);step(game,inputs,.025);}
  const stopped=[actor.x,actor.z];assert(Math.hypot(stopped[0]-start[0],stopped[1]-start[1])>.1,"legal movement occurred");
  for(let tick=21;tick<61;tick++){remoteNow=tick*25;expireRemoteInputs(inputs,remoteAt,remoteNow);step(game,inputs,.025);}
  assert.deepEqual([actor.x,actor.z],stopped);assert.equal(actor.motion,0);assert.equal(inputs[peer.slot],undefined);
  const before=actor.x+":"+actor.z;
  // A random room spawn can reach the desk during the first half-second.
  // Resume back along the known-clear approach so collision is not mistaken
  // for expired input. The new packet must still move the actual actor.
  remoteNow=1600;peer.lobby.send({type:"input",input:{...moving,yaw:Math.PI,use:false,attack:false}});
  await until(()=>inputs[peer.slot]?.forward===1);
  assert(!inputs[peer.slot].use&&!inputs[peer.slot].attack);
  expireRemoteInputs(inputs,remoteAt,remoteNow);step(game,inputs,.025);
  assert.notEqual(actor.x+":"+actor.z,before);
  // If a pending action arrives just before a stalled host update, expiry
  // must discard it before the next fresh control merges old pending edges.
  remoteNow=1625;peer.lobby.send({type:"input",input:{...control,use:true,attack:true}});
  await until(()=>inputs[peer.slot]?.use===true&&inputs[peer.slot]?.attack===true);
  remoteNow=2126;peer.lobby.send({type:"input",input:moving});
  await until(()=>inputs[peer.slot]?.forward===1);
  assert(!inputs[peer.slot].use&&!inputs[peer.slot].attack);
  assert.equal(host.connected().length,guestCount);assert.deepEqual(failure,[]);
  console.log("PASS actual Lobby remote input receipt watchdog",JSON.stringify({ttlMs:REMOTE_INPUT_TTL_MS,slot:peer.slot,start,stopped,resumed:[actor.x,actor.z],packetGapMs:1025,clearedStaleEdges:true,retainedConnection:true}));
 }else if(fullRound){
  assert(economy&&shaped);
  shaper=new ShapedLink();
  const neutral={yaw:0,pitch:0,forward:0,right:0,run:false,crouch:false,light:false};
  const secondsAtStart=game.seconds,perSecond=[],moved=new Set(),floorTransitions={},lastFloor={};
  const motion=new Map(),goalCost=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)+35*Math.abs(p.floor-q.floor);
  let lastSend=-Infinity,lastVoice=-Infinity,priorBytes=binaryBytes+plainBytes,minInterval=Infinity,maxInterval=0,questPulses=0,attacks=0,framesSkipped=0,tick=0;
  const available=()=>Object.entries(game.players).filter(([,p])=>!p.eliminated&&!p.downed&&!p.transit);
  function commands(){
   const result={},owners=Object.fromEntries(Object.entries(game.questWork?.sessions||{}).map(([slot,s])=>[s.id,slot])),taken=new Set();
   const route=escapeTasks(game.hospital).sort((a,b)=>(game.hospital.routeProgress[b.route]||0)-(game.hospital.routeProgress[a.route]||0)||a.route-b.route)[0];
   const actors=available().map(([slot,p])=>{
    const tasks=currentTasks(game,p),list=tasks.length?tasks:route?[route]:[];
    const key=q=>hospitalTaskId(game,q),own=q=>String(owners[key(q)])===slot;
    return {slot,p,goals:list.filter(q=>owners[key(q)]==null||own(q)).sort((a,b)=>Number(own(b))-Number(own(a))||Number(b.kind==="panel"&&p.items.some(i=>i.type==="fuse"))-Number(a.kind==="panel"&&p.items.some(i=>i.type==="fuse"))||goalCost(p,a)-goalCost(p,b))};
   }).sort((a,b)=>(a.goals[0]?goalCost(a.p,a.goals[0]):Infinity)-(b.goals[0]?goalCost(b.p,b.goals[0]):Infinity));
   for(const {slot,p,goals} of actors){
    const q=goals.find(q=>!taken.has(hospitalTaskId(game,q))||q.kind==="panel"&&p.items.some(i=>i.type==="fuse"));
    if(q)taken.add(hospitalTaskId(game,q));
    const input=hospitalObjectiveInput(game,Number(slot),p,q,.05);
    result[slot]={...neutral,...input};
    if(typeof input.use==="string"&&input.use.startsWith("quest:"))questPulses++;
   }
   for(const g of [game.ghost,game.partner])if(g?.slot!=null){
    const seen=Object.values(game.players).filter(p=>!p.eliminated&&!p.downed&&ghostCanSee(g,p,game)).sort((a,b)=>goalCost(g,a)-goalCost(g,b))[0];
    const route=motion.get(g.slot)||{x:g.x,z:g.z,floor:g.floor,until:0};
    if(!seen&&(game.elapsedPlay>=route.until||goalCost(g,route)<1)){
     const rooms=hospitalPlans[g.floor].rooms,q=rooms[Math.floor(Math.random()*rooms.length)].station;
     Object.assign(route,q,{until:game.elapsedPlay+18});motion.set(g.slot,route);
    }
    const target=seen||route,n=hospitalWaypoint(g,target,game);
    const yaw=Math.atan2((n||target).x-g.x,(n||target).z-g.z)-Math.PI;
    const attack=!!seen&&goalCost(g,seen)<1.8&&!g.attack;
    result[g.slot]={...neutral,yaw,forward:attack?0:1,attack,use:!seen&&tick%40===0};
    if(attack)attacks++;
   }
   return result;
  }
  for(;!game.result&&tick<Math.ceil(secondsAtStart*40)+5;tick++){
   const now=tick*25;shaper.advance(now);
   if(tick%2===0){
    const requests=commands();inputs[0]=requests[0]||{...neutral};
    for(const c of guests)c.lobby.send({type:"input",input:requests[c.slot]||neutral});
   }
   const old=Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,[p.x,p.z]]));
   step(game,inputs,.025);
   for(const [id,p] of Object.entries(game.players)){
    if(Math.hypot(p.x-old[id][0],p.z-old[id][1])>.001)moved.add(id);
    if(lastFloor[id]!=null&&lastFloor[id]!==p.floor)floorTransitions[id]=(floorTransitions[id]||0)+1;
    lastFloor[id]=p.floor;
   }
   if(now-lastVoice>=180){
    for(const c of guests)host.send({type:"voice-activity",round:1,speakers:tick%80<40?[]:[{slot:(c.slot+1)%8,level:2}]},c.slot,now);
    voiceCount+=guests.length;lastVoice=now;
   }
   if(now-lastSend>=host.frameInterval()){
    if(Number.isFinite(lastSend)){minInterval=Math.min(minInterval,now-lastSend);maxInterval=Math.max(maxInterval,now-lastSend);}
    lastSend=now;
    if(!droppedFrames&&tick>=40)host.connected().find(p=>p.slot===1).channel.dropFrame=true;
    if(!corruptedFrames&&tick>=160)host.connected().find(p=>p.slot===3).channel.corruptFrame=true;
    if(!droppedAcks&&tick>=80&&tick<120)guests[1].lobby.connected()[0].channel.dropAck=true;
    for(const c of guests){
     const msg={type:"frame",game:stateFor(game,c.slot)},raw=JSON.stringify(msg);
     if(host.send(msg,c.slot,now)){c.expected.push(digest(raw));rawReference+=Buffer.byteLength(raw);frameCount++;}
     else framesSkipped++;
    }
   }
   if(disconnectCheck){
    const carrier=guests.find(c=>game.players[c.slot]&&!game.players[c.slot].eliminated&&game.players[c.slot].items.some(i=>i.type==="fuse"));
    if(carrier){
     const p=game.players[carrier.slot],items=p.items.map(i=>i.id);
     assert(items.length>0&&game.installed<2);const beforeTotal=game.hospital.initialHumans;
     carrier.lobby.connected()[0].channel.close();
     await until(()=>!game.players[carrier.slot]&&host.connected().length===guestCount-1);
     for(const id of items)assert(game.drops.some(d=>d.item.id===id),"disconnect stranded carried item "+id);
     assert.equal(game.hospital.initialHumans,beforeTotal);
     assert.equal(carrier.lobby.connected().length,0);
     assert.equal(carrier.lobby.inGame,true);assert.equal(carrier.lobby.socket.readyState,3);
     console.log("DISCONNECT_PASSED",JSON.stringify({slot:carrier.slot,elapsed:game.elapsedPlay,dropped:items,initialHumans:beforeTotal,remaining:host.connected().length+1,guestError:failure.at(-1),resumeSupported:false}));
     break;
    }
   }
   if(tick%40===39){const size=binaryBytes+plainBytes-priorBytes;priorBytes=binaryBytes+plainBytes;perSecond.push(size*8/1000);}
   if(tick%2400===0){console.log("ROUND_PROGRESS",Math.round(tick/40),game.seconds.toFixed(1),game.hospital.chapter,game.hospital.log.length,game.result,binaryBytes+plainBytes);await sleep(0);}
  }
  if(disconnectCheck){assert.equal(host.connected().length,guestCount-1);console.log("PASS actual data channel closure, host item recovery, no in-round reconnect");}else {
  assert.ok(game.result,"round must end naturally");
  shaper.drain();
  for(const c of guests)assert(c.received>=c.expected.length*.8,"recipient lost too many frames");
  assert.equal(droppedFrames,1);assert.equal(corruptedFrames,1);assert.equal(droppedAcks,1);
  assert.ok(questPulses>0);assert.ok(game.hospital.log.length>0);
  assert.ok(game.ghost.attackSeq+game.partner.attackSeq>0);
  dataSeconds=(tick)/40;
  peakSecondKbps=Math.max(...perSecond);
  const sorted=perSecond.slice().sort((a,b)=>a-b);
  events={naturalResult:game.result,lossReason:game.lossReason,simulatedSeconds:dataSeconds,secondsAtStart,secondsRemaining:game.seconds,chapter:game.hospital.chapter,questLog:game.hospital.log.length,installed:game.installed,routeProgress:{...game.hospital.routeProgress},routeReadyAt:{...game.hospital.routeReadyAt},questPulses,movingSurvivors:moved.size,floorTransitions,doorStates:Object.keys(game.hospital.closed).length,lightStates:Object.keys(game.hospital.lights).length,attacksRequested:attacks,attackSeq:game.ghost.attackSeq+game.partner.attackSeq,catches:game.ghost.catches+game.partner.catches,minInterval,maxInterval,peakSecondKbps,p95SecondKbps:sorted[Math.floor(sorted.length*.95)],framesSkipped,droppedFrames,corruptedFrames,droppedAcks,link:shaper.stats(),recipientFrames:Object.fromEntries(guests.map(c=>[c.slot,c.received])),recipientExpected:Object.fromEntries(guests.map(c=>[c.slot,c.expected.length]))};
 }
 }else if(!economy){
  for(let frame=0;frame<20;frame++){
   step(game,inputs,.025);step(game,inputs,.025);
   for(const c of guests){
    const msg={type:"frame",game:stateFor(game,c.slot)},raw=JSON.stringify(msg);
    rawReference+=Buffer.byteLength(raw);frameCount++;
    assert(host.send(msg,c.slot,frame*50));
    await until(()=>c.frames.length===frame+1);
    assert.deepEqual(c.frames.at(-1),JSON.parse(raw));
   }
  }
 }else{
  // Dynamic 16-second gameplay packet benchmark. Fixture placement at
  // valid locations shortens walks purely to exercise quest and combat
  // transitions; every action and movement still goes through the host.
  // The stress variant additionally fills legitimate dynamic room-state
  // keys to represent an occupied, explored late-round map.
  dataSeconds=16;
  if(shaped)shaper=new ShapedLink();
  const expectedBySlot=new Map(guests.map(c=>[c.slot,[]]));
  const put=(p,q)=>{assert(hospitalClear(q.x,q.z,q.floor,game));Object.assign(p,{x:q.x,z:q.z,floor:q.floor});};
  const bySlot=slot=>guests.find(c=>c.slot===slot);
  const channels=slot=>host.connected().find(p=>p.slot===slot)?.channel;
  const neutral={yaw:0,pitch:0,forward:0,right:0,run:false,crouch:false,light:false,lightLife:0};
  const entropy=(()=>{let seed=931;return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);})();
  let lastSend=-Infinity,lastVoice=-Infinity,lastSample=0,priorBytes=binaryBytes+plainBytes,minInterval=Infinity,maxInterval=0,questActions=0,questPulseFrames=0,questCheckpointMax=0;
  const workerSlots=[0,1,3,4,5,6,7].filter(slot=>game.players[slot]);
  const perSecond=[],moved=new Set();
  for(let tick=0;tick<dataSeconds*40;tick++){
   const time=tick/40,now=tick*25;
   if(shaper){shaper.advance(now);await Promise.resolve();}
   if(tick%2===0){
    const commands=Object.fromEntries(room.slots.map(slot=>[slot,{...neutral,yaw:Math.sin(tick*.071+slot*1.1)*2.7,pitch:Math.cos(tick*.037+slot)*.65,forward:.55+.4*Math.sin(tick*.091+slot),right:.34*Math.cos(tick*.043+slot),run:slot%2===0,light:slot%3===0&&tick%80<40}]));
    const taskUse=(slot,q)=>{
     put(game.players[slot],q);commands[slot]={...neutral,use:true};questActions++;
    };
    if(tick===20){
     // Physical station fixture for network measurement only, not a playthrough.
     // Different players begin distinct available case tasks simultaneously.
     const tasks=currentTasks(game);
     for(let i=0;i<Math.min(tasks.length,workerSlots.length);i++)taskUse(workerSlots[i],tasks[i]);
    }
    if(tick>20&&tick<590){
     for(const slot of workerSlots){
      const p=game.players[slot];if(!p?.questPose)continue;
      const use=questBotRequest(game,p);commands[slot]={...neutral,yaw:p.yaw,use};
      if(use)questPulseFrames++;
     }
    }
    if(tick===220){
     // Focus the actual attack engine after the fuse wake-up delay. Both
     // player-controlled and AI hunters use their normal attack path.
     const hunter=game.ghost,target=game.players[2];
     put(hunter,{x:0,z:1,floor:F1});put(target,{x:0,z:2.05,floor:F1});
     if(hunter.slot!=null)commands[hunter.slot]={...neutral,yaw:Math.PI,attack:true};
    }
    if(tick>=220&&tick<260){commands[2]={...neutral};if(game.ghost.slot!=null&&tick!==220)commands[game.ghost.slot]={...neutral,yaw:Math.PI};}
    if(stress&&tick===360){
     for(const floor of [B,F1,F2,ROOF]){
      const plan=hospitalPlans[floor];
      for(const door of plan.doors)if(door.id!=="front")game.hospital.closed[door.id]=entropy()>.5;
      for(const r of plan.rooms)game.hospital.lights[r.code]=entropy()>.5;
      for(const q of plan.spots.filter(q=>q.kind==="supply"))if(entropy()>.3&&!game.hospital.used.includes(q.id))game.hospital.used.push(q.id);
     }
    }
    // Each peer sends movement/action intents at 20Hz even while the
    // economy host emits approximately 6–10Hz snapshots.
    inputs[0]=commands[0];
    for(const c of guests)c.lobby.send({type:"input",input:commands[c.slot]});
    await Promise.resolve();
   }
   const old=Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,[p.x,p.z]]));
   step(game,inputs,.025);
   questCheckpointMax=Math.max(questCheckpointMax,...Object.values(game.questWork?.tasks||{}).map(t=>t.stage||0));
   for(const [id,p] of Object.entries(game.players))if(Math.hypot(p.x-old[id][0],p.z-old[id][1])>.001)moved.add(id);
   if(now-lastVoice>=180){ // count outbound speech indicators, not microphone media
    for(const c of guests)host.send({type:"voice-activity",round:1,speakers:tick%80<40?[]:[{slot:(c.slot+1)%8,level:2}]},c.slot,now);
    voiceCount+=guests.length;lastVoice=now;
   }
   const interval=host.frameInterval();
   if(now-lastSend>=interval){
    if(Number.isFinite(lastSend)){minInterval=Math.min(minInterval,now-lastSend);maxInterval=Math.max(maxInterval,now-lastSend);}
    lastSend=now;
    // Drop one delta, withhold one periodic key ACK, and corrupt one
    // key/delta on different peers; unaffected recipients must stay exact.
    const drop=tick===40||(!droppedFrames&&tick>=40&&tick<80);
    const corrupt=tick===160||(!corruptedFrames&&tick>=160&&tick<200);
    if(drop)channels(1).dropFrame=true;
    if(corrupt)channels(3).corruptFrame=true;
    if(tick>=80&&tick<120&&!droppedAcks)bySlot(2).lobby.connected()[0].channel.dropAck=true;
    const expected=[];
    for(const c of guests){
     const msg={type:"frame",game:stateFor(game,c.slot)},raw=JSON.stringify(msg),before=c.frames.length;
     const accepted=host.send(msg,c.slot,now);
     if(!shaped)assert(accepted);
     if(accepted){
      rawReference+=Buffer.byteLength(raw);frameCount++;
      expectedBySlot.get(c.slot).push(raw);
      expected.push([c,raw,before,drop&&c.slot===1||corrupt&&c.slot===3]);
     }
    }
    // Reliable ordered surrogate delivers all valid packets without
    // any wall-clock RTT. Loss counts are intentionally injected above.
    await Promise.resolve();await Promise.resolve();
    if(!shaped)for(const [c,raw,before,lost] of expected){
     if(lost)assert.equal(c.frames.length,before);
     else {assert.equal(c.frames.length,before+1);assert.deepEqual(c.frames.at(-1),JSON.parse(raw));}
    }
   }
   if(tick%40===39){
    const size=binaryBytes+plainBytes-priorBytes;priorBytes=binaryBytes+plainBytes;
    perSecond.push(size*8/1000);peakSecondKbps=Math.max(peakSecondKbps,size*8/1000);
   }
  }
  // Every delivered view must be an exact, monotonic member of the
  // accepted recipient stream, notwithstanding delayed ACKs and loss.
  if(shaper){
   shaper.drain();await Promise.resolve();shaper.drain();
   for(const c of guests){
    const expected=expectedBySlot.get(c.slot);let at=0;
    for(const received of c.frames){const next=expected.indexOf(JSON.stringify(received),at);assert(next>=at,"unexpected or reordered snapshot for slot "+c.slot);at=next+1;}
    assert(c.frames.length>=expected.length*.8,"recipient lost too many independent frames");
   }
  }
  assert.equal(droppedFrames,1);assert.equal(corruptedFrames,1);assert.equal(droppedAcks,1);
  assert.ok(questPulseFrames>0&&questCheckpointMax>0,"actual active quest checkpoint work over host channel");
  assert.ok(game.ghost.attackSeq>0,"actual ghost attack");
  assert.equal(moved.size,Object.keys(game.players).length,"all survivor actors moved");
  assert.ok(minInterval>=100&&maxInterval<=250);
  events={movingSurvivors:moved.size,questActions,questPulseFrames,questCheckpointMax,questLog:game.hospital.log.length,installed:game.installed,attackSeq:game.ghost.attackSeq+game.partner.attackSeq,
    catches:game.ghost.catches+game.partner.catches,roomLights:Object.keys(game.hospital.lights).length,roomDoorStates:Object.keys(game.hospital.closed).length,
    minInterval,maxInterval,peakSecondKbps,perSecondKbps:perSecond.map(x=>Math.round(x)),droppedFrames,corruptedFrames,droppedAcks,
    ...(shaper?{link:shaper.stats(),recipientFrames:Object.fromEntries(guests.map(c=>[c.slot,c.frames.length]))}:{})};
 }
 if(!disconnectCheck&&!watchdogCheck){
 packedReference=binaryBytes-startBinary+(plainBytes-startPlain);
 assert.equal(binaryCount-startCount,frameCount);
 assert.ok(packedReference<rawReference*.45);
 if(economy)console.log("PAYLOAD_KBPS",packedReference*8/dataSeconds/1000,"LINK",JSON.stringify(events.link||{}));
 if(economy)assert.ok(packedReference*8/dataSeconds/1000<=700,"host game payload over 700 Kbps target: "+packedReference*8/dataSeconds/1000);
 for(const c of guests){
  if(!allHuman&&(ghostSlots.includes(c.slot)))assert.equal(c.frames.at(-1).game.ghost.slot,c.slot);
  else assert.ok(c.frames.at(-1).game.players[c.slot]);
 }
 // Terminal transport fixture only, never counted as a speedrun win.
 if(!fullRound)game.result="lost";for(const c of guests)host.send({type:"result",game:stateFor(game,c.slot)},c.slot);
 if(shaper){shaper.drain();await Promise.resolve();shaper.drain();}
 await until(()=>guests.every(c=>c.results.length===1));
 for(const c of guests)assert.deepEqual(c.results[0],JSON.parse(JSON.stringify({type:"result",game:stateFor(game,c.slot)})),"terminal result projection exact");
 assert.deepEqual(failure,[]);
 if(!economy&&!fullRound)assert.equal(signalRequests,requestsAtBegin);
 console.log(JSON.stringify({status:"PASS",profile:game.hospital.profileId??"full",signalRequests,requestsDuringPlay:signalRequests-requestsAtBegin,connections:guestCount+1,survivors:allHuman||ten?8:6,realHunters:allHuman?0:2,aiHunters:allHuman?2:0,economy,stress,shaped,fullRound,frames:frameCount,voiceCount,dataSeconds,rawReference,packedReference,
   reductionPercent:Math.round(100*(1-packedReference/rawReference)),idealHostUplinkMbps:packedReference*8/dataSeconds/1e6,events,
   actualTransport:shaped?"real local Durable Object signaling; deterministic 900 Kbps ordered RTC surrogate with modeled framing, jitter and retransmissions; no real WAN/ICE/mobile":"real local Durable Object signaling; reliable ordered in-memory RTC surrogate; no physical mobile/cross-network/ICE"}));
 }
 }
}finally{
 for(const lobby of lobbies)lobby.close();
 await mf.dispose();
}
