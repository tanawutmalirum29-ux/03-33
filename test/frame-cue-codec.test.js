import test from "node:test";
import assert from "node:assert/strict";
import {deflateSync,strToU8} from "fflate";
import {HospitalFrameSender,HospitalFrameReceiver,encodeHospitalFrame,decodeHospitalFrame,FRAME_BASELINE_CODEC} from "../src/frame-codec.js";
const create=()=>({type:"frame",game:{seconds:700,dorm:{done:["tools"],order:[1,2,3]},players:{
 0:{name:"ผู้เล่นหนึ่ง",x:-2,z:1,heartbeat:63/64,heartbeatPhase:17/64,heartbeatProximity:21/64},
 3:{name:"ผู้เล่นสาม",x:2,z:-1,heartbeat:.25,heartbeatPhase:0},
 9:{obscured:true}},ghost:{slot:8},partner:{slot:9},
 bloodMarks:[{id:9,x:-12.34,z:5.67,floor:2,alpha:.01,size:.09},{id:11,x:-12,z:5.74,floor:2,alpha:.99,size:.18},{id:3,x:4.01,z:-7.44,floor:2,alpha:.5,size:.09}]}});
test("negotiated v3 lossless compact cues, per-recipient acknowledged baseline, isolated corruption recovery",()=>{
 assert.equal(FRAME_BASELINE_CODEC,"maps-baseline-5");
 const a=new HospitalFrameSender(12),b=new HospitalFrameReceiver(12),m=create();
 const key=a.prepare(JSON.stringify(m),0);assert(key);a.commit(key,0);
 const decoded=b.receive(key.packet);assert.deepEqual(decoded.message,m);assert(decoded.ack);assert(a.ack(decoded.ack,12));
 m.game.bloodMarks.shift();m.game.bloodMarks[0].alpha=.72;m.game.players[0].heartbeatPhase=22/64;
 const delta=a.prepare(JSON.stringify(m),125);a.commit(delta,125);
 assert.deepEqual(b.receive(delta.packet).message,m);
 const lost=a.prepare(JSON.stringify(m),250);a.commit(lost,250); // peer never receives
 m.game.bloodMarks=[];delete m.game.players[0].heartbeat;delete m.game.players[0].heartbeatPhase;delete m.game.players[0].heartbeatProximity;
 const next=a.prepare(JSON.stringify(m),375);a.commit(next,375);assert.deepEqual(b.receive(next.packet).message,m);
 const corrupt=a.prepare(JSON.stringify(m),500);a.commit(corrupt,500);corrupt.packet[16]^=1;assert(b.receive(corrupt.packet).resync);
 const recovered=a.prepare(JSON.stringify(m),625);a.commit(recovered,625);assert.deepEqual(b.receive(recovered.packet).message,m);
});
test("legacy independent codec keeps logical mark fields; new baseline ID does not change v1",()=>{
 const m=create();m.game.stuff=Array(300).fill("legacy-compatible");
 const encoded=encodeHospitalFrame(JSON.stringify(m));assert(encoded);
 assert.deepEqual(decodeHospitalFrame(encoded),m);
});
test("nonquantized future marks retain exact JSON; malformed heart phase safely falls back",()=>{
 const m=create();m.game.bloodMarks[0].alpha=1/255;
 const a=new HospitalFrameSender(1),b=new HospitalFrameReceiver(1);
 const key=a.prepare(JSON.stringify(m),0);a.commit(key,0);assert.deepEqual(b.receive(key.packet).message,m);
 m.game.players[0].heartbeatPhase=.123456;assert.equal(a.prepare(JSON.stringify(m),100),null);
});

