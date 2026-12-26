// A real hunter spawn starts a separate 30-second prohibition on all active
// powers. It is not a change to ordinary ability cooldowns or passive perks.
export const INITIAL_SKILL_LOCK=30;
export const hunterSkillLocked=g=>(g?.skillLock||0)>1e-9;
export function tickHunterSkillLock(g,dt){
 if(hunterSkillLocked(g))g.skillLock=Math.max(0,g.skillLock-dt);
 if(g.skillLock<=1e-9)g.skillLock=0;
}
