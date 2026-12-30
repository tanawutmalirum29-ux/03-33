import {drainMalphasReleaseCues} from "./malphas-release-cue.js";
import {mergeMalphasActions} from "./malphas-input.js";
import {sanitizeRiftAction} from "./velcross-input.js";
import {BotAssist,solveRoute} from "./bot-assist.js";
import {nextTurn} from "./dorm-path.js";
import {hospitalWaypoint} from "./hospital-bot.js";
import {canCoalesceInput} from "./remote-input.js";
import {SHARED_FRAME,SharedSender,SharedReceiver,sharedPacket} from "./shared-frame.js";
import {SfuAudio} from "./sfu-audio.js";
import {SfuRouter} from "./sfu-router.js";
import {PublicSender,PublicReceiver} from "./public-frame.js";
import {createFrameQueue} from "./frame-queue.js";
import {QUEST_FRAME,initialQuests,stripQuests,restoreQuests} from "./quest-frame.js";
import {sanitizeTaskLinkCommand} from "./task-link.js";
import {sanitizeDollCommand} from "./cursed-doll.js";
import {sanitizeTraceCommands} from "./trace-state.js";
import { V2_PLAYERS,liveMap } from "./room.js";
import { FRAME_CODEC, FRAME_BASELINE_CODEC, encodeHospitalFrame, decodeHospitalFrame, HospitalFrameSender, HospitalFrameReceiver, isBaselineFrame, frameEpoch } from "./frame-codec.js";
import { VoiceChat } from "./voice.js";
import { LOBBY_GRACE_MS, MATCH_PROTOCOL, lobbyToken, sanitizePeerSeats, validPeerId } from "./lobby-session.js";

const guestSlots=Array.from({length:V2_PLAYERS-1},(_,i)=>i+1);
const HEARTBEAT_MS=10_000, ACK_MS=6_000, CONNECT_MS=20_000;
const ECONOMY_TARGET_BYTES_PER_SEC=75_000; // 600 Kbps payload; voice/RTC overhead separate
const terminal={
 locked:"เริ่มเกมแล้ว กลับเข้าได้เฉพาะผู้เล่นเดิมจากแท็บเดิม",version:"เวอร์ชันห้องไม่ตรงกัน กรุณาโหลดเกมใหม่",
 missing:"ไม่พบห้องนี้ ตรวจรหัสอีกครั้ง",taken:"รหัสซ้ำ ลองสร้างห้องอีกครั้ง",
 full:"ห้องเต็มแล้ว",ended:"โฮสต์ปิดห้องแล้ว",expired:"ห้องเดิมหมดเวลารอเชื่อมต่อ หรือถูกนำออกจากห้อง",
 kicked:"โฮสต์นำคุณออกจากห้อง",invalid:"การเชื่อมต่อห้องไม่ถูกต้อง",
 superseded:"ห้องนี้กำลังใช้งานในอีกหน้าต่าง",left:"ออกจากห้องแล้ว"
};
const closeSocket=(socket,reason)=>{try{socket?.close(1000,reason);}catch{}};
// Input is intent only. Validate the complete remote packet before it can
// reach the host simulation. Keep legacy numeric pickup/ward IDs, camera
// taps and the hospital’s named travel requests, but never accept a supplied
// position, life, role, inventory, clock or arbitrary action payload.
const itemId=value=>Number.isSafeInteger(value)&&value>0;
const travelIntent=value=>typeof value==="string"&&/^(?:lift:(?:10|11|12|13)|warp:(?:B1|F1|F2|RF)-[0-9]{3})$/.test(value);
const questIntent=value=>typeof value==="string" && value.length<=150 && /^quest:[a-z0-9-]{1,80}:[a-z0-9-]{1,48}$/.test(value);
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function sanitizeRemoteInput(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||
    ![raw.yaw,raw.pitch,raw.forward,raw.right].every(Number.isFinite))return null;
 const trace=sanitizeTraceCommands(raw.trace),dollAction=sanitizeDollCommand(raw.dollAction),taskLink=sanitizeTaskLinkCommand(raw.taskLink);
 const riftAction=sanitizeRiftAction(raw.riftAction);
 const malphasActions=mergeMalphasActions([],Array.isArray(raw.malphasActions)?raw.malphasActions.slice(0,4):[]);
 const w=raw.work,g=w?.gesture;
 const gestureOK=g===undefined||g&&typeof g==="object"&&!Array.isArray(g)&&Object.keys(g).every(k=>k==="kind"||k==="direction")&&
   (["turn","lift"].includes(g.kind)?[1,-1].includes(g.direction):["dock","pump"].includes(g.kind)&&g.direction===undefined);
 const work=w&&Number.isSafeInteger(w.session)&&w.session>=0&&Number.isSafeInteger(w.step)&&w.step>=0&&Number.isInteger(w.button)&&w.button>=-1&&w.button<=64&&gestureOK?
  {session:w.session,step:w.step,button:w.button,...(g?{gesture:{kind:g.kind,...(g.direction==null?{}:{direction:g.direction})}}:{})}:null;
 return {
  ...(work?{work}:{}),
  ...(riftAction?{riftAction}:{}),
  ...(malphasActions.length?{malphasActions}:{}),
  ...(trace.length?{trace}:{}),
  ...(dollAction?{dollAction}:{}),
  ...(taskLink?{taskLink}:{}),...(raw.taskLinkBusy===true?{taskLinkBusy:true}:{}),
  ...((raw.viewMode===1||raw.viewMode===3||raw.viewMode==="free")&&Number.isFinite(raw.viewYaw)&&Number.isFinite(raw.viewPitch)?
    {viewMode:raw.viewMode,viewYaw:raw.viewYaw%(Math.PI*2),viewPitch:clamp(raw.viewPitch,-1.24,1.24)}:{}),
  // Key and touch input can add to ±2. The engine normalizes total movement.
  yaw:raw.yaw%(Math.PI*2),pitch:clamp(raw.pitch,-1.24,1.24),
  forward:clamp(raw.forward,-2,2),right:clamp(raw.right,-2,2),
  crouch:raw.crouch===true,light:raw.light===true,
  ...(Number.isSafeInteger(raw.lightLife)&&raw.lightLife>=0?{lightLife:raw.lightLife}:{}),
  ...(raw.photoHold===true?{photoHold:true}:{}),
  ...(raw.photoProtect===true?{photoProtect:true}:{}),
  ...(raw.shadowHold===true?{shadowHold:true}:{}),
  skill:raw.skill===true,attack:raw.attack===true,perk:raw.perk===true,
  use:raw.use===true||raw.use==="self:toggle"||raw.use==="roman:place"||typeof raw.use==="string"&&/^(?:vault|pallet|roman:break):[1-9][0-9]{0,5}$/.test(raw.use)||raw.use==="exit:cancel"||itemId(raw.use)||travelIntent(raw.use)||questIntent(raw.use)||raw.use==="shadow:dash"||raw.use==="shadow:cancel"||typeof raw.use==="string"&&/^heal:(?:cancel|start:[0-9]{1,2}:[0-9]{1,12}|hit:[0-9]{1,12})$/.test(raw.use)?raw.use:false,
  ward:raw.ward===true||itemId(raw.ward)?raw.ward:false,
  drop:itemId(raw.drop)?raw.drop:false,channel:[-1,1,2,3,4].includes(raw.channel)?raw.channel:false,
 };
}


