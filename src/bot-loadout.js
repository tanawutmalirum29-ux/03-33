// Only choose from ordinary player perks. Never change a manually selected
// loadout, and never let a bot inspect the opposing team's private choices.
const survivor=Object.freeze({runner:"adrenaline",medic:"solidarity",blind:"keen",guard:"mastery",novice:"mastery",electrician:"quiet",journalist:"mastery",psychologist:"solidarity",engineer:"quiet",magician:"mastery",roman:"mastery",kairos:"mastery"});
const hunter=Object.freeze({warden:"bloodlust",doll:"hopeExtinguished",cursedDoll:"hearing",blackout:"silent",shadow:"restless",osman:"hearing"});
export const recommendedBotPerk=(side,role)=> (side==="hunters"?hunter:survivor)[role]??(side==="hunters"?"hearing":"adrenaline");
export const botRandomPerk=(side,role,level)=> level==="expert"||level==="hard"?recommendedBotPerk(side,role):"random";
