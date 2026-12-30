// Host decisions only. Actors share the same movement, vision, hit detection,
// skill cooldowns and puzzle validation at every level.

export const botLevels=Object.freeze({
  easy:Object.freeze({name:"ง่าย",rank:0,reaction:.20,lead:.22,memory:0,ward:3.1,workStart:.65,workStep:.70,pulse:.325}),
  normal:Object.freeze({name:"ปกติ",rank:1,reaction:.125,lead:.48,memory:2,ward:4,workStart:.48,workStep:.52,pulse:.25}),
  hard:Object.freeze({name:"ยาก",rank:2,reaction:.05,lead:.78,memory:5,ward:4.8,workStart:.34,workStep:.38,pulse:.20}),
  expert:Object.freeze({name:"ผู้เชี่ยวชาญ",rank:3,reaction:0,lead:1,memory:8,ward:5.3,workStart:.24,workStep:.28,pulse:.16})
});

// Normal lobbies set one difficulty for both teams. A host may also run
// a mixed-level match. Never send the private decision profiles to clients.
const overrides=new WeakMap();
export function setBotLevels(game,{survivorsLevel,huntersLevel}){
  overrides.set(game,{survivors:Object.hasOwn(botLevels,survivorsLevel)?botLevels[survivorsLevel]:null,
    hunters:Object.hasOwn(botLevels,huntersLevel)?botLevels[huntersLevel]:null});
}
function defaultLevel(g){
  return Object.hasOwn(botLevels,g?.difficulty)?botLevels[g.difficulty]:botLevels.normal;
}
export const hunterLevel=(game,g=game.ghost)=>overrides.get(game)?.hunters??defaultLevel(g);
export const survivorLevel=game=>overrides.get(game)?.survivors??defaultLevel(game.ghost);

// A new melee target must stay in view during the close-range decision
// interval. Track sightings per hunter, including the second AI hunter.
const sightings=new WeakMap(), repeatedMiss=new WeakMap();
const adaptiveCorner=(game,g)=>g.type==="blackout"&&hunterLevel(game,g).rank===3&&game.dorm?.profileId==="standard"&&!game.partner&&Object.keys(game.players??{}).length===4;
// Two misses from effectively the same place are feedback, not knowledge of
// hidden prey. Reacquire a stable sighting instead of swinging at a single
// frame glimpse from the same corner. Normal attack rules stay unchanged.
export function recordBotSwingOutcome(game,g){
 if(!adaptiveCorner(game,g))return;
 if(g.attack?.outcome==="hit"){repeatedMiss.delete(g);return;}
 if(g.attack?.outcome!=="miss")return;
 const old=repeatedMiss.get(g),now=game.team.time;
 const same=old&&now-old.at<6&&old.floor===g.floor&&Math.hypot(g.x-old.x,g.z-old.z)<.65;
 repeatedMiss.set(g,{x:g.x,z:g.z,floor:g.floor,at:now,count:same?old.count+1:1});
 sightings.delete(g);
}
export function readyToSwing(game,g,target){
  const old=repeatedMiss.get(g),now=game.team.time;
  const stuck=adaptiveCorner(game,g)&&old?.count>=2&&now-old.at<6&&old.floor===g.floor&&Math.hypot(g.x-old.x,g.z-old.z)<.85;
  const delay=stuck ? .15 : hunterLevel(game,g).reaction;
  if(!target){sightings.delete(g);return false;}
  if(!delay)return true;
  const last=sightings.get(g);
  if(last?.slot!==target[0]||now-last.at>.11){
    sightings.set(g,{slot:target[0],at:now,since:now});
    return false;
  }
  last.at=now;
  return now-last.since>=delay-1e-8;
}
