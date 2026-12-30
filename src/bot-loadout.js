// Only choose from ordinary player perks. Never change a manually selected
// loadout, and never let a bot inspect the opposing team's private choices.
const survivor=Object.freeze({runner:"adrenaline",medic:"solidarity",blind:"keen",guard:"mastery",novice:"mastery",electrician:"quiet",journalist:"mastery",psychologist:"solidarity",engineer:"quiet",magician:"mastery",roman:"mastery",kairos:"mastery",raven:"mastery"});
const hunter=Object.freeze({warden:"bloodlust",doll:"hopeExtinguished",cursedDoll:"hearing",blackout:"silent",shadow:"restless",osman:"hearing"});
// Paired games across independent seeds support these few ordinary
// perks only for Standard hospital 4v1. Keep other levels, maps, team
// sizes and all explicit choices on the established policy.
function hospitalChoice(side,role,context){
 if(context?.map!=="hospital"||context.scope!=="standard"||context.survivors!==4||context.hunters!==1)return null;
 if(side==="survivors")return role==="journalist"&&context.level==="expert"?"quiet":null;
 if(side!=="hunters")return null;
 if(role==="blackout"&&(context.level==="normal"||context.level==="hard"))return "fear";
 if(role==="warden"&&(context.level==="normal"||context.level==="hard"))return "hearing";
 if(role==="warden"&&context.level==="expert")return "golden";
 if(role==="shadow"&&context.level==="expert")return "fear";
 if(role==="cursedDoll"&&context.level==="expert")return "revenge";
 return null;
}
function dormChoice(side,role,context){
 if(side==="survivors"&&role==="electrician"&&context?.map==="dorm"&&context.scope==="standard"&&context.survivors===4&&context.hunters===1&&context.level==="expert")return "hope";
 // Verified on paired Expert Evelyn 4v1 runs with the ordinary
 // rendered-silhouette search. This only recommends a real major perk;
 // every explicit selection and every other tier/scope is preserved.
 if(side==="hunters"&&role==="doll"&&context?.map==="dorm"&&context.scope==="standard"&&context.survivors===4&&context.hunters===1&&context.level==="expert")return "hearing";
 return null;
}
export const recommendedBotPerk=(side,role,context={})=>dormChoice(side,role,context)??hospitalChoice(side,role,context)??(side==="hunters"?hunter:survivor)[role]??(side==="hunters"?"hearing":"adrenaline");
export const botRandomPerk=(side,role,level,context={})=>hospitalChoice(side,role,{...context,level})??(level==="expert"||level==="hard"?recommendedBotPerk(side,role,{...context,level}):"random");
