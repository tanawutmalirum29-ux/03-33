import test from "node:test";
import assert from "node:assert/strict";
import {newGame,removePlayer,stateFor,step} from "../src/game.js";
import {hospitalEscapePlans,hospitalInteract,MINIMUM_ESCAPE_SECONDS} from "../src/hospital.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {asHunter} from "../src/hunters.js";
import {displayName} from "../src/player-name.js";
import {finishRound} from "../src/round-outcome.js";
const setup=()=>newGame([0,1,2,3,4,5,6,7,8,9],{map:"hospital",ghostSlot:8,
 secondGhost:{slot:9,type:"doll",perk:"lightborn"},botSlots:[1,3],names:{8:"ผู้ล่าหนึ่ง",9:"ผู้ล่าสอง",2:"เพื่อนสาม"},humanPerks:{2:"economy"}});
const ready=g=>{
 completeCaseFixture(g.hospital);g.installed=2;
 const plan=hospitalEscapePlans(g.hospital)[0],q=plan.exit;
 g.hospital.routeProgress[0]=plan.prep.length;g.hospital.routeReadyAt[0]=0;
 g.exitOpenings[0]={elapsed:50,open:true,owner:null,point:q};
 Object.assign(g.players[0],{x:q.x,z:q.z,floor:q.floor});
 return q;
};
test("hospital individual escapes count only actual departures against original 8; both hunters get exact same result",()=>{
 for(const alive of [3,4,5,8]){
  const g=setup(),q=ready(g);
  for(let i=alive;i<8;i++){g.players[i].eliminated=true;g.players[i].lives=0;}
  assert.equal(stateFor(g,8).roundOutcome,undefined);assert.equal(stateFor(g,9).roundOutcomeRoster,undefined);
  for(let i=0;i<alive;i++){
    const p=g.players[i];Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
    assert.equal(hospitalInteract(g,p,q,true),true);
    assert.equal(g.result,i===alive-1?"won":"");
  }
  assert.equal(g.result,"won");assert.equal(g.roundOutcome.total,8);assert.equal(g.roundOutcome.escaped,alive);
  assert.equal(g.roundOutcome.winner,alive>4?"survivors":alive===4?"draw":"hunter");
  assert.equal(g.roundOutcome.hunters.length,2);assert.deepEqual(g.roundOutcome.hunters.map(p=>p.name),["ผู้ล่าหนึ่ง","ผู้ล่าสอง"]);
  assert.equal(g.roundOutcome.survivors[0].escapeRoute,0);
  for(const slot of [0,8,9]){
   const view=JSON.parse(JSON.stringify(stateFor(g,slot)));
   assert.deepEqual(view.roundOutcome,JSON.parse(JSON.stringify(g.roundOutcome)));
   assert.equal(view.roundOutcomeRoster,undefined);
  }
 }
});
test("hospital disconnect does not reduce fixed denominator; original survivor and secondary hunter attribution retained",()=>{
 const g=setup();removePlayer(g,2);removePlayer(g,3);g.partner.catches=3;removePlayer(g,9);g.partner.catches=5;
 const q=ready(g);g.players[6].eliminated=true;g.players[7].eliminated=true;
 for(const i of [0,1,4,5]){const p=g.players[i];Object.assign(p,{x:q.x,z:q.z,floor:q.floor});assert(hospitalInteract(g,p,q,true));}
 const o=g.roundOutcome;
 assert.equal(o.winner,"draw");assert.equal(o.total,8);assert.equal(o.escaped,4);
 assert.equal(o.survivors[2].name,displayName("เพื่อนสาม",2));assert.equal(o.survivors[2].perk,"economy");assert.equal(o.survivors[2].status,"disconnected");assert.equal(o.survivors[3].bot,true);
 assert.equal(o.hunters[1].slot,9);assert.equal(o.hunters[1].status,"disconnected");assert.equal(o.hunters[1].catches,3);
});
test("secondary-scoped terminal processing preserves primary/secondary identities; timeout is hunter victory",()=>{
 const g=setup();g.ghost.catches=2;g.partner.catches=5;
 asHunter(g,g.partner,()=>finishRound(g,"lost","lives"));
 assert.deepEqual(g.roundOutcome.hunters.map(p=>[p.slot,p.catches]),[[8,2],[9,5]]);
 const h=setup();h.seconds=.001;step(h,{},.025);
 assert.equal(h.result,"lost");assert.equal(h.roundOutcome.total,8);assert.equal(h.roundOutcome.escaped,0);assert.equal(h.roundOutcome.winner,"hunter");
});

test("hospital timeout and departure preserve only actual individual escapes",()=>{
 const g=setup(),q=ready(g);assert(hospitalInteract(g,g.players[0],q,true));
 assert.equal(g.result,"");assert(stateFor(g,8).players[0].escaped);
 removePlayer(g,0);g.seconds=.001;step(g,{},.025);
 assert.equal(g.result,"won");assert.equal(g.roundOutcome.escaped,1);assert.equal(g.roundOutcome.total,8);assert.equal(g.roundOutcome.winner,"hunter");
 assert.equal(g.roundOutcome.survivors[0].escapeRoute,0);
 assert.equal(g.roundOutcome.survivors[0].disconnected,true);
 assert.equal(g.roundOutcome.survivors[1].status,"not-escaped");
});
