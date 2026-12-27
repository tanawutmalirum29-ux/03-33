// Ten-member localhost Miniflare/Lobby integration fixture, actual host
// combat, Trace aim and arrival; --hospital selects that map, --mixed
// emulates two legacy codec advertisements with current receivers. No native ICE/WAN.
import {build} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import assert from "node:assert/strict";
import {setMaxListeners} from "node:events";
import {Lobby} from "../src/online.js";
import {newGame,step,stateFor} from "../src/game.js";
import {traceTargets,traceAimTarget,traceStationLanding,TRACE} from "../src/trace-perk.js";
import {height} from "../src/stairs.js";
import {mergeTraceCommands} from "../src/trace-state.js";
import {tickPerks} from "../src/ghost-perks.js";
import {attackYaw} from "../src/ghost-combat.js";
import {F1} from "../src/hospital-plan.js";
import {isBaselineFrame,decodeHospitalFrame} from "../src/frame-codec.js";
const mixed=process.argv.includes("--mixed");let serial=0,wireFrames=0,binaryFrames=0,legacyFrames=0,jsonFrames=0;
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
 send(raw){if(this.readyState!=="open"||this.peer?.readyState!=="open")throw Error("closed channel");const target=this.peer;if(!this.pc.host&&mixed&&typeof raw==="string"){
   const msg=JSON.parse(raw);
   if(msg.type==="frame-codec"&&this.peer.pc.id===2)raw=JSON.stringify({...msg,baseline:"dorm-baseline-3"});
   if(msg.type==="frame-codec"&&this.peer.pc.id===3)raw=JSON.stringify({...msg,codec:"json",baseline:null});
  }
  if(this.pc.host){
   payload+=typeof raw==="string"?Buffer.byteLength(raw):raw.byteLength;frames++;
   if(typeof raw==="string"){if(JSON.parse(raw).type==="frame")jsonFrames++;}
   else if(isBaselineFrame(raw))binaryFrames++;
   else if(decodeHospitalFrame(raw))legacyFrames++;
  }if(typeof raw!=="string")raw=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);queueMicrotask(()=>{if(target.readyState==="open")target.onmessage?.({data:raw});});}
 close(){if(this.readyState==="closed")return;this.readyState="closed";const target=this.peer;queueMicrotask(()=>this.onclose?.());if(target&&target.readyState!=="closed"){target.readyState="closed";queueMicrotask(()=>target.onclose?.());}}
}
class PeerConnection{
 constructor(){this.connectionState="new";this.iceGatheringState="complete";}
 createDataChannel(){this.id=++serial;this.host=true;return this.ch=new DataChannel(this);}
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
let host,game;const inputs=new Map();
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
 host=new Lobby(true,"V2ROOM",{map,ready:broadcast,join:broadcast,leave:broadcast,mode(ok,mode){assert(ok);assert(changeDormMode(room,mode));broadcast();},error:e=>failure.push(e),message(slot,msg){if(msg.type==="input"){const merged=mergeTraceCommands(inputs.get(slot)?.trace,msg.input.trace);inputs.set(slot,{...msg.input,...(merged.length?{trace:merged}:{})});}else if(msg.type==="seat-move"){assert(requestSeat(room,slot,msg.index,msg.expected,msg.fromIndex).ok);broadcast();}}});lobbies.push(host);
 await until(()=>host.signalReady);assert.equal(host.limit,10);
 for(let i=1;i<=9;i++)await guest();
 await until(()=>host.connected().length===9&&host.connected().filter(p=>p.baselineCodec).length===(mixed?7:9));
 assert.equal(host.events.map,map);assert(guests.every(c=>c.lobby.events.map===map));
 assert.equal(room.slots.length,10);assert.equal(capacity(room),10);assert.equal(seatCount(room),10);
 assert.equal(new Set(guests.map(c=>c.slot)).size,9);
 const over=await guest(true);assert(over.errors[0].includes("ห้องเต็ม"));
 if(!mixed){
 const oldHost=host.socket;oldHost.close(1001,"network");await until(()=>host.socket!==oldHost&&host.signalReady&&host.canStart());assert.equal(host.limit,10);assert.equal(room.slots.length,10);
 const last=guests.at(-1),old=last.lobby.socket,peer=[...host.peers].find(([,p])=>p.slot===9)[0];
 old.close(1001,"network");await until(()=>last.lobby.socket!==old&&last.lobby.signalReady&&host.canStart());
 assert.equal(last.slot,9);assert.equal(last.lobby.events.map,map);assert.equal([...host.peers].find(([,p])=>p.slot===9)[0],peer);
 }
 for(const slot of [8,9]){const c=guests.find(c=>c.slot===slot),i=slot;await until(()=>c.room?.map===map);
 c.lobby.send({type:"seat-move",index:i,expected:seatToken(c.room,i),fromIndex:seatIndex(c.room,slot)});await until(()=>seatIndex(room,slot)===i);}
 assert(canStart(room));assert.equal(room.humanSeats.filter(i=>i!=null).length,8);
 assert.equal(roundHunters(room).ghostSlot,8);assert.equal(roundHunters(room).secondGhost.slot,9);
 assert(!host.requestDormMode(false));
 assert(host.relay(null,"mode",{dormV2:false}));await sleep(100);assert.equal(host.limit,10);assert.equal(host.events.map,map);assert.deepEqual(failure,[]);

