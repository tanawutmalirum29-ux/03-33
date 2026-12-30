import {normalizeMinorPerks,recommendedMinorPerks} from "./minor-perks.js";
import {recommendedBotPerk} from "./bot-loadout.js";
import {botLevels} from "./bot-level.js";
import {jobs,ghosts} from "./abilities.js";
import {eligibleHumanPerks} from "./survivor-perks.js";
import {eligiblePerks} from "./ghost-perks.js";
import {ARENA,scopeIds,resolveScope} from "./map-scope.js";

export const arenaMaps={dorm:"หอพักต้องห้าม",hospital:"โรงพยาบาลร้าง",[ARENA]:"หอปีกคู่"};
const defaults={
  survivors:[["runner","solidarity"],["guard","mastery"],["novice","economy"],["magician","mastery"],
    ["medic","solidarity"],["journalist","mastery"],["engineer","economy"],["roman","mastery"]],
  hunters:[["warden","golden"],["shadow","restless"]]
};
export const arenaLimits={survivors:defaults.survivors.length,hunters:defaults.hunters.length};
export const countKey=team=>team==="survivors"?"survivorCount":"hunterCount";
export const arenaPerks=(team,role)=>team==="hunters"?eligiblePerks(role):eligibleHumanPerks(jobs[role]);
export const arenaLoadoutContext=(config,team)=>({map:config.map,scope:resolveScope(config.mapScope,config.survivorCount),survivors:config.survivorCount,hunters:config.hunterCount,level:config[team+"Level"]});

// Keep unused seats so reducing a team and adding it back preserves its loadouts.
// Normalize saved choices against the current character and perk registries.
export function arenaOptions(input={}){
  const config={
    map:Object.hasOwn(arenaMaps,input?.map)?input.map:ARENA,
    mapScope:scopeIds.includes(input?.mapScope)?input.mapScope:"auto"
  };
  for(const team of ["survivors","hunters"]){
    const foe=team==="hunters",n=input?.[countKey(team)];
    const key=team+"Level";
    config[key]=Object.hasOwn(botLevels,input?.[key])?input[key]:"expert";
    config[countKey(team)]=Number.isInteger(n)?Math.min(arenaLimits[team],Math.max(1,n)):foe?1:4;
  }
  for(const team of ["survivors","hunters"]){
    const foe=team==="hunters";
    config[team]=defaults[team].map(([defaultRole,defaultPerk],i)=>{
      const seat=input?.[team]?.[i];
      let role=Object.hasOwn(foe?ghosts:jobs,seat?.role)?seat.role:defaultRole;
      // The photo world belongs to one Osman per round.
      if(foe&&i===1&&role==="osman"&&input.hunters[0]?.role==="osman")role=defaultRole;
      const allowed=arenaPerks(team,role);
      const context=arenaLoadoutContext(config,team);
      const perk=[seat?.perk,recommendedBotPerk(team,role,context),defaultPerk,allowed[0]].find(id=>allowed.includes(id));
      const minorPerks=normalizeMinorPerks(team,seat?.minorPerks);
      return {role,perk,...(Array.isArray(seat?.minorPerks)?{minorPerks}:{})};
    });
  }
  return config;
}

export function shuffleArena(config,random=Math.random){
  const draft=arenaOptions(config);
  for(const team of ["survivors","hunters"]){
    const pool=Object.keys(team==="hunters"?ghosts:jobs);
    for(const seat of draft[team].slice(0,draft[countKey(team)])){
      const [role]=pool.splice(Math.floor(random()*pool.length),1);
      const perks=arenaPerks(team,role);
      Object.assign(seat,{role,perk:perks[Math.floor(random()*perks.length)]});
      if(Array.isArray(seat.minorPerks))seat.minorPerks=recommendedMinorPerks(team,role,arenaLoadoutContext(draft,team));
    }
  }
  return arenaOptions(draft);
}
