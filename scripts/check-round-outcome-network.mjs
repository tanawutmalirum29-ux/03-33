// Real local Miniflare signaling + Lobby with ordered data-channel surrogate.
// No actual ICE or physical device claim.
import {build} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import assert from "node:assert/strict";
import {setMaxListeners} from "node:events";
import {Lobby} from "../src/online.js";
import {newGame,removePlayer,stateFor,step} from "../src/game.js";
import {finishDormEscape,target,EARLIEST_ESCAPE} from "../src/dorm-quests.js";
import {interact,actionAt} from "../src/story.js";
import {exit} from "../src/floor.js";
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
 send(raw){if(this.readyState!=="open"||this.peer?.readyState!=="open")throw Error("closed channel");const target=this.peer;queueMicrotask(()=>{if(target.readyState==="open")target.onmessage?.({data:raw});});}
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

const lobbies=[];
try {
 for(const dormV2 of [false,true]){
  const code=dormV2?"MED988":"MED987",guests=[],failure=[];let game,host;
  host=new Lobby(true,code,{ready(){},join(){},leave(slot){if(game)removePlayer(game,slot);},error:e=>failure.push(e),message(){}});lobbies.push(host);
  await until(()=>host.signalReady);
  for(let i=1;i<=4;i++){
   const c={frames:[],results:[],begins:[]};
   c.lobby=new Lobby(false,code,{join(){},error:e=>failure.push(e),message(slot,msg){
     if(msg.type==="begin"){c.begins.push(msg);c.lobby.start();}
     if(msg.type==="result")c.results.push(msg);
   }});lobbies.push(c.lobby);guests.push(c);
   await until(()=>host.connected().length===i&&host.canStart());
  }
  // Highest slot reconnects before start without losing its reserved seat.
  const c=guests[3],old=c.lobby.socket,id=[...host.peers].find(([,p])=>p.slot===4)[0];
  old.close(1001,"network");
  await until(()=>c.lobby.socket!==old&&c.lobby.signalReady&&host.canStart());
  assert.equal([...host.peers].find(([,p])=>p.slot===4)[0],id);
  game=newGame([0,...host.members()],{dormV2,ghostSlot:4,names:{0:"โฮสต์",1:"เพื่อนหนึ่ง",2:"เพื่อนสอง",3:"เพื่อนสาม",4:"ผู้ล่า"},humanPerks:{0:"economy",1:"keen"}});
  host.start();
  for(const p of host.connected())host.send({type:"begin",game:stateFor(game,p.slot),slot:p.slot},p.slot);
  await until(()=>guests.every(c=>c.begins.length===1));
  for(const c of guests){assert(!c.begins[0].game.roundOutcome);assert(!c.begins[0].game.roundOutcomeRoster);}
  // A real channel loss of survivor 3 during the round is irreversible in
  // the current architecture, unlike the actual pregame reconnect above.
  guests[2].lobby.connected()[0].channel.close();
  await until(()=>!game.players[3]&&host.connected().length===3);
  assert.equal(failure.length,1);
  if(dormV2){
   game.dorm.done.push("report","frontKey","front");game.dorm.power=1;
   game.exitOpenings.front={elapsed:50,open:true,owner:null,point:target(game,"front")};
   for(const slot of [0,1]){const p=game.players[slot];Object.assign(p,target(game,"front").stand);assert(finishDormEscape(game,p,"front"));}
   game.seconds=.001;step(game,{},.025);
  }else{
   game.players[2].eliminated=true;game.players[2].lives=0;
   game.stage="exit";game.installed=2;
   Object.assign(game.players[0],{floor:2,x:exit.x,z:exit.z-1,yaw:Math.PI,pitch:0});
   assert.equal(actionAt(game,game.players[0]).kind,"escape");interact(game,game.players[0]);
  }
  assert.equal(game.result,"won");assert.equal(game.roundOutcome.winner,"draw");assert.equal(game.roundOutcome.total,4);assert.equal(game.roundOutcome.escaped,2);
  for(const p of host.connected())host.send({type:"result",game:stateFor(game,p.slot)},p.slot);
  const retained=[guests[0],guests[1],guests[3]];
  await until(()=>retained.every(c=>c.results.length===1));
  for(const c of retained){
   assert.deepEqual(c.results[0].game.roundOutcome,JSON.parse(JSON.stringify(game.roundOutcome)));
   assert.equal(c.results[0].game.roundOutcomeRoster,undefined);
  }
  assert.equal(game.roundOutcome.survivors[3].status,"disconnected");
  assert.equal(game.roundOutcome.hunters[0].name,"ผู้ล่า");
  console.log("PASS",dormV2?"Dorm V2":"classic",JSON.stringify({winner:game.roundOutcome.winner,total:game.roundOutcome.total,escaped:game.roundOutcome.escaped,retainedGuestResults:retained.length,actualHostRoster:game.roundOutcome.survivors.map(p=>p.status),pregameReconnect:true}));
  for(const c of guests)c.lobby.close();host.close();
 }
}finally{for(const lobby of lobbies)lobby.close();await mf.dispose();}
