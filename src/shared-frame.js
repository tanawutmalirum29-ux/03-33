// A single dictionary for the survivor cohort. Only an RTC envelope addressed
// to the seat can turn a common block into a playable snapshot.
import {HospitalFrameSender,HospitalFrameReceiver,isBaselineFrame} from "./frame-codec.js";

export const SHARED_FRAME="survivors-1";
const enc=new TextEncoder();
const MAX_PATCH=1400, MAX_QUEUE=6;
const space=peer=>peer.channel?.readyState==="open"&&peer.channel.bufferedAmount<32768;
const personal=["questView","teamHitReveal","taskLinkView","firstAid","cursedDolls","magicianDecoys",
  "bloodMarks","questExposure","fearCue","fearWitness","team","haunt","rescueCallCooldown","kairos","inactivityWarning","raven"];
const clues=["stepCue","cloakSound","goldHint","shadowHint"];
function take(obj,keys){
  const picked={};
  for(const k of keys)if(Object.hasOwn(obj,k)){picked[k]=obj[k];delete obj[k];}
  return picked;
}

// Called only on freshly projected survivor views from one synchronous tick.
// Player fields that vary by viewer are separated in game.js before this.
export function splitSurvivor(view,players){
  const extra=take(view,personal);
  for(const which of ["ghost","partner"])if(view[which]){
    view[which]={...view[which]};
    extra[which]=take(view[which],clues);
  }
  return {common:view,extra,players};
}

export function restoreSurvivor(common,patch){
  const {extra,players}=patch;
  if(!extra||!players||!common?.players)return null;
  const {sharedTeamTime,...base}=common;
  const view={...base,...extra,players:{...common.players}};
  if(view.team&&sharedTeamTime!==undefined)view.team={time:sharedTeamTime,...view.team};
  for(const which of ["ghost","partner"])if(common[which])view[which]={...common[which],...extra[which]};
  for(const [id,fields] of Object.entries(players)){
    if(!Object.hasOwn(common.players,id))return null;
    view.players[id]={...common.players[id],...fields};
  }
  return view;
}

// The RTC channel is reliable and ordered even when a matching WebSocket
// delta is dropped. Cache only the last accepted envelope for this seat.
// Use serialized values: the simulation mutates nested objects in place.
const fields=[...personal.filter(k=>k!=="kairos"),"ghost","partner","kairos"];
function envelope(epoch,seq,patch,previous){
  const {extra,players}=patch;
  if(extra.team){
    const {time,...team}=extra.team;
    extra.team=team;
  }
  const values=[],changed={},drop=[];
  for(let i=0;i<fields.length;i++){
    const value=extra[fields[i]],encoded=JSON.stringify(value);
    values.push(encoded);
    if(previous?.[i]===encoded)continue;
    if(encoded===undefined)drop.push(i);
    else changed[i]=value;
  }
  const rows={};
  for(const [id,row] of Object.entries(players)){
    const {heartbeat,heartbeatPhase,heartbeatProximity,work,romanResult,impactCue}=row;
    const beat=heartbeat==null?null:[heartbeat,heartbeatPhase,...(heartbeatProximity==null?[]:[heartbeatProximity])];
    // The game quantizes all three heartbeat values to 1/64.
    if(!work&&!romanResult&&!impactCue&&beat&&beat.every(v=>v>=0&&v<=1&&Number.isInteger(v*64))){
      rows[id]=64*(heartbeat+65*heartbeatPhase+65*65*(heartbeatProximity||0));
    }else rows[id]=[beat,work,romanResult,impactCue];
  }
  return {values,text:JSON.stringify({type:"group-part",epoch,seq,changed,...(drop.length?{drop}:{}),rows})};
}
function unpack(data,cache){
  const extra={...cache},players={};
  for(const i of data.drop||[])delete extra[fields[i]];
  for(const [i,value] of Object.entries(data.changed))extra[fields[i]]=value;
  for(const [id,fields] of Object.entries(data.rows)){
    if(typeof fields==="number"){
      const proximity=Math.floor(fields/4225)/64;
      players[id]={heartbeat:(fields%65)/64,heartbeatPhase:(Math.floor(fields/65)%65)/64,
        ...(proximity?{heartbeatProximity:proximity}:{})};
      continue;
    }
    const [beat,work,romanResult,impactCue]=fields;
    const row={};
    if(work)row.work=work;
    if(romanResult)row.romanResult=romanResult;
    if(beat){
      row.heartbeat=beat[0];row.heartbeatPhase=beat[1];
      if(beat.length>2)row.heartbeatProximity=beat[2];
    }
    if(impactCue)row.impactCue=impactCue;
    players[id]=row;
  }
  return {cache:extra,patch:{extra,players}};
}

