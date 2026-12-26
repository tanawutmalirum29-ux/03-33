// Hospital snapshots are larger because they can include 8 humans + 2 AI
// hunters. The optional binary format is a self-contained DEFLATE frame,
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
  if(message?.type!=="frame"||message.game?.map!=="hospital")return null;
  return message;
 }catch{return null;}
}
