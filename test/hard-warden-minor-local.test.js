import assert from "node:assert/strict";
import test from "node:test";
import {recommendedMinorPerks,normalizeMinorPerks} from "../src/minor-perks.js";
import {arenaOptions,arenaLoadoutContext} from "../src/arena-config.js";
import {createRoom,syncMembers,addGhostBot,roundHunters,chooseAbilities} from "../src/room.js";
test("Normal and Hard Warden Hospital Standard automatic minor pair is ordinary legal and scoped",()=>{
 const ctx={map:"hospital",scope:"standard",survivors:4,hunters:1,level:"hard"};
 assert.deepEqual(recommendedMinorPerks("hunters","warden",ctx),["alertEar","bloodhound"]);
 for(const other of [{...ctx,map:"dorm"},{...ctx,scope:"full"},{...ctx,level:"expert"},{...ctx,level:"easy"},{...ctx,hunters:2},{...ctx,survivors:3}])
   assert.deepEqual(recommendedMinorPerks("hunters","warden",other),["alertEar","hunterVault"]);
 assert.deepEqual(recommendedMinorPerks("hunters","warden",{...ctx,level:"normal"}),["alertEar","bloodhound"]);
 const arena=arenaOptions({map:"hospital",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"warden",minorPerks:["swiftBreak","windowSeal"]}]});
 assert.deepEqual(arena.hunters[0].minorPerks,["swiftBreak","windowSeal"]);
 assert.deepEqual(recommendedMinorPerks("hunters","warden",arenaLoadoutContext(arena,"hunters")),["alertEar","bloodhound"]);
 const room=createRoom("hard","host","hospital");syncMembers(room,[1,2,3]);assert(addGhostBot(room));
 assert.deepEqual(roundHunters(room,()=>.5,true).ghostMinorPerks,["alertEar","bloodhound"]);
 room.difficulty="normal";assert.deepEqual(roundHunters(room,()=>.5,true).ghostMinorPerks,["alertEar","bloodhound"]);
 room.difficulty="expert";assert.deepEqual(roundHunters(room,()=>.5,true).ghostMinorPerks,["alertEar","hunterVault"]);
});
