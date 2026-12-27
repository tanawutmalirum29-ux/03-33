import { dormViewLayer } from "./dorm-path.js";

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("th",{granularity:"grapheme"}) : null;
export const MAX_NAME_LENGTH=6;
export function limitNameLength(value){
 if(typeof value!=="string")return "";
 const text=Array.from(value.slice(0,256)).join("");
 return (segmenter?Array.from(segmenter.segment(text),s=>s.segment):Array.from(text)).slice(0,MAX_NAME_LENGTH).join("");
}
export function normalizeName(value) {
  if(typeof value!=="string")return "";
  const text=Array.from(value.slice(0,128).normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g," ")
    .replace(/\s+/g," ").trim()).slice(0,64).join("");
  return limitNameLength(text).trim();
}
export const displayName=(name,slot)=>normalizeName(name)||("ผู้เล่น"+(Number(slot)<9?" ":"")+(Number(slot)+1));

// Do not alter the visibility/echo system. A label can only accompany an
// already-rendered human teammate and cannot reveal them through a wall.
export function canShowNameTag(game,me,slot,visible,inSight,monitoring=false) {
  if(!game||game.ghost.slot===me||slot===me||monitoring||!visible||!inSight)return false;
  const viewer=game.players[me],target=game.players[slot];
  return !!(viewer?.job&&viewer.job!=="blind"&&!viewer.eliminated&&!viewer.hidden&&target?.job&&!target.eliminated&&!target.hidden&&
   (game.dorm?dormViewLayer(game,viewer,target):viewer.floor===target.floor));
}
