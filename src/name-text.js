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
