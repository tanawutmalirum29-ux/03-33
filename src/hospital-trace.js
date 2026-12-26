// Hospital only supplies static, currently legal narrative stations. No
// public role/owner/goals of individual survivors are read or exposed.
import {hospitalQuestSpecs} from "./hospital.js";
import {hospitalClear,isHospitalFloor,elevation} from "./hospital-plan.js";
import {sight} from "./floor.js";
import {height} from "./stairs.js";
import {registerTraceMap,TRACE} from "./trace-perk.js";

function safe(game,p){
 return isHospitalFloor(p.floor)&&hospitalClear(p.x,p.z,p.floor,game);
}
function stations(game){
 return hospitalQuestSpecs(game).filter(q=>q.status==="open").flatMap(q=>{
   // Most stations already use a real walkable interaction point. If
   // equipment occupies the center, find a fixed nearby clear approach
   // with the ordinary interaction sight line; never use actor positions.
   const options=[{x:q.x,z:q.z,floor:q.floor}];
   for(const r of [.45,.75,1.1,1.4])for(let i=0;i<12;i++){
     const a=i*Math.PI/6;
     options.push({x:q.x+Math.cos(a)*r,z:q.z+Math.sin(a)*r,floor:q.floor});
   }
   const landing=options.find(p=>safe(game,p)&&sight(p,q,game));
   return landing?[{id:q.id,title:q.title,x:q.x,z:q.z,floor:q.floor,y:elevation(q.floor)+TRACE.markerY,landing}]:[];
 });
}
registerTraceMap("hospital",{stations,safe,eyeHeight:(game,g)=>height(g)+TRACE.eyeY});
