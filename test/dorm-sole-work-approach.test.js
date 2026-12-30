import test from "node:test";
import assert from "node:assert/strict";
import {observeDormWorkApproach} from "../src/dorm-ai.js";
test("ordinary goal movement renews lease and requires eighteen seconds without real approach",()=>{
 const mind={};assert.equal(observeDormWorkApproach(mind,"bell3",60,0),false);
 assert.equal(observeDormWorkApproach(mind,"bell3",59.8,10),false);
 assert.equal(observeDormWorkApproach(mind,"bell3",55,17),false);
 assert.equal(observeDormWorkApproach(mind,"bell3",57,35),false);
 assert.equal(observeDormWorkApproach(mind,"bell3",55,35.1),true);
});
test("new task or actual board resets the previous approach memory, unreachable may expire",()=>{
 const mind={};observeDormWorkApproach(mind,"bell3",Infinity,0);
 assert.equal(observeDormWorkApproach(mind,"bell3",Infinity,19),true);
 assert.equal(observeDormWorkApproach(mind,"safe",30,20),false);
 delete mind.workApproach;assert.equal(observeDormWorkApproach(mind,"safe",30,90),false);
});
