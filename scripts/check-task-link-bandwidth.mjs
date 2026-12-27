// Short paired sender/receiver stress fixture. Real host step and Economy
// pacing; not full-round, physical WebRTC, microphone or WAN measurement.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {newGame,stateFor,step} from '../src/game.js';
import {linkStations} from '../src/task-link-stations.js';
import {handleTaskLinkInput,taskLinkView} from '../src/task-link.js';
import * as current from '../src/frame-codec.js';
import {Lobby} from '../src/online.js';
import {completePrereqFixture} from '../test/hospital-case-fixture.js';
import {hospitalDependencyTasks,chapters} from '../src/hospital.js';
import {target} from '../src/dorm-quests.js';

const compareRef=process.argv.find(v=>v.startsWith('--compare-ref='))?.slice(14);
let previous=null;
if(compareRef){
 // Only import a fixed repository file from an explicitly named Git revision;
 // no checkout/network needed. Resolve its package import relative to this
 // installed project so the historical and latest codec use the same fflate.
 if(!/^[0-9a-f]{7,40}$/i.test(compareRef))throw Error('compare-ref must be a Git commit hash');
 const source=execFileSync('git',['show',`${compareRef}:src/frame-codec.js`],{encoding:'utf8'}).replace('from "fflate"',`from ${JSON.stringify(import.meta.resolve('fflate'))}`);
 previous=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}
const roster=[0,1,2,3,4,5,6,7,8,9],duration=4000;
function world(map,withLinks){
 let seed=4137;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const g=newGame(roster,{map,dormV2:map==='dorm',careers:Object.fromEntries(roster.slice(0,8).map(i=>[i,withLinks?'engineer':'runner'])),ghostSlot:8,secondGhost:{slot:9,type:'doll'},spawnRandom:()=>.5});
 if(g.dorm){g.dorm.done.push('roll','photo');g.dorm.power=63;}
 else {const n=hospitalDependencyTasks(g.hospital).find(q=>q.task===chapters[4][0]);completePrereqFixture(g.hospital,n.requires);g.installed=2;}
 // Prerequisites and initial positions are fixture setup ONLY. The four
 // links must be accepted by the ordinary authoritative skill controller;
 // no injected checkpoint transfers or fabricated projections.
 const st=linkStations(g).filter(s=>s.unlocked&&s.sourceSupported),targets=st.filter(s=>s.supported).slice(-4),src=st.filter(s=>!targets.includes(s));
 for(let i=0;i<4;i++){
  const a=src[i],b=targets[i],p=g.players[i],point=g.dorm?target(g,a.id).stand??a:a;
  Object.assign(p,{x:point.x,z:point.z,floor:point.floor});
  if(withLinks)assert(handleTaskLinkInput(g,p,{action:'create',sourceId:a.id,targetId:b.id,seq:1}).ok);
 }
 return g;
}
function model(codec){
 const lobby=Object.create(Lobby.prototype);
 Object.assign(lobby,{host:true,economy:true,frameBatchAt:null,frameBatchBytes:0,frameBytesEMA:0,connected:()=>[{baselineCodec:true,channel:{bufferedAmount:0}}]});
 return {codec,lobby,send:roster.slice(1).map(i=>new codec.HospitalFrameSender(1,(i-1)*60)),rx:roster.slice(1).map(()=>new codec.HospitalFrameReceiver(1)),due:0,bytes:0,peak:0,frames:0,keyframes:0,wire:0};
}
function report(m){return {payloadKbps:+(m.bytes*8/duration).toFixed(2),modeledWireKbps:+(m.wire*8/duration).toFixed(2),frames:m.frames,peakBatchBytes:m.peak,keyframes:m.keyframes};}
console.log(JSON.stringify({cpu:os.cpus()[0]?.model,availableParallelism:os.availableParallelism(),node:process.version,durationMs:duration,hostHz:40,recipients:9,seed:4137,compareRef:compareRef??null,wireEstimate:'payload + 32 B/message + 60 B/1200 B packet; excludes loss, signaling, voice'}));
for(const map of ['dorm','hospital'])for(const withLinks of [false,true]){
 const g=world(map,withLinks),models=[...(previous?[model(previous)]:[]),model(current)];
 for(let ms=0;ms<duration;ms+=25){
  const inputs=Object.fromEntries(roster.map(i=>[i,{yaw:i+Math.floor(ms/500)*.4,pitch:0,forward:i<8?(i%2?.45:0):0,right:i<8&&i%2===0?.3:0,run:false,light:false,use:false}]));
  step(g,inputs,.025);
  const active=models.filter(m=>ms>=m.due);if(!active.length)continue;
  const raws=roster.slice(1).map(i=>JSON.stringify({type:'frame',game:stateFor(g,i)}));
  for(const m of active){
   let batch=0;
   for(let n=0;n<raws.length;n++){
    const s=m.send[n],out=s.prepare(raws[n],ms);assert(out);s.commit(out,ms);
    const result=m.rx[n].receive(out.packet);assert(result.message);assert.deepEqual(result.message,JSON.parse(raws[n]));
    if(result.ack){assert(s.ack(result.ack,1));m.keyframes++;}
    const bytes=out.packet.byteLength;batch+=bytes;m.wire+=bytes+32+Math.ceil(bytes/1200)*60;m.lobby.noteFrameBytes(ms,bytes);
   }
   m.bytes+=batch;m.peak=Math.max(m.peak,batch);m.frames++;m.due=ms+m.lobby.frameInterval();
  }
 }
 const view=taskLinkView(g,1),activeLinks=view?.links?.length??0;
 assert.equal(activeLinks,withLinks?4:0);
 console.log(JSON.stringify({map,mode:withLinks?'four-links':'baseline',activeLinks,stations:view?.stations?.length??0,...(previous?{before:report(models[0])}:{}),after:report(models.at(-1))}));
}
