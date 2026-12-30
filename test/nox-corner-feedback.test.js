import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {recordBotSwingOutcome,readyToSwing} from "../src/bot-level.js";
import {attackRules} from "../src/ghost-combat.js";
function fixture(role="blackout",map="dorm",level="expert"){
 const game=createBotArena({map,mapScope:"standard",survivorCount:4,hunterCount:1,hunters:[{role}],huntersLevel:level,survivorsLevel:"hard"});
 const g=game.ghost,target=["0",game.players[0]];
 return {game,g,target};
}
function miss(game,g){
 g.attack={phase:"recovery",outcome:"miss"};recordBotSwingOutcome(game,g);g.attack=null;game.team.time+=1.5;
}
test("expert Nox changes approach after repeated misses at the same corner, not the first swing",()=>{
 const {game,g,target}=fixture(),rules=attackRules(g);
 assert.ok(readyToSwing(game,g,target));miss(game,g);
 assert.ok(readyToSwing(game,g,target));miss(game,g);
 assert.equal(readyToSwing(game,g,target),false);
 game.team.time+=.075;assert.equal(readyToSwing(game,g,target),false);
 game.team.time+=.025;assert.equal(readyToSwing(game,g,null),false);
 assert.equal(readyToSwing(game,g,target),false);
 game.team.time+=.075;assert.equal(readyToSwing(game,g,target),false);
 game.team.time+=.075;assert.ok(readyToSwing(game,g,target));
 assert.equal(attackRules(g),rules);
});
test("a new position or actual hit clears the local repeated-miss restriction",()=>{
 const {game,g,target}=fixture();miss(game,g);miss(game,g);
 assert.equal(readyToSwing(game,g,target),false);
 g.x+=1;assert.ok(readyToSwing(game,g,target));
 g.x-=1;g.attack={phase:"recovery",outcome:"hit"};recordBotSwingOutcome(game,g);g.attack=null;
 assert.ok(readyToSwing(game,g,target));
});
test("other expert roles and hospital Nox retain the ordinary immediate reaction",()=>{
 for(const [role,map] of [["warden","dorm"],["blackout","hospital"]]){
  const {game,g,target}=fixture(role,map);miss(game,g);miss(game,g);
  assert.ok(readyToSwing(game,g,target));
 }
});
