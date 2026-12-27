import test from 'node:test';import assert from 'node:assert/strict';
import {newGame,step,stateFor,snapshotBatch} from '../src/game.js';
import {osmanState,cameraControl,cameraPortal} from '../src/osman-world.js';
const tick=(game,inputs,seconds)=>{let left=seconds;while(left>1e-9){const dt=Math.min(.025,left);step(game,inputs,dt);left-=dt;}};
const input=(v={})=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,...v});
function start(opts={}){
 const g=newGame([0,1,2],{ghostSlot:0,ghostType:'osman',osmanPreview:true,...opts});
 Object.assign(g.ghost,{active:true,wakeRemaining:0,skillLock:0});const camera=g.photoCameras.find(c=>c.floor===3)||g.photoCameras[0];
 Object.assign(g.ghost,cameraControl(camera));g.ghost.type='osman';g.ghost.yaw=camera.yaw;
 return {g,camera};
}
test('host can photograph actual current pose, cross by walking, freeze it and project separately',()=>{
 const {g,camera}=start(),h=g.ghost,player=g.players[1];
 Object.assign(player,{floor:camera.floor,x:camera.x,z:camera.z+4,yaw:1.2});
 tick(g,{0:input({skill:true,yaw:camera.yaw-Math.PI}),1:input({yaw:1.2}),2:input()},1.475);
 assert.equal(osmanState(g).world,null);tick(g,{0:input({yaw:camera.yaw-Math.PI}),1:input({yaw:1.2}),2:input()},.025);
 const w=osmanState(g).world;assert.ok(w);assert.ok(Math.abs(w.opened-1.5)<1e-7);
 assert.equal(w.echoes.get('1').pose.z,player.z);assert.equal(w.echoes.get('1').pose.yaw,1.2);
 const q=cameraPortal(camera),fx=Math.sin(camera.yaw),fz=Math.cos(camera.yaw);
 Object.assign(h,{floor:q.floor,x:q.x-fx*.2,z:q.z-fz*.2,yaw:camera.yaw});
 tick(g,{0:input({yaw:camera.yaw-Math.PI,forward:1}),1:input(),2:input()},.12);
 assert.equal(h.worldId,w.id);
 const real=stateFor(g,1),photo=stateFor(g,0);
 assert.equal(real.ghost.obscured,true);assert.equal('x' in real.ghost,false);
 assert.equal(photo.players[1].obscured,true);assert.equal('x' in photo.players[1],false);
 assert.ok(photo.osman.echoes.some(e=>e.echoOwner==='1'&&e.z===w.echoes.get('1').pose.z));
 assert.equal('echoes' in real.osman,false);assert.equal(snapshotBatch(g).shared,undefined);
});
test('ordinary games still cannot select the unfinished preview role',()=>{
 assert.equal(newGame([0],{ghostType:'osman'}).ghost.type,'warden');
});
test('normal host melee destroys the frozen image after two hits, but direct attacks cannot cross realms',()=>{
 const {g,camera}=start(),hunter=g.ghost,real=g.players[1];
 const z=camera.z+4;
 Object.assign(real,{floor:camera.floor,x:0,z,yaw:0});
 tick(g,{0:input({skill:true,yaw:camera.yaw-Math.PI})},1.5);
 const w=osmanState(g).world;assert.ok(w);
 const portal=cameraPortal(camera),fx=Math.sin(camera.yaw),fz=Math.cos(camera.yaw);
 Object.assign(hunter,{floor:portal.floor,x:portal.x-fx*.2,z:portal.z-fz*.2});
 tick(g,{0:input({yaw:camera.yaw-Math.PI,forward:1})},.12);assert.equal(hunter.worldId,w.id);
 // Fixture positions the attacker in the ordinary authored corridor at a
 // legal melee distance. The only other physical entity is still real-world.
 Object.assign(hunter,{x:0,z:z-1.1,yaw:0,delay:0,stun:0});const act=()=>tick(g,{0:input({yaw:-Math.PI,attack:true})},.45);
 act();assert.equal(w.echoes.get('1').hearts,1);assert.equal(real.lives,2);assert.equal(real.osmanNotice.kind,'echo-hit');
 tick(g,{0:input({yaw:-Math.PI})},2.9);act();assert.equal(w.echoes.get('1').removed,true);assert.equal(real.lives,1);assert.equal(real.osmanNotice.kind,'echo-damage');
 tick(g,{0:input({yaw:-Math.PI})},2.9);act();assert.equal(real.lives,1);assert.equal(real.downed,undefined);assert.equal(real.eliminated,false);
});
