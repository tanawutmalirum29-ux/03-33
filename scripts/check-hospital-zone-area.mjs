import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {hospitalProfiles} from "../src/map-scope.js";
import {hospitalPlan,hospitalOutline,hospitalClear,insideHospital} from "../src/hospital-plan.js";
import {hospitalDependencyTasks,hospitalEscapePlans} from "../src/hospital.js";
import {bakeHospitalGrid} from "../src/hospital-bot.js";
import {cameraControl} from "../src/osman-world.js";
const rectangleArea=p=>Math.abs(p.reduce((s,[x,z],i)=>{const[X,Z]=p[(i+1)%p.length];return s+x*Z-X*z},0))/2;
for(const [id,profile] of Object.entries(hospitalProfiles)){
 const counts={compact:[1,2],standard:[3,4],large:[5,6],full:[7,8,9]}[id],h={...profile,questMode:true};
 const floors=profile.floors.map(f=>{const p=hospitalPlan(h,f),polygon=hospitalOutline(h,f);return{floor:f,rooms:p.rooms.length,cells:bakeHospitalGrid(f,h).filter(Boolean).length,gross:rectangleArea(polygon),outline:polygon,stairs:p.ports.filter(q=>q.kind==="stairs").length,lifts:p.ports.filter(q=>q.kind==="lift").length,ramps:p.ports.filter(q=>q.kind==="ramp").length,fences:p.walls.filter(q=>q.zoneBoundary).length}});
 const game=newGame([0,1,2,3],{map:"hospital",mapScope:id,ghostType:"osman"});
 const points=[...hospitalDependencyTasks(h).map(n=>n.task),...hospitalEscapePlans(h).flatMap(p=>[p.exit,...p.prep]),...game.photoCameras.map(cameraControl)];
 assert(points.every(q=>hospitalClear(q.x,q.z,q.floor,game)),id+" blocked mandatory point");
 for(const f of profile.floors){const plan=hospitalPlan(h,f);for(const q of plan.ports){assert(insideHospital({...q,floor:q.floor??f},h),id+" port outside");if(q.end)assert(insideHospital({...q.end,floor:q.end.floor??f},h),id+" port destination outside");}}
 console.log(JSON.stringify({id,counts,required:profile.required,routes:profile.routes.length,seconds:profile.seconds,walkableCells:floors.reduce((s,f)=>s+f.cells,0),grossArea:floors.reduce((s,f)=>s+f.gross,0),floors,cameras:game.photoCameras.length}));
}
