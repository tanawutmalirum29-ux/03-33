// The profile is selected once at round creation. Only the ID and version
// belong in round state. Never derive it again from the remaining actors.
// Full keeps the original data format. A profile is an immutable authored
// variant, never recalculated from surviving players or live connections.
export const scopeIds=Object.freeze(["compact","standard","large","full"]);
export function resolveScope(choice,n){
  if(choice==="auto")return scopeIds[Math.min(3,Math.max(0,Math.ceil(n/2)-1))];
  if(!scopeIds.includes(choice))throw Error("Unknown map profile "+choice);
  return choice;
}
export const scopeLabel=id=>({auto:"อัตโนมัติ",compact:"Compact",standard:"Standard",large:"Large",full:"Full"})[id];
export const scopeProtocol=2;
export const scopeName=state=>state?.profileId??"full";
export const hospitalCompact=Object.freeze({
  mapId:"hospital",profileId:"compact",profileVersion:2,required:10,seconds:15*60+33,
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
  wardRooms:Object.freeze(["ทำแผล 3","รอตรวจ 2","ตรวจ 1","ห้องยา"]),
  cameras:Object.freeze([[-47,0,90],[5,-22,90],[-7,15,0],[4,27,0]].map(Object.freeze)),
});

const list=values=>Object.freeze(values);
const outpatientClosed=list([16,17,18,23,24,37,38,39,47,48]);
const wardsClosed=list([19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,53,54,55]);
function profile(mapId,profileId,floors,minutes,required,routes,other={}){
 return Object.freeze({mapId,profileId,profileVersion:scopeProtocol,floors:list(floors),seconds:minutes*60+33,required,routes:list(routes),...other});
}
// Existing building stays intact. These are contiguous playable-zone
// fences, not arbitrary room deletions: keep the case rooms, four stair
// cores and actual escape apertures. Standard/Large close parking-ramp
// wings; Full retains the ramp routes but closes excess exterior grounds.
const outline=points=>Object.freeze(points.map(Object.freeze));
const standardZones=Object.freeze({
 10:outline([[-47,-40],[47,-40],[47,-12],[33.73,-12],[33.73,12],[47,12],[47,40],[-47,40],[-47,12],[-33.73,12],[-33.73,-12],[-47,-12]]),
 11:outline([[-50,-43],[50,-43],[50,43],[18,43],[18,60],[-18,60],[-18,43],[-50,43],[-50,-5],[-70,-5],[-70,-18],[-50,-18]])
});
// A whole unused south ward row 211–220 can be boarded off. Its
// original rooms/models remain in the authored floor; no core or optional
// Full objective/escape preparation uses this strip. Keep the four stair
// landings and lift bank, and leave all north ward chase points intact.
const southWardOutline=outline([[-45,-40],[45,-40],[45,-31],[50,-26],[50,26],[47,29],[-47,29],[-50,26],[-50,-26],[-45,-31]]);
const southWardRooms=list([26,27,28,29,30,31,32,33,34,35]);
const largeZones=Object.freeze({
 12:southWardOutline,
 10:outline([[-47,-40],[47,-40],[47,-12],[33.73,-12],[33.73,12],[47,12],[47,40],[-47,40],[-47,12],[-33.73,12],[-33.73,-12],[-47,-12]]),
 11:outline([[-50,-43],[50,-43],[50,43],[18,43],[18,60],[-18,60],[-18,43],[-50,43],[-50,-5],[-70,-5],[-70,-18],[-50,-18]])
});
const fullZones=Object.freeze({
 12:southWardOutline,
 11:outline([[-52,-43],[52,-43],[52,-21],[61,-21],[61,22],[52,22],[52,43],[18,43],[18,60],[-18,60],[-18,43],[-52,43],[-52,22],[-61,22],[-61,-5],[-70,-5],[-70,-15],[-61,-15],[-61,-21],[-52,-21]])
});
export const hospitalProfiles=Object.freeze({
 compact:hospitalCompact,
 standard:profile("hospital","standard",[10,11],20,15,[0,1,2],{profileVersion:3,zoneOutlines:standardZones,closed:Object.freeze({11:outpatientClosed})}),
 large:profile("hospital","large",[10,11,12],23,19,[0,1,2],{profileVersion:3,zoneOutlines:largeZones,closed:Object.freeze({11:outpatientClosed,12:wardsClosed})}),
 full:profile("hospital","full",[10,11,12,13],26,22,[0,1,2,3],{zoneOutlines:fullZones,closed:Object.freeze({12:southWardRooms})})
});
const dormClosed=list([202,203,208,209]);
// Earlier clients have solid walls at the new through passages.
const passageVersion=3;
// Offline exhibition only. Keep it out of scopeIds and Auto/lobby choices.
export const ARENA="arena";
// An exhibition may also use either of the regular lobby maps.
const exhibitions=new WeakSet();
export const markArena=game=>exhibitions.add(game);
export const isArena=game=>exhibitions.has(game)||game?.dorm?.profileId===ARENA;
export const dormProfiles=Object.freeze({
 [ARENA]:profile("dorm",ARENA,[1,2],8,10,["front","rear"],{closed:dormClosed,zones:list([0]),story:"compact"}),
 compact:profile("dorm","compact",[1,2],12,10,["front","rear"],{profileVersion:passageVersion,closed:dormClosed,zones:list([0])}),
 standard:profile("dorm","standard",[1,2,3],15,14,["front","rear"],{profileVersion:passageVersion,closed:list([...dormClosed,304,306]),zones:list([0,4])}),
 large:profile("dorm","large",[1,2,3,4],18,18,["front","fire","rear"]),
 full:profile("dorm","full",[1,2,3,4],18,18,["front","fire","rear"])
});
export function mapProfile(map,id){
 const profiles=map==="hospital"?hospitalProfiles:dormProfiles;
 if(!Object.hasOwn(profiles,id))throw Error("Unknown "+map+" profile "+id);
 return profiles[id];
}
export function hospitalProfile(id="full"){
 return id==="full"?null:mapProfile("hospital",id);
}
function current(map,s){
 const profile=mapProfile(map,scopeName(s));
 if(s?.profileId&&profile.profileVersion!==s.profileVersion)throw Error("Unsupported "+map+" profile version");
 return profile;
}
export const hospitalScope=h=>current("hospital",h);
export const dormScope=d=>current("dorm",d);
export const isCompact=h=>!!h?.profileId&&hospitalScope(h)===hospitalCompact;
export const shortDorm=d=>!!d?.profileId&&!!dormScope(d).closed;
export const identity=p=>p.profileId==="full"?{}:{profileId:p.profileId,profileVersion:p.profileVersion};
export function scopeSummary(map,id,n){
 const p=mapProfile(map,resolveScope(id,n)),time=Math.floor(p.seconds/60)+":"+p.seconds%60;
 return {name:scopeLabel(p.profileId),floors:p.floors.length,required:p.required,time,routes:p.routes.length,
  text:scopeLabel(p.profileId)+" · "+p.floors.length+" ชั้น · "+p.required+" งาน · "+time};
}