function packetFor(packet,mask){
  const bytes=new Uint8Array(packet.length+3);
  bytes.set([2,mask>>>8,mask&255]);bytes.set(packet,3);
  return bytes;
}
export const sharedPacket=raw=>raw instanceof ArrayBuffer&&new Uint8Array(raw)[0]===2;
function trim(map){
  if(map.size>MAX_QUEUE)map.delete(map.keys().next().value);
}

export class SharedReceiver {
  constructor(epoch,send,deliver){
    this.epoch=epoch;this.send=send;this.deliver=deliver;
    this.frames=new HospitalFrameReceiver(epoch);
    this.parts=new Map();this.common=new Map();this.last=0;this.requestAt=-Infinity;
  }
  clear(){
    // Full RTC frames supersede older RTC parts. A later WS block can
    // already be here even though its matching RTC part is still in flight.
    this.parts.clear();
  }
  block(raw,relayed=false){
    if(!sharedPacket(raw)||raw.byteLength<28)return;
    const bytes=new Uint8Array(raw,3);
    if(!isBaselineFrame(bytes))return;
    const data=this.frames.receive(bytes);
    if(!data.message){
      const now=performance.now();
      if(data.resync&&now-this.requestAt>=500){
        this.requestAt=now;this.send({type:"group-reset",epoch:this.epoch});
      }
      return;
    }
    const seq=this.frames.lastSeq;
    this.common.set(seq,data.message.game);trim(this.common);
    if(data.ack||relayed)this.send({type:"group-ack",epoch:this.epoch,seq,key:!!data.ack});
    this.join(seq);
  }
  part(msg){
    if(msg.epoch!==this.epoch||!Number.isSafeInteger(msg.seq)||msg.seq<=this.last)return;
    if(msg.seq<=(this.lastPart||0))return;
    const {patch,cache}=unpack(msg,this.cache);
    this.cache=cache;this.lastPart=msg.seq;
    this.parts.set(msg.seq,patch);trim(this.parts);
    this.join(msg.seq);
  }
  join(seq){
    if(seq<=this.last||!this.parts.has(seq)||!this.common.has(seq))return;
    const game=restoreSurvivor(this.common.get(seq),this.parts.get(seq));
    if(!game)return;
    this.last=seq;
    for(const m of [this.common,this.parts])for(const n of m.keys())if(n<=seq)m.delete(n);
    this.deliver({type:"frame",game});
  }
}

