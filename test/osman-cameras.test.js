import test from 'node:test';import assert from 'node:assert/strict';
import {newGame} from '../src/game.js';
import {osmanCameras,cameraPlacementValid} from '../src/osman-cameras.js';
for(const [name,opts,levels] of [['classic',{map:'dorm'},[2,3]],['dorm',{map:'dorm',dormV2:true},[1,2,3,4]],['hospital',{map:'hospital'},[10,11,12,13]]]){
 test(name+' authored camera pads have space for tripod, beam and walking bypass',()=>{
   const g=newGame([0],opts),cams=osmanCameras(g);
   assert.equal(new Set(cams.map(c=>c.id)).size,cams.length);
   for(const floor of levels){const here=cams.filter(c=>c.floor===floor);assert.ok(here.length>=2&&here.length<=3);}
   for(const c of cams)assert.ok(cameraPlacementValid(g,c),c.id);
 });
}
