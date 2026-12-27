import test from "node:test";
import assert from "node:assert/strict";
import {FrameQueue} from "../src/frame-queue.js";
import {PublicReceiver,PublicSender} from "../src/public-frame.js";
import {initialQuests,stripQuests,restoreQuests} from "../src/quest-frame.js";
import {newGame,snapshotBatch,stateFor} from "../src/game.js";
import {Lobby} from "../src/online.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
import {bakeDormGrid} from "../src/dorm-path.js";
import {bakeHospitalGrid} from "../src/hospital-bot.js";
import {levels} from "../src/hospital-plan.js";
import {readGrid} from "../src/nav-grid.js";
import {deflateSync} from "fflate";

const copy=x=>JSON.parse(JSON.stringify(x));
const gameFor=map=>newGame([...Array(10).keys()],{map,dormV2:map==="dorm",questEnabled:true,ghostSlot:8,secondGhost:{slot:9,type:"blackout"}});
test("static build grids preserve every floor and reject a stale size",()=>{
  for(const grid of [bakeDormGrid(),...levels.map(bakeHospitalGrid)]){
    const value=Buffer.from(deflateSync(grid)).toString("base64");
    assert.deepEqual(readGrid(value,grid.length),grid);
    assert.throws(()=>readGrid(value,grid.length-1));
  }
});
test("one projection batch preserves private views and never gives a hunter survivor quest rows",()=>{
  for(const map of ["dorm","hospital"]){
    const game=gameFor(map);
    game.players[1].hidden=301;
    const view=snapshotBatch(game);
    for(const slot of [9,1,2,8,0,7]){
      const g=view(slot);
      assert.deepEqual(copy(g),copy(stateFor(game,slot)));
      if(slot>=8){
        assert.equal(g.questOverview,undefined);
        assert.deepEqual(g.players[1],{hidden:true});
      }
    }
  }
});
test("quest rows always reference this seat's reliable begin, including after a dropped delta",()=>{
  const frame={type:"frame",game:stateFor(gameFor("hospital"),1)};
  const original=copy(frame),base=initialQuests(frame);
  assert(base.length>20);
  frame.game.questOverview[2].progress=.25;
  const delta=copy(stripQuests(frame,base));
  assert.equal(delta.questChanges.length,1);
  assert.equal(restoreQuests(delta,null),null);
  const restored=restoreQuests(delta,base);
  assert.deepEqual(restored,copy(frame));
  restored.game.questOverview[1].owner=42;
  assert.deepEqual(restoreQuests(copy(stripQuests(original,base)),base),original);
  const short=copy(original);short.game.questOverview.pop();
  assert.equal(stripQuests(short,base),short);
  assert.equal(restoreQuests({...original,questChanges:[[-1,{}]]},base),null);
});
test("binary relay sends only whitelisted public controls, waits for exact round and ACK, and recovers without the relay",()=>{
  const game=gameFor("hospital");
  game.hospital.lights=Object.fromEntries(Array.from({length:25},(_,i)=>["F1-"+i,true]));
  game.players[1].hidden=301;
  game.hospital.last={secret:"never-send"};
  const frames=[],socket={readyState:1,send:packet=>frames.push(packet.buffer)};
  const sender=new PublicSender(),rx=new PublicReceiver();
  sender.update(game,3,0,socket);
  sender.update(game,3,2000,socket);
  assert.equal(frames.length,1);
  const packet=frames[0];
  const body=JSON.parse(new TextDecoder().decode(new Uint8Array(packet,9)));
  assert.deepEqual(body,{closed:game.hospital.closed,lights:game.hospital.lights});
  assert.equal(rx.receive(packet,2),undefined);
  const message={type:"frame",game:stateFor(game,8)},peer={frameEpoch:3};
  assert.equal(sender.strip(message,peer),message);
  peer.publicAck=rx.receive(packet,3);
  assert.equal(peer.publicAck,1);
  const delta=sender.strip(message,peer);
  assert.equal(delta.game.hospital.closed,undefined);
  assert.equal(new PublicReceiver().restore(copy(delta)),null);
  assert.deepEqual(rx.restore(copy(delta)),copy(message));
  assert.equal(sender.strip(message,{...peer,frameEpoch:4}),message);
  game.hospital.lights["F1-1"]=false;
  assert.equal(sender.strip(message,peer),message);
  sender.update(game,3,500,socket);
  assert.equal(sender.current,null);
  sender.update(game,3,3000,socket);
  assert.equal(sender.strip(message,peer),message);
  game.hospital.lights.spy={x:12};
  sender.update(game,3,5000,socket);
  assert.equal(frames.length,2);
  assert.equal(sender.current,null);
});
test("worker job commits only after RTC acceptance, cancels late results and has bounded failure fallback",()=>{
  const jobs=[],sent=[],worker={postMessage:m=>jobs.push(structuredClone(m)),terminate(){}};
  const frames=new FrameQueue(worker);
  const peer={slot:1,baselineCodec:true,frameEpoch:3,channel:{bufferedAmount:0,send:x=>sent.push(x)}};
  const host={host:true,frames,connected:()=>[peer]};
  const send=(msg,now)=>Lobby.prototype.send.call(host,msg,1,now);
  const msg={type:"frame",game:stateFor(gameFor("dorm"),1)};
  const finish=()=>{
    const {id,sender,raw,now}=jobs.shift();
    const out=Object.assign(new HospitalFrameSender(),sender).prepare(raw,now);
    worker.onmessage({data:{id,out}});
  };
  assert(send(msg,0));assert(!send(msg,50));assert.equal(jobs.length,1);
  assert.equal(peer.frameSender.seq,0);
  peer.channel.bufferedAmount=50000;finish();
  assert.equal(sent.length,0);assert.equal(peer.frameSender.seq,0);
  peer.channel.bufferedAmount=0;send(msg,100);finish();
  assert.equal(peer.frameSender.seq,1);
  assert.deepEqual(new HospitalFrameReceiver(3).receive(sent[0]).message,copy(msg));
  send(msg,200);send({type:"result",game:{result:"won"}},201);finish();
  assert.equal(sent.length,2);assert.equal(JSON.parse(sent[1]).type,"result");
  send({type:"begin",round:4,game:msg.game},300);
  send(msg,400);worker.onerror();
  assert.equal(frames.worker,null);assert.equal(sent[3],JSON.stringify(msg));
  send(msg,500);assert.equal(peer.frameSender.epoch,4);assert.equal(peer.frameSender.seq,1);
});