 assert(host.setEconomy(true));
 game=newGame(room.slots,{map,dormV2:map==="dorm",ghostSlot:8,ghostType:"warden",ghostPerk:"trace",secondGhost:{slot:9,type:"doll",perk:"trace"},spawnRandom:()=>.37,rescuePilot:true,questEnabled:true});
 for(const h of [game.ghost,game.partner])Object.assign(h,{active:true,wakeRemaining:0,skillLock:0,stun:0,delay:0});
 host.start();for(const c of guests)host.send({type:"begin",game:stateFor(game,c.slot),round:1},c.slot);
 await until(()=>guests.every(c=>c.begins.length===1));
 const h=game.ghost,k=game.partner,p=game.players[0];
 const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
 const send=async(slot,patch)=>{const c=guests.find(c=>c.slot===slot);inputs.delete(slot);c.lobby.send({type:"input",input:{...idle,...patch}});await until(()=>inputs.has(slot));return inputs.get(slot);};
 function tick(n=1){for(let i=0;i<n;i++){step(game,Object.fromEntries(inputs),.025);inputs.clear();}}
 const traceOrigin={x:h.x,z:h.z,floor:h.floor};
 const forged=await send(8,{trace:{action:"release",id:"forged",token:1,life:0,x:999,z:999},x:999,lives:99,teamHitReveal:[{kind:"hunter",x:999}],traceWarnings:[{x:999}]});
 for(const field of ["trace","x","lives","teamHitReveal","traceWarnings"])assert(!(field in forged));
 tick();assert.deepEqual({x:h.x,z:h.z,floor:h.floor},traceOrigin);
 await send(7,{trace:{action:"start",token:1,life:0}});tick();assert(!game.players[7].traceAiming);
 await send(8,{trace:{action:"start",token:1,life:0}});tick();assert(h.traceAiming);
 const rows=traceTargets(game,h);assert(rows.length);
 const aim=row=>{const x=row.x-h.x,z=row.z-h.z,y=row.y-height(h)-TRACE.eyeY;return {yaw:Math.atan2(-x,-z),pitch:Math.atan2(y,Math.hypot(x,z))};};
 // Actual melee input on the other hunter, placed in a valid local combat fixture.
 Object.assign(p,{x:map==="hospital"?0:8,z:map==="hospital"?0:-7,floor:map==="hospital"?F1:3,lives:1,hits:1,shield:0});
 Object.assign(k,{x:p.x,z:p.z-1,floor:p.floor,active:true,wakeRemaining:0,attack:null,delay:0,stun:0,frozen:false,power:0});
 await send(9,{yaw:attackYaw(k,p)-Math.PI,attack:true});tick();
 for(let i=0;i<40&&!p.downed;i++)tick();assert(p.downed);assert(h.traceAiming);
 let now=1000,frameCount=0,lastSend=-Infinity,ownerRows=0,publicWarnings=0,maxReveal=0,bytesAtStart=payload,rawBytes=0,rawExtra=0;
 async function emit(){
  if(now-lastSend<host.frameInterval())return;
  lastSend=now;
  for(const c of guests){
   const g=stateFor(game,c.slot),msg={type:"frame",game:g},raw=JSON.stringify(msg);
   assert.equal(!!g.ghost.traceStations,c.slot===8&&!!h.traceAiming);
   assert(!g.partner?.traceStations&&!g.partner?.traceAiming&&!g.partner?.traceChannel);
   if(c.slot===9)assert(!g.teamHitReveal);
   if(c.slot===8)for(const r of g.teamHitReveal||[])assert(!("perk" in r.actor)&&!("items" in r.actor)&&!("work" in r.actor));
   if(c.slot<8){
    assert(!g.ghost.traceChannel&&!g.ghost.traceAiming);
    for(const r of g.teamHitReveal||[])assert(!("perk" in r.actor)&&!("items" in r.actor)&&!("work" in r.actor));
   }
   for(const w of g.traceWarnings||[])assert(!("id" in w)&&!("slot" in w));
   ownerRows=Math.max(ownerRows,g.ghost.traceStations?.length||0);
   publicWarnings=Math.max(publicWarnings,g.traceWarnings?.length||0);
   maxReveal=Math.max(maxReveal,g.teamHitReveal?.length||0);
   const stripped={...msg,game:{...g,ghost:{...g.ghost}}};
   delete stripped.game.traceWarnings;delete stripped.game.teamHitReveal;delete stripped.game.ghost.traceStations;
   rawBytes+=Buffer.byteLength(raw);rawExtra+=Buffer.byteLength(raw)-Buffer.byteLength(JSON.stringify(stripped));
   assert(host.send(msg,c.slot,now));await until(()=>c.frames.length===frameCount+1);
   assert.deepEqual(c.frames.at(-1),JSON.parse(raw));
  }
  frameCount++;
 }
 // Aim hold and genuine down/attacker reveal overlap, then warning and reveal overlap.
 for(let i=0;i<12;i++){await emit();tick();now+=25;}
 assert(h.traceAiming&&stateFor(game,1).teamHitReveal?.some(r=>r.kind==="hunter"));
 const q=traceTargets(game,h).find(q=>{const a=aim(q);return traceStationLanding(game,q.id)&&Math.abs(a.pitch)<1.24&&traceAimTarget(game,h,a.yaw,a.pitch)?.id===q.id;});assert(q);
 const a=aim(q);
 await send(8,{...a,trace:{action:"release",token:1,life:0,id:q.id}});tick();
 assert(h.traceChannel);assert(stateFor(game,1).teamHitReveal?.some(r=>r.kind==="hunter"));
 for(let i=0;i<148;i++){await emit();tick();now+=25;}
 assert(!h.traceChannel&&h.traceArrivalSeq===1);assert(h.perkRecharge>145&&h.perkRecharge<=150);
 // Next release reaches the host in the same batch as start, before any
 // owner frame can acknowledge. An unrelated later motion packet changes
 // the latest input angles but must not replace the release-edge snapshot.
 tickPerks(h,150);const prospect={...h,traceAiming:true};const q2=traceTargets(game,prospect).find(q=>{const a=aim(q);return traceStationLanding(game,q.id)&&Math.abs(a.pitch)<1.24&&traceAimTarget(game,prospect,a.yaw,a.pitch)?.id===q.id;});assert(q2);
 const a2=aim(q2);const owner=guests.find(c=>c.slot===8);inputs.delete(8);
 owner.lobby.send({type:"input",input:{...idle,trace:{action:"start",token:2,life:0}}});await until(()=>inputs.has(8));
 owner.lobby.send({type:"input",input:{...idle,...a2,trace:{action:"release",token:2,life:0,...a2}}});await until(()=>inputs.get(8)?.trace?.length===2);
 owner.lobby.send({type:"input",input:{...idle,yaw:a2.yaw+Math.PI,pitch:a2.pitch}});await until(()=>Math.abs(inputs.get(8)?.yaw-(a2.yaw+Math.PI)%(Math.PI*2))<1e-8);
 tick();assert(h.traceChannel&&h.traceChannel.id===q2.id);tick(60);assert(h.traceArrivalSeq===2&&h.perkRecharge===150);
 assert(ownerRows>0&&publicWarnings>0&&maxReveal>=2);
 assert(host.connected().filter(p=>p.baselineCodec).every(p=>p.frameSender?.base));
 const kbps=(payload-bytesAtStart)*8/4/1000;
 console.log("TRACE_NETWORK",JSON.stringify({map,mixed,connections:10,frames:frameCount*9,ownerRows,publicWarnings,maxReveal,rawBytes,rawExtra,payloadBytes:payload-bytesAtStart,payloadKbps:kbps,binaryFrames,legacyFrames,jsonFrames,forgeryRejected:true,victimDown:true,traceArrival:true,fastReleaseBeforeAck:true,privacy:true}));

}finally{for(const lobby of lobbies)lobby.close();await mf.dispose();}
