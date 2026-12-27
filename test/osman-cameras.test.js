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

// Check a whole walkable strip, not only a single bypass centreline. The
// real round includes the tripod obstruction and a finite portal plane.
import {clear} from '../src/floor.js';
import {cameraControl,cameraPortal} from '../src/osman-world.js';
import {dormRoute} from '../src/dorm-path.js';
test('dorm cameras leave a 1.15m-wide continuous bypass outside the portal',()=>{
 const g=newGame([0,1],{map:'dorm',dormV2:true,ghostSlot:0,ghostType:'osman',spawnRandom:()=>.5});
 const cams=g.photoCameras;
 assert.equal(cams.length,9);
 const reachable={x:-8,z:-9.8,floor:2,v2:true};
 for(const c of cams){
   const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
   const at=(l,s)=>({...c,x:c.x+fx*l+fz*s,z:c.z+fz*l-fx*s});
   const legal=p=>clear(p.x,p.z,p.floor,true,true,g);
   const bypass=[-1,1].find(side=>Array.from({length:24},(_,i)=>.85+.05*i)
     .every(s=>Array.from({length:36},(_,i)=>-1.75+.1*i)
       .every(l=>legal(at(l,side*s)))));
   assert.ok(bypass,c.id+' unobstructed bypass');
   for(const p of [cameraControl(c),cameraPortal(c),at(.95,0),at(1.45,0),at(1.2,-.72),at(1.2,.72)]){
     assert.ok(legal(p),c.id+' control or portal');
   }
   assert.ok(dormRoute(g,reachable,cameraControl(c)).length,c.id+' control route');
   assert.ok(dormRoute(g,reachable,cameraPortal(c)).length,c.id+' portal route');
 }
 // Traverse the original kitchen doorway at x=10 without touching the
 // tripod, and keep the beam out of the main doorway's z range.
 for(let x=8.5;x<=11.5;x+=.1){
   assert.ok(clear(x,0,1,true,true,g),'kitchen doorway at '+x);
 }
});
