import test from "node:test";
import assert from "node:assert/strict";
import {recommendedBotPerk,botRandomPerk} from "../src/bot-loadout.js";
import {arenaPerks,arenaOptions} from "../src/arena-config.js";
import {jobs,ghosts} from "../src/abilities.js";
import {newGame} from "../src/game.js";
test("all 20 role perks are ordinary eligible choices",()=>{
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
test("verified role-specific hospital 4v1 defaults preserve explicit seats and every other scope",()=>{
 const ctx={map:"hospital",scope:"standard",survivors:4,hunters:1};
 assert.equal(botRandomPerk("hunters","warden","hard",ctx),"hearing");
 assert.equal(botRandomPerk("hunters","blackout","hard",ctx),"fear");
 assert.equal(botRandomPerk("hunters","blackout","normal",ctx),"fear");
 assert.equal(botRandomPerk("hunters","shadow","hard",ctx),"restless");
 assert.equal(botRandomPerk("hunters","shadow","expert",ctx),"fear");
 assert.equal(botRandomPerk("hunters","cursedDoll","expert",ctx),"revenge");
 assert.equal(botRandomPerk("hunters","cursedDoll","hard",ctx),"hearing");
 assert.equal(botRandomPerk("hunters","warden","expert",ctx),"golden");
 assert.equal(botRandomPerk("hunters","warden","normal",ctx),"hearing");
 for(const altered of [{...ctx,map:"dorm"},{...ctx,scope:"full"},{...ctx,survivors:3},{...ctx,hunters:2}]){
  assert.equal(botRandomPerk("hunters","shadow","expert",altered),"restless");
  assert.equal(botRandomPerk("hunters","warden","expert",altered),"bloodlust");
  assert.equal(botRandomPerk("hunters","cursedDoll","expert",altered),"hearing");
  assert.equal(botRandomPerk("hunters","blackout","hard",altered),"silent");
  assert.equal(botRandomPerk("hunters","blackout","normal",altered),"random");
 }
 const options={map:"hospital",mapScope:"auto",difficulty:"hard",ghostType:"warden",ghostPerk:"random"};
 const g=newGame([0,1,2,3],options);assert.equal(g.ghost.perk,"hearing");
 const manual=newGame([0,1,2,3],{...options,ghostPerk:"silent"});assert.equal(manual.ghost.perk,"silent");
 const human=newGame([0,1,2,3,4],{...options,ghostSlot:4,ghostPerk:"bloodlust"});assert.equal(human.ghost.perk,"bloodlust");
 const normal=newGame([0,1,2,3],{...options,difficulty:"normal",ghostType:"blackout"});assert.equal(normal.ghost.perk,"fear");
 assert.equal(arenaOptions({map:"hospital",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"cursedDoll"}]}).hunters[0].perk,"revenge");
 assert.equal(arenaOptions({map:"hospital",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"cursedDoll",perk:"hearing"}]}).hunters[0].perk,"hearing");
 assert.equal(arenaOptions({map:"hospital",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"shadow"}]}).hunters[0].perk,"fear");
 assert.equal(arenaOptions({map:"hospital",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"shadow",perk:"restless"}]}).hunters[0].perk,"restless");
 assert.equal(arenaOptions({map:"hospital",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"blackout"}]}).hunters[0].perk,"fear");
 assert.equal(arenaOptions({map:"hospital",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"blackout",perk:"silent"}]}).hunters[0].perk,"silent");
});
test("lobby auto perk is the verified context choice only for the actual one-hunter roster",async()=>{
 const {createRoom,syncMembers,addGhostBot,roundHunters,humanCount,chooseAbilities}=await import("../src/room.js");
 const room=createRoom("hard","host","hospital");syncMembers(room,[1,2,3]);assert.equal(humanCount(room),4);
 assert(addGhostBot(room));assert.equal(roundHunters(room).ghostPerk,"hearing");
 chooseAbilities(room,0,null,"blackout",8);assert.equal(roundHunters(room).ghostPerk,"fear");
 room.difficulty="normal";assert.equal(roundHunters(room).ghostPerk,"fear");
 room.difficulty="hard";room.mapScope="full";assert.equal(roundHunters(room).ghostPerk,"silent");
 room.mapScope="auto";assert(addGhostBot(room,0,9));assert.equal(roundHunters(room).ghostPerk,"silent");
});
test("Expert electrician chooses actual Hope only in Dorm Standard 4v1, with explicit choices untouched",async()=>{
 const ctx={map:"dorm",scope:"standard",survivors:4,hunters:1};
 assert.equal(botRandomPerk("survivors","electrician","expert",ctx),"hope");
 assert.equal(botRandomPerk("survivors","electrician","hard",ctx),"quiet");
 for(const altered of [{...ctx,map:"hospital"},{...ctx,scope:"full"},{...ctx,survivors:3},{...ctx,hunters:2}])
  assert.equal(botRandomPerk("survivors","electrician","expert",altered),"quiet");
 const arena={map:"dorm",survivorCount:4,hunterCount:1,survivorsLevel:"expert",survivors:[{role:"electrician"}]};
 assert.equal(arenaOptions(arena).survivors[0].perk,"hope");
 assert.equal(arenaOptions({...arena,survivors:[{role:"electrician",perk:"quiet"}]}).survivors[0].perk,"quiet");
 const opts={map:"dorm",dormV2:true,mapScope:"auto",difficulty:"hard",survivorsLevel:"expert",careers:{0:"electrician",1:"electrician",2:"electrician"},botSlots:[0,2],humanPerks:{0:"random",1:"quiet",2:"quiet"}};
 const game=newGame([0,1,2,3],opts);assert.equal(game.players[0].perk,"hope");assert.equal(game.players[1].perk,"quiet");assert.equal(game.players[2].perk,"quiet");
 const {createRoom,syncMembers,addBot,addGhostBot,chooseBotCareer,humanCount,resolveHumanPerks}=await import("../src/room.js");
 const room=createRoom("expert","host","dorm");syncMembers(room,[1,2]);
 assert(addBot(room));assert.equal(humanCount(room),4);assert(addGhostBot(room));const slot=room.botSlots[0];
 assert(chooseBotCareer(room,0,slot,"electrician"));assert.equal(resolveHumanPerks(room)[slot],"hope");
 room.mapScope="full";assert.equal(resolveHumanPerks(room)[slot],"quiet");
});
test("Expert hospital Nara chooses Quiet only for Standard 4v1, never override manual choices",async()=>{
 const ctx={map:"hospital",scope:"standard",survivors:4,hunters:1};
 assert.equal(botRandomPerk("survivors","journalist","expert",ctx),"quiet");
 assert.equal(botRandomPerk("survivors","journalist","hard",ctx),"mastery");
 for(const altered of [{...ctx,map:"dorm"},{...ctx,scope:"full"},{...ctx,survivors:3},{...ctx,hunters:2}])
  assert.equal(botRandomPerk("survivors","journalist","expert",altered),"mastery");
 const arena={map:"hospital",survivorCount:4,hunterCount:1,survivorsLevel:"expert",survivors:[{role:"journalist"}]};
 assert.equal(arenaOptions(arena).survivors[0].perk,"quiet");
 assert.equal(arenaOptions({...arena,survivors:[{role:"journalist",perk:"mastery"}]}).survivors[0].perk,"mastery");
 const game=newGame([0,1,2,3],{map:"hospital",mapScope:"auto",difficulty:"hard",survivorsLevel:"expert",careers:{0:"journalist",1:"journalist",2:"journalist"},botSlots:[0,2],humanPerks:{0:"random",1:"mastery",2:"mastery"}});
 assert.equal(game.players[0].perk,"quiet");assert.equal(game.players[1].perk,"mastery");assert.equal(game.players[2].perk,"mastery");
 const {createRoom,syncMembers,addBot,addGhostBot,chooseBotCareer,resolveHumanPerks}=await import("../src/room.js");
 const room=createRoom("expert","host","hospital");syncMembers(room,[1,2]);assert(addBot(room));assert(addGhostBot(room));const slot=room.botSlots[0];
 assert(chooseBotCareer(room,0,slot,"journalist"));assert.equal(resolveHumanPerks(room)[slot],"quiet");
 room.mapScope="full";assert.equal(resolveHumanPerks(room)[slot],"mastery");
});

