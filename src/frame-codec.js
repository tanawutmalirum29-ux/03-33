// Both live maps can include eight humans and up to two human/AI hunters. The optional binary format is a self-contained DEFLATE frame,
// not a delta: a dropped/malformed packet cannot poison the next frame.
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";

export const FRAME_CODEC="hospital-deflate-1";
export const MAX_FRAME_BYTES=262144;
export const MAX_WIRE_BYTES=65536;
const HEADER=7;

export function encodeHospitalFrame(raw){
 if(typeof raw!=="string")return null;
 const plain=strToU8(raw);
 if(plain.length<512||plain.length>MAX_FRAME_BYTES)return null;
 const zipped=deflateSync(plain,{level:4});
 if(zipped.length+HEADER>=plain.length||zipped.length+HEADER>MAX_WIRE_BYTES)return null;
 const packet=new Uint8Array(zipped.length+HEADER);
 packet.set([0x30,0x33,1]); // "03", protocol version
 new DataView(packet.buffer).setUint32(3,plain.length);
 packet.set(zipped,HEADER);
 return packet;
}

export function decodeHospitalFrame(raw){
 const packet=raw instanceof ArrayBuffer?new Uint8Array(raw):ArrayBuffer.isView(raw)?
   new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength):null;
 if(!packet||packet.length<=HEADER||packet.length>MAX_WIRE_BYTES||
    packet[0]!==0x30||packet[1]!==0x33||packet[2]!==1)return null;
 const length=new DataView(packet.buffer,packet.byteOffset,packet.byteLength).getUint32(3);
 if(length<1||length>MAX_FRAME_BYTES)return null;
 try{
  // A declared length alone is not authority. Provide a fixed output
  // buffer with an extra byte to detect truncated overlong expansions.
  const plain=inflateSync(packet.subarray(HEADER),{out:new Uint8Array(length+1)});
  if(plain.length!==length)return null;
  const message=JSON.parse(strFromU8(plain));
  if(message?.type!=="frame"||(!message.game?.dorm&&message.game?.map!=="hospital"))return null;
  return message;
 }catch{return null;}
}

// Version 2 keeps at most one acknowledged 32 KiB recipient-specific
// dictionary at each end. Each delta is a complete DEFLATE snapshot using
// that dictionary, not a patch against the preceding frame. Dropping any
// number of deltas therefore does not lose state or advance a baseline.
export const FRAME_BASELINE_CODEC="maps-baseline-4";
export const KEYFRAME_INTERVAL_MS=2000;
const DICT_HEADER=24, DICT_LIMIT=32768;
const KEYFRAME=0, DICTIONARY=1, STANDALONE=2;
const dictionary=plain=>plain.slice(-DICT_LIMIT);
const maxSequence=0xffffffff;
const validSeq=id=>Number.isInteger(id)&&id>0&&id<=maxSequence;
export const frameEpoch=id=>Number.isInteger(id)&&id>=0&&id<=maxSequence?id:0;
const bytesOf=raw=>raw instanceof ArrayBuffer?new Uint8Array(raw):ArrayBuffer.isView(raw)?
  new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength):null;
function checkBytes(plain){
 // Non-cryptographic integrity protects against corrupted/incorrect
 // compression dictionaries. The reliable encrypted RTC channel remains
 // responsible for transport authentication.
 let h=2166136261;
 for(let i=0;i<plain.length;i++)h=Math.imul(h^plain[i],16777619);
 return h>>>0;
}
function encodeV2(plain,kind,seq,base=0,dict,epoch=0){
 if(!validSeq(seq)||plain.length<1||plain.length>MAX_FRAME_BYTES)return null;
 const zipped=deflateSync(plain,{level:4,...(dict?{dictionary:dict}:{})});
 if(zipped.length+DICT_HEADER>MAX_WIRE_BYTES)return null;
 const packet=new Uint8Array(zipped.length+DICT_HEADER),hdr=new DataView(packet.buffer);
 packet.set([0x30,0x33,2,kind]);
 hdr.setUint32(4,seq);hdr.setUint32(8,base);hdr.setUint32(12,plain.length);hdr.setUint32(16,checkBytes(plain));hdr.setUint32(20,epoch);
 packet.set(zipped,DICT_HEADER);
 return packet;
}
export function isBaselineFrame(raw){
 const p=bytesOf(raw);return !!p&&p.length>=3&&p[0]===0x30&&p[1]===0x33&&p[2]===2;
}
const record=value=>!!value&&typeof value==="object"&&!Array.isArray(value);
function validHospitalSnapshot(message){
 const g=message?.game;
 if(message?.type!=="frame"||!record(g)||!(record(g.dorm)||(g.map==="hospital"&&record(g.hospital)))||!Number.isFinite(g.seconds)||
    !record(g.players)||!record(g.ghost)||g.partner!=null&&!record(g.partner))return false;
 const entries=Object.entries(g.players);
 // Redacted hidden/out-of-sight actors are valid records too. Never
 // require private coordinates/inventory to reconstruct a recipient view.
 return entries.length<=8&&entries.every(([id,p])=>/^[0-9]$/.test(id)&&record(p));
}

