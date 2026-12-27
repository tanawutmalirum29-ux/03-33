// The profile is selected once at round creation. Only the ID and version
// belong in round state. Never derive it again from the remaining actors.
export function isCompact(h){
  if(h?.profileId==null||h.profileId==="full")return false;
  if(h.profileId!==hospitalCompact.profileId||h.profileVersion!==hospitalCompact.profileVersion)
    throw Error("Unsupported hospital profile "+h.profileId+" v"+h.profileVersion);
  return true;
}
export const hospitalCompact=Object.freeze({
  mapId:"hospital",profileId:"compact",profileVersion:1,seconds:15*60+33,
  floors:Object.freeze([11]),routes:Object.freeze([0,1]),
  // F1 room codes, not array offsets. Leave the authored room/spot IDs intact.
  rooms:Object.freeze([1,2,4,5,7,9,10,11,19,20,26,27,30,31,32,33,34,35,36,40,41,42,43,44,45,46]),
  // Clockwise from the emergency apron. Each turn is a physical partition.
  // The two edges on the perimeter retain the original 50 s gate hardware.
  outline:Object.freeze([
    [-70,-15],[-49.5,-15],[-49.5,-20.3],[-37,-20.3],[-37,-25],[17,-25],
    [17,-10.6],[26.1,-10.6],[26.1,9.5],[31,9.5],[31,20.4],[26.6,20.4],
    [26.6,39.5],[10,39.5],[10,60],[-10,60],[-10,39.5],[-26.6,39.5],
    [-26.6,20.4],[-14,20.4],[-14,9.5],[-49.5,9.5],[-49.5,-5],[-70,-5],
  ].map(Object.freeze)),
  wardRooms:Object.freeze(["ทำแผล 3","รอตรวจ 2"]),
  cameras:Object.freeze([[-47,0,90],[5,-22,90],[-7,15,0],[4,27,0]].map(Object.freeze)),
});

export function hospitalProfile(id="full"){
  if(id==="full")return null; // Keep the original Full wire format.
  if(id==="compact")return hospitalCompact;
  throw Error("Unknown hospital profile "+id);
}
