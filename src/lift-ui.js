// Only the host-projected physical cabin access may offer destinations. An
// outside call prompt or stale menu never constructs a destination command.
export function liftPickerState(access,actor,levels){
  if(access?.kind!=="lift"||!actor||actor.eliminated||actor.downed||actor.transit)return null;
  const selected=access.destination??null;
  return {name:access.port?.name??"ลิฟต์",floor:actor.floor,selected,
    floors:levels.map(floor=>({floor,current:floor===actor.floor,selected:floor===selected,
      disabled:floor===actor.floor||(selected!=null&&selected!==floor)}))};
}
export function liftDestinationRequest(access,actor,levels,floor){
  const state=liftPickerState(access,actor,levels);
  const choice=state?.floors.find(candidate=>candidate.floor===floor);
  return choice&&!choice.disabled?"lift:"+floor:null;
}
