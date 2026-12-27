// A capability bound to a locally created rehearsal world, never a wire
// flag or a command accepted by normal host/Guest input sanitization.
const rehearsals=new WeakMap();
export function registerPracticeSandbox(game){
 if(!game||!game.practice)return null;
 const state={humansAI:true,huntersAI:true,timerPaused:false};rehearsals.set(game,state);return state;
}
export const practiceSandbox=game=>game&&rehearsals.get(game)||null;
export const practiceTimerPaused=game=>practiceSandbox(game)?.timerPaused===true;
export const practiceHumanPaused=(game,p)=>!!p?.bot&&practiceSandbox(game)?.humansAI===false;
export const practiceHunterPaused=(game,g)=>!!practiceSandbox(game)&&g?.slot==null&&(g.practiceAbsent===true||practiceSandbox(game).huntersAI===false);
