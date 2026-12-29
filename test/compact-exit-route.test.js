import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {compactExitRoute,hospitalBotAssignments} from "../src/hospital-bot.js";
import {hospitalEscapePlans} from "../src/hospital.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
test("compact expert pair concentrates one public unfinished route without overriding a real owner",()=>{
 const g=createBotArena({map:"hospital",mapScope:"compact",survivorCount:2,hunterCount:1,survivorsLevel:"expert"});
 completeCaseFixture(g.hospital);g.installed=2;
 const routes=hospitalEscapePlans(g.hospital);
 assert.equal(routes.length,2);
 const entries=Object.entries(g.players);
 for(const [i,[,p]] of entries.entries())Object.assign(p,routes[i].prep[0],{floor:11});
 const choice=compactExitRoute(g,entries);
 assert([0,1].includes(choice));
 const assignments=hospitalBotAssignments(g);
 assert(new Set([...assignments.values()].map(q=>q.route)).size<=1);
 const other=1-choice;
 g.hospital.routeProgress[other]=routes[other].prep.length;
 g.exitOpenings[other]={elapsed:10,open:false,owner:0,point:routes[other].exit};
 g.hospital.exitOpenings=g.exitOpenings;
 assert.equal(compactExitRoute(g,entries,choice),other);
 const lower=createBotArena({map:"hospital",mapScope:"compact",survivorCount:2,hunterCount:1,survivorsLevel:"hard"});
 completeCaseFixture(lower.hospital);assert.equal(compactExitRoute(lower,Object.entries(lower.players)),null);
});

test("compact solo keeps established escape policy; trial is limited to a two-survivor roster",()=>{
 const g=createBotArena({map:"hospital",mapScope:"compact",survivorCount:1,hunterCount:1,survivorsLevel:"expert"});
 completeCaseFixture(g.hospital);assert.equal(compactExitRoute(g,Object.entries(g.players)),null);
});
