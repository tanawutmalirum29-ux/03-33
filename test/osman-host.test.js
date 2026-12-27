import test from 'node:test';import assert from 'node:assert/strict';
import {scoreSnapshot} from '../src/score-system.js';
import {newGame,step,stateFor,snapshotBatch} from '../src/game.js';
import {osmanState,cameraControl,cameraPortal,resetOsmanCooldown} from '../src/osman-world.js';
const tick=(game,inputs,seconds)=>{let left=seconds;while(left>1e-9){const dt=Math.min(.025,left);step(game,inputs,dt);left-=dt;}};
const input=(v={})=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,...v});
function start(opts={}){
 const g=newGame([0,1,2],{ghostSlot:0,ghostType:'osman',osmanPreview:true,...opts});
 Object.assign(g.ghost,{active:true,wakeRemaining:0,skillLock:0});resetOsmanCooldown(g,g.ghost);const camera=g.photoCameras.find(c=>c.floor===3)||g.photoCameras[0];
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
test('ordinary games can select Osman, but a second Osman cannot share this single photo-world controller',()=>{
 assert.equal(newGame([0],{ghostType:'osman'}).ghost.type,'osman');
 assert.notEqual(newGame([0,1,2],{map:'hospital',ghostSlot:0,ghostType:'osman',secondGhost:{slot:2,type:'osman'}}).partner.type,'osman');
});
test('normal host melee downs the frozen image, real heart loss is deferred to world expiry',()=>{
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
 tick(g,{0:input({yaw:-Math.PI})},2.9);act();assert.equal(w.echoes.get('1').downed,true);assert.equal(real.lives,2);assert.equal(real.osmanNotice.kind,'echo-down');
 tick(g,{0:input({yaw:-Math.PI})},2.9);act();assert.equal(real.lives,2);assert.equal(real.downed,undefined);assert.equal(real.eliminated,false);
 assert.deepEqual(scoreSnapshot(g,hunter),{});
 // End at the actual world boundary; no duplicate charge even on further ticks.
 const remaining=w.expires-osmanState(g).clock;step(g,{},remaining);assert.equal(real.lives,1);assert.equal(real.osmanNotice.kind,'echo-damage');step(g,{},.1);assert.equal(real.lives,1);
 assert.deepEqual(scoreSnapshot(g,hunter),{heartsHit:1,skill:1});
});
test('disconnect inside camera world preserves carried real objective and never duplicates it in the snapshot',async()=>{
 const {removePlayer}=await import('../src/game.js'),{withOsmanMap}=await import('../src/osman-world.js'),{addItem}=await import('../src/inventory.js');
 const {g,camera}=start(),p=g.players[1],item=addItem(g,'fuse',p);
 tick(g,{0:input({skill:true,yaw:camera.yaw-Math.PI})},1.5);
 const w=osmanState(g).world;assert.ok(w);Object.assign(p,cameraControl(camera),{worldId:w.id});
 // Exercise cleanup even if the host is currently processing photo geometry.
 withOsmanMap(g,p,()=>removePlayer(g,1));
 assert.equal(g.players[1],undefined);
 assert.equal(g.drops.filter(d=>d.item.id===item.id).length,1);
 assert.equal(w.snapshot.drops.filter(d=>d.item.id===item.id).length,0);
});
test('a real hidden survivor does not occupy a matching photo-world locker',async()=>{
 const {occupied}=await import('../src/storage.js'),{withOsmanMap}=await import('../src/osman-world.js');
 const {g,camera}=start(),p=g.players[1],other=g.players[2];
 tick(g,{0:input({skill:true,yaw:camera.yaw-Math.PI})},1.5);
 const w=osmanState(g).world;assert.ok(w);p.hidden=301;
 assert.equal(occupied(g,301),true);
 other.worldId=w.id;
 withOsmanMap(g,other,()=>assert.equal(occupied(g,301),false));
 other.hidden=301;
 withOsmanMap(g,other,()=>assert.equal(occupied(g,301),true));
 assert.equal(occupied(g,301),true);
});
test('Osman bot activates camera, navigates around tripod and crosses into photo world',()=>{
 for(const opts of [{map:'dorm',dormV2:true},{map:'hospital'}]){
  const {g,camera}=start(opts),h=g.ghost,q=cameraPortal(camera);
  h.slot=null;
  const fx=Math.sin(camera.yaw),fz=Math.cos(camera.yaw);
  // Visible survivors cannot distract the bot from its camera test.
  for(const p of Object.values(g.players))Object.assign(p,{floor:g.photoCameras.find(c=>c.floor!==camera.floor).floor,x:q.x,z:q.z,shield:30});
  tick(g,{},1.55);
  assert.ok(osmanState(g).world,opts.map+' must open a photograph');
  tick(g,{},8);
  assert.equal(h.worldId,osmanState(g).world.id,opts.map+' must enter without a scripted warp');
 }
});
test('two-hunter, eight-person photo-world snapshots survive baseline frame compression without cross-realm actor positions',async()=>{
 const {HospitalFrameSender,HospitalFrameReceiver,MAX_WIRE_BYTES}=await import('../src/frame-codec.js');
 for(const map of ['dorm','hospital']){
  const g=newGame([0,1,2,3,4,5,6,7,8,9],{map,dormV2:map==='dorm',ghostSlot:0,secondGhost:{slot:9,type:'warden'},ghostType:'osman',osmanPreview:true,spawnRandom:()=>.5});
  const h=g.ghost,c=g.photoCameras[0],q=cameraPortal(c);
  Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,skillLock:0});resetOsmanCooldown(g,h);
  tick(g,{0:input({skill:true,yaw:c.yaw-Math.PI})},1.5);
  const w=osmanState(g).world;assert.ok(w);
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
  Object.assign(h,{floor:q.floor,x:q.x-fx*.2,z:q.z-fz*.2});tick(g,{0:input({yaw:c.yaw-Math.PI,forward:1})},.15);
  assert.equal(h.worldId,w.id);Object.assign(g.players[1],{worldId:w.id,floor:q.floor,x:q.x+fx*.4,z:q.z+fz*.4});
  const batch=snapshotBatch(g);assert.equal(batch.shared,undefined);
  for(const slot of [0,1,2,9]){
   const view=stateFor(g,slot),sender=new HospitalFrameSender(4),receiver=new HospitalFrameReceiver(4);
   const frame=sender.prepare(JSON.stringify({type:'frame',game:view}),0);assert.ok(frame&&frame.packet.length<MAX_WIRE_BYTES);
   sender.commit(frame,0);const decoded=receiver.receive(frame.packet);assert.ok(decoded.message, map+' compressed slot '+slot);
   const wire=decoded.message.game;
   if(slot===0||slot===1){assert.equal(wire.osman.inside,true);assert.ok(wire.osman.echoes.length===8);assert.equal('x' in wire.players[2],false);assert.equal('x' in wire.partner,false);}
   else {assert.equal(wire.osman.inside,false);assert.equal('echoes' in wire.osman,false);assert.equal('x' in wire.players[1],false);assert.equal('x' in (slot===9?wire.partner:wire.ghost),false);}
  }
 }
});
test('actual host input revives own fallen echo, and Osman returns by skill without removing the world',async()=>{
 const {hitOsmanEcho}=await import('../src/osman-world.js');
 for(const opts of [{map:'dorm',dormV2:true},{map:'hospital'}]){
  const {g,camera}=start(opts),h=g.ghost,p=g.players[1],q=cameraPortal(camera),fx=Math.sin(camera.yaw),fz=Math.cos(camera.yaw);
  Object.assign(p,{floor:q.floor,x:q.x+fx*.75,z:q.z+fz*.75});
  tick(g,{0:input({skill:true,yaw:camera.yaw-Math.PI})},1.5);const w=osmanState(g).world;assert.ok(w);
  Object.assign(h,{worldId:w.id,floor:q.floor,x:q.x+fx*.1,z:q.z+fz*.1,yaw:camera.yaw});
  const e=w.echoes.get('1');
  assert.equal(hitOsmanEcho(g,h,e.id,{legal:()=>true}),true);
  assert.equal(hitOsmanEcho(g,h,e.id,{legal:()=>true}),true);assert.equal(p.lives,2);assert.equal(e.downed,true);
  // Press the real skill input (not the internal helper) on the photo actor.
  const before={x:h.x,z:h.z,floor:h.floor};tick(g,{0:input({skill:true,yaw:camera.yaw-Math.PI})},.025);
  assert.equal(h.worldId,0);assert.equal(osmanState(g).world,w);assert.equal(h.floor,before.floor);assert.ok(Math.hypot(h.x-before.x,h.z-before.z)<.001);
  // Host's ordinary protect input; exercise bot decision on hospital too.
  Object.assign(p,{worldId:w.id,x:e.pose.x,z:e.pose.z,floor:e.pose.floor,bot:opts.map==='hospital'});
  tick(g,{1:input({photoProtect:true})},3.025);
  assert.equal(e.downed,false,opts.map+' own echo revive');assert.equal(p.lives,2);
 }
});
