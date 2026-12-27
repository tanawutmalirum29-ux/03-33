// Static physical machines, same catalogue for all quest statuses/choices.
import {hospitalTraceStations} from "./hospital.js";
import {hospitalClear,isHospitalFloor,elevation,hospitalStairAt} from "./hospital-plan.js";
import {sight} from "./floor.js";
import {height} from "./stairs.js";
import {registerTraceMap,TRACE} from "./trace-perk.js";
function safe(game,p){return isHospitalFloor(p.floor)&&!hospitalStairAt(p)&&hospitalClear(p.x,p.z,p.floor,game);}
const catalogues=new Map();
function stations(game){
 const h=game.hospital,key=h.profileId??"full";
 if(!catalogues.has(key))catalogues.set(key,hospitalTraceStations(h).map(q=>({...q,y:elevation(q.floor)+TRACE.markerY})));
 return catalogues.get(key);
}
function landing(game,q){
 const options=[{x:q.x,z:q.z,floor:q.floor}];
 for(const r of [.45,.75,1.1,1.4])for(let i=0;i<12;i++){const a=i*Math.PI/6;options.push({x:q.x+Math.cos(a)*r,z:q.z+Math.sin(a)*r,floor:q.floor});}
 return options.find(p=>safe(game,p)&&sight(p,q,game));
}
registerTraceMap("hospital",{stations,safe,landing,eyeHeight:(game,g)=>height(g)+TRACE.eyeY});
