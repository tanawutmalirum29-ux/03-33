// Character identity is presentation-only. These keys are the existing
// gameplay/asset IDs; the Thai name is the in-game label, English is
// metadata for documentation/localization, never a suffix on the HUD.
const row=(th,en)=>Object.freeze({th,en});
export const CHARACTER_NAMES=Object.freeze({
 runner:row("ไค","Kai"),
 medic:row("ไอริน","Irene"),
 blind:row("เรน","Ren"),
 guard:row("อัคร","Akara"),
 novice:row("ตะวัน","Tawan"),
 electrician:row("เลออน","Leon"),
 journalist:row("นารา","Nara"),
 psychologist:row("เอเลน","Elaine"),
 magician:row("ลูเซียน","Lucian"),
 engineer:row("อีธาน","Ethan"),
 roman:row("โรมัน","Roman"),
 raven:row("เรเวน","Raven"),
 kairos:row("ไครอส","Kairos"),
 warden:row("มอร์แกน","Morgan"),
 doll:row("เอเวลิน","Evelyn"),
 blackout:row("น็อกซ์","Nox"),
 cursedDoll:row("ลิลิธ","Lilith"),
 shadow:row("เวสเปอร์","Vesper"),
 osman:row("ออสมัน","Osman"),
 malphas:row("มัลเฟส","Malphas"),
 velcross:row("เวลครอส","Velcross"),
});
export function characterName(id){return Object.hasOwn(CHARACTER_NAMES,id)?CHARACTER_NAMES[id].th:"";}
// Static Thai fallbacks in index.html remain readable without JavaScript.
// This sync also makes those guide/accessibility/share labels follow the
// same registry after the game boots. It never reads or changes nicknames.
export function syncCharacterNameLabels(doc){
 for(const el of doc.querySelectorAll("[data-character-name]")){
  const name=characterName(el.dataset.characterName);if(!name)continue;
  const label=(el.dataset.characterPrefix||"")+name+(el.dataset.characterSuffix||"");
  const attr=el.dataset.characterAttribute;
  if(attr==="aria-label"||attr==="content")el.setAttribute(attr,label);else el.textContent=label;
 }
}
