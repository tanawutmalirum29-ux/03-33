import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {hospitalHunt} from "../src/hospital-bot.js";
import {tickHospitalLifts} from "../src/hospital.js";

// Exact late-game landing geometry observed in Standard block125.
// Cooldown suppresses unrelated shadow travel; real cars/doors/colliders
// and ordinary movement still perform the actual trip.
for(const [role,x,z,floor,goal,car,opens,deadline] of [
 ["doll",-12.17,23.04,10,{x:-67,z:-10,floor:11},1,[false,true,true,true],6],
 ["cursedDoll",-17.82,23.04,11,{x:0,z:37,floor:10},0,[false,false,true,true],2],
]){
 test(`expert ${role} keeps the called car when the door opens on the same patrol goal`,()=>{
  const game=createBotArena({map:"hospital",mapScope:"auto",survivorCount:4,hunterCount:1,survivorsLevel:"hard",huntersLevel:"expert",survivors:[{role:"runner"},{role:"medic"},{role:"roman"},{role:"blind"}],hunters:[{role}]});
  const g=game.ghost;game.installed=2;
  Object.assign(g,{x,z,floor,active:true,delay:0,roam:goal,roamClock:24,trail:null,recharge:100});
  game.hospital.cars=[11,11,11,11];game.hospital.liftOpen=opens.slice();
  const step=()=>{game.team.time+=.025;game.elapsedPlay+=.025;tickHospitalLifts(game,.025);hospitalHunt(game,[],.025,1);};
  step();assert.equal(game.hospital.liftTrips[car]?.destination,floor);
  for(let i=0;i<Math.ceil(deadline/.025)&&!g.transit;i++)step();
  assert.equal(g.transit?.car,car);
  assert.equal(g.transit?.end.floor,goal.floor);
  assert.equal(g.floor,floor,"no teleport before the physical ride ends");
  assert(game.team.time<deadline);
  assert.equal(Object.keys(game.hospital.liftTrips).length,1);
 });
}
