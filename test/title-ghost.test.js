import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {chooseTitleGhost,titleGhostPortrait,TITLE_GHOSTS} from "../src/title-ghost.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {newGame} from "../src/game.js";

test("one independent title draw covers all four hunters with no forced cycle",()=>{
  for(const [n,type] of [[0,"warden"],[1073741823,"warden"],[1073741824,"doll"],[2147483647,"doll"],[2147483648,"blackout"],[3221225471,"blackout"],[3221225472,"cursedDoll"],[4294967295,"cursedDoll"]]){
    let calls=0;
    assert.equal(chooseTitleGhost(()=>{calls++;return n;}),type);
    assert.equal(calls,1);
  }
  assert.equal(chooseTitleGhost(()=>0),chooseTitleGhost(()=>0));
});

test("title pose uses the original rigs and cannot replace the explicitly selected hunter",()=>{
  const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
  for(const type of TITLE_GHOSTS){
    const root=makeGhostModel(mats,type),r=root.userData.rig,portrait=titleGhostPortrait(type);
    root.position.set(portrait.x,0,portrait.z);root.rotation.y=portrait.yaw;
    for(let i=0;i<20;i++)poseGhost(root,{active:true,portrait:true,type,moving:0,
      modelYaw:portrait.yaw,lookYaw:portrait.lookYaw,lookPitch:portrait.lookPitch},1/60,i/60);
    assert.equal(r.type,type);
    assert(r.head.rotation.y<-.45,"face turns towards camera in the original side pose");
    if(type==="blackout")assert.equal(r.legs.length,0);
    const selected=type==="warden"?"doll":"warden";
    assert.equal(newGame([0],{ghostType:selected}).ghost.type,selected);
  }
});
