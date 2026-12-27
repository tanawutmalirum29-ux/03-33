// npm run build, then run with Playwright available. This runs only on
// loopback, with synthetic microphones and no remote Cloudflare account.
import {workerBuild,workerRuntime} from "./worker-runtime.mjs";
import {build} from "esbuild";
import {readdir,readFile} from "node:fs/promises";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const worker=(await readdir("dist")).find(n=>/^frame-worker-.*\.js$/.test(n));
if(!worker)throw Error("build first");
const {outputFiles}=await build({entryPoints:["worker/rooms.js"],...workerBuild});
const script=outputFiles[0].text.replace("fetch(request, env) {","fetch(request, env) { if(!new URL(request.url).pathname.startsWith('/signal/'))return env.ASSETS.fetch(request);");
const mf=new Miniflare(convertV4MiniflareOptions({
  modules:true,script,...workerRuntime,port:0,host:"127.0.0.1",
  bindings:{LIVE_ROOMS:"1",SHARED_RELAY:"1"},
  serviceBindings:{ASSETS:async req=>new URL(req.url).pathname==="/"+worker?
    new Response(await readFile("dist/"+worker),{headers:{"content-type":"text/javascript"}}):
    new Response("<!DOCTYPE html><title>RTC test</title>",{headers:{"content-type":"text/html"}})}
}));
let browser;
try{
 const client=await build({stdin:{resolveDir:process.cwd(),contents:`
    export {Lobby,roomCode} from "./src/online.js";
    export {newGame,snapshotBatch,stateFor,step} from "./src/game.js";
    export {target} from "./src/dorm-quests.js";
    export {solveDormView} from "./src/dorm-ai.js";
    export {initialQuests,stripQuests} from "./src/quest-frame.js";
    export {HospitalFrameSender} from "./src/frame-codec.js";
 `},bundle:true,write:false,format:"iife",globalName:"Game",define:{FRAME_WORKER_URL:JSON.stringify("/"+worker)}});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,
    args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--autoplay-policy=no-user-gesture-required","--disable-dev-shm-usage"]});
 for(const n of JSON.parse(process.env.SIZES||"[4,6,8,10]")){
  const page=await browser.newPage();
  page.on("pageerror",e=>console.error(e));
  if(process.env.RTC_SURROGATE==="1")await page.addInitScript(()=>{
    // CI with no ICE candidates: pair data channels in memory and pass
    // real MediaStreamTracks directly, omitting RTP, SCTP and Opus costs.
    const offers=new Map();
    class Channel {
      bufferedAmount=0;
      readyState="connecting";
      send(raw){
        const data=typeof raw==="string"?raw:raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
        queueMicrotask(()=>{if(this.peer.readyState==="open")this.peer.onmessage?.({data});});
      }
      open(){this.readyState="open";queueMicrotask(()=>this.onopen?.());}
      close(){
        if(this.readyState==="closed")return;
        this.readyState="closed";this.peer?.close();queueMicrotask(()=>this.onclose?.());
      }
    }
    window.RTCPeerConnection=class {
      createDataChannel(){return this.channel=new Channel();}
      async createOffer(){const sdp=crypto.randomUUID();offers.set(sdp,this);return {sdp,type:"offer"};}
      async createAnswer(){return {type:"answer",sdp:this.remoteDescription.sdp};}
      async setLocalDescription(d){this.localDescription=d;}
      async setRemoteDescription(d){
        this.remoteDescription=d;
        if(d.type==="offer"){
          const host=offers.get(d.sdp);
          this.channel=new Channel();host.channel.peer=this.channel;this.channel.peer=host.channel;
          this.other=host;host.other=this;
          this.ondatachannel({channel:this.channel});
          this.ontrack({track:host.track});
        }else{
          this.channel.open();this.channel.peer.open();offers.delete(d.sdp);
        }
      }
      addTransceiver(track){this.track=track;return this.getTransceivers()[0];}
      getTransceivers(){
        return [{receiver:{track:{kind:"audio"}},sender:{replaceTrack:async track=>{
          if(track)this.other.ontrack?.({track});
        }}}];
      }
      close(){this.channel?.close();}
    };
  });
  await page.goto((await mf.ready).href+"?assist=1");
  await page.addScriptTag({content:client.outputFiles[0].text});
  console.log(JSON.stringify(await page.evaluate(async n=>{
    const {Lobby,roomCode,newGame,step,snapshotBatch,stateFor,HospitalFrameSender,initialQuests,stripQuests,target,solveDormView}=Game;
    const sleep=ms=>new Promise(r=>setTimeout(r,ms)),errors=[],code=roomCode(),guests=[];
    const check=(ok,label)=>{if(!ok||errors.length)throw Error(label+" "+errors.join(", "));};
    async function until(fn,label){
      for(let i=0;i<400;i++){if(fn())return;await sleep(25);}
      check(false,label+" "+JSON.stringify(clientsInfo()));
    }
    let game,round=0;
    const clientsInfo=()=>[host,...guests.map(c=>c.lobby)].map(l=>[l.live,l.signalReady,[...l.peers.values()].map(p=>[p.pc?.iceGatheringState,p.pc?.localDescription?.sdp?.match(/a=candidate:/g)?.length,p.pc?.connectionState,p.pc?.iceConnectionState,p.pc?.signalingState,p.channel?.readyState,p.questCodec,p.baselineCodec])]);
    const error=e=>errors.push(e);
    const testMic=await navigator.mediaDevices.getUserMedia({audio:true});
    testMic.getTracks().forEach(track=>track.stop());
    const host=new Lobby(true,code,{map:"dorm",ready(){},join(slot){
      if(game)host.send({type:"resume",game:stateFor(game,slot),slot,round},slot);
    },leave(){error("dropped player");},error,message(){}});
    await until(()=>host.signalReady,"host");
    for(let i=1;i<n;i++){
      const c={frames:0};
      c.lobby=new Lobby(false,code,{join(){},error,message(_,m){
        if(["begin","resume"].includes(m.type)){c.lobby.start();c.slot=m.slot;c.round=m.round;c.resumed=m.type==="resume";}
        if(m.type==="frame"){c.frames++;c.last=m.game;}
        if(m.type==="result")c.result=m.game;
      }});
      guests.push(c);
    }
    await until(()=>host.live&&host.connected().length===n-1&&host.connected().every(p=>p.questCodec&&p.baselineCodec),"connect");
    const clients=[host,...guests.map(c=>c.lobby)];
    await Promise.all(clients.map(c=>c.voice.toggle()));
    check(clients.every(c=>c.voice.status()==="on"),"mic");
    const out={players:n,mics:n,transport:window.RTCDataChannel&&host.connected()[0].channel instanceof RTCDataChannel?"RTC":"surrogate",maps:[]};
    for(const map of ["dorm","hospital"]){
      const slots=Array.from({length:10},(_,i)=>i);
      // Fill remaining survivor seats with bots, reserve two real hunters.
      const botSlots=slots.slice(n);
      game=newGame(slots,{map,dormV2:map==="dorm",ghostSlot:n-1,secondGhost:{slot:n-2,type:"blackout"},botSlots,questEnabled:true});
      if(game.hospital)for(let i=1;i<21;i++)game.hospital.lights["F1-"+String(i).padStart(3,"0")]=true;
      round++;host.start();
      for(const p of host.connected())host.send({type:"begin",slot:p.slot,round,game:stateFor(game,p.slot)},p.slot);
      await until(()=>guests.every(c=>c.round===round),"begin");
      check(host.frames?.worker,"Web Worker missing");
      const initial=host.relayCount||0;
      const before=[],after=[],baseline=new Map(),pilot={};
      const baseQuests=new Map(host.connected().map(p=>[p.slot,initialQuests({game:stateFor(game,p.slot)})]));
      let priorBytes=0,wire=0,work=0,hits=0,retries=0;
      const count=host.noteFrameBytes.bind(host);
      host.noteFrameBytes=(now,b)=>{wire+=b;count(now,b);};
      const actor=game.players[1];
      if(game.dorm){
        const t=target(game,"tools");
        Object.assign(actor,t.stand,{yaw:Math.atan2(t.dx,t.dz),pitch:0});
        Object.assign(game.ghost,{x:0,z:13,floor:1,delay:0,active:true});
        Object.assign(game.players[0],{x:0,z:14.05,floor:1});
      }
      const neutral={yaw:0,pitch:0,forward:0,right:0};
      for(let i=0;i<32;i++){
        const inputs={0:{...neutral,forward:game.dorm?0:.6},1:{...neutral,yaw:actor.yaw,use:i===0},
          [n-1]:{...neutral,yaw:Math.PI,attack:i===2}};
        if(actor.work){
          pilot.work=stateFor(game,1).players[1].work;
          const pulse=solveDormView(game,pilot,.1);
          if(pulse){inputs[1].work=pulse;work++;}
        }
        for(let j=0;j<4;j++)step(game,inputs,.025);
        hits=Math.max(hits,game.players[0].hits||0);
        host.voice.update(game);host.voice.speech();
        const peers=host.connected(),time=performance.now();
        const start=performance.now(),reference=snapshotBatch(game);
        for(const p of peers){
          if(!baseline.has(p.slot))baseline.set(p.slot,new HospitalFrameSender(round,(p.slot-1)*60));
          const sender=baseline.get(p.slot);
          const raw=JSON.stringify(stripQuests({type:"frame",game:reference(p.slot)},baseQuests.get(p.slot)));
          const packet=sender.prepare(raw,time);
          sender.commit(packet,time);if(packet.key)sender.ack(packet.seq);
          priorBytes+=packet.packet.byteLength;
        }
        const mid=performance.now(),snapshot=snapshotBatch(game);
        host.broadcast(snapshot,game,round,time);
        const end=performance.now();
        if(i>=3){before.push(mid-start);after.push(end-mid);}
        const arrived=()=>guests.every(c=>c.last?.seconds===game.seconds&&!!c.last.hospital===!!game.hospital);
        // A lost relay packet must not stop the simulation clock. Exercise
        // automatic RTC recovery on the next send, counting all its bytes.
        while(!arrived()&&performance.now()-time<400)await sleep(15);
        if(!arrived()){
          retries++;host.broadcast(snapshotBatch(game),game,round,performance.now());
          await until(arrived,"worker frame "+i);
        }
        await until(()=>peers.every(p=>p.groupKey&&p.groupKey===host.group?.frameSender.base?.seq||p.frameSender?.base&&!p.frameSender.pending),"dictionary ack");
        check(host.frames.worker,"worker fallback");
        for(const c of guests){
          const expected=stateFor(game,c.slot);
          check(JSON.stringify(c.last.questOverview)===JSON.stringify(expected.questOverview),"quest restore");
          check(JSON.stringify(c.last.hospital?.lights)===JSON.stringify(expected.hospital?.lights),"public restore");
          check(JSON.stringify(c.last.players)===JSON.stringify(expected.players),"seat isolation");
        }
        await sleep(Math.max(0,110-(performance.now()-time)));
      }
      const relayed=(host.relayCount||0)-initial;
      if(n>=6)check(host.group?.frameSender.seq>0&&relayed>0,"missing shared stream");
      host.noteFrameBytes=count;
      const median=a=>+a.sort((a,b)=>a-b)[Math.floor(a.length/2)].toFixed(2);
      out.maps.push({map,botSeats:botSlots.length,routeRequests:host.bots?.requested,routeBytes:host.bots?.bytes,remoteTurns:host.bots?.remote,reused:host.bots?.reused,medianSyncMs:median(before),medianDispatchMs:median(after),priorBytes,wire,relayed,retries,work,hits});
    }
    // A signal-only interruption must not reset the PC or the round.
    const c=guests[0],seat=c.slot,pc=c.lobby.connected()[0].pc,socket=c.lobby.socket;
    socket.close(1000,"network");
    await until(()=>c.lobby.signalReady&&socket!==c.lobby.socket,"signal reconnect");
    check(pc===c.lobby.connected()[0].pc,"unexpected RTC reset");
    c.lobby.connected()[0].channel.close();
    await until(()=>c.resumed&&host.connected().length===n-1,"RTC reconnect");
    check(c.slot===seat&&pc!==c.lobby.connected()[0].pc,"seat changed");
    const p=host.connected().find(p=>p.slot===seat);
    host.send({type:"frame",game:stateFor(game,seat)},seat);
    host.send({type:"result",game:{...stateFor(game,seat),result:"won"}},seat);
    await until(()=>c.result?.result==="won","result");
    check(!p.encoding,"stale frame job");
    check(!errors.length,"session");
    host.close();guests.forEach(g=>g.lobby.close());
    return out;
  },n)));
  await page.close();
 }
}finally{await browser?.close();await mf.dispose();}
