// Integration test using the installed Wrangler worker simulator. No cloud
// deployment or external service: real hibernating DO WebSockets locally.
// Run node scripts/check-lobby-signal.mjs from the repository root.
import {workerBuild,workerRuntime} from "./worker-runtime.mjs";
import {renderInvitePNG} from "../worker/invite-preview.js";
import { V2_PLAYERS } from "../src/room.js";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { LOBBY_GRACE_MS, MATCH_PROTOCOL } from "../src/lobby-session.js";
assert.equal(LOBBY_GRACE_MS,300000);
const token=n=>n.toString(16).padStart(64,"0");
async function until(fn,ms=8000){const end=Date.now()+ms;while(Date.now()<end){const result=fn();if(result)return result;await new Promise(r=>setTimeout(r,30));}throw Error("timed out waiting for lobby signal");}
async function run(short,body,options={}){
 const {outputFiles}=await build({entryPoints:["worker/rooms.js"],...workerBuild,
  plugins:short?[{name:"short-test-clock",setup(b){b.onLoad({filter:/lobby-session\.js$/},async args=>{
   const source=await fs.readFile(args.path,"utf8");assert(source.includes("5*60_000"));return {contents:source.replace("5*60_000","1000"),loader:"js"};
  });}}]:[]});
 // Miniflare 5 accepts the converted Wrangler/Miniflare 4 options.
 const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:outputFiles[0].text,...workerRuntime,bindings:{LIVE_ROOMS:"1",PUBLIC_RELAY:"1",SHARED_RELAY:"1"},port:0,...options}));
 const sockets=[];
 const open=async(code,host,n,resume=false,map="dorm",extra={})=>{
   const params=new URLSearchParams({map,...extra,...(host?{host:"1"}:{}),token:token(n),...(resume?{resume:"1"}:{})});
   const res=await mf.dispatchFetch("http://localhost/signal/"+code+"?"+params,{headers:{Upgrade:"websocket"}});
   assert.equal(res.status,101);const ws=res.webSocket;assert(ws);sockets.push(ws);
   const messages=[],closed=[];ws.addEventListener("message",e=>messages.push(typeof e.data==="string"?e.data==="pong"?{type:"pong"}:JSON.parse(e.data):{type:"binary",data:e.data}));ws.addEventListener("close",e=>closed.push({reason:e.reason}));ws.accept();
   return {ws,messages,closed,ready:()=>until(()=>messages.find(m=>m.type==="ready")),
     got:(type,where=()=>true)=>until(()=>messages.find(m=>m.type===type&&where(m)))};
 };
 try{
   if(!short&&!options.bindings){
     const name="น้ำผึ้ง";
     const response=await mf.dispatchFetch("http://localhost/invite/ABC123/image.png?by="+encodeURIComponent(name));
     assert.equal(response.status,200);
     assert.equal(response.headers.get("content-type"),"image/png");
     assert.ok(Buffer.from(await response.arrayBuffer()).equals(renderInvitePNG(name)),"workerd and Node must produce identical PNGs");
   }
   await body(open);
 }finally{for(const ws of sockets)try{ws.close(1000,"leave");}catch{}await mf.dispose();}
}
await run(false,async open=>{
 let h=await open("ABC123",true,1);await h.ready();
 let g=await open("ABC123",false,2);const id=(await g.ready()).id;
 assert.equal((await h.got("join")).from,id);
 h.ws.close(1001,"network");await g.got("waiting-host");assert.equal(g.closed.length,0);
 const rogue=await open("ABC123",true,9);assert.equal((await until(()=>rogue.closed[0])).reason,"taken");
 const g2=await open("ABC123",false,3),ready2=await g2.ready();assert.equal(ready2.hostOnline,false);
 h=await open("ABC123",true,1,true);const hr=await h.ready();
 assert(hr.resumed);assert.deepEqual(new Set(hr.members),new Set([id,ready2.id]));
 await until(()=>h.messages.filter(m=>m.type==="join").length===2);
 h.ws.send(JSON.stringify({type:"offer",to:id,data:{sdp:"test"},attempt:"a1"}));
 assert.equal((await g.got("offer")).attempt,"a1");
 // Only the host originates offers. A guest cannot spoof a host offer
 // or close/kick an entire room, and the host cannot forge guest answers.
 g.ws.send(JSON.stringify({type:"offer",to:"host",data:{sdp:"fake"},attempt:"rogue"}));
 g.ws.send(JSON.stringify({type:"start"}));
 g.ws.send(JSON.stringify({type:"kick",to:ready2.id}));
 g.ws.send(JSON.stringify({type:"ping"}));await g.got("pong");
 h.ws.send(JSON.stringify({type:"answer",to:id,data:{sdp:"fake"},attempt:"rogue"}));
 h.ws.send(JSON.stringify({type:"ping"}));await h.got("pong");
 assert(!h.messages.some(m=>m.type==="offer"&&m.from===id));
 assert(!g.messages.some(m=>m.type==="answer"&&m.attempt==="rogue"));
 assert(!g2.messages.some(m=>m.type==="terminal"));
 g.ws.close(1001,"network");await h.got("away",m=>m.from===id);
 g=await open("ABC123",false,2,true);assert.equal((await g.ready()).id,id);
 await h.got("join",m=>m.from===id&&m.reconnect);
 const other=await open("XYZ789",true,1,true);assert.equal((await until(()=>other.closed[0])).reason,"expired");
 // A new authenticated connection supersedes the old socket without
 // letting a delayed old control close the resumed room.
 const old=h;h=await open("ABC123",true,1,true);assert((await h.ready()).resumed);
 try{old.ws.send(JSON.stringify({type:"leave"}));}catch{}
 h.ws.send(JSON.stringify({type:"ping"}));await h.got("pong");
 assert(!g2.messages.some(m=>m.type==="terminal"));

 h.ws.send(JSON.stringify({type:"kick",to:id}));assert.equal((await g.got("terminal")).reason,"kicked");g.ws.close(1000,"leave");
 const kicked=await open("ABC123",false,2,true);assert.equal((await until(()=>kicked.closed[0])).reason,"expired");
 h.ws.send(JSON.stringify({type:"leave"}));assert.equal((await g2.got("terminal")).reason,"ended");g2.ws.close(1000,"leave");
 const late=await open("ABC123",false,4);assert.equal((await until(()=>late.closed[0])).reason,"missing");
 console.log("PASS real signaling: host/guest resume, join while host away, wrong/cross-room token rejection, superseded control rejected, kick invalidation, explicit leave");
});
await run(false,async open=>{
 for(const [code,map,cap] of [["MED123","hospital",V2_PLAYERS],["OLD123","dorm",V2_PLAYERS]]){
   let host=await open(code,true,1,false,map);await host.ready();
   const first=await open(code,false,2),{id}=await first.ready();
   host.ws.close(1001,"network");await first.got("waiting-host");
   // Resume without the original query string. Only the initial host sets the limit.
   host=await open(code,true,1,true);assert.deepEqual((await host.ready()).members,[id]);
   for(let i=3;i<=cap;i++)await (await open(code,false,i,false,"hospital")).ready();
   first.ws.close(1001,"network");await host.got("away",m=>m.from===id);
   const extra=await open(code,false,cap+1,false,"hospital");
   assert.equal((await until(()=>extra.closed[0])).reason,"full");
   const resumed=await open(code,false,2,true);assert.equal((await resumed.ready()).id,id);
   assert.equal((await (await open(code,true,1,true)).ready()).members.length,cap-1);
   console.log("PASS "+map+" capacity "+cap+" after host and guest reconnection");
 }
});
await run(true,async open=>{
 const h=await open("ABC123",true,1);await h.ready();
 const g=await open("ABC123",false,2),id=(await g.ready()).id;
 g.ws.close(1001,"network");await h.got("away");await h.got("leave",m=>m.from===id);
 let expired=await open("ABC123",false,2,true);assert.equal((await until(()=>expired.closed[0])).reason,"expired");
 const g2=await open("ABC123",false,3);await g2.ready();
 h.ws.close(1001,"network");await g2.got("waiting-host");await g2.got("terminal",m=>m.reason==="ended");g2.ws.close(1000,"leave");
 expired=await open("ABC123",true,1,true);assert.equal((await until(()=>expired.closed[0])).reason,"expired");
 const fresh=await open("ABC123",true,4);assert.equal((await fresh.ready()).resumed,false);
 fresh.ws.send(JSON.stringify({type:"leave"}));fresh.ws.close(1000,"leave");
 console.log("PASS real DO alarms: guest/host expiration with 1-second test grace; production is 300 seconds");
});
await run(false,async open=>{
 const join=(n,resume=false,extra={})=>open("MATCH1",n===1,n,resume,"dorm",{v:MATCH_PROTOCOL,...extra});
 let h=await join(1);assert((await h.ready()).live);
 const old=await open("MATCH1",false,2);assert.equal((await until(()=>old.closed[0])).reason,"version");
 const g=await join(2),id=(await g.ready()).id;
 const late=await join(3);await late.ready();
 h.ws.send(JSON.stringify({type:"start",data:{members:[id]}}));
 assert.equal((await late.got("terminal")).reason,"locked");late.ws.close(1000,"leave");
 const stranger=await join(4);assert.equal((await until(()=>stranger.closed[0])).reason,"locked");
 const bad=await join(2,true);assert.equal((await until(()=>bad.closed[0])).reason,"locked");
 const packet=new Uint8Array(256);packet[0]=1;
 g.ws.send(packet);h.ws.send(packet);h.ws.send(packet);
 g.ws.send("ping");await g.got("pong");
 assert.equal((await g.got("binary")).data.byteLength,256);
 g.ws.close(1001,"network");await h.got("away");
 assert(!h.messages.some(m=>m.type==="binary"));assert.equal(g.messages.filter(m=>m.type==="binary").length,1);
 const again=await join(2,true,{playing:"1"});assert.equal((await again.ready()).id,id);
 h.ws.close(1001,"network");await again.got("waiting-host");
 h=await join(1,true,{playing:"1"});assert((await h.ready()).playing);
 await again.got("host-back");again.ws.send(JSON.stringify({type:"reconnect"}));
 await h.got("join",m=>m.rebuild&&m.from===id);
 h.ws.send(JSON.stringify({type:"kick",to:id}));await again.got("terminal");
 const kicked=await join(2,true,{playing:"1"});assert.equal((await until(()=>kicked.closed[0])).reason,"locked");
 console.log("PASS locked match roster, version gate, hibernation ping, relay rate/authority, RTC recovery, revoked seat");
});
await run(false,async open=>{
 const join=(n,resume=false)=>open("GROUP1",n===1,n,resume,"hospital",{v:MATCH_PROTOCOL,...(resume?{playing:"1"}:{})});
 const h=await join(1);assert((await h.ready()).sharedRelay);
 const a=await join(2),b=await join(3),c=await join(4);
 const roster=await Promise.all([c,a,b].map(async g=>(await g.ready()).id));
 const delta=new Uint8Array(128);delta.set([2,0,5,0x30,0x33,2,1]);
 const late=await join(5);await late.ready();
 h.ws.send(delta);
 h.ws.send(JSON.stringify({type:"start",data:{members:roster}}));
 await late.got("terminal");late.ws.close(1000,"leave");
 const invalid=delta.slice();invalid[2]=7;invalid[6]=0;
 h.ws.send(invalid);a.ws.send(delta);h.ws.send(new Uint8Array(20000).fill(2));
 h.ws.send(delta);h.ws.send(delta);
 for(const g of [b,c])assert.deepEqual(new Uint8Array((await g.got("binary")).data),delta);
 b.ws.close(1001,"network");await h.got("away");
 const back=await join(3,true);assert.equal((await back.ready()).id,roster[2]);
 await new Promise(r=>setTimeout(r,110));
 delta[2]=4;h.ws.send(delta);
 await back.got("binary");
 for(const [g,count] of [[h,0],[a,0],[b,1],[c,1],[back,1]])assert.equal(g.messages.filter(m=>m.type==="binary").length,count);
 console.log("PASS survivor mask, delta type, role, rate, reconnect and locked roster");
});
const requests=[];
await run(false,async open=>{
 const host=await open("AUDIO1",true,11,false,"dorm",{v:MATCH_PROTOCOL});
 assert((await host.ready()).realtime);
 const guest=await open("AUDIO1",false,12,false,"dorm",{v:MATCH_PROTOCOL});
 const {id}=await guest.ready();
 const send=(peer,data)=>peer.ws.send(JSON.stringify({type:"sfu",data}));
 const sdp="v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n";
 const offer={action:"publish",id,mid:"0",sdp,request:1};
 send(host,offer);
 host.ws.send(JSON.stringify({type:"start",data:{members:[id]}}));
 host.ws.send(JSON.stringify({type:"ping"}));await host.got("pong");
 assert.equal(requests.length,0);
 send(guest,offer);
 guest.ws.send(JSON.stringify({type:"ping"}));await guest.got("pong");
 assert.equal(requests.length,0);
 send(host,offer);
 const reply=await host.got("sfu");
 assert.deepEqual(reply.data,{request:1,sdp});
 assert.equal(requests.length,2);
 send(host,{action:"pull",id,request:2,sources:["outside"]});
 assert((await host.got("sfu",m=>m.data.request===2)).data.failed);
 assert.equal(requests.length,2);
 assert(!JSON.stringify(guest.messages).includes("room-test-secret"));
 console.log("PASS SFU API mock behind locked DO roster; no guest/pre-match/cross-room API access");
},{
 bindings:{LIVE_ROOMS:"1",REALTIME_VOICE:"1",SFU_APP_ID:"mock",SFU_APP_SECRET:"room-test-secret"},
 outboundService:async request=>{
   assert.equal(request.headers.get("Authorization"),"Bearer room-test-secret");
   requests.push(request.url);
   if(request.url.endsWith("/sessions/new"))return Response.json({sessionId:"session123"},{status:201});
   assert(request.url.endsWith("/sessions/session123/tracks/new"));
   const {sessionDescription,tracks}=await request.json();
   return Response.json({tracks,sessionDescription:{type:"answer",sdp:sessionDescription.sdp}});
 }
});
