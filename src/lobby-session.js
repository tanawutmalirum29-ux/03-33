import { normalizeName } from "./name-text.js";
// A room code is public; a separate 256-bit, tab-local bearer is required
// to reclaim a temporarily disconnected seat. Never copy this token into
// the invite URL, room snapshot broadcast, or player settings.
export const LOBBY_GRACE_MS=5*60_000;
export const LOBBY_SESSION_KEY="0333-lobby-session-v1";
export const validRoomCode=code=>typeof code==="string"&&/^[A-Z0-9]{6}$/.test(code);
export const validLobbyToken=token=>typeof token==="string"&&/^[a-f0-9]{64}$/.test(token);
export const validPeerId=id=>typeof id==="string"&&/^[a-f0-9-]{36}$/.test(id);
export function lobbyToken(random=globalThis.crypto){
 return [...random.getRandomValues(new Uint8Array(32))].map(n=>n.toString(16).padStart(2,"0")).join("");
}
export function sanitizePeerSeats(seats,limit=10){
 const slots=new Set(),result=[];
 for(const row of Array.isArray(seats)?seats:[]){
  if(!validPeerId(row?.id)||!Number.isInteger(row.slot)||row.slot<1||row.slot>=limit||slots.has(row.slot)||result.some(p=>p.id===row.id))continue;
  slots.add(row.slot);result.push({id:row.id,slot:row.slot});
 }
 return result;
}
export function loadLobbySession(store,now=Date.now()){
 try{
  const saved=JSON.parse(store?.getItem(LOBBY_SESSION_KEY)||"null");
  if(!saved||!validRoomCode(saved.code)||!validLobbyToken(saved.token)||typeof saved.host!=="boolean"||
    !Number.isFinite(saved.savedAt)||now-saved.savedAt>LOBBY_GRACE_MS||saved.savedAt>now+60_000)return null;
  const room=saved.room&&typeof saved.room==="object"&&Array.isArray(saved.room.slots)&&Array.isArray(saved.room.humanSeats)?saved.room:null;
  return {...saved,room,peers:sanitizePeerSeats(saved.peers),slot:saved.host?0:(Number.isInteger(saved.slot)&&saved.slot>=1&&saved.slot<10?saved.slot:null)};
 }catch{return null;}
}
export function saveLobbySession(store,session,now=Date.now()){
 try{store?.setItem(LOBBY_SESSION_KEY,JSON.stringify({...session,savedAt:now}));}catch{}
}
export function clearLobbySession(store){try{store?.removeItem(LOBBY_SESSION_KEY);}catch{}}
// Public invitation contains only the room code and opted-in public lobby
// display name, never the private token, profile or previous page query.
export function invitationURL(code,base,name){
 if(!validRoomCode(code))return null;
 const url=new URL(base);
 if(!["http:","https:"].includes(url.protocol))return null;
 url.pathname="/invite/"+code;url.search="";url.hash="";url.searchParams.set("by",normalizeName(name)||"เพื่อน");
 return url.href;
}
export function invitationCode(href){
 try{const url=new URL(href),codes=url.searchParams.getAll("room");
  if(codes.length!==1)return null;
  const code=codes[0].toUpperCase();
  return validRoomCode(code)?code:null;
 }catch{return null;}
}

// Called directly by the click handler, preserving the browser's activation
// gesture. Cancelling the native sheet is not permission to copy anything.
export async function shareInvitation(url,nav,copy){
 if(!url)return "invalid";
 if(typeof nav?.share==="function"){
  let name="เพื่อน";try{name=normalizeName(new URL(url).searchParams.get("by"))||name;}catch{return "invalid";}
  try{await nav.share({title:"03:33 · ชวนเพื่อนเล่นเกม",text:"มาไขปริศนา พร้อมกับ "+name+" สิ",url});return "shared";}
  catch(error){if(error?.name==="AbortError")return "cancelled";}
 }
 try{return await copy(url)?"copied":"manual";}catch{return "manual";}
}

// Keep the server entry point free of map geometry and character logic.
export const V2_PLAYERS=10;
export const liveMap=map=>map==="hospital"?"hospital":"dorm";

// Only peers that understand a locked, resumable match may share one.
export const MATCH_PROTOCOL="match-4";
