// A real hunter spawn starts a separate 30-second prohibition on all active
// powers. It is not a change to ordinary ability cooldowns or passive perks.
export const INITIAL_SKILL_LOCK=30;
export const hunterSkillLocked=g=>(g?.skillLock||0)>1e-9;
// First-spawn Vesper can enter shadow at the start of active hunting.
// Perks and subsequent respawns retain the independent ordinary lock.
export const shadowSkillLocked=g=>hunterSkillLocked(g)&&!(g?.type==="shadow"&&!(g.respawnSeq>0)&&g.skillLock<=INITIAL_SKILL_LOCK);
export function tickHunterSkillLock(g,dt){
 if(hunterSkillLocked(g))g.skillLock=Math.max(0,g.skillLock-dt);
 if(g.skillLock<=1e-9)g.skillLock=0;
}