// The simulation, private views and inputs always stay on the RTC path.
export function roomCode(){
 const letters="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
 return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>letters[n%letters.length]).join("");
}
export class Lobby {
 constructor(host,code,events,resume={}){
  this.host=host;this.code=code;this.events=events;this.token=resume.token||lobbyToken();
  this.applyLiveMap(events.map);
  this.economy=host&&resume.economy!==false;
  this.frameBatchAt=null;this.frameBatchBytes=this.frameBytesEMA=0;
  this.peers=new Map();this.kicked=new Set();this.earlyIce=new Map();
  this.inGame=false;this.closed=false;this.hostAway=false;this.everReady=!!resume.confirmed;this.signalReady=false;
  this.startedAt=Date.now();this.retryDelay=500;this.status="connecting";this.signalChain=Promise.resolve();
  if(host)for(const row of sanitizePeerSeats(resume.peers,this.limit))this.reserve(row.id,row.slot);
  const options=new URL(location.href).searchParams;
  this.shareFrames=options.get("shared")!=="0";
  this.assist=options.get("assist")!=="0";
  this.canHelp=this.assist&&(options.get("assist")==="1"||
    navigator.hardwareConcurrency>=4&&(navigator.deviceMemory??4)>=4);
  this.sfuOptIn=new URL(location.href).searchParams.get("sfu")==="1";
  this.voice=new VoiceChat(host,{session:events.voiceSession,changed:events.voiceChanged});
  this.wake=()=>{if(!document.hidden)this.foreground();};
  this.save=()=>this.events.state?.(this);
  this.visibility=()=>{this.save();this.wake();};
  document.addEventListener("visibilitychange",this.visibility);
  window.addEventListener("pagehide",this.save);window.addEventListener("pageshow",this.wake);window.addEventListener("focus",this.wake);
  window.addEventListener("online",this.wake);
  this.openSocket();
  this.heartbeat=setInterval(()=>this.foreground(),HEARTBEAT_MS);
 }
 snapshot(){
  return {code:this.code,host:this.host,token:this.token,confirmed:this.everReady,economy:this.economy,
    peers:this.host?[...this.peers].map(([id,p])=>({id,slot:p.slot})):[]};
 }
 // The owner may reduce only outbound state snapshots. Inputs, host
 // physics, voice activity and reliable round/result messages are unchanged.
 setEconomy(enabled){
  if(!this.host||this.closed)return false;
  this.economy=enabled===true;this.frameBatchAt=null;this.frameBatchBytes=this.frameBytesEMA=0;this.save();return true;
 }
 frameInterval(){
  if(!this.host||!this.economy)return 50;
  const congested=this.connected().some(p=>!p.baselineCodec||p.channel.bufferedAmount>16000);
  // Aggregate per-recipient payload actually accepted on the preceding
  // snapshot ticks. Use a conservative moving estimate so a keyframe
  // spike doesn't permanently penalize responsive movement. Limit economy
  // to roughly 4–10Hz in a sustained expensive/queued round; no bandwidth
  // promise for unsupported peers or voice. Inputs and physics are unchanged.
  const bytes=Math.max(this.frameBytesEMA||0,(this.frameBatchBytes||0)*.5);
  const budgetInterval=clamp(Math.ceil(1000*bytes/ECONOMY_TARGET_BYTES_PER_SEC),100,250);
  return congested?Math.max(150,budgetInterval):budgetInterval;
 }
 noteFrameBytes(now,bytes){
  if(!this.economy||!Number.isFinite(now)||!Number.isFinite(bytes)||bytes<0)return;
  if(this.frameBatchAt!==now){
   if(this.frameBatchAt!==null)this.frameBytesEMA=this.frameBytesEMA*.75+this.frameBatchBytes*.25;
   this.frameBatchAt=now;this.frameBatchBytes=0;
  }
  this.frameBatchBytes+=bytes;
 }
 applyLiveMap(map){this.events.map=liveMap(map);this.events.dormV2=this.events.map==="dorm";this.limit=V2_PLAYERS;}
 // The host owns rematch maps. Server membership stays locked.
 requestLiveMap(map,rematch=false){
  if(!this.host||this.closed||this.pendingMap||!["dorm","hospital"].includes(map)||map===this.events.map)return false;
  if(this.inGame){
   if(!rematch)return false;
   this.applyLiveMap(map);this.events.mapChanged?.(map);this.save();return true;
  }
  if(!this.signalReady||!this.relay(null,"map",{map}))return false;
  this.pendingMap=map;this.updateStatus();return true;
 }
 // V1 is no longer selectable over the live signaling protocol.
 requestDormMode(){return false;}
 error(text){if(!this.closed)this.events.error(text);}
 updateStatus(){
  const old=this.status;
  if(this.inGame)this.status=this.canStart()?"ready":"reconnecting";
  else if(!this.signalReady)this.status=this.everReady?"reconnecting":"connecting";
  else if(this.host)this.status=this.canStart()?"ready":"reconnecting";
  else this.status=this.connected().length&&!this.hostAway?"ready":this.everReady?"reconnecting":"connecting";
  this.save();
  if(old!==this.status)this.events.connection?.(this.status);
 }
 canStart(){
  return !this.pendingMap&&this.connected().length===this.peers.size&&
    (this.inGame||this.signalReady&&![...this.peers.values()].some(p=>p.signalAway));
 }
 // Seats are reserved independently of a temporarily lost data channel.
 members(){return this.host?[...this.peers.values()].map(p=>p.slot):[];}
 reserve(id,slot){
  if(this.peers.has(id))return this.peers.get(id);
  const next=this.host?(slot??guestSlots.find(n=>n<this.limit&&![...this.peers.values()].some(p=>p.slot===n))):0;
  if(!Number.isInteger(next)||next<0||next>=this.limit||
     (this.host&&(!validPeerId(id)||next===0||[...this.peers.values()].some(p=>p.slot===next))))return null;
  const peer={slot:next,pc:null,channel:null,pending:[],attempt:null,signalAway:true,frameCodec:false,baselineCodec:false,codecAdvertised:false,frameEpoch:0,frameSender:null,frameReceiver:null,resyncAt:-Infinity};
  this.peers.set(id,peer);return peer;
 }
 noSignals(){return this.closed||this.inGame&&!this.live;}
 stopRecovery(){
  this.live=false;this.signalReady=false;this.publicSender=null;
  this.stopSignals();closeSocket(this.socket,"leave");
  for(const [id,p] of this.peers)if(p.channel?.readyState!=="open")this.remove(id);
 }
 openSocket(){
  if(this.noSignals())return;
  clearTimeout(this.reconnectTimer);clearTimeout(this.probeTimer);
  const previous=this.socket;
  this.signalReady=false;this.socket=null;this.lastAck=0;this.socketStarted=Date.now();
  if(previous)this.stopSfu();
  if(previous){previous.onmessage=previous.onclose=previous.onerror=null;closeSocket(previous,"retry");}
  const url=new URL("/signal/"+this.code,location.href);
  url.protocol=location.protocol==="https:"?"wss:":"ws:";
  if(this.host)url.searchParams.set("host","1");
  if(this.host){url.searchParams.set("map",this.events.map);url.searchParams.set("mode","v2");}
  url.searchParams.set("v",MATCH_PROTOCOL);
  if(this.inGame)url.searchParams.set("playing","1");
  url.searchParams.set("token",this.token);
  if(this.everReady)url.searchParams.set("resume","1");
  let socket;try{socket=new WebSocket(url);}catch{this.scheduleReconnect();return;}
  socket.binaryType="arraybuffer";this.socket=socket;this.updateStatus();
  socket.onmessage=({data})=>{
   if(this.socket!==socket||this.noSignals())return;
   if(data==="pong"){this.lastAck=Date.now();clearTimeout(this.probeTimer);return;}
   if(data instanceof ArrayBuffer){
    const p=this.peers.get("host");
    if(this.host||!this.inGame||p?.channel?.readyState!=="open")return;
    if(sharedPacket(data)){p.groupRx?.block(data,true);return;}
    const seq=p.blocks?.receive(data,p.frameEpoch);
    if(seq)this.send({type:"public-ack",seq});
    return;
   }
   let msg;try{msg=JSON.parse(data);}catch{return;}
   this.lastAck=Date.now();clearTimeout(this.probeTimer);
   // Keep ICE/offer operations in order despite async WebRTC methods.
   this.signalChain=this.signalChain.then(()=>this.socket===socket&&this.signal(msg)).catch(()=>{
    if(this.socket===socket&&!this.noSignals())this.scheduleReconnect();
   });
  };
  socket.onclose=({reason})=>{
   if(this.socket!==socket||this.noSignals())return;
   this.stopSfu();this.signalReady=false;this.updateStatus();
   if(reason==="started"&&this.connected().length){
    if(this.startNotice)return;
    // Reliable data channel delivers begin immediately after host closes
    // signaling. Do not attempt to recreate the now-closed room.
    clearTimeout(this.reconnectTimer);this.startNotice=setTimeout(()=>{if(!this.inGame)this.error("โฮสต์เริ่มเกมแล้ว แต่การเชื่อมต่อขาดหาย");},CONNECT_MS);
    return;
   }
   if(this.inGame&&["expired","missing","locked"].includes(reason))return this.stopRecovery();
   if(Object.hasOwn(terminal,reason)){this.error(terminal[reason]);return;}
   this.scheduleReconnect();
  };
  socket.onerror=()=>{if(this.socket===socket&&!this.noSignals())this.scheduleReconnect();};
  this.probeTimer=setTimeout(()=>{if(this.socket===socket&&!this.signalReady&&!document.hidden)this.scheduleReconnect();},CONNECT_MS);
 }
 scheduleReconnect(){
  if(this.noSignals()||this.startNotice)return;
  if(!this.reconnectSince)this.reconnectSince=Date.now();
  if(Date.now()-this.reconnectSince>LOBBY_GRACE_MS){
   if(this.inGame)return this.stopRecovery();
   this.error("กลับเข้าห้องไม่สำเร็จภายใน 5 นาที กรุณาเข้าห้องใหม่");return;
  }
  this.signalReady=false;this.updateStatus();
  clearTimeout(this.reconnectTimer);
  this.reconnectTimer=setTimeout(()=>this.openSocket(),this.retryDelay);
  this.retryDelay=Math.min(5000,this.retryDelay*2);
 }
 foreground(){
  if(this.noSignals()||this.startNotice||document.hidden)return;
  this.save();
  if(!this.socket||this.socket.readyState>=WebSocket.CLOSING){this.openSocket();return;}
  if(this.socket.readyState===WebSocket.CONNECTING){
   if(Date.now()-this.socketStarted>CONNECT_MS)this.openSocket();return;
  }
  if(this.probeTimer)clearTimeout(this.probeTimer);
  if(this.live){
   try{this.socket.send("ping");}catch{return this.scheduleReconnect();}
  }else this.relay(null,"ping");
  const socket=this.socket,at=Date.now();
  this.probeTimer=setTimeout(()=>{
   if(this.socket===socket&&!document.hidden&&this.lastAck<at)this.openSocket();
  },ACK_MS);
  // A peer can lose RTC while the signaling socket is still healthy.
  for(const [id,p] of this.peers)if(p.pc?.connectionState==="failed"||p.channel?.readyState==="closed"||(!p.pc&&this.signalReady))this.requestRecovery(id);
 }
 relay(to,type,data,attempt){
  if(this.socket?.readyState!==WebSocket.OPEN)return false;
  try{this.socket.send(JSON.stringify({to,type,data,...(attempt?{attempt}:{})}));return true;}catch{return false;}
 }
 disposePeer(peer){
  this.stopSfu();
  clearTimeout(peer.disconnectTimer);clearTimeout(peer.connectTimer);
  this.frames?.cancel(peer);
  peer.helper=false;peer.world=null;peer.held=null;peer.shared=false;peer.groupRx=null;peer.groupFields=null;peer.groupKey=null;peer.relayWait=null;
  peer.realtime=false;peer.publicAck=null;peer.blocks=null;peer.questCodec=false;peer.quests=null;
  const pc=peer.pc,channel=peer.channel;
  peer.pc=peer.channel=null;peer.pending=[];peer.attempt=null;peer.frameCodec=peer.baselineCodec=peer.codecAdvertised=false;peer.frameEpoch=0;peer.frameSender=peer.frameReceiver=null;peer.resyncAt=-Infinity;
  if(channel){channel.onclose=channel.onopen=channel.onmessage=null;try{channel.close();}catch{}}
  if(pc){pc.onconnectionstatechange=pc.onicecandidate=pc.ontrack=pc.ondatachannel=null;try{pc.close();}catch{}}
  this.voice.remove(peer.slot);
 }
 requestRecovery(id){
  const p=this.peers.get(id);
  if(this.noSignals()||!this.signalReady||!p||this.kicked.has(id)||this.host&&p.signalAway||!this.host&&this.hostAway)return;
  if(Date.now()-(p.lastRecovery||0)<1500)return;
  p.lastRecovery=Date.now();
  this.relay(id,"reconnect");
 }
 peerLost(id,pc){
  const p=this.peers.get(id);if(!p||p.pc!==pc)return;
  if(this.inGame&&!this.live)return this.remove(id);
  this.disposePeer(p);
  if(this.inGame&&!p.grace){
   this.events.away?.(p.slot);
   p.grace=setTimeout(()=>{
    if(this.peers.get(id)!==p||p.channel?.readyState==="open")return;
    if(this.host)this.kick(p.slot,true);else this.remove(id);
   },LOBBY_GRACE_MS);
  }
  this.updateStatus();this.requestRecovery(id);
 }
 connect(id,attempt){
  const peer=this.reserve(id);if(!peer)return null;
  if(peer.pc)this.disposePeer(peer);
  const local=["localhost","127.0.0.1","[::1]"].includes(location.hostname);
  const pc=new RTCPeerConnection({iceServers:local?[]:[{urls:"stun:stun.cloudflare.com:3478"}]});
  peer.pc=pc;peer.attempt=attempt;peer.pending=this.earlyIce.get(id+":"+attempt)||[];
  this.earlyIce.delete(id+":"+attempt);
  if(this.inGame)peer.connectTimer=setTimeout(()=>{
   if(peer.pc===pc&&peer.channel?.readyState!=="open")this.peerLost(id,pc);
  },CONNECT_MS);
  this.voice.offer(pc,peer.slot);
  pc.ontrack=event=>{if(peer.pc===pc)this.voice.remote(peer.slot,event.track);};
  pc.onicecandidate=({candidate})=>{if(candidate&&peer.pc===pc)this.relay(id,"ice",candidate,attempt);};
  pc.onconnectionstatechange=()=>{
   if(peer.pc!==pc)return;
   clearTimeout(peer.disconnectTimer);
   if(pc.connectionState==="failed")return this.peerLost(id,pc);
   if(pc.connectionState==="disconnected")peer.disconnectTimer=setTimeout(()=>{
    if(peer.pc===pc&&pc.connectionState==="disconnected")this.peerLost(id,pc);
   },8000);
  };
  const attach=channel=>{
   if(peer.pc!==pc){try{channel.close();}catch{}return;}
   peer.channel=channel;
   // Old peers keep their original JSON data messages. A new guest can
   // opt in, one connection at a time; both maps support binary frames.
   // Set arraybuffer rather than Blob so ordered delivery stays synchronous.
   channel.binaryType="arraybuffer";
   channel.onopen=()=>{
    if(peer.pc!==pc)return;
    if(!this.host)try{channel.send(JSON.stringify({type:"frame-codec",codec:FRAME_CODEC,baseline:FRAME_BASELINE_CODEC,quests:QUEST_FRAME,helper:this.canHelp,shared:this.shareFrames?SHARED_FRAME:null,realtime:this.sfuOptIn}));}catch{}
    clearTimeout(peer.connectTimer);clearTimeout(peer.grace);peer.grace=null;
    this.updateStatus();this.events.join(peer.slot);
   };
   const present=message=>{
    if(["begin","resume","frame"].includes(message?.type))peer.world=message.game;
    if(["result","room"].includes(message?.type))peer.world=null;
    this.events.message(peer.slot,message);
   };
   const deliver=message=>{
    if(message?.type==="frame")peer.groupRx?.clear();
    if(peer.blocks){
     message=peer.blocks.restore(message);
     if(!message){this.send({type:"public-ack",seq:0});return;}
    }
    const restored=restoreQuests(message,peer.quests);
    if(restored)present(restored);
   };
   channel.onmessage=event=>{
    if(this.closed||peer.pc!==pc)return;
    try{
     if(typeof event.data!=="string"){
      // Only owner-to-recipient snapshots have this representation. Guests
      // cannot send compressed control packets or game authority messages.
      if(!this.host){
       if(sharedPacket(event.data)){peer.groupRx?.block(event.data);return;}
       if(isBaselineFrame(event.data)){
        peer.frameReceiver??=new HospitalFrameReceiver(peer.frameEpoch);
        const decoded=peer.frameReceiver.receive(event.data);
        if(decoded.message)deliver(decoded.message);
        if(decoded.ack)try{channel.send(JSON.stringify({type:"frame-ack",seq:decoded.ack,epoch:peer.frameEpoch}));}catch{}
        if(decoded.resync&&performance.now()-peer.resyncAt>=500){
         peer.resyncAt=performance.now();
         try{channel.send(JSON.stringify({type:"frame-resync",epoch:peer.frameEpoch}));}catch{}
        }
       }else{
        const frame=decodeHospitalFrame(event.data);if(frame)deliver(frame);
       }
      }
      return;
     }
     if(this.host&&event.data.length>32768)return;
     const message=JSON.parse(event.data);
     if(message?.type==="sfu"&&message.data&&this.sfuOptIn){
      if(this.host)this.router?.receive(peer.slot,message.data);
      else this.sfuCommand(message.data);
      return;
     }
     if(this.host&&message?.type==="route-reply"){this.bots?.answer(peer,message);return;}
     if(!this.host&&message?.type==="route-plan"){
      if(this.canHelp&&!document.hidden&&peer.frameEpoch===message.epoch&&channel.bufferedAmount<8192){
       const answer=solveRoute(peer.world,message,nextTurn,hospitalWaypoint);
       if(answer)channel.send(JSON.stringify(answer));
      }
      return;
     }
     if(!this.host&&message?.type==="group-part"){peer.groupRx?.part(message);return;}
     if(this.host&&message?.type==="group-ack"){this.group?.ack(peer,message);return;}
     if(this.host&&message?.type==="group-reset"){
      if(message.epoch===this.group?.epoch)this.group?.reset(peer);
      return;
     }
     if(this.host&&message?.type==="frame-codec"){
      peer.realtime=message.realtime===true;
      if(peer.codecAdvertised)return;
      peer.codecAdvertised=true;
      peer.frameCodec=message.codec===FRAME_CODEC;
      peer.baselineCodec=peer.frameCodec&&message.baseline===FRAME_BASELINE_CODEC;
      peer.questCodec=message.quests===QUEST_FRAME;
      peer.helper=this.assist&&message.helper===true;
      peer.shared=this.shareFrames&&peer.baselineCodec&&message.shared===SHARED_FRAME;
     }else if(this.host&&message?.type==="public-ack"){
      peer.publicAck=this.publicSender?.current?.seq===message.seq?message.seq:null;
     }else if(this.host&&message?.type==="frame-ack"){
      if(peer.baselineCodec&&message.epoch===peer.frameEpoch)peer.frameSender?.ack(message.seq,message.epoch);
     }else if(this.host&&message?.type==="frame-resync"){
      if(peer.baselineCodec&&message.epoch===peer.frameEpoch&&peer.frameSender?.resync(performance.now(),message.epoch))this.frames?.cancel(peer);
     }else if(this.host&&message?.type==="input"){
      const input=sanitizeRemoteInput(message.input);
      if(!input)return;
      this.events.message(peer.slot,{type:"input",input});
     }else {
      if(!this.host&&["begin","resume"].includes(message?.type)){
       peer.held=null;peer.blocks=new PublicReceiver();peer.frameEpoch=frameEpoch(message.round);peer.frameReceiver=null;
       peer.quests=initialQuests(message);peer.resyncAt=-Infinity;
       peer.groupRx=new SharedReceiver(peer.frameEpoch,data=>this.send(data),present);
      }
      if(!this.host&&["room","result"].includes(message?.type))peer.groupRx=null;
      if(this.host)this.events.message(peer.slot,message);else deliver(message);
     }
    }catch{}
   };
   channel.onclose=()=>this.peerLost(id,pc);
  };
  if(this.host)attach(pc.createDataChannel("dorm"));
  else pc.ondatachannel=e=>attach(e.channel);
  return peer;
 }
 async signal({type,from,data,attempt,members,online,hostOnline,live,playing,publicRelay,sharedRelay,realtime,reconnect,rebuild,reason,map}){
  if(this.noSignals()||this.kicked.has(from))return;
  if(type==="sfu"&&this.host){this.router?.reply(data);return;}
  if(type==="terminal"){
   if(reason==="started"&&this.connected().length){
    this.signalReady=false;this.updateStatus();this.startNotice=setTimeout(()=>{if(!this.inGame)this.error("โฮสต์เริ่มเกมแล้ว แต่การเชื่อมต่อขาดหาย");},CONNECT_MS);return;
   }
   return this.error(terminal[reason]||"ห้องถูกปิดแล้ว");
  }
  if(type==="mode")return;
  if(type==="map"&&!this.inGame){
   if(!["dorm","hospital"].includes(map))return;
   this.applyLiveMap(map);this.pendingMap=null;
   this.events.mapChanged?.(map);this.updateStatus();return;
  }
  if(type==="ready"){
   this.sharedRelay=sharedRelay===true;
   this.live=live===true;this.realtime=realtime===true;
   if(this.host&&publicRelay)this.publicSender??=new PublicSender();
   if(!this.inGame){this.applyLiveMap(map??this.events.map);this.pendingMap=null;}
   if(this.host&&this.inGame&&!playing)this.lockRoom();
   this.everReady=true;this.signalReady=true;this.retryDelay=500;this.reconnectSince=0;
   if(this.host&&Array.isArray(members)){
    const roster=members.filter(validPeerId);
    for(const id of [...this.peers.keys()])if(!roster.includes(id))this.remove(id,this.inGame);
    for(const id of roster){const p=this.inGame?this.peers.get(id):this.reserve(id);if(p)p.signalAway=Array.isArray(online)?!online.includes(id):true;}
   }else if(!this.host)this.hostAway=hostOnline===false;
   this.updateStatus();
   if(this.host&&!this.inGame)this.events.ready();
   // If an earlier handshake was interrupted, rebuild its data channel.
   return;
  }
  if(type==="pong")return;
  if(type==="host-back"){this.hostAway=false;this.updateStatus();return;}
  if(type==="waiting-host"){this.hostAway=true;this.updateStatus();return;}
  if(type==="away"){const p=this.peers.get(from);if(p)p.signalAway=true;this.updateStatus();return;}
  if(type==="leave")return this.remove(from);
  if(type==="join"&&this.host){
   const existing=this.peers.get(from);
   if(this.inGame&&!existing){this.relay(from,"kick");return;}
   if(existing)existing.signalAway=false;
   if(this.inGame&&existing?.channel?.readyState==="open"&&!rebuild)return;
   if(this.inGame&&existing?.pc&&existing.channel?.readyState!=="open"&&Date.now()-existing.offeredAt<3000)return;
   if(existing?.channel?.readyState==="open"&&!reconnect){this.updateStatus();return this.events.join(existing.slot);}
   const peer=this.connect(from,lobbyToken());if(!peer)return;
   peer.signalAway=false;peer.offeredAt=Date.now();
   const pc=peer.pc;
   this.updateStatus();if(!this.inGame)this.events.join(peer.slot);
   await pc.setLocalDescription(await pc.createOffer());
   if(peer.pc===pc)this.relay(from,"offer",pc.localDescription,peer.attempt);
   return;
  }
  if(type==="ice"){
   const peer=this.peers.get(from);
   if(peer?.pc&&(!attempt||peer.attempt===attempt)){
    if(peer.pc.remoteDescription)await peer.pc.addIceCandidate(data);else if(peer.pending.length<64)peer.pending.push(data);
   }else if(!this.host&&attempt&&this.earlyIce.size<16){
    const key=from+":"+attempt,list=this.earlyIce.get(key)||[];
    if(list.length<64)list.push(data);this.earlyIce.set(key,list);
   }
   return;
  }
  if(type==="offer"&&!this.host){
   this.hostAway=false;
   const peer=this.connect(from,attempt||"legacy");if(!peer)return;
   const pc=peer.pc;this.updateStatus();
   await pc.setRemoteDescription(data);
   for(const ice of peer.pending.splice(0))await pc.addIceCandidate(ice);
   this.voice.answer(pc,peer.slot);
   await pc.setLocalDescription(await pc.createAnswer());
   if(peer.pc===pc)this.relay(from,"answer",pc.localDescription,attempt);
  }else if(type==="answer"&&this.host){
   const peer=this.peers.get(from);
   if(!peer?.pc||attempt&&peer.attempt!==attempt)return;
   await peer.pc.setRemoteDescription(data);
   for(const ice of peer.pending.splice(0))await peer.pc.addIceCandidate(ice);
  }
 }
 connected(){return [...this.peers.values()].filter(p=>p.channel?.readyState==="open");}
 publishMalphasReleaseCues(game,round,now=performance.now()){
  if(!this.host||this.closed)return 0;
  let sent=0;
  for(const {cue,slots} of drainMalphasReleaseCues(game))for(const slot of slots){
   if(slot!==0&&this.send({type:"malphas-release",round,cue},slot,now))sent++;
  }
  return sent;
 }
 broadcast(snapshot,game,round,now){
  const peers=this.connected(),epoch=frameEpoch(round);
  let selected;
  if(!game.result){
   if(!game.photoCameras&&this.assist&&Object.values(game.players).some(p=>p.bot)){
    if(this.bots?.game!==game)this.bots=new BotAssist(game,epoch);
    this.bots.refresh(peers);
   }
   if(!game.photoCameras&&this.publicSender&&peers.length>=2){
    const bytes=this.publicSender.update(game,round,now,this.socket);
    if(bytes)this.noteFrameBytes(now,bytes);
   }
   const candidates=peers.filter(p=>p.shared&&p.frameEpoch===epoch&&game.players[p.slot]&&game.ghost.slot!==p.slot&&game.partner?.slot!==p.slot&&
    !p.encoding&&p.channel.bufferedAmount<32768);
   if(candidates.length>=2&&snapshot.shared){
    this.group??=new SharedSender(epoch);
    if(!this.group.disabled&&this.group.epoch===epoch)selected=this.group.send(this,candidates,snapshot.shared,now);
   }
  }
  for(const p of peers){
   if(!game.result&&(selected?.has(p)||p.encoding||p.channel.bufferedAmount>=32768))continue;
   this.send({type:game.result?"result":"frame",game:snapshot(p.slot)},p.slot,now);
  }
 }
 send(msg,slot,now=performance.now()){
  let sent=false;
  if(this.host&&this.bots&&["begin","result","room"].includes(msg.type))this.bots=null;
  if(this.host&&this.group&&(["room","result"].includes(msg.type)||
    ["begin","resume"].includes(msg.type)&&this.group.epoch!==frameEpoch(msg.round))){
   this.frames?.cancel(this.group);this.group=null;
  }
  const frame=this.host&&msg.type==="frame";
  const binary=frame&&(!!msg.game?.dorm||msg.game?.map==="hospital");
  const count=bytes=>{if(frame&&this.economy)this.noteFrameBytes(now,bytes);};
  for(const p of this.connected()){
   if(slot!==undefined&&slot!==p.slot)continue;
   const channel=p.channel;
   if(channel.bufferedAmount>=32768&&["frame","voice-activity"].includes(msg.type))continue;
   if(frame&&p.encoding)continue;
   if(this.host&&["begin","resume","result","room"].includes(msg.type))this.frames?.cancel(p);
   if(this.host&&["begin","resume"].includes(msg.type)){
    p.publicAck=null;p.groupFields=null;p.groupKey=null;p.relayWait=null;
    p.frameEpoch=frameEpoch(msg.round);p.frameSender=null;
    p.quests=initialQuests(msg);
   }
   const view=frame&&this.publicSender?this.publicSender.strip(msg,p):msg;
   const raw=JSON.stringify(frame&&p.questCodec?stripQuests(view,p.quests):view);
   if(!this.host&&msg.type==="input"){
    const held=canCoalesceInput(msg.input);
    if(held&&p.held===raw&&now-p.heldAt<180){sent=true;continue;}
    try{
     channel.send(raw);sent=true;
     p.held=held?raw:null;p.heldAt=now;
    }catch{p.held=null;}
    continue;
   }
   const fallback=()=>{
    if(binary&&p.frameCodec&&(msg.game?.map!=="hospital"||p.baselineCodec)){
     try{
      const packed=encodeHospitalFrame(raw);
      if(packed){channel.send(packed);count(packed.byteLength);return true;}
     }catch{}
    }
    try{channel.send(raw);if(frame&&this.economy)count(new TextEncoder().encode(raw).byteLength);return true;}catch{return false;}
   };
   if(binary&&p.baselineCodec){
    const sender=p.frameSender??=new HospitalFrameSender(p.frameEpoch,Math.max(0,p.slot-1)*60);
    const deliver=out=>{
     if(p.channel!==channel||p.frameSender!==sender||channel.bufferedAmount>=32768)return false;
     if(out)try{channel.send(out.packet);sender.commit(out,now);count(out.packet.byteLength);return true;}catch{}
     return fallback();
    };
    if(this.frames?.enqueue(p,raw,now,deliver)){sent=true;continue;}
    let out;try{out=sender.prepare(raw,now);}catch{}
    sent=deliver(out)||sent;
   }else sent=fallback()||sent;
  }
  return sent;
 }
 stopSignals(){
  clearInterval(this.heartbeat);clearTimeout(this.reconnectTimer);clearTimeout(this.probeTimer);clearTimeout(this.startNotice);
  document.removeEventListener("visibilitychange",this.visibility);
  window.removeEventListener("pagehide",this.save);window.removeEventListener("pageshow",this.wake);
  window.removeEventListener("focus",this.wake);window.removeEventListener("online",this.wake);
 }
 sfuCommand(msg){
  if(msg.action==="stop"){this.stopSfu();return;}
  const send=data=>{
   if(this.host)this.router?.receive(0,data);
   else this.send({type:"sfu",data});
  };
  if(msg.action==="init"&&!this.sfu){
   if(!this.voice.ctx||!this.realtime)return send({action:"failed"});
   try{this.sfu=new SfuAudio(this.voice,send);}catch{return send({action:"failed"});}
  }
  this.sfu?.handle(msg);
 }
 startSfu(){
  if(!this.host||!this.live||!this.realtime||!this.sfuOptIn||this.peers.size<2||
    !this.voice.mixer||![...this.peers.values()].every(p=>p.realtime))return;
  const seats=new Map([[0,"host"]]);
  for(const [id,p] of this.peers)seats.set(p.slot,id);
  const command=(slot,data)=>{
   if(!slot)this.sfuCommand(data);
   else if(!this.send({type:"sfu",data},slot))this.stopSfu();
  };
  this.router=new SfuRouter(seats,command,op=>{
   if(!this.relay(null,"sfu",op))this.stopSfu();
  },()=>this.stopSfu());
  this.voice.router=this.router;
  this.router.start();
 }
 stopSfu(){
  if(this.router){
   this.router.close();this.router=this.voice.router=null;
   this.send({type:"sfu",data:{action:"stop"}});
   this.voice.mix(true);
  }
  if(this.sfu){
   this.sfu.close();this.sfu=null;
   if(!this.host)this.send({type:"sfu",data:{action:"failed"}});
  }
 }
 lockRoom(){
  const members=[...this.peers.keys()];
  members.forEach((id,i)=>this.peers.get(id).relayBit=1<<i);
  this.relay(null,"start",{members});
 }
 start(){
  if(this.inGame)return;
  if(this.host)this.frames=createFrameQueue();
  this.inGame=true;this.events.started?.();
  if(this.live){
   if(this.host){this.lockRoom();this.startSfu();}
   return;
  }
  this.stopSignals();
  if(this.host)this.relay(null,"start");
  closeSocket(this.socket,"started");
  for(const [id,p] of this.peers)if(p.channel?.readyState!=="open")this.remove(id);
 }
 // Host-only removal invalidates even an unavailable guest's resume token.
 kick(slot,closedLobby=false){
  if(!this.host||(this.inGame&&!closedLobby)||(!this.inGame&&!this.signalReady)||this.closed||!Number.isInteger(slot)||slot<=0)return false;
  const entry=[...this.peers].find(([,p])=>p.slot===slot);
  if(!entry)return false;
  const [id]=entry;this.kicked.add(id);this.send({type:"kicked"},slot);this.relay(id,"kick");this.remove(id);return true;
 }
 remove(id,notify=true){
  const p=this.peers.get(id);if(!p)return;
  clearTimeout(p.grace);this.peers.delete(id);this.disposePeer(p);this.updateStatus();
  if(this.closed||!notify)return;
  if(this.host)this.events.leave(p.slot);
  else this.error("การเชื่อมต่อกับโฮสต์สิ้นสุดแล้ว");
 }
 close(){
  if(this.closed)return;
  this.stopSfu();this.frames?.close();
  this.closed=true;this.stopSignals();this.events.started?.();
  if(!this.inGame||this.live)this.relay(null,"leave");
  closeSocket(this.socket,"leave");
  for(const id of [...this.peers.keys()])this.remove(id,false);
  this.voice.close();
 }
}