test("rooftop floor4 marks round-trip; malformed floor5 tuple is rejected even with valid checksum",()=>{
 const m=create();for(const mark of m.game.bloodMarks)mark.floor=4;
 const sender=new HospitalFrameSender(5),receiver=new HospitalFrameReceiver(5),key=sender.prepare(JSON.stringify(m),0);
 sender.commit(key,0);assert.deepEqual(receiver.receive(key.packet).message,m);
 const malformed=create();malformed.game.bloodMarks=[5,1,100,100,50,9];
 delete malformed.game.players[0].heartbeat;delete malformed.game.players[0].heartbeatPhase;delete malformed.game.players[0].heartbeatProximity;
 delete malformed.game.players[3].heartbeat;delete malformed.game.players[3].heartbeatPhase;
 const plain=strToU8(JSON.stringify(malformed)),compressed=deflateSync(plain),packet=new Uint8Array(24+compressed.length);
 let hash=2166136261;for(const byte of plain)hash=Math.imul(hash^byte,16777619);
 packet.set([0x30,0x33,2,0]);const h=new DataView(packet.buffer);
 h.setUint32(4,2);h.setUint32(8,0);h.setUint32(12,plain.length);h.setUint32(16,hash>>>0);h.setUint32(20,5);packet.set(compressed,24);
 assert(receiver.receive(packet).resync);assert.equal(receiver.lastSeq,1);
});

test("full eight-survivor trail budget (128 marks) keeps every exact visible tuple",()=>{
 const m=create();m.game.bloodMarks=Array.from({length:128},(_,i)=>({id:i+100,x:Math.round((-16+i*.15)*100)/100,z:Math.round((i%16)*.67*100)/100,floor:3,alpha:((i%99)+1)/100,size:.09}));
 const sender=new HospitalFrameSender(7),receiver=new HospitalFrameReceiver(7);
 const key=sender.prepare(JSON.stringify(m),0);assert(key);sender.commit(key,0);
 const result=receiver.receive(key.packet);assert.deepEqual(result.message,m);assert(result.ack);
});

test('engineer catalogue is losslessly packed in negotiated baseline for both maps, while hunters remain unchanged',async()=>{
 const {newGame,stateFor}=await import('../src/game.js');
 const {linkStations}=await import('../src/task-link-stations.js');
 const {handleTaskLinkInput}=await import('../src/task-link.js');
 const {completePrereqFixture}=await import('./hospital-case-fixture.js');
 const {hospitalDependencyTasks,chapters}=await import('../src/hospital.js');
 const {target}=await import('../src/dorm-quests.js');
 for(const map of ['dorm','hospital']){
  const g=newGame([0,1,2,3,4,5,6,7,8,9],{map,dormV2:map==='dorm',careers:Object.fromEntries(Array.from({length:8},(_,i)=>[i,'engineer'])),spawnRandom:()=>.5,ghostSlot:8,secondGhost:{slot:9,type:'doll'}});
  if(g.dorm){g.dorm.done.push('roll','photo');g.dorm.power=63;}
  else{const node=hospitalDependencyTasks(g.hospital).find(q=>q.task===chapters[4][0]);completePrereqFixture(g.hospital,node.requires);g.installed=2;}
  const available=linkStations(g).filter(s=>s.unlocked&&s.sourceSupported),targets=available.filter(s=>s.supported).slice(-4),sources=available.filter(s=>!targets.includes(s));
  for(let i=0;i<4;i++){
   const source=sources[i],destination=targets[i],p=g.players[i],position=g.dorm?target(g,source.id).stand??source:source;
   Object.assign(p,{x:position.x,z:position.z,floor:position.floor});
   assert(handleTaskLinkInput(g,p,{action:'create',sourceId:source.id,targetId:destination.id,seq:1}).ok);
  }
  for(const slot of [1,4,8,9]){
   const msg={type:'frame',game:stateFor(g,slot)},raw=JSON.stringify(msg),a=new HospitalFrameSender(1),b=new HospitalFrameReceiver(1);
   if(slot<8){assert(msg.game.taskLinkView.stations.length>=60);assert.equal(msg.game.taskLinkView.links.length,4);}else assert(!msg.game.taskLinkView?.stations);
   const key=a.prepare(raw,0);assert(key);a.commit(key,0);const decoded=b.receive(key.packet);assert.deepEqual(decoded.message,JSON.parse(raw));assert(a.ack(decoded.ack,1));
   g.seconds-=.1;const next=JSON.stringify({type:'frame',game:stateFor(g,slot)}),delta=a.prepare(next,125);assert(delta);a.commit(delta,125);assert.deepEqual(b.receive(delta.packet).message,JSON.parse(next));
   if(slot<8)assert(delta.packet.length<1300,`compact catalogue dictionary delta ${delta.packet.length}`);
  }
 }
});
