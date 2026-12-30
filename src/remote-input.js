// Hospital online input receipt timestamps are local to the host, never
// network-controlled or part of simulation time. Missing packets must not
// keep walking/attacking or replay an old one-shot action on reconnect.
export const REMOTE_INPUT_TTL_MS=500;
export function expireRemoteInput(inputs,received,slot,now){
  const key=String(slot);if(key==="0")return false;
  const at=received.get(key);
  if(!(key in inputs))return false;
  if(Number.isFinite(at)&&Number.isFinite(now)&&now-at<=REMOTE_INPUT_TTL_MS)return false;
  // Ordered Trace start/release edges may still be waiting for a slow host
  // tick. Keep only that bounded control queue; never keep movement/taps.
  const old=inputs[key];
  if(old.trace?.length)inputs[key]={yaw:old.yaw,pitch:old.pitch,forward:0,right:0,light:false,trace:old.trace};
  else delete inputs[key];
  received.delete(key);return true;
}
export function expireRemoteInputs(inputs,received,now){
  for(const slot of Object.keys(inputs))expireRemoteInput(inputs,received,slot,now);
}
export function noteRemoteInput(received,slot,now){if(String(slot)!=="0"&&Number.isFinite(now))received.set(String(slot),now);}

// Only coalesce identical held controls. Pulses, board steps, releases,
// and the first packet after reconnect always travel immediately.
export function canCoalesceInput(input){
  return !!input&&!(input.use||input.ward||input.skill||input.drop||input.channel||
    input.attack||input.perk||input.riftAction||input.malphasActions?.length||input.trace||input.dollAction||input.taskLink||input.work);
}
