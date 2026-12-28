import test from "node:test";
import assert from "node:assert/strict";
import { Lobby,sanitizeRemoteInput } from "../src/online.js";
import { createRoom,syncMembers,canStart,addGhostBot,requestSeat,replySeatRequest,seatToken,seatIndex,chooseAbilities,chooseGhostPerk,chooseHumanPerk,roomFor,roundHunters,resolveHumanPerks } from "../src/room.js";
import { loadLobbySession,saveLobbySession,lobbyToken } from "../src/lobby-session.js";
import { newGame,stateFor,step } from "../src/game.js";
import { F1,F2 } from "../src/hospital-plan.js";

const controls={yaw:.193,pitch:-.5,forward:1,right:.5,crouch:false,light:true,lightLife:0,
  use:true,ward:false,skill:false,drop:false,channel:false,attack:false,perk:false};
test("remote controls preserve real movement, numbered items, camera taps and named hospital travel",()=>{
 assert.deepEqual(sanitizeRemoteInput(controls),controls);
 assert.deepEqual(sanitizeRemoteInput({...controls,run:true}),controls,"legacy run input cannot override the host's walking speed");
 for(const use of [true,false,17,"lift:10","lift:11","lift:12","lift:13","warp:B1-001","warp:F1-134","warp:F2-010","warp:RF-002"]){
  assert.equal(sanitizeRemoteInput({...controls,use}).use,use);
 }
 for(const channel of [-1,1,2,3,4])assert.equal(sanitizeRemoteInput({...controls,channel}).channel,channel);
 assert.equal(sanitizeRemoteInput({...controls,drop:9,ward:10}).drop,9);
 assert.equal(sanitizeRemoteInput({...controls,drop:9,ward:10}).ward,10);
});
test("forged or invalid controls cannot send coordinates, identity, life, inventory or bad numeric input into host",()=>{
 const unsafe={...controls,run:true,x:1e300,z:-9999,job:"guard",bot:true,name:"other",lives:99,slot:7,
  yaw:1e280,pitch:-99,forward:1e300,right:-1e300,
  use:"warp:4,4,99",ward:{id:1},drop:-2,skill:"true",channel:100,lightLife:Infinity};
 const safe=sanitizeRemoteInput(unsafe);
 assert.deepEqual(Object.keys(safe).sort(),Object.keys(controls).filter(k=>k!=="lightLife").sort());
 assert.equal(safe.forward,2);assert.equal(safe.right,-2);assert.equal(safe.pitch,-1.24);
 assert.ok(Number.isFinite(safe.yaw));
 assert.equal(safe.use,false);assert.equal(safe.ward,false);assert.equal(safe.drop,false);assert.equal(safe.channel,false);assert.equal(safe.skill,false);
 for(const raw of [null,[],{},true,1,{...controls,yaw:"0"},{...controls,forward:Infinity},{...controls,right:NaN}])assert.equal(sanitizeRemoteInput(raw),null);
 const game=newGame([0,7],{map:"hospital",ghostSlot:null});
 const {x,z}=game.players[7];game.ghost.active=false;
 step(game,{7:safe},.025);
 assert.ok(Math.hypot(game.players[7].x-x,game.players[7].z-z)<.2);
 assert.equal(game.players[7].lives,2);
 assert.equal(game.players[7].job,"runner");
});
test("actual Lobby allocator keeps nine distinct guest identities and denies malformed, duplicate and extra reservations",()=>{
 const ids=Array.from({length:10},(_,i)=>`12345678-1234-1234-1234-123456789ab${i}`);
 const host={host:true,limit:10,peers:new Map()};
 assert.equal(Lobby.prototype.reserve.call(host,ids[0],0),null);
 assert.equal(Lobby.prototype.reserve.call(host,ids[0],-1),null);
 assert.equal(Lobby.prototype.reserve.call(host,ids[0],NaN),null);
 assert.equal(Lobby.prototype.reserve.call(host,"bad",1),null);
 assert.equal(Lobby.prototype.reserve.call(host,ids[0],9).slot,9);
 assert.equal(Lobby.prototype.reserve.call(host,ids[1],9),null);
 for(let i=1;i<9;i++)assert.equal(Lobby.prototype.reserve.call(host,ids[i]).slot,i);
 assert.equal(Lobby.prototype.reserve.call(host,ids[9]),null);
 assert.equal(new Set([...host.peers.values()].map(x=>x.slot)).size,9);
 const dorm={host:true,limit:10,peers:new Map()};
 assert.equal(Lobby.prototype.reserve.call(dorm,ids[0],9).slot,9);
});
test("hospital upper slots survive the local resume record and recover their identities",()=>{
 const data=new Map(),store={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const room=createRoom("normal","host","hospital");
 syncMembers(room,[1,2,3,4,5,6,7,8,9]);
 const ids=Array.from({length:9},(_,i)=>({id:`12345678-1234-1234-1234-123456789ab${i}`,slot:i+1}));
 saveLobbySession(store,{code:"MED123",host:true,token:lobbyToken(),room,peers:ids,slot:0},1000);
 const saved=loadLobbySession(store,2000);
 assert.equal(saved.room.map,"hospital");assert.deepEqual(saved.peers,ids);
 saveLobbySession(store,{code:"MED123",host:false,token:lobbyToken(),room,peers:[],slot:9},1000);
 assert.equal(loadLobbySession(store,2000).slot,9);
});
test("hospital role choices and secret perks are owned by connection, both hunters independently",()=>{
 const room=createRoom("normal","Host","hospital");
 syncMembers(room,[1,2,3,4,5,6,7]);assert.equal(room.slots.length,8);
 assert.ok(addGhostBot(room,0,8));assert.ok(addGhostBot(room,0,9));
 const move=(slot,index)=>requestSeat(room,slot,index,seatToken(room,index),seatIndex(room,slot),1000);
 assert.ok(move(6,8).ok);assert.ok(move(7,9).ok);
 chooseAbilities(room,0,"runner","blackout",9);assert.equal(room.second.ghostType,"doll");
 chooseAbilities(room,7,null,"blackout");assert.equal(room.second.ghostType,"blackout");
 assert.ok(chooseGhostPerk(room,7,"golden"));
 assert.ok(chooseGhostPerk(room,6,"listen"));
 assert.equal(chooseGhostPerk(room,0,"listen"),false);
 assert.ok(chooseHumanPerk(room,5,"economy"));
 assert.equal(roomFor(room,0).second.ghostPerk,undefined);
 assert.equal(roomFor(room,0).ghostPerk,undefined);
 assert.equal(roomFor(room,6).ghostPerk,"listen");
 assert.equal(roomFor(room,6).second.ghostPerk,undefined);
 assert.equal(roomFor(room,7).second.ghostPerk,"golden");
 assert.equal(roomFor(room,7).ghostPerk,undefined);
 assert.equal(roomFor(room,7).humanPerks,undefined);
 assert.equal(roomFor(room,0).humanPerks[5],"economy");
 const swap=move(6,9);assert.equal(swap.status,"requested");
 assert.equal(replySeatRequest(room,0,swap.request.id,"accept",1001).ok,false);
 assert.ok(replySeatRequest(room,7,swap.request.id,"accept",1002).ok);
 assert.equal(room.ghostSlot,7);assert.equal(room.second.ghostSlot,6);assert.ok(canStart(room));
 // A guest whose connection has left should not be attributed their old
 // character configuration after ID reuse by a different identity.
 syncMembers(room,[1,2,3,4,6,7]);assert.equal(room.humanPerks[5],undefined);
 syncMembers(room,[1,2,3,4,5,6,7]);assert.equal(resolveHumanPerks(room)[5],"composure");
});
test("each hunter gets only its own view and no opponent's perk/listen coordinates even across floors",()=>{
 const room=createRoom("normal","Host","hospital");
 syncMembers(room,[1,2,3,4,5,6,7]);addGhostBot(room,0,8);addGhostBot(room,0,9);
 for(const [slot,index] of [[6,8],[7,9]])requestSeat(room,slot,index,seatToken(room,index),seatIndex(room,slot));
 chooseGhostPerk(room,6,"listen");chooseGhostPerk(room,7,"golden");
 const game=newGame(room.slots,{...room,...roundHunters(room,()=>0),humanPerks:resolveHumanPerks(room),investigation:true});
 game.ghost.active=game.partner.active=true;
 Object.assign(game.ghost,{x:0,z:0,floor:F1,listenMarks:[{x:10,z:12,floor:F1}],trail:{x:3,z:4}});
 Object.assign(game.partner,{x:0,z:0,floor:F2,listenMarks:[{x:13,z:14,floor:F2}],trail:{x:5,z:6}});
 Object.assign(game.players[0],{x:0,z:.5,floor:F1});
 Object.assign(game.players[1],{x:0,z:.5,floor:F2});
 game.players[2].hidden=1234;
 game.hospital.last={x:88,z:99,floor:F1};
 const a=stateFor(game,6),b=stateFor(game,7),h=stateFor(game,0);
 assert.equal(a.ghost.slot,6);assert.equal(b.ghost.slot,7);
 assert.ok(Number.isFinite(a.players[0].x));assert.ok(Number.isFinite(b.players[1].x));
 assert.deepEqual(a.players[1],{obscured:true});assert.deepEqual(b.players[0],{obscured:true});
 assert.deepEqual(a.players[2],{hidden:true});assert.deepEqual(b.players[2],{hidden:true});
 for(const view of [a,b]){
   assert.equal(view.partner.perk,undefined);
   assert.equal(view.partner.listenMarks,undefined);
   assert.equal(view.partner.trail,null);
   assert.equal(view.hospital.last,undefined);
   assert.equal(view.team,null);
 }
 assert.equal(h.partner.perk,undefined);assert.equal(h.ghost.perk,undefined);
 assert.equal(game.ghost.slot,6);assert.equal(game.partner.slot,7);
 // Ensure full, authoritative snapshot packets fit a commonly supported
 // 64 KiB reliable data-channel message (not a bandwidth guarantee).
 for(let slot=0;slot<8;slot++)assert.ok(Buffer.byteLength(JSON.stringify({type:"frame",game:stateFor(game,slot)}))<65536);
});

import { FRAME_CODEC, encodeHospitalFrame, decodeHospitalFrame, MAX_FRAME_BYTES } from "../src/frame-codec.js";
import { deflateSync } from "fflate";
test("optional hospital compression is bounded, exact, and independent between packets",()=>{
 const game=newGame([0,1,2,3,4,5,6,7],{map:"hospital",secondGhost:{},names:{1:"ทดสอบผู้เล่น 🌙"}});
 const frame={type:"frame",game:stateFor(game,1)},raw=JSON.stringify(frame),data=encodeHospitalFrame(raw);
 assert.ok(data instanceof Uint8Array);assert.ok(data.length<Buffer.byteLength(raw)*.45);
 assert.deepEqual(decodeHospitalFrame(data),JSON.parse(raw));assert.deepEqual(decodeHospitalFrame(data.buffer),JSON.parse(raw));
 const malformed=data.slice();malformed[2]=0;assert.equal(decodeHospitalFrame(malformed),null);
 const tooLong=data.slice();new DataView(tooLong.buffer).setUint32(3,MAX_FRAME_BYTES+1);assert.equal(decodeHospitalFrame(tooLong),null);
 const tooShort=data.slice();new DataView(tooShort.buffer).setUint32(3,80);assert.equal(decodeHospitalFrame(tooShort),null);
 assert.equal(decodeHospitalFrame(data.subarray(0,10)),null);
 assert.equal(decodeHospitalFrame(encodeHospitalFrame(JSON.stringify({...frame,type:"result"}))),null);
 assert.equal(decodeHospitalFrame(encodeHospitalFrame(JSON.stringify({type:"frame",game:newGame()}))),null);
 // A bad size header cannot expand an arbitrary compressed payload into
 // an unbounded destination, nor can it make a future frame unusable.
 const bomb=new Uint8Array(7+deflateSync(new Uint8Array(MAX_FRAME_BYTES*2)).length);
 bomb.set([0x30,0x33,1]);new DataView(bomb.buffer).setUint32(3,200);bomb.set(deflateSync(new Uint8Array(MAX_FRAME_BYTES*2)),7);
 assert.equal(decodeHospitalFrame(bomb),null);
 game.seconds-=.05;const next=JSON.stringify({type:"frame",game:stateFor(game,1)});
 assert.deepEqual(decodeHospitalFrame(encodeHospitalFrame(next)),JSON.parse(next));
 assert.equal(encodeHospitalFrame("x".repeat(MAX_FRAME_BYTES+1)),null);
});
test("frame dispatch negotiates per guest, preserves legacy JSON fallback, drops only congested frame updates",()=>{
 const messages=[[],[],[]],peer=(i,frameCodec,bufferedAmount=0)=>({slot:i+1,frameCodec,channel:{bufferedAmount,send:x=>messages[i].push(x)}});
 const p=[peer(0,true),peer(1,false),peer(2,true,99999)],host={host:true,connected:()=>p};
 const msg={type:"frame",game:newGame([0,1,2,3,4,5,6,7],{map:"hospital"})};
 assert.equal(Lobby.prototype.send.call(host,msg),true);
 assert.equal(messages[0][0],JSON.stringify(msg)); // older advertised codec cannot decode both maps
 assert.equal(messages[1][0],JSON.stringify(msg));assert.equal(messages[2].length,0);
 const dorm={type:"frame",game:newGame()};
 assert.equal(Lobby.prototype.send.call(host,dorm,1),true);assert.equal(messages[0][1],JSON.stringify(dorm));
 const result={type:"result",game:{...msg.game,result:"won"}};
 assert.equal(Lobby.prototype.send.call(host,result,3),true);assert.equal(messages[2][0],JSON.stringify(result));
 p[0].channel.send=x=>{if(typeof x!=="string")throw Error("binary not accepted");messages[0].push(x);};
 assert.equal(Lobby.prototype.send.call(host,msg,1),true);assert.equal(messages[0][2],JSON.stringify(msg));
 assert.equal(FRAME_CODEC,"hospital-deflate-1");
});

import { syncLobbySpeaking } from "../src/lobby-ui.js";
test("voice activity ignores placeholder/empty roster during a hospital reconnect and updates only occupied speaking cards",()=>{
 const card=(speakerSlot,hasIcon=true)=>{const icon=hasIcon?{hidden:false}:null;return {icon,dataset:{speakerSlot},querySelector:()=>icon};};
 const vacant=card(""),bot=card(""),human=card("7"),other=card("1"),placeholder=card("",false);
 assert.doesNotThrow(()=>syncLobbySpeaking([],null));
 assert.doesNotThrow(()=>syncLobbySpeaking([],{children:[]}));
 assert.doesNotThrow(()=>syncLobbySpeaking([{slot:7,level:2}],{children:[vacant,placeholder,bot,human,other]}));
 assert.equal(vacant.icon.hidden,true);assert.equal(bot.icon.hidden,true);assert.equal(human.icon.hidden,false);assert.equal(other.icon.hidden,true);
 syncLobbySpeaking([],{children:[human,other]});assert.equal(human.icon.hidden,true);
});

import { HospitalFrameSender, HospitalFrameReceiver, FRAME_BASELINE_CODEC, KEYFRAME_INTERVAL_MS, isBaselineFrame } from "../src/frame-codec.js";
const snapshotRaw=(game,slot=1)=>JSON.stringify({type:"frame",game:stateFor(game,slot)});
function moveFrame(game,n=1){
 for(let i=0;i<n;i++)step(game,Object.fromEntries(Object.keys(game.players).map((id,j)=>[id,{yaw:.13*j+i*.17,pitch:.3*Math.sin(i),forward:.2,right:.3,run:false,light:i%2===0}])),.025);
}
const sentFrame=(sender,raw,now)=>{const out=sender.prepare(raw,now);assert.ok(out);assert.ok(sender.commit(out,now));return out;};
test("baseline compression waits for exact ACK; dropped keyframe and lost ACK do not freeze standalone snapshots",()=>{
 const game=newGame([0,1,2,3,4,5,6,7],{map:"hospital",secondGhost:{}}),tx=new HospitalFrameSender(1),rx=new HospitalFrameReceiver(1);
 const lost=sentFrame(tx,snapshotRaw(game),0);assert.equal(lost.packet[3],0);assert.equal(tx.base,null);
 moveFrame(game,1);const raw=snapshotRaw(game),full=sentFrame(tx,raw,100);
 assert.equal(full.packet[3],2);assert.deepEqual(rx.receive(full.packet).message,JSON.parse(raw));assert.equal(rx.base,null);
 // An ACK for another round or arbitrary number cannot select a dictionary.
 assert.equal(tx.ack(lost.seq,2),false);assert.equal(tx.ack(999,1),false);
 moveFrame(game,1);const nextRaw=snapshotRaw(game),fresh=sentFrame(tx,nextRaw,KEYFRAME_INTERVAL_MS);
 assert.equal(fresh.packet[3],0);const key=rx.receive(fresh.packet);assert.equal(key.ack,fresh.seq);
 assert.equal(tx.ack(lost.seq,1),false);assert.ok(tx.ack(key.ack,1));
 moveFrame(game,1);const deltaRaw=snapshotRaw(game),delta=sentFrame(tx,deltaRaw,KEYFRAME_INTERVAL_MS+100);
 assert.equal(delta.packet[3],1);assert.deepEqual(rx.receive(delta.packet).message,JSON.parse(deltaRaw));
 assert.ok(delta.packet.length<fresh.packet.length*.7);
});
test("dictionary packets are independent of each other; a dropped, corrupted or delayed delta cannot corrupt future state",()=>{
 const game=newGame([0,1,2,3,4,5,6,7],{map:"hospital",secondGhost:{}}),tx=new HospitalFrameSender(3),rx=new HospitalFrameReceiver(3);
 const key=sentFrame(tx,snapshotRaw(game),0);assert.ok(tx.ack(rx.receive(key.packet).ack,3));
 const skipped=sentFrame(tx,snapshotRaw(game),100);moveFrame(game,2);
 const corrupted=sentFrame(tx,snapshotRaw(game),200).packet.slice();corrupted[16]^=0xff;
 assert.equal(rx.receive(corrupted).resync,true);
 moveFrame(game,5);const raw=snapshotRaw(game),current=sentFrame(tx,raw,300);
 assert.deepEqual(rx.receive(current.packet).message,JSON.parse(raw));assert.equal(rx.receive(skipped.packet).stale,true);
 const missing=new HospitalFrameReceiver(3);
 assert.equal(missing.receive(current.packet).resync,true);
 assert.ok(tx.resync(400,3));assert.equal(tx.resync(401,3),false);
 assert.equal(tx.resync(1000,2),false);
 moveFrame(game,1);const recovery=sentFrame(tx,snapshotRaw(game),500);
 assert.equal(recovery.packet[3],0);assert.ok(tx.ack(missing.receive(recovery.packet).ack,3));
 assert.ok(isBaselineFrame(recovery.packet));
});
test("baseline dictionaries are isolated per actor and discarded across round epochs",()=>{
 const game=newGame([0,1,2,3,4,5,6,7],{map:"hospital",ghostSlot:6,secondGhost:{slot:7},humanPerks:{1:"composure"}});
 const a=new HospitalFrameSender(10),b=new HospitalFrameSender(10),ar=new HospitalFrameReceiver(10),br=new HospitalFrameReceiver(10);
 const ak=sentFrame(a,snapshotRaw(game,1),0),bk=sentFrame(b,snapshotRaw(game,6),0);
 assert.ok(a.ack(ar.receive(ak.packet).ack,10));assert.ok(b.ack(br.receive(bk.packet).ack,10));
 moveFrame(game,1);const deltaRaw=snapshotRaw(game,1),ad=sentFrame(a,deltaRaw,100),bd=sentFrame(b,snapshotRaw(game,6),100);
 assert.equal(ar.receive(bd.packet).resync,true);
 assert.deepEqual(ar.receive(ad.packet).message,JSON.parse(deltaRaw));
 const newRound=new HospitalFrameReceiver(11);assert.equal(newRound.receive(ak.packet).stale,true);
 const newSender=new HospitalFrameSender(11),newKey=sentFrame(newSender,snapshotRaw(game,1),0);
 assert.equal(newSender.ack(ak.seq,10),false);assert.ok(newSender.ack(newRound.receive(newKey.packet).ack,11));
 const malformed=newKey.packet.slice();new DataView(malformed.buffer).setUint32(12,MAX_FRAME_BYTES+1);
 assert.equal(new HospitalFrameReceiver(11).receive(malformed).resync,true);
});
test("economical rate is owner-only, saved in room resume snapshot, adaptive in either map without affecting inputs",()=>{
 const context={host:true,closed:false,inGame:false,events:{map:"hospital"},economy:false,peers:new Map(),save(){this.saved=true},connected:()=>[{baselineCodec:true,channel:{bufferedAmount:0}}]};
 assert.equal(Lobby.prototype.frameInterval.call(context),50);
 assert.equal(Lobby.prototype.setEconomy.call(context,true),true);assert.equal(context.saved,true);
 assert.equal(Lobby.prototype.frameInterval.call(context),100);
 context.connected=()=>[{baselineCodec:true,channel:{bufferedAmount:20000}}];assert.equal(Lobby.prototype.frameInterval.call(context),150);
 context.connected=()=>[{baselineCodec:false,channel:{bufferedAmount:0}}];assert.equal(Lobby.prototype.frameInterval.call(context),150);
 context.connected=()=>[{baselineCodec:true,channel:{bufferedAmount:0}}];
 Lobby.prototype.noteFrameBytes.call(context,100,20000);
 Lobby.prototype.noteFrameBytes.call(context,200,20000);
 assert.equal(Lobby.prototype.frameInterval.call(context),134);
 for(let i=3;i<12;i++)Lobby.prototype.noteFrameBytes.call(context,i*100,20000);
 assert.equal(Lobby.prototype.frameInterval.call(context),250);
 for(let i=12;i<40;i++)Lobby.prototype.noteFrameBytes.call(context,i*100,5000);
 assert.equal(Lobby.prototype.frameInterval.call(context),100);
 assert.equal(Lobby.prototype.snapshot.call(context).economy,true);
 assert.equal(Lobby.prototype.setEconomy.call({...context,host:false},false),false);
 assert.equal(Lobby.prototype.setEconomy.call({...context,events:{map:"dorm"}},true),true);
 assert.equal(Lobby.prototype.frameInterval.call({...context,events:{map:"dorm"}}),100);
 assert.equal(FRAME_BASELINE_CODEC,"maps-baseline-5");
});
test("baseline sender advances only after send succeeds and critical result remains reliable JSON",()=>{
 const game=newGame([0,1,2,3,4,5,6,7],{map:"hospital"}),sent=[],peer={slot:1,baselineCodec:true,frameCodec:true,frameEpoch:5,channel:{bufferedAmount:99999,send:x=>sent.push(x)}},host={host:true,connected:()=>[peer]};
 const msg={type:"frame",game};
 assert.equal(Lobby.prototype.send.call(host,msg,1,0),false);assert.equal(peer.frameSender,undefined);
 peer.channel.bufferedAmount=0;assert.ok(Lobby.prototype.send.call(host,msg,1,100));
 assert.equal(peer.frameSender.seq,1);assert.ok(isBaselineFrame(sent[0]));
 peer.channel.send=x=>{if(typeof x!=="string")throw Error("send failed");sent.push(x);};
 assert.ok(Lobby.prototype.send.call(host,msg,1,200));assert.equal(peer.frameSender.seq,1);assert.equal(typeof sent.at(-1),"string");
 peer.channel.bufferedAmount=99999;assert.ok(Lobby.prototype.send.call(host,{type:"result",game:{...game,result:"won"}},1,300));
 assert.equal(JSON.parse(sent.at(-1)).type,"result");
});
