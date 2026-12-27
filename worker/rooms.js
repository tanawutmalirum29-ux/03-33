import { V2_PLAYERS, liveMap } from "../src/room.js";
import { LOBBY_GRACE_MS, validLobbyToken } from "../src/lobby-session.js";
import { DurableObject } from "cloudflare:workers";
import { inviteResponse } from "./invite-preview.js";

// One short-lived signaling socket per player. Keep an authenticated
// disconnected identity during the grace window; the game never runs here.
export default {
  fetch(request, env) {
    const invite=inviteResponse(request);if(invite)return invite;
    const url = new URL(request.url);
    if (!/^\/signal\/[A-Z0-9]{6}$/.test(url.pathname)) return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("WebSocket required", { status:426 });
    return env.ROOMS.get(env.ROOMS.idFromName(url.pathname)).fetch(request);
  },
};
const safeClose=(socket,code=1000,reason="")=>{try{socket.close(code,reason);}catch{}};
const send=(socket,msg)=>{if(socket?.readyState===1)try{socket.send(JSON.stringify(msg));}catch{}};
export class Room extends DurableObject {
  sockets(id){return this.ctx.getWebSockets(id).filter(s=>s.readyState===1);}
  send(id,msg){send(this.sockets(id).at(-1),msg);}
  current(socket,id,members){
    const member=members[id];
    if(!member)return false;
    // Accepted replacement sockets carry a generation in their durable
    // attachment, so a delayed old socket cannot issue controls.
    return member.generation==null||socket.deserializeAttachment()?.generation===member.generation;
  }
  async read(){
    const stored=await this.ctx.storage.get("members"),members=stored||{};
    if(stored)return members;
    // Existing pre-upgrade sockets occupy their original identity. They
    // have no reclaim token and cannot be resumed by a new client.
    for(const socket of this.ctx.getWebSockets()){
      const [id]=this.ctx.getTags(socket);
      if(id&&socket.readyState===1&&!members[id])members[id]={token:null,expires:0};
    }
    return members;
  }
  async persist(members){
    await this.ctx.storage.put("members",members);
    const deadlines=Object.values(members).map(p=>p.expires).filter(x=>x>0);
    if(deadlines.length)await this.ctx.storage.setAlarm(Math.min(...deadlines));
    else await this.ctx.storage.deleteAlarm();
  }
  async endRoom(reason){
    await this.persist({});
    for(const socket of this.ctx.getWebSockets()){send(socket,{type:"terminal",reason});safeClose(socket,4000,reason);}
  }
  async prune(members,now=Date.now()){
    if(members.host?.expires&&members.host.expires<=now&&!this.sockets("host").length){
      await this.endRoom("ended");return {};
    }
    let changed=false;
    for(const [id,p] of Object.entries(members)){
      if(p.expires&&p.expires<=now&&!this.sockets(id).length){
        delete members[id];changed=true;
        if(id!=="host")this.send("host",{type:"leave",from:id});
      }
    }
    if(changed)await this.persist(members);
    return members;
  }
  async fetch(request){
    const params=new URL(request.url).searchParams;
    const hosting=params.get("host")==="1",raw=params.get("token");
    const token=validLobbyToken(raw)?raw:null,resume=params.get("resume")==="1";
    const [client,socket]=Object.values(new WebSocketPair());
    // Serialize membership decisions against reconnect and close callbacks.
    await this.ctx.blockConcurrencyWhile(async()=>{
      const members=await this.prune(await this.read());
      const match=token&&Object.entries(members).find(([id,p])=>p.token===token&&(id==="host")===hosting);
      const reject=raw&&!token?"invalid":resume&&!match?"expired":hosting&&members.host&&!match?"taken":
        !hosting&&!members.host?"missing":!match&&Object.keys(members).length>=V2_PLAYERS?"full":null;
      if(reject){socket.accept();safeClose(socket,4000,reject);return;}
      const id=match?match[0]:hosting?"host":crypto.randomUUID();
      // Accept replacement first: the old close must not invalidate the
      // resumed identity even if it is delivered after the new handshake.
      const old=this.sockets(id);
      const generation=crypto.randomUUID();
      const map=liveMap(match&&hosting?members.host.map:hosting?params.get("map"):members.host?.map);
      members[id]={token,expires:0,generation,...(hosting?{map,dormV2:map==="dorm"}:{})};
      await this.persist(members);
      this.ctx.acceptWebSocket(socket,[id]);
      socket.serializeAttachment({generation});
      for(const previous of old)safeClose(previous,4001,"superseded");
      send(socket,{type:"ready",id,resumed:!!match,...(hosting?{members:Object.keys(members).filter(k=>k!=="host"),online:Object.keys(members).filter(k=>k!=="host"&&this.sockets(k).length)}:{}),map:liveMap(members.host?.map),dormV2:liveMap(members.host?.map)==="dorm",hostOnline:!!(hosting||this.sockets("host").length)});
      if(hosting){
        for(const peerId of Object.keys(members).filter(k=>k!=="host"&&this.sockets(k).length))
          send(socket,{type:"join",from:peerId,reconnect:!!match});
      }else this.send("host",{type:"join",from:id,reconnect:!!match});
    });
    return new Response(null,{status:101,webSocket:client});
  }
  async webSocketMessage(socket,raw){
    if(typeof raw!=="string"||raw.length>32768)return;
    let msg;try{msg=JSON.parse(raw);}catch{return;}
    const [from]=this.ctx.getTags(socket);
    if(!from||!this.sockets(from).includes(socket)||!this.current(socket,from,await this.read()))return;
    if(msg?.type==="ping"){send(socket,{type:"pong"});return;}
    if(msg?.type==="map"&&from==="host"&&["dorm","hospital"].includes(msg.data?.map)){
      await this.ctx.blockConcurrencyWhile(async()=>{
        const members=await this.prune(await this.read());
        if(!members.host||!this.current(socket,from,members))return;
        const map=msg.data.map;
        members.host.map=map;members.host.dormV2=map==="dorm";
        await this.persist(members);
        for(const id of Object.keys(members))this.send(id,{type:"map",ok:true,map,dormV2:map==="dorm"});
      });return;
    }
    if(msg?.type==="mode"&&from==="host"&&typeof msg.data?.dormV2==="boolean"){
      await this.ctx.blockConcurrencyWhile(async()=>{
        const members=await this.prune(await this.read());
        if(!this.current(socket,from,members))return;
        // A stale client cannot switch the room back to a removed V1 mode.
        send(socket,{type:"mode",ok:false,map:liveMap(members.host.map),dormV2:liveMap(members.host.map)==="dorm"});
      });return;
    }
    if(["leave","start","kick"].includes(msg?.type)){
      if(msg.type==="start"&&from!=="host"||msg.type==="kick"&&from!=="host")return;
      await this.ctx.blockConcurrencyWhile(async()=>{
        const members=await this.read();
        if(!this.sockets(from).includes(socket)||!this.current(socket,from,members))return;
        if(from==="host"&&msg.type!=="kick")return this.endRoom(msg.type==="start"?"started":"ended");
        const id=msg.type==="kick"?msg.to:from;
        if(id==="host"||typeof id!=="string"||!Object.hasOwn(members,id))return;
        delete members[id];await this.persist(members);
        for(const target of this.sockets(id)){const reason=msg.type==="kick"?"kicked":"left";send(target,{type:"terminal",reason});safeClose(target,4000,reason);}
        if(msg.type!=="kick")this.send("host",{type:"leave",from:id});
      });
      return;
    }
    if(msg?.type==="reconnect"){
      const id=from==="host"?msg.to:from;
      if(typeof id==="string"&&id!=="host"&&this.sockets(id).length)this.send("host",{type:"join",from:id,reconnect:true});
      return;
    }
    if(!["offer","answer","ice"].includes(msg?.type)||
      (from==="host"?msg.type==="answer":msg.type==="offer"))return;
    const to=from==="host"?msg.to:"host";
    if(typeof to!=="string"||to.length>36)return;
    this.send(to,{type:msg.type,from,data:msg.data,...(typeof msg.attempt==="string"&&msg.attempt.length<=64?{attempt:msg.attempt}:{})});
  }
  async webSocketClose(socket,code,reason){
    const [id]=this.ctx.getTags(socket);
    await this.ctx.blockConcurrencyWhile(async()=>{
      if(!id||reason==="superseded"||this.sockets(id).some(s=>s!==socket))return;
      const members=await this.read();
      if(!this.current(socket,id,members))return;
      // Deliberate exit/start remains immediate; a browser suspension,
      // network error, or operating system closure gets the grace period.
      if(reason==="leave"||reason==="started"||!members[id].token){
        if(id==="host")return this.endRoom(reason==="started"?"started":"ended");
        delete members[id];this.send("host",{type:"leave",from:id});
      }else{
        members[id].expires=Date.now()+LOBBY_GRACE_MS;
        if(id==="host"){
          for(const guest of Object.keys(members).filter(k=>k!=="host"))this.send(guest,{type:"waiting-host"});
        }else this.send("host",{type:"away",from:id});
      }
      await this.persist(members);
    });
    safeClose(socket,code===1000||code>=3000?code:1000,reason);
  }
  async webSocketError(socket){await this.webSocketClose(socket,1000,"network");}
  async alarm(){await this.ctx.blockConcurrencyWhile(async()=>{await this.prune(await this.read());});}
}
