import test from "node:test";
import assert from "node:assert/strict";
import {recommendedBotPerk,botRandomPerk} from "../src/bot-loadout.js";
import {arenaPerks,arenaOptions} from "../src/arena-config.js";
import {jobs,ghosts} from "../src/abilities.js";
import {newGame} from "../src/game.js";
test("all 18 role perks are ordinary eligible choices",()=>{
 for(const [team,roles] of [["survivors",jobs],["hunters",ghosts]])for(const role of Object.keys(roles)){
  const perk=recommendedBotPerk(team,role);
  assert(arenaPerks(team,role).includes(perk),role);
  assert.equal(botRandomPerk(team,role,"expert"),perk);
  assert.equal(botRandomPerk(team,role,"hard"),perk);
  assert.equal(botRandomPerk(team,role,"normal"),"random");
  assert.equal(botRandomPerk(team,role,"easy"),"random");
 }
});
test("actual host uses role perks only for random bot loadout, preserves human and explicit bot selection",()=>{
 const g=newGame([0,1,2],{dormV2:true,difficulty:"expert",careers:{0:"runner",1:"medic",2:"guard"},botSlots:[1,2],humanPerks:{0:"quiet",1:"random",2:"economy"},ghostType:"shadow",ghostPerk:"random"});
 assert.equal(g.players[0].perk,"quiet");
 assert.equal(g.players[1].perk,"solidarity");
 assert.equal(g.players[2].perk,"economy");
 assert.equal(g.ghost.perk,"restless");
 assert.equal(arenaOptions({survivors:[{role:"medic",perk:"quiet"}]}).survivors[0].perk,"quiet");
});
