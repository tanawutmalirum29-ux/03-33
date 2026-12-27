// Local integration: real Dorm V2 Lobby and Durable Object signaling, 10
// separate connected participants, ordered RTC data-channel surrogate.
// Physical WAN, microphone media and native ICE are not covered.
import {build} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import assert from "node:assert/strict";
import {setMaxListeners} from "node:events";
import {Lobby} from "../src/online.js";
import {createRoom,capacity,seatCount,seatIndex,seatToken,requestSeat,roomFor,syncMembers,roundHunters,canStart,changeDormMode,changeLiveMap,normalizeLiveRoom} from "../src/room.js";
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
class DataChannel{
 constructor(pc){this.pc=pc;this.readyState="connecting";this.bufferedAmount=0;}
 connect(){if(this.readyState!=="connecting")return;this.readyState="open";this.pc.connectionState="connected";queueMicrotask(()=>this.onopen?.());}
 send(raw){if(this.readyState!=="open"||this.peer?.readyState!=="open")throw Error("closed channel");const target=this.peer;if(this.pc.host){payload+=typeof raw==="string"?Buffer.byteLength(raw):raw.byteLength;frames++;}if(typeof raw!=="string")raw=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);queueMicrotask(()=>{if(target.readyState==="open")target.onmessage?.({data:raw});});}
 close(){if(this.readyState==="closed")return;this.readyState="closed";const target=this.peer;queueMicrotask(()=>this.onclose?.());if(target&&target.readyState!=="closed"){target.readyState="closed";queueMicrotask(()=>target.onclose?.());}}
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


const map=process.argv.includes("--hospital")?"hospital":"dorm";
let payload=0,frames=0;
const lobbies=[],guests=[],failure=[],room=createRoom("normal","host",map);
let host;
function broadcast(){if(!host)return;syncMembers(room,host.members());for(const slot of host.members())host.send({type:"room",room:roomFor(room,slot),slot},slot);}
async function guest(expectFull=false){
 const c={slot:null,room:null,frames:[],begins:[],errors:[]};
 c.lobby=new Lobby(false,"V2ROOM",{map:map==="hospital"?"dorm":"hospital",join(){},error:e=>c.errors.push(e),message(_from,msg){
  if(msg.type==="room"){c.slot=msg.slot;c.room=msg.room;}
  if(msg.type==="begin"){c.begins.push(msg);c.lobby.start();}
  if(msg.type==="frame")c.frames.push(msg);
 }});lobbies.push(c.lobby);
 if(expectFull){await until(()=>c.errors.length);assert.equal(c.slot,null);c.lobby.close();return c;}
 guests.push(c);await until(()=>c.slot!=null&&host.canStart());return c;
}
try{
 host=new Lobby(true,"V2ROOM",{map,ready(){normalizeLiveRoom(room,host.events.map);broadcast()},join:broadcast,leave:broadcast,mapChanged(next){assert(changeLiveMap(room,0,next));broadcast()},mode(ok,mode){assert(ok);assert(changeDormMode(room,mode));broadcast();},error:e=>failure.push(e),message(slot,msg){if(msg.type==="seat-move"){assert(requestSeat(room,slot,msg.index,msg.expected,msg.fromIndex).ok);broadcast();}}});lobbies.push(host);
 await until(()=>host.signalReady);assert.equal(host.limit,10);
 for(let i=1;i<=9;i++)await guest();
 await until(()=>host.connected().length===9&&host.connected().every(p=>p.baselineCodec));
 assert.equal(host.events.map,map);assert(guests.every(c=>c.lobby.events.map===map));
 assert.equal(room.slots.length,10);assert.equal(capacity(room),10);assert.equal(seatCount(room),10);
 assert.equal(new Set(guests.map(c=>c.slot)).size,9);
 const alternative=map==="dorm"?"hospital":"dorm",seats=room.humanSeats.slice();
 assert(!guests[0].lobby.requestLiveMap(alternative));assert(guests[0].lobby.relay(null,"map",{map:alternative}));
 await sleep(80);assert.equal(room.map,map);
 assert(!host.requestLiveMap("classic"));assert(host.requestLiveMap(alternative));assert(!host.canStart());
 await until(()=>host.events.map===alternative&&guests.every(c=>c.room?.map===alternative&&c.lobby.events.map===alternative));
 assert.deepEqual(room.humanSeats,seats);assert.equal(host.connected().length,9);
 const mapSocket=host.socket;mapSocket.close(1001,"network");await until(()=>host.socket!==mapSocket&&host.signalReady&&host.canStart());assert.equal(room.map,alternative);
 assert(host.requestLiveMap(map));await until(()=>host.events.map===map&&guests.every(c=>c.room?.map===map&&c.lobby.events.map===map));
 assert.deepEqual(room.humanSeats,seats);
 const over=await guest(true);assert(over.errors[0].includes("ห้องเต็ม"));
 const oldHost=host.socket;oldHost.close(1001,"network");await until(()=>host.socket!==oldHost&&host.signalReady&&host.canStart());assert.equal(host.limit,10);assert.equal(room.slots.length,10);
 const last=guests.at(-1),old=last.lobby.socket,peer=[...host.peers].find(([,p])=>p.slot===9)[0];
 old.close(1001,"network");await until(()=>last.lobby.socket!==old&&last.lobby.signalReady&&host.canStart());
 assert.equal(last.slot,9);assert.equal(last.lobby.events.map,map);assert.equal([...host.peers].find(([,p])=>p.slot===9)[0],peer);
 for(const slot of [8,9]){const c=guests.find(c=>c.slot===slot),i=slot;await until(()=>c.room?.map===map);
 c.lobby.send({type:"seat-move",index:i,expected:seatToken(c.room,i),fromIndex:seatIndex(c.room,slot)});await until(()=>seatIndex(room,slot)===i);}
 assert(canStart(room));assert.equal(room.humanSeats.filter(i=>i!=null).length,8);
 assert.equal(roundHunters(room).ghostSlot,8);assert.equal(roundHunters(room).secondGhost.slot,9);
 assert(!host.requestDormMode(false));
 assert(host.relay(null,"mode",{dormV2:false}));await sleep(100);assert.equal(host.limit,10);assert.equal(host.events.map,map);assert.deepEqual(failure,[]);
 assert(host.setEconomy(true));host.start();for(const c of guests)host.send({type:"begin",game:{},round:1},c.slot);
 await until(()=>guests.every(c=>c.begins.length===1));
 // Both maps use a bounded, negotiated per-recipient frame; verify all
 // nine guest receivers reconstruct their own snapshot and acknowledge.
 for(let tick=0;tick<3;tick++){
  for(const c of guests){
   const game={map,seconds:1000-tick,players:{0:{name:"host"},9:{obscured:true}},ghost:{slot:8},partner:{slot:9},...(map==="hospital"?{hospital:{chapter:0}}:{dorm:{done:[]}}),padding:"abc".repeat(1000),ownSlot:c.slot};
   assert(host.send({type:"frame",game},c.slot,1000+tick*100));
  }
  await until(()=>guests.every(c=>c.frames.length===tick+1));
  assert(guests.every(c=>c.frames.at(-1).game.ownSlot===c.slot));
 }
 assert(host.connected().every(p=>p.frameSender?.base));
 console.log("PASS 10 real connection slots: canonical "+map+" map, V1 mode rejected, 9 peers, 11th denied, highest slot9 resume, ghost8+9 seats, 8 survivors, no shrink, codec negotiation");
}finally{for(const lobby of lobbies)lobby.close();await mf.dispose();}
