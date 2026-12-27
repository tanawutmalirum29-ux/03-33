import test from "node:test";
import assert from "node:assert/strict";
import {negotiate,realtimeEnabled} from "../worker/realtime.js";
import {SfuRouter,sfuGain} from "../src/sfu-router.js";
import {SfuAudio} from "../src/sfu-audio.js";

const env={REALTIME_VOICE:"1",SFU_APP_ID:"test",SFU_APP_SECRET:"dummy"};
const sdp="v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n";
test("Realtime control uses only room-bound sessions, audio SDP and the configured API",async()=>{
  assert(!realtimeEnabled({}));assert(realtimeEnabled(env));
  assert(!realtimeEnabled({...env,REALTIME_VOICE:"0"}));
  const calls=[];
  const request=async(url,opts)=>{
    assert(url.startsWith("https://rtc.live.cloudflare.com/v1/apps/test/sessions/"));
    assert.equal(opts.headers.Authorization,"Bearer dummy");
    const body=opts.body?JSON.parse(opts.body):null;
    calls.push({url,body,method:opts.method});
    if(!body)return Response.json({sessionId:"local"},{status:201});
    if(body.force)return Response.json({tracks:body.tracks});
    if(body.tracks?.[0].location==="remote")return Response.json({
      requiresImmediateRenegotiation:true,sessionDescription:{type:"offer",sdp},
      tracks:[{sessionId:"second",mid:"3"},{sessionId:"first",mid:"2"}]
    });
    if(body.tracks)return Response.json({tracks:[{mid:"0"}],sessionDescription:{type:"answer",sdp}});
    return Response.json({});
  };
  const published=await negotiate(env,{action:"publish",sdp,mid:"0",sessionId:"forged"},null,[],request);
  assert.deepEqual(published,{sessionId:"local",reply:{sdp}});
  assert.equal(calls[0].body,null);
  const {reply}=await negotiate(env,{action:"pull",sources:["fake"]},"local",["first","second"],request);
  assert.deepEqual(reply,{sdp,mids:["2","3"]});
  assert.deepEqual(calls.at(-1).body.tracks.map(t=>t.sessionId),["first","second"]);
  await negotiate(env,{action:"answer",sdp},"local",[],request);
  await negotiate(env,{action:"close",mids:["2"]},"local",[],request);
  assert.equal(calls.at(-1).body.force,true);
  assert.equal(calls.at(-1).method,"PUT");
  await assert.rejects(negotiate(env,{action:"pull"},"local",[undefined],request));
  await assert.rejects(negotiate(env,{action:"publish",sdp:sdp+"m=video 9",mid:"0"},null,[],request));
  await assert.rejects(negotiate(env,{action:"pull"},"local",["first"],async()=>Response.json({tracks:[{errorCode:"bad"}]})));
  assert.equal(calls.length,5);
});
const game=()=>({ghost:{type:"warden",slot:3,x:0,z:0,floor:3},players:Object.fromEntries([0,1,2].map(slot=>[slot,{x:0,z:-slot,floor:3}]))});
test("only authorized pairs move out of the direct mix, revocation blocks a source until server close",t=>{
  const g=game(),commands=[],ops=[];
  const router=new SfuRouter(new Map([[0,"host"],[1,"a"],[2,"b"],[3,"hunter"]]),
    (slot,msg)=>commands.push({slot,...msg}),op=>ops.push(op),()=>assert.fail("unexpected abort"));
  t.after(()=>router.close());
  router.start();
  for(const slot of router.seats.keys()){
    router.receive(slot,{action:"offer",sdp,mid:"0"});
    router.reply({request:ops.pop().request,sdp});
    router.receive(slot,{action:"ready"});
  }
  assert.equal(sfuGain(g,1,3),0);
  assert.equal(sfuGain(g,3,1),0);
  assert.equal(router.update(g,0).size,0);
  assert.equal(ops.length,2);
  for(const pull of ops.splice(0)){
    assert(!pull.sources.includes("hunter"));
    assert.notEqual(pull.id,"hunter");
    const slot=pull.id==="a"?1:2;
    router.reply({request:pull.request,mids:["1","2"],sdp});
    router.receive(slot,{action:"answer",sdp});
    router.reply({request:ops.pop().request});
  }
  assert.deepEqual(router.update(g,100),new Set(["0:1","0:2","1:2","2:1"]));
  g.players[1].hidden=301;
  assert.equal(router.update(g,200).size,0);
  assert.equal(ops.length,2);
  for(const op of ops){
    assert.equal(op.action,"close");
    router.reply({request:op.request});
  }
  assert.deepEqual(router.update(g,300),new Set(["0:2"]));
  assert(!commands.some(c=>c.action==="mix"&&("sources" in c||"players" in c)));
});
test("partial SFU failures tear down the trial and never enable an unconfirmed mix",()=>{
  let pending,aborts=0;
  const router=new SfuRouter(new Map([[0,"host"]]),()=>{},op=>pending=op,()=>{aborts++;router.close();});
  router.start();router.receive(0,{action:"offer",mid:"0",sdp});
  router.reply({request:pending.request,failed:true});
  assert.equal(aborts,1);assert.equal(router.update(game(),0),undefined);
});
test("mic publication needs a grant, cuts on revocation and cannot capture while hidden",()=>{
  const track={},sent=[];
  const audio=Object.assign(Object.create(SfuAudio.prototype),{
    nodes:new Map(),voice:{capture:{getAudioTracks:()=>[track]}},
    mic:{sender:{replaceTrack:async value=>sent.push(value)}}
  });
  audio.mix({publish:false,gains:{}});
  audio.mix({publish:true,gains:{}});
  audio.mix({publish:false,gains:{}});
  audio.voice.hidden=true;audio.mix({publish:true,gains:{}});
  assert.deepEqual(sent,[null,track,null]);
});
