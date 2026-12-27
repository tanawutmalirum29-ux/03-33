import {voiceActor,voiceGain} from "./voice.js";

// Keep hunter/perk/hidden audio inside the original mix. No source IDs,
// actor coordinates or permissions for other listeners go to a guest.
export function sfuGain(game,from,to,route){
  if(!game||game.result||from===to)return 0;
  const a=voiceActor(game,from),b=voiceActor(game,to);
  if(!a||!b||a.type||b.type||a.hidden||b.hidden||a.bot||b.bot)return 0;
  return route?route(from,to):voiceGain(game,from,to);
}

// The host alone computes access. The direct microphone uplink stays in
// place for AI hearing, activity indicators and instantaneous RTC fallback.
export class SfuRouter {
  constructor(seats,command,control,abort){
    this.seats=seats;this.command=command;this.control=control;this.abort=abort;
    this.serial=0;this.last=-Infinity;
    this.clients=new Map([...seats.keys()].map(slot=>[slot,{slot,phase:"init",links:new Map(),next:0}]));
  }
  start(){
    this.timer=setTimeout(this.abort,20000);
    for(const slot of this.clients.keys())this.command(slot,{action:"init"});
  }
  request(client,body,done){
    const request=++this.serial;
    client.pending={request,done,timer:setTimeout(this.abort,8000)};
    this.control({...body,id:this.seats.get(client.slot),request});
  }
  reply(data){
    if(this.closed)return;
    const client=[...this.clients.values()].find(c=>c.pending?.request===data.request);
    if(!client?.pending)return;
    const {timer,done}=client.pending;
    clearTimeout(timer);client.pending=null;
    if(data.failed)return this.abort();
    done(data);
  }
  receive(slot,msg){
    const c=this.clients.get(slot);
    if(!c||this.closed)return;
    if(msg.action==="failed")return this.abort();
    if(c.pending)return;
    if(c.phase==="init"&&msg.action==="offer"){
      this.request(c,{action:"publish",mid:msg.mid,sdp:msg.sdp},({sdp})=>{
        c.phase="connecting";this.command(slot,{action:"published",sdp});
      });
    }else if(c.phase==="connecting"&&msg.action==="ready"){
      c.phase="ready";
      if([...this.clients.values()].every(c=>c.phase==="ready")){
        clearTimeout(this.timer);this.active=true;
      }
    }else if(c.phase==="answer"&&msg.action==="answer"){
      clearTimeout(c.timeout);
      this.request(c,{action:"answer",sdp:msg.sdp},()=>{
        for(const [source,mid] of c.adding)c.links.set(source,mid);
        c.adding=null;c.phase="ready";
      });
    }
  }
  update(game,now,route){
    if(!this.active||this.closed)return;
    if(now-this.last<50)return this.offloaded;
    this.last=now;
    const blocked=new Set(),publish=new Set(),offloaded=new Set();
    const mixes=new Map(),audiences=new Map();
    for(const [to,c] of this.clients){
      const gains={};mixes.set(to,gains);
      if(to===0)continue;
      const wanted=new Map();audiences.set(to,wanted);
      for(const from of this.clients.keys()){
        const gain=sfuGain(game,from,to,route);
        if(gain>0)wanted.set(from,gain);
      }
      // Stop the source while even one old or in-flight subscription is
      // unauthorized. Never rely on a listener obeying a zero volume.
      const revoked=[];
      for(const [from,mid] of c.links)if(!wanted.has(from)||c.closing?.has(from)){
        revoked.push([from,mid]);blocked.add(from);
      }
      for(const [from] of c.adding||[])if(!wanted.has(from))blocked.add(from);
      if(c.pending||c.phase!=="ready")continue;
      if(revoked.length){
        c.closing=new Map(revoked);
        this.request(c,{action:"close",mids:revoked.map(([,mid])=>mid)},()=>{
          for(const [from] of revoked)c.links.delete(from);
          c.closing=null;
        });
      }else if(now>=c.next){
        const add=[...wanted.keys()].filter(from=>!c.links.has(from));
        if(!add.length)continue;
        c.next=now+3000;c.adding=add.map(from=>[from,null]);
        this.request(c,{action:"pull",sources:add.map(from=>this.seats.get(from))},({mids,sdp})=>{
          c.adding=add.map((from,i)=>[from,mids[i]]);
          c.phase="answer";c.timeout=setTimeout(this.abort,8000);
          this.command(to,{action:"subscribe",sdp});
        });
      }
    }
    for(const [to,c] of this.clients)for(const [from,mid] of c.links){
      const gain=audiences.get(to)?.get(from);
      if(!gain||blocked.has(from))continue;
      mixes.get(to)[mid]=gain;publish.add(from);offloaded.add(from+":"+to);
    }
    for(const [slot,c] of this.clients){
      const mix={action:"mix",publish:publish.has(slot),gains:mixes.get(slot)};
      const key=JSON.stringify(mix);
      if(c.lastMix!==key||now-c.sent>=400){
        c.lastMix=key;c.sent=now;this.command(slot,mix);
      }
    }
    this.offloaded=offloaded;
    return offloaded;
  }
  close(){
    this.closed=true;clearTimeout(this.timer);
    for(const c of this.clients.values()){
      clearTimeout(c.timeout);clearTimeout(c.pending?.timer);
    }
  }
}
