// Integration test using the installed Wrangler worker simulator. No cloud
// deployment or external service: real hibernating DO WebSockets locally.
// Run node scripts/check-lobby-signal.mjs from the repository root.
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { LOBBY_GRACE_MS } from "../src/lobby-session.js";
assert.equal(LOBBY_GRACE_MS,300000);
const token=n=>n.toString(16).padStart(64,"0");
async function until(fn,ms=8000){const end=Date.now()+ms;while(Date.now()<end){const result=fn();if(result)return result;await new Promise(r=>setTimeout(r,30));}throw Error("timed out waiting for lobby signal");}
async function run(short,body){
 const {outputFiles}=await build({entryPoints:["worker/rooms.js"],bundle:true,write:false,format:"esm",platform:"neutral",external:["cloudflare:workers"],
  plugins:short?[{name:"short-test-clock",setup(b){b.onLoad({filter:/lobby-session\.js$/},async args=>{
   const source=await fs.readFile(args.path,"utf8");assert(source.includes("5*60_000"));return {contents:source.replace("5*60_000","1000"),loader:"js"};
  });}}]:[]});
 // Miniflare 5 accepts the converted Wrangler/Miniflare 4 options.
 const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:outputFiles[0].text,compatibilityDate:"2025-10-01",durableObjects:{ROOMS:"Room"},port:0}));
 const sockets=[];
 const open=async(code,host,n,resume=false,map="dorm")=>{
   const params=new URLSearchParams({map,...(host?{host:"1"}:{}),token:token(n),...(resume?{resume:"1"}:{})});
   const res=await mf.dispatchFetch("http://localhost/signal/"+code+"?"+params,{headers:{Upgrade:"websocket"}});
   assert.equal(res.status,101);const ws=res.webSocket;assert(ws);sockets.push(ws);
   const messages=[],closed=[];ws.addEventListener("message",e=>messages.push(JSON.parse(e.data)));ws.addEventListener("close",e=>closed.push({reason:e.reason}));ws.accept();
   return {ws,messages,closed,ready:()=>until(()=>messages.find(m=>m.type==="ready")),
     got:(type,where=()=>true)=>until(()=>messages.find(m=>m.type===type&&where(m)))};
 };
 try{await body(open);}finally{for(const ws of sockets)try{ws.close(1000,"leave");}catch{}await mf.dispose();}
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
 for(const [code,map,cap] of [["MED123","hospital",8],["OLD123","dorm",5]]){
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
