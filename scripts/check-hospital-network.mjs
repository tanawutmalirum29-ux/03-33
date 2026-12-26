// Local integration: 8 instances of the REAL Lobby class and the actual
// Miniflare Durable Object signaling service. The RTC data channel is an
// in-memory, reliable ordered surrogate: this does not claim ICE, mobile
// hardware, actual audio, or cross-network connectivity.
import { build } from "esbuild";
import { Miniflare,convertV4MiniflareOptions } from "miniflare";
import assert from "node:assert/strict";
import { setMaxListeners } from "node:events";
import { Lobby } from "../src/online.js";
import { createRoom, syncMembers, roomFor, requestSeat, seatIndex, seatToken, addGhostBot, roundHunters, resolveHumanPerks, canStart } from "../src/room.js";
import { newGame, stateFor, step } from "../src/game.js";

const {outputFiles}=await build({entryPoints:["worker/rooms.js"],bundle:true,write:false,format:"esm",platform:"neutral",external:["cloudflare:workers"]});
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:outputFiles[0].text,compatibilityDate:"2025-10-01",durableObjects:{ROOMS:"Room"},port:0}));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,ms=12000){let value,end=Date.now()+ms;while(Date.now()<end){if(value=fn())return value;await sleep(10);}throw Error("timed out");}
globalThis.window=new EventTarget();globalThis.document=new EventTarget();document.hidden=false;
// Eight separate browser documents in production; this surrogate shares
// a single Node EventTarget for their independent lifecycle listeners.
setMaxListeners(0,window,document);
globalThis.location=new URL("http://localhost/");
class SignalSocket{
 static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
 constructor(url){
  this.readyState=0;this.closed=null;
  const path=new URL(url);
  mf.dispatchFetch("http://localhost"+path.pathname+path.search,{headers:{Upgrade:"websocket"}}).then(res=>{
   assert.equal(res.status,101);this.ws=res.webSocket;
   this.ws.addEventListener("message",e=>this.onmessage?.(e));
   this.ws.addEventListener("close",e=>{this.readyState=3;this.onclose?.(e);});
   this.ws.addEventListener("error",e=>this.onerror?.(e));
   this.readyState=1;this.ws.accept();
   if(this.closed)this.close(...this.closed);
  }).catch(e=>{this.readyState=3;this.onerror?.(e);});
 }
 send(data){this.ws.send(data);}
 close(code=1000,reason=""){this.closed=[code,reason];if(this.ws){this.readyState=2;try{this.ws.close(code,reason);}catch{}}}
}
globalThis.WebSocket=SignalSocket;
const offers=new Map();
let binaryBytes=0,plainBytes=0,binaryCount=0,textCount=0;
class DataChannel{
 constructor(pc){this.pc=pc;this.readyState="connecting";this.bufferedAmount=0;}
 connect(){if(this.readyState!=="connecting")return;this.readyState="open";this.pc.connectionState="connected";queueMicrotask(()=>this.onopen?.());}
 send(raw){
  if(this.readyState!=="open"||this.peer?.readyState!=="open")throw Error("closed channel");
  if(this.pc.host){
   if(typeof raw==="string"){textCount++;plainBytes+=Buffer.byteLength(raw);}
   else {binaryCount++;binaryBytes+=raw.byteLength;}
  }
  const data=typeof raw==="string"?raw:raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  const target=this.peer;
  queueMicrotask(()=>{if(target.readyState==="open")target.onmessage?.({data});});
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

const lobbies=[],failure=[],room=createRoom("normal","Host","hospital");
const allHuman=process.argv.includes("--all-human");
const code="MED987",guests=[],inputs={};let game=null,host;
const hostEvents={
 map:"hospital",
 ready:()=>broadcast(),join:()=>broadcast(),leave:()=>broadcast(),error:text=>failure.push(text),
 message(slot,msg){
  if(msg?.type==="input")inputs[slot]=msg.input;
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
 for(let i=1;i<=7;i++){
  const client={slot:null,room:null,frames:[],results:[],begins:[]};
  client.lobby=new Lobby(false,code,{voiceSession:()=>{},join:()=>{},error:text=>failure.push(text),
   message(_from,msg){
    if(msg.type==="room"){client.slot=msg.slot;client.room=msg.room;}
    if(msg.type==="begin"){client.begins.push(msg);client.lobby.start();}
    if(msg.type==="frame")client.frames.push(msg);
    if(msg.type==="result")client.results.push(msg);
   }});
  lobbies.push(client.lobby);guests.push(client);
  await until(()=>client.slot!=null&&client.room?.slots.length===i+1&&host.canStart());
 }
 await until(()=>host.connected().length===7&&host.connected().every(p=>p.frameCodec));
 assert.deepEqual(new Set(guests.map(c=>c.slot)),new Set([1,2,3,4,5,6,7]));
 assert.equal(room.slots.length,8);
 // A full-room guest reclaims its original highest-numbered actor.
 const last=guests.at(-1),slot=last.slot,oldSocket=last.lobby.socket;
 const oldPeer=[...host.peers].find(([,p])=>p.slot===slot)?.[0];
 oldSocket.close(1001,"network");
 await until(()=>last.lobby.socket!==oldSocket&&last.lobby.signalReady&&host.canStart()&&host.connected().every(p=>p.frameCodec));
 assert.equal(last.slot,slot);
 assert.equal([...host.peers].find(([,p])=>p.slot===slot)?.[0],oldPeer);
 addGhostBot(room,0,8);addGhostBot(room,0,9);broadcast();
 for(const [slot,index] of allHuman?[]:[[6,8],[7,9]]){
  const c=guests.find(c=>c.slot===slot);assert(c);
  await until(()=>c.room.ghostEnabled&&c.room.second.ghostEnabled);
  c.lobby.send({type:"seat-move",index,expected:seatToken(c.room,index),fromIndex:seatIndex(c.room,slot)});
  await until(()=>seatIndex(room,slot)===index);
 }
 assert.ok(canStart(room));assert.equal(room.slots.length,8);
 game=newGame(room.slots,{...room,...roundHunters(room),humanPerks:resolveHumanPerks(room),rescuePilot:true,investigation:true});
 assert.equal(Object.keys(game.players).length,allHuman?8:6);
 assert.equal(game.ghost.slot,allHuman?null:6);assert.equal(game.partner.slot,allHuman?null:7);
 host.start();
 for(const c of guests)host.send({type:"begin",game:stateFor(game,c.slot),slot:c.slot,round:1},c.slot);
 await until(()=>guests.every(c=>c.begins.length===1));
 // Exercise the actual channel message boundary instead of calling game.step
 // with attacker-controlled JSON directly; one valid movement for every slot.
 const control={yaw:0,pitch:0,forward:0,right:.5,run:false,crouch:false,light:false,lightLife:0};
 for(const c of guests)c.lobby.send({type:"input",input:{...control,slot:0,x:999,lives:99}});
 await until(()=>Object.keys(inputs).length===7);
 assert.equal(inputs[0],undefined);assert.equal(inputs[7].slot,undefined);assert.equal(inputs[7].x,undefined);
 const lastInput=inputs[7];
 last.lobby.send({type:"input",input:{...control,right:Infinity}});await sleep(10);
 assert.equal(inputs[7],lastInput);
 let rawReference=0,packedReference=0;
 const startBinary=binaryBytes,startCount=binaryCount;
 for(let frame=0;frame<20;frame++){
  // Simulates actual 20 Hz snapshots from a one-second interval.
  step(game,inputs,.025);step(game,inputs,.025);
  for(const c of guests){
   const msg={type:"frame",game:stateFor(game,c.slot)},raw=JSON.stringify(msg);
   rawReference+=Buffer.byteLength(raw);
   assert(host.send(msg,c.slot));
   await until(()=>c.frames.length===frame+1);
   assert.deepEqual(c.frames.at(-1),JSON.parse(raw));
  }
 }
 packedReference=binaryBytes-startBinary;
 assert.equal(binaryCount-startCount,140);
 assert.ok(packedReference<rawReference*.45);
 for(const c of guests){
  if(!allHuman&&(c.slot===6||c.slot===7))assert.equal(c.frames.at(-1).game.ghost.slot,c.slot);
  else assert.ok(c.frames.at(-1).game.players[c.slot]);
 }
 game.result="won";for(const c of guests)host.send({type:"result",game:stateFor(game,c.slot)},c.slot);
 await until(()=>guests.every(c=>c.results.length===1));assert.deepEqual(failure,[]);
 console.log(JSON.stringify({status:"PASS",connections:8,survivors:allHuman?8:6,realHunters:allHuman?0:2,aiHunters:allHuman?2:0,frames:140,rawReference,packedReference,
   reductionPercent:Math.round(100*(1-packedReference/rawReference)),idealHostUplinkMbps:packedReference*8/1e6,
   actualTransport:"real local Durable Object signaling; reliable ordered in-memory RTC surrogate; no physical mobile/cross-network/ICE"}));
}finally{
 for(const lobby of lobbies)lobby.close();
 await mf.dispose();
}
