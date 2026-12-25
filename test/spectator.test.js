import test from "node:test";
import assert from "node:assert/strict";
import { newGame } from "../src/game.js";
import { orbitCamera, spectatorClear, selectSpectator, livingCount } from "../src/spectator.js";
import { stairs, point, sideOf, height } from "../src/stairs.js";
import { cctvDoor } from "../src/power.js";
import { sight } from "../src/floor.js";

test("spectator follows only living connected humans, cycles, and switches when a viewed player is out",()=>{
  const game=newGame([0,1,2,3],{ghostSlot:3});
  game.players[0].eliminated=true;
  assert.equal(livingCount(game),2);
  assert.equal(selectSpectator(game,null),1);
  assert.equal(selectSpectator(game,1,1),2);
  assert.equal(selectSpectator(game,2,1),1);
  assert.equal(selectSpectator(game,1,-1),2);
  game.players[1].eliminated=true;
  assert.equal(selectSpectator(game,1),2);
  delete game.players[2];
  assert.equal(selectSpectator(game,2),null);
});

test("orbital spectator camera is swept inside usable map at every angle including wall, corner, CCTV and stairs",()=>{
  const game=newGame([0,1]);
  const targets=[
    {x:0,z:-9,floor:3},{x:1.45,z:-7,floor:3},{x:-6.65,z:-3.1,floor:3},
    {x:15.55,z:4.5,floor:2},{x:15.63,z:cctvDoor.z,floor:2},
    {x:7.1,z:-21.5,floor:3},
    ...[2,3].flatMap(floor=>[.4,2.0,3.25].map(d=>({...point(stairs[0],sideOf(floor),d),floor})))
  ];
  for(const target of targets)for(let angle=0;angle<Math.PI*2;angle+=Math.PI/12)for(const pitch of [-1,-.25,.55]){
    const cam=orbitCamera(game,target,angle,pitch,3.3);
    assert(Number.isFinite(cam.position.x+cam.position.y+cam.position.z));
    assert(cam.distance>=0&&cam.distance<=3.3);
    assert(Math.abs(cam.aim.y-height(target)-1.18)<1e-8);
    // Every tested point on the segment, not just the final camera, must
    // remain collision-free and within the same map/floor.
    if(cam.distance>0){
      assert(spectatorClear(game,cam.position,target.floor));
      for(let t=.05/cam.distance;t<=1;t+=.05/cam.distance){
        const at={x:cam.aim.x+(cam.position.x-cam.aim.x)*t,y:cam.aim.y+(cam.position.y-cam.aim.y)*t,z:cam.aim.z+(cam.position.z-cam.aim.z)*t};
        assert(spectatorClear(game,at,target.floor),"boom crossed a wall");
      }
    }
  }
  const center={x:0,z:-9,floor:3};
  const cam=orbitCamera(game,center,0,-.2,2.55);
  assert(cam.distance>2.2 && sight(center,cam.position));
});
