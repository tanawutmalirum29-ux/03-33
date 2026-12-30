import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {dormRoute,nextTurn,dormClear} from "../src/dorm-path.js";

const location={x:5.5,z:-11.3837097378,floor:1,v2:true};
const target={x:9.08,z:-7.42,floor:1,v2:true};
function fixture(role="osman"){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,hunters:[{role}],huntersLevel:"expert",survivorsLevel:"hard"});
 game.dorm.done=["unlock","report","rearKey","rear"];
 game.exitOpenings={rear:{open:true,elapsed:50}};
 Object.assign(game.ghost,location);
 return game;
}
test("Osman route replan does not walk back to a tiny grid anchor if the next leg is clear",()=>{
 const g=fixture(),p=g.ghost,path=dormRoute(g,p,target);
 assert.ok(path.length>2);
 assert.deepEqual(path[0],{x:5.5,z:-11.5,floor:1,v2:true});
 assert.deepEqual(path[1],{x:5.5,z:-10.5,floor:1,v2:true});
 const at=nextTurn(g,p,target);
 assert.deepEqual(at,path[1]);
 for(let i=0;i<=20;i++)assert.ok(dormClear(g,p.x+(at.x-p.x)*i/20,p.z+(at.z-p.z)*i/20,p.floor,.25));
});
test("Osman cannot skip an anchor over a dynamic wall even with both endpoints clear",()=>{
 const g=fixture(),p=g.ghost;
 g.romanWalls=[{id:90001,ax:4.8,az:-10.94,bx:6.2,bz:-10.94,floor:1}];
 assert.ok(dormClear(g,p.x,p.z,1,.25));
 const path=dormRoute(g,p,target);
 assert.ok(dormClear(g,path[0].x,path[0].z,1,.25)&&dormClear(g,path[1].x,path[1].z,1,.25));
 assert.ok(!dormClear(g,5.5,-10.94,1,.25));
 assert.deepEqual(nextTurn(g,p,target),path[0]);
});
test("other hunter routes retain the original anchor",()=>{
 const g=fixture("warden"),p=g.ghost,path=dormRoute(g,p,target);
 assert.deepEqual(nextTurn(g,p,target),path[0]);
});
test("Lilith evacuation replan selects collision-clear next node rather than the repeated anchor",()=>{
 const g=fixture("cursedDoll"),p=g.ghost;
 Object.assign(p,{x:7.6915459267918065,z:10,floor:1,v2:true});
 const q={x:10.64110427424264,z:11.142260936332631,floor:1,v2:true};
 const path=dormRoute(g,p,q);
 assert.deepEqual(path[0],{x:7.5,z:10,floor:1,v2:true});
 assert.deepEqual(path[1],{x:8.5,z:10,floor:1,v2:true});
 assert.deepEqual(nextTurn(g,p,q),path[1]);
 for(let i=0;i<=20;i++)assert.ok(dormClear(g,p.x+(path[1].x-p.x)*i/20,p.z+(path[1].z-p.z)*i/20,1,.25));
});
