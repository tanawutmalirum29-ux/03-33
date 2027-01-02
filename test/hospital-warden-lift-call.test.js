import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {hospitalHunt} from "../src/hospital-bot.js";
import {tickHospitalLifts} from "../src/hospital.js";

function fixture(){
 const game=createBotArena({map:"hospital",mapScope:"auto",survivorCount:4,hunterCount:1,survivorsLevel:"hard",huntersLevel:"expert",survivors:[{role:"runner"},{role:"medic"},{role:"roman"},{role:"blind"}],hunters:[{role:"warden"}]});
 const g=game.ghost;game.installed=2;
 Object.assign(g,{x:-12.16,z:23.03,floor:10,active:true,delay:0,roam:{x:-67,z:-10,floor:11},roamClock:24,trail:null});
 game.hospital.cars=[11,11,11,11];game.hospital.liftOpen=[true,true,true,true];
 return {game,g};
}
function step(game){
 game.team.time+=.025;game.elapsedPlay+=.025;
 tickHospitalLifts(game,.025);hospitalHunt(game,[],.025,1);
}
test("expert Warden boards its own summoned car, rather than recalling the adjacent car as the door opens",()=>{
 const {game,g}=fixture();
 step(game);
 assert.equal(game.hospital.liftTrips[1]?.destination,10);
 assert(!game.hospital.liftTrips[0]);
 for(let i=0;i<240&&!g.transit;i++)step(game);
 assert.equal(g.transit?.car,1);
 assert.equal(g.transit?.origin.floor,10);
 assert.equal(g.transit?.end.floor,11);
 assert.equal(g.floor,10,"floor changes only after the real ride");
 assert(!game.hospital.liftTrips[0]);
 assert(game.team.time<6,"no second lift call/extra wait");
});
test("a changed same-floor patrol goal abandons the outstanding call",()=>{
 const {game,g}=fixture();
 step(game);
 assert.equal(game.hospital.liftTrips[1]?.destination,10);
 g.roam={x:-8,z:23,floor:10};g.roamClock=24;
 for(let i=0;i<100&&Math.hypot(g.x+8,g.z-23)>=1.2;i++)step(game);
 assert.equal(g.floor,10);
 assert(!g.transit);
 assert(!game.hospital.liftTrips[0]);
 assert(Math.hypot(g.x+8,g.z-23)<1.2);
});
