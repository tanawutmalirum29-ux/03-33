// Stateless jobs. The main thread owns each seat's last acknowledged
// dictionary and commits a sequence only if RTC actually accepted it.
import {HospitalFrameSender} from "./frame-codec.js";

self.onmessage=({data:{id,sender,raw,now}})=>{
  let out=null;
  try{out=Object.assign(new HospitalFrameSender(),sender).prepare(raw,now);}catch{}
  const transfer=out?[out.packet.buffer]:[];
  if(out?.key)transfer.push(out.key.dict.buffer);
  self.postMessage({id,out},transfer);
};