export class SharedSender {
  constructor(epoch){
    this.frameSender=new HospitalFrameSender(epoch);
    this.epoch=epoch;
  }
  ack(p,msg){
    if(msg.epoch!==this.epoch||!Number.isSafeInteger(msg.seq)||msg.seq>this.frameSender.seq)return;
    if(msg.key&&msg.seq===this.frameSender.base?.seq)p.groupKey=msg.seq;
    if(p.relayWait&&msg.seq>=p.relayWait.seq)p.relayWait=null;
  }
  reset(p){
    p.groupKey=null;p.relayWait=null;
  }
  // A missed dictionary affects only that peer. It uses the original
  // independent stream until the next reliable group keyframe.
  send(lobby,peers,project,now){
    const sender=this.frameSender;
    if(this.encoding)return new Set(peers);
    const key=!sender.base||now-sender.lastKey>=sender.keyInterval;
    const candidates=peers.filter(p=>key||p.groupKey===sender.base.seq);
    const selected=new Set();
    if(candidates.length<2)return selected;
    // During an attack the victim, team and spectators can see different
    // outlines. Only combine seats with identical authorized reveals.
    const buckets=new Map();
    for(const p of candidates){
      const {common,extra,players}=project(p.slot);
      const id=JSON.stringify(extra.teamHitReveal);
      if(!buckets.has(id))buckets.set(id,[]);
      buckets.get(id).push({p,common,extra,players});
    }
    const cohort=[...buckets.values()].sort((a,b)=>b.length-a.length)[0];
    if(cohort.length<2)return selected;
    const rows=[];
    const common=cohort[0].common;
    if(cohort[0].extra.teamHitReveal)common.teamHitReveal=cohort[0].extra.teamHitReveal;
    const timed=cohort.find(row=>row.extra.team);
    if(timed)common.sharedTeamTime=timed.extra.team.time;
    // A heartbeat belongs to the common block only when every selected
    // seat was already entitled to that player's exact pulse this tick.
    common.players={...common.players};
    for(const [id,first] of Object.entries(cohort[0].players)){
      const {heartbeat,heartbeatPhase,heartbeatProximity}=first;
      if(heartbeat==null||!cohort.every(({players})=>{
        const row=players[id];
        return row&&!row.romanResult&&row.heartbeat===heartbeat&&row.heartbeatPhase===heartbeatPhase&&row.heartbeatProximity===heartbeatProximity;
      }))continue;
      common.players[id]={...common.players[id],heartbeat,heartbeatPhase,heartbeatProximity};
      for(const {players} of cohort){
        const row=players[id];
        delete row.heartbeat;delete row.heartbeatPhase;delete row.heartbeatProximity;
        if(!Object.keys(row).length)delete players[id];
      }
    }
    let raw;
    for(const {p,extra,players} of cohort){
      delete extra.teamHitReveal;
      const {text,values}=envelope(this.epoch,sender.seq+1,{extra,players},p.groupFields);
      // Large personal boards benefit more from the existing private codec.
      if(text.length>MAX_PATCH)continue;
      const size=enc.encode(text).length;
      if(size>MAX_PATCH)continue;
      raw??=JSON.stringify({type:"frame",game:common});
      rows.push({p,channel:p.channel,text,values,size,previous:p.groupFields});
    }
    if(rows.length<2)return selected;
    const deliver=out=>{
      if(lobby.group!==this||lobby.closed)return;
      if(!out){this.disabled=true;return;}
      const live=rows.filter(({p,channel,previous})=>p.channel===channel&&p.groupFields===previous&&space(p)&&p.frameEpoch===this.epoch);
      if(!live.length)return;
      const relay=live.filter(({p})=>{
        if(p.relayWait&&now-p.relayWait.at>350){
          p.relayWait=null;p.relayRetry=now+5000;
        }
        return p.relayBit&&!p.signalAway&&now>=(p.relayRetry||0);
      });
      const mask=relay.reduce((bits,{p})=>bits|p.relayBit,0);
      const bytes=packetFor(out.packet,mask);
      let forwarded=false;
      const count=n=>{if(lobby.economy)lobby.noteFrameBytes(now,n);};
      // Send keys on the ordered channel. Only acknowledged deltas can
      // cross transports. No server-side decompression or re-encoding.
      if(!out.key&&relay.length>=2&&lobby.sharedRelay&&lobby.signalReady&&bytes.length<=16384&&
         lobby.socket?.readyState===1&&lobby.socket.bufferedAmount<16384&&
         now-(lobby.lastRelay??-Infinity)>=100&&(lobby.relayCount||0)<18000){
        try{
          lobby.socket.send(bytes);lobby.lastRelay=now;lobby.relayCount=(lobby.relayCount||0)+1;
          count(bytes.byteLength);forwarded=true;
        }catch{}
      }
      let accepted=forwarded;
      for(const row of live){
        const {p,channel,text}=row;
        try{
          if(forwarded&&relay.includes(row))p.relayWait??={seq:out.seq,at:now};
          else {channel.send(bytes);accepted=true;count(bytes.byteLength);}
          channel.send(text);p.groupFields=row.values;count(row.size);accepted=true;
        }catch{this.reset(p);}
      }
      if(accepted){
        sender.commit(out,now);
        // The encoder can use a new dictionary immediately, but only
        // receivers that ACK this exact key may receive its deltas.
        if(out.key)sender.ack(out.seq);
      }
    };
    if(!lobby.frames?.enqueue(this,raw,now,deliver)){
      let out;
      try{out=sender.prepare(raw,now);}catch{}
      if(!out)return selected;
      deliver(out);
    }
    for(const {p} of rows)selected.add(p);
    return selected;
  }
}