// The compact v3 payload (negotiated by v4 for both maps) packs *already recipient-filtered* anonymous blood marks
// into integer delta tuples. No marks/positions are synthesized or shared
// across recipients; reconstruction is lossless at the host's precision.
function packSnapshot(raw){
 const msg=JSON.parse(raw),g=msg.game;
 if(!g?.dorm)return raw;
 if(Array.isArray(g.bloodMarks)&&g.bloodMarks.length){
  const marks=g.bloodMarks,firstFloor=marks[0].floor;
  if([1,2,3,4].includes(firstFloor)&&marks.length<=128&&marks.every(m=>m.floor===firstFloor&&Number.isSafeInteger(m.id)&&m.id>0&&[m.x,m.z,m.alpha,m.size].every(v=>Number.isFinite(v)&&Math.round(v*100)/100===v))){
   let id=0,x=0,z=0;const packed=[firstFloor];
   for(const mark of marks){
    const nx=Math.round(mark.x*100),nz=Math.round(mark.z*100);
    packed.push(mark.id-id,nx-x,nz-z,Math.round(mark.alpha*100),Math.round(mark.size*100));
    id=mark.id;x=nx;z=nz;
   }
   g.bloodMarks=packed;
  }
 }
 for(const p of Object.values(g.players??{}))if(p.heartbeat!==undefined||p.heartbeatPhase!==undefined){
  if(!Number.isInteger(p.heartbeat*64)||p.heartbeat<0||p.heartbeat>1||!Number.isInteger(p.heartbeatPhase*64)||p.heartbeatPhase<0||p.heartbeatPhase>=1)throw Error("nonquantized heart scalar");
  p.heartbeat=Math.round(p.heartbeat*64);p.heartbeatPhase=Math.round(p.heartbeatPhase*64);
 }
 for(const p of Object.values(g.players??{}))if(p.heartbeatProximity!==undefined){
  if(!Number.isInteger(p.heartbeatProximity*64)||p.heartbeatProximity<0||p.heartbeatProximity>1)throw Error("nonquantized proximity scalar");
  p.heartbeatProximity=Math.round(p.heartbeatProximity*64);
 }
 return JSON.stringify(msg);
}
function unpackSnapshot(msg){
 const g=msg?.game;if(!g?.dorm)return msg;
 const marks=g.bloodMarks;
 if(Array.isArray(marks)&&typeof marks[0]==="number"){
  if(marks.length<6||marks.length>641||(marks.length-1)%5||![1,2,3,4].includes(marks[0]))throw Error("bad blood tuple");
  const floor=marks[0],unpacked=[];let id=0,x=0,z=0;
  for(let i=1;i<marks.length;i+=5){
   const [di,dx,dz,a,size]=marks.slice(i,i+5);
   if(![di,dx,dz,a,size].every(Number.isSafeInteger)||a<1||a>100||size<1||size>100)throw Error("bad blood tuple");
   id+=di;x+=dx;z+=dz;if(id<=0||Math.abs(x)>100000||Math.abs(z)>100000)throw Error("bad blood tuple");
   unpacked.push({id,x:x/100,z:z/100,floor,alpha:a/100,size:size/100});
  }
  g.bloodMarks=unpacked;
 }
 for(const p of Object.values(g.players??{}))if(p.heartbeat!==undefined||p.heartbeatPhase!==undefined){
  if(!Number.isInteger(p.heartbeat)||p.heartbeat<0||p.heartbeat>64||!Number.isInteger(p.heartbeatPhase)||p.heartbeatPhase<0||p.heartbeatPhase>63)throw Error("bad heart scalar");
  p.heartbeat/=64;p.heartbeatPhase/=64;
 }
 for(const p of Object.values(g.players??{}))if(p.heartbeatProximity!==undefined){
  if(!Number.isInteger(p.heartbeatProximity)||p.heartbeatProximity<0||p.heartbeatProximity>64)throw Error("bad proximity scalar");
  p.heartbeatProximity/=64;
 }
 return msg;
}
export class HospitalFrameSender {
 constructor(epoch=0,stagger=0){
  this.epoch=frameEpoch(epoch);this.seq=0;this.base=null;this.pending=null;
  this.lastKey=-Infinity;this.lastResync=-Infinity;this.deltaEMA=0;
  this.keyInterval=KEYFRAME_INTERVAL_MS+Math.max(0,Math.min(500,Number.isFinite(stagger)?stagger:0));
 }
 prepare(raw,now){
  if(typeof raw!=="string"||this.seq>=maxSequence||!Number.isFinite(now))return null;
  let plain;try{plain=strToU8(packSnapshot(raw));}catch{return null;}const seq=this.seq+1;
  if(plain.length>MAX_FRAME_BYTES)return null;
  // Never send a dictionary delta until its exact keyframe was decoded
  // and ACKed. While waiting, ordinary standalones keep movement current
  // without relying on old/missing dictionaries (including a lost ACK).
  let key=(!this.base&&!this.pending)||now-this.lastKey>=(this.pending?750:this.keyInterval);
  const reference=!key&&!this.pending?this.base:null;
  const kind=key?KEYFRAME:reference?DICTIONARY:STANDALONE;
  let packet=encodeV2(plain,kind,seq,reference?.seq||0,reference?.dict,this.epoch);
  // A large mutation (many doors/lights or a new objective) makes an old
  // dictionary expensive. Refresh sooner rather than retransmit that
  // entire change for the rest of the interval. Rate-limit early keys.
  if(reference&&packet&&now-this.lastKey>=750&&packet.length>Math.max(1000,this.deltaEMA*1.65)){
   const fresh=encodeV2(plain,KEYFRAME,seq,0,undefined,this.epoch);
   if(fresh&&fresh.length<packet.length*2.5){key=true;packet=fresh;}
  }
  return packet?{packet,seq,...(key?{key:{seq,dict:dictionary(plain)}}:reference?{deltaBytes:packet.length}:{})}:null;
 }
 // Advance state only AFTER the data channel accepted the packet. No
 // dependency is created for a dropped/backpressured/failed send.
 commit(out,now){
  if(!out||out.seq<=this.seq)return false;
  this.seq=out.seq;
  if(out.key){this.pending=out.key;this.lastKey=now;}
  else if(out.deltaBytes)this.deltaEMA=this.deltaEMA?this.deltaEMA*.8+out.deltaBytes*.2:out.deltaBytes;
  return true;
 }
 ack(id,epoch=this.epoch){
  if(epoch!==this.epoch||!validSeq(id)||this.pending?.seq!==id)return false;
  this.base=this.pending;this.pending=null;return true;
 }
 resync(now,epoch=this.epoch){
  if(epoch!==this.epoch||!Number.isFinite(now)||now-this.lastResync<500)return false;
  this.lastResync=now;this.base=this.pending=null;this.lastKey=-Infinity;return true;
 }
}
export class HospitalFrameReceiver {
 constructor(epoch=0){this.epoch=frameEpoch(epoch);this.base=null;this.lastSeq=0;}
 receive(raw){
  const p=bytesOf(raw);
  if(!isBaselineFrame(p))return {};
  if(p.length<=DICT_HEADER||p.length>MAX_WIRE_BYTES)return {resync:true};
  try{
   const hdr=new DataView(p.buffer,p.byteOffset,p.byteLength),kind=p[3],seq=hdr.getUint32(4),base=hdr.getUint32(8),length=hdr.getUint32(12),checksum=hdr.getUint32(16),epoch=hdr.getUint32(20);
   if(epoch!==this.epoch)return {stale:true};
   if(!validSeq(seq)||![KEYFRAME,DICTIONARY,STANDALONE].includes(kind)||length<1||length>MAX_FRAME_BYTES)return {resync:true};
   // Ordered RTC is the normal path, but reject replayed/delayed frames
   // before doing any decompression or overwriting the local view.
   if(seq<=this.lastSeq)return {stale:true};
   if(kind===DICTIONARY?(!base||this.base?.seq!==base):base!==0)return {resync:true};
   const plain=inflateSync(p.subarray(DICT_HEADER),{out:new Uint8Array(length+1),...(kind===DICTIONARY?{dictionary:this.base.dict}:{})});
   if(plain.length!==length||checkBytes(plain)!==checksum)return {resync:true};
   const message=unpackSnapshot(JSON.parse(strFromU8(plain)));
   if(!validHospitalSnapshot(message))return {resync:true};
   this.lastSeq=seq;
   if(kind===KEYFRAME){
    this.base={seq,dict:dictionary(plain)};
    return {message,ack:seq};
   }
   return {message};
  }catch{return {resync:true};}
 }
}