test("Master bots recommend their own transferable two-slot synergies",async()=>{
 const {recommendedMinorPerks,normalizeMinorPerks}=await import("../src/minor-perks.js");
 const raven=recommendedMinorPerks("survivors","raven"),velcross=recommendedMinorPerks("hunters","velcross");
 assert.deepEqual(raven,["closeCall","beyondInstinct"]);
 assert.deepEqual(velcross,["predatorInstinct","killingRhythm"]);
 assert.deepEqual(recommendedMinorPerks("hunters","malphas"),["perfectDeception","devilsPatience"]);
 assert.deepEqual(normalizeMinorPerks("survivors",raven),raven);
 assert.deepEqual(normalizeMinorPerks("hunters",velcross),velcross);
 assert.deepEqual(recommendedMinorPerks("survivors","medic"),["steadyHands","softStep"]);
});


test("Expert Dorm Evelyn recommends ordinary Hearing only in the verified 4v1 scope",async()=>{
 const ctx={map:"dorm",scope:"standard",survivors:4,hunters:1};
 assert.equal(botRandomPerk("hunters","doll","expert",ctx),"hearing");
 assert.equal(botRandomPerk("hunters","doll","hard",ctx),"hopeExtinguished");
 for(const changed of [{...ctx,map:"hospital"},{...ctx,scope:"full"},{...ctx,survivors:3},{...ctx,hunters:2}])assert.equal(botRandomPerk("hunters","doll","expert",changed),"hopeExtinguished");
 const opts={map:"dorm",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"doll"}]};
 assert.equal(arenaOptions(opts).hunters[0].perk,"hearing");
 assert.equal(arenaOptions({...opts,hunters:[{role:"doll",perk:"hopeExtinguished"}]}).hunters[0].perk,"hopeExtinguished");
 const game=newGame([0,1,2,3],{map:"dorm",mapScope:"auto",dormV2:true,difficulty:"expert",ghostType:"doll",ghostPerk:"random"});
 assert.equal(game.ghost.perk,"hearing");
 const explicit=newGame([0,1,2,3],{map:"dorm",mapScope:"auto",dormV2:true,difficulty:"expert",ghostType:"doll",ghostPerk:"hopeExtinguished"});
 assert.equal(explicit.ghost.perk,"hopeExtinguished");
 const {createRoom,syncMembers,addGhostBot,roundHunters,chooseAbilities}=await import("../src/room.js");
 const room=createRoom("expert","host","dorm");syncMembers(room,[1,2,3]);assert(addGhostBot(room));chooseAbilities(room,0,null,"doll",8);
 assert.equal(roundHunters(room).ghostPerk,"hearing");room.difficulty="hard";assert.equal(roundHunters(room).ghostPerk,"hopeExtinguished");
});

test("Expert Hospital Warden defaults to real Golden only in automatic standard 4v1 loadouts",()=>{
 const config={map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"warden"}]};
 assert.equal(arenaOptions(config).hunters[0].perk,"golden");
 assert.equal(arenaOptions({...config,hunters:[{role:"warden",perk:"silent"}]}).hunters[0].perk,"silent");
 const game=newGame([0,1,2,3],{map:"hospital",mapScope:"auto",difficulty:"expert",ghostType:"warden",ghostPerk:"random"});
 assert.equal(game.ghost.perk,"golden");
});
