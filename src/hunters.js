// The round keeps a stable primary hunter. Scope existing single-hunter
// combat and perception to each actor, preserving host-owned shared state.
export const hunters=game=>game.partner?[game.ghost,game.partner]:[game.ghost];
export function asHunter(game,g,fn){
  if(game.ghost===g)return fn();
  const first=game.ghost;
  game.ghost=g;game.partner=first;
  try{return fn();}
  finally{game.ghost=first;game.partner=g;}
}
