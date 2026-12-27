// Ephemeral, per-match steering advice. The helper never owns an actor,
// a destination, or a completed action. No requests enter the room Worker.
const rounds=new WeakMap();
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=p=>({x:p.x,z:p.z,floor:p.floor});
const valid=p=>p&&Number.isInteger(p.floor)&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=80&&Math.abs(p.z)<=80;
const nearHunter=(game,p)=>[game.ghost,game.partner].some(g=>g?.active&&g.floor===p.floor&&gap(g,p)<12);
const available=p=>p.bot&&!p.downed&&!p.hidden&&!p.eliminated&&!p.escaped&&!p.work&&!p.questPose&&
  !p.transit&&!p.vault&&!p.exitPose&&!p.rescuing&&!p.guardDash&&!p.adrenalinePending&&p.camera==null;
const topology=game=>(game.dorm||game.hospital)?.done?.length;

export class BotAssist {
  constructor(game,epoch){
    this.game=game;this.epoch=epoch;this.serial=0;this.jobs=new Map();
    this.remote=0;this.reused=0;this.requested=0;this.bytes=0;
    rounds.set(game,this);
  }
  refresh(peers){
    const helpers=peers.filter(peer=>peer.helper&&this.game.players[peer.slot]&&!this.game.players[peer.slot].bot);
    let index=0;
    for(const [id,p] of Object.entries(this.game.players)){
      if(!p.bot)continue;
      const helper=index<helpers.length*2?helpers[index%helpers.length]:null;
      index++;
      const job=this.jobs.get(p);
      if(!job||job.helper!==helper||job.channel!==helper?.channel){
        this.jobs.set(p,{id,helper,channel:helper?.channel,next:0});
      }
    }
  }
  answer(peer,msg,now=performance.now()){
    if(msg.epoch!==this.epoch||!Number.isSafeInteger(msg.ticket)||this.game.result)return;
    const p=this.game.players[msg.id],job=this.jobs.get(p);
    if(!job||!available(p)||job.helper!==peer||job.channel!==peer.channel||
       job.ticket!==msg.ticket||job.id!==msg.id||now-job.sent>250)return;
    job.ticket=null;
    const q=msg.turn;
    if(!valid(q)||q.floor!==p.floor||gap(q,p)<.65||gap(q,p)>100)return;
    job.turn=point(q);
  }
}

// Only for ordinary travel. Route selection, door operation, stair transitions,
// collision and combat remain synchronous. No waiting on a slow or hidden tab.
export function assistedTurn(game,p,goal,now){
  const state=rounds.get(game),job=state?.jobs.get(p);
  if(!job?.helper||!available(p)||!valid(goal)||goal.floor!==p.floor||gap(p,goal)<3||
    job.channel?.readyState!=="open"||job.channel.bufferedAmount>8192||nearHunter(game,p))return null;
  now??=performance.now();
  if(job.ticket&&now-job.sent>250){job.ticket=null;job.next=now+5000;}
  if(job.turn){
    const q=job.turn;
    if(now-job.sent<800&&job.version===topology(game)&&q.floor===p.floor&&gap(goal,job.goal)<.05&&gap(p,q)>.65&&
      (q.x-p.x)*(q.x-job.from.x)+(q.z-p.z)*(q.z-job.from.z)>0){
      state.remote++;return q;
    }
    job.turn=null;
  }
  if(now<job.next)return null;
  job.sent=now;job.next=now+500;job.from=point(p);job.goal=point(goal);
  job.version=topology(game);job.ticket=++state.serial;
  try{
    const raw=JSON.stringify({type:"route-plan",epoch:state.epoch,ticket:job.ticket,id:job.id,
      from:job.from,goal:job.goal});
    job.channel.send(raw);
    state.bytes+=raw.length;
    state.requested++;
  }catch{job.ticket=null;job.next=now+5000;}
  return null;
}

export function solveRoute(game,msg,dormNext,hospitalNext){
  const {from,goal,id,epoch,ticket}=msg;
  if(!game||game.result||!game.players?.[id]?.bot||!valid(from)||!valid(goal)||from.floor!==goal.floor||
     !Number.isSafeInteger(ticket)||!Number.isInteger(epoch))return null;
  if(game.dorm?from.floor<1||from.floor>4:!game.hospital||from.floor<10||from.floor>13)return null;
  const q=game.dorm?dormNext(game,from,goal):hospitalNext(from,goal,game);
  return {type:"route-reply",epoch,ticket,id,turn:q?{x:q.x,z:q.z,floor:q.floor??from.floor}:null};
}

// Reuse only an uninterrupted, full-length walking step. Combat, rescue,
// interaction taps and decisions near corners must never be repeated.
export function rememberWalk(game,p,target,input,claim){
  const job=rounds.get(game)?.jobs.get(p);
  if(!job||!target||!available(p)||gap(p,target)<1.3||input.light||input.skill||input.use||
     input.ward||input.work||input.attack||Math.hypot(input.forward,input.right)<.99||nearHunter(game,p))return input;
  job.walk={at:game.team.time,from:point(p),version:topology(game),claim,input:{...input}};
  return input;
}
export function recentWalk(game,p,renew){
  const state=rounds.get(game),job=state?.jobs.get(p),walk=job?.walk;
  if(!walk)return null;
  const age=game.team.time-walk.at;
  if(age<=0||age>=.075||walk.from.floor!==p.floor||walk.version!==topology(game)||!available(p)||
    gap(walk.from,p)>.6||nearHunter(game,p)||Object.values(game.players).some(q=>q.downed)){
    job.walk=null;return null;
  }
  if(walk.claim)renew(p,walk.claim,game.team.time);
  state.reused++;
  return {...walk.input};
}
