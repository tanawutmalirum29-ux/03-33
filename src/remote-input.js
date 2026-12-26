// Hospital online input receipt timestamps are local to the host, never
// network-controlled or part of simulation time. Missing packets must not
// keep walking/attacking or replay an old one-shot action on reconnect.
export const REMOTE_INPUT_TTL_MS=500;
export function expireRemoteInput(inputs,received,slot,now){
  const key=String(slot);if(key==="0")return false;
  const at=received.get(key);
  if(!(key in inputs))return false;
  if(Number.isFinite(at)&&Number.isFinite(now)&&now-at<=REMOTE_INPUT_TTL_MS)return false;
  delete inputs[key];received.delete(key);return true;
}
export function expireRemoteInputs(inputs,received,now){
  for(const slot of Object.keys(inputs))expireRemoteInput(inputs,received,slot,now);
}
export function noteRemoteInput(received,slot,now){if(String(slot)!=="0"&&Number.isFinite(now))received.set(String(slot),now);}
