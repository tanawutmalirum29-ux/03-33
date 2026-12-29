import {isCloaked} from "./ghost-powers.js";
import {scoreEvent} from "./score-system.js";
// Round authority owns boxes, target reservations, clocks and timing challenges.
// Clients send only target/item/attempt IDs; nothing can assert progress or a hit.
import { distance, sight } from "./floor.js";
import { publishQuestFailure } from "./quest-completion.js";
import { firstAidState as state, validAidActor as valid, aidRandom as rand } from "./medkit-cache.js";
export {initFirstAid,medkitCount,takeMedkitCache,hasMedkitCache} from "./medkit-cache.js";

export const FIRST_AID=Object.freeze({seconds:60,reach:1.65,penalty:1.5,exposure:3,intervalMin:5,intervalMax:9,needleSeconds:1.8,maxHearts:2});
const slotOf=(g,p)=>Object.keys(g.players).find(id=>g.players[id]===p);
const key=(target,item)=>target+":"+item;
const stationary=i=>i&&Math.hypot(i.forward||0,i.right||0)<=.05;
const reservation=(g,id)=>Object.values(g.firstAid?.sessions??{}).find(s=>s.medic===id||s.target===id);
export function canFirstAid(g,p,target,item){
 const a=state(g),m=slotOf(g,p),q=g.players[target];
 return !g.result&&m!=null&&p.job==="medic"&&valid(p)&&valid(q)&&q.lives<FIRST_AID.maxHearts&&q.lives>0&&
  !reservation(g,m)&&!reservation(g,target)&&!(a.locks[m]>0)&&!(a.locks[target]>0)&&
  p.items.some(i=>i.id===item&&i.type==="medkit")&&p.floor===q.floor&&distance(p,q)<=FIRST_AID.reach&&(p===q||sight(p,q,g));
}
function updatePose(g,s){
 const a=state(g),p=g.players[s.medic],q=g.players[s.target];
 if(!p||!q)return;
 const progress=a.progress[key(s.target,s.item)]||0;
 const view={medic:s.medic,target:s.target,item:s.item,progress,penalty:s.penalty||0,challenge:s.challenge?{...s.challenge}:null};
 p.firstAidPose={...view,role:p===q?"self":"medic"};
 if(q!==p)q.firstAidPose={...view,role:"patient"};
}
export function startFirstAid(g,p,target,item,random=Math.random){
 target=String(target);
 if(!canFirstAid(g,p,target,item))return false;
 const a=state(g),m=slotOf(g,p);
 const s=a.sessions[m]={medic:m,target,item,next:a.interval[key(target,item)]??rand(random,FIRST_AID.intervalMin,FIRST_AID.intervalMax),penalty:0,challenge:null};
 updatePose(g,s);return true;
}
function fail(g,s){
 if(!s.challenge)return;
 const a=state(g),p=g.players[s.medic];
 s.challenge=null;s.penalty=FIRST_AID.penalty;
 a.locks[s.medic]=a.locks[s.target]=FIRST_AID.penalty;
 if(p)publishQuestFailure(g,{x:p.x,z:p.z,floor:p.floor},s.medic,FIRST_AID.exposure);
}
function end(g,s,penalize=true){
 if(penalize)fail(g,s);
 for(const id of [s.medic,s.target])if(g.players[id])delete g.players[id].firstAidPose;
 const a=state(g);a.interval[key(s.target,s.item)]=s.next;delete a.sessions[s.medic];
}
export function interruptFirstAid(g,p,{hit=false,depart=false}={}){
 if(!g.firstAid)return;
 const a=state(g),id=slotOf(g,p);if(id==null)return;
 if(hit||depart)for(const k of Object.keys(a.progress))if(k.startsWith(id+":")){delete a.progress[k];delete a.interval[k];}
 const s=reservation(g,id);if(s){end(g,s);if((hit||depart)&&s.target===id)delete a.interval[key(id,s.item)];}
}
export function firstAidInput(g,p,input){
 if(!g.firstAid)return false;
 const id=slotOf(g,p),s=reservation(g,id),use=input?.use;
 const command=typeof use==="string"&&use.startsWith("heal:");
 if(s){
  if(!stationary(input)||input?.drop||input?.ward||input?.skill||use==="heal:cancel"||use&&!command){
   end(g,s);
   if(command)input.use=false;
   return false;
  }
  if(command){
   input.use=false;
   const match=/^heal:hit:(\d+)$/.exec(use);
   if(match&&id===s.medic&&s.challenge&&Number(match[1])===s.challenge.seq){
    const c=s.challenge,angle=c.elapsed/FIRST_AID.needleSeconds;
    if(angle>=c.start&&angle<=c.end)s.challenge=null;
    else fail(g,s);
    updatePose(g,s);
   }
  }
  // No forced movement lock: either participant may walk/run to cancel.
  return true;
 }
 if(command){
  input.use=false;
  const match=/^heal:start:(\d+):(\d+)$/.exec(use);
  if(match&&stationary(input))return startFirstAid(g,p,match[1],Number(match[2]));
 }
 return false;
}
export function tickFirstAid(g,dt,random=Math.random){
 if(!g.firstAid||!Number.isFinite(dt)||dt<=0)return;
 const a=state(g);
 for(const id of Object.keys(a.locks)){a.locks[id]=Math.max(0,a.locks[id]-dt);if(!a.locks[id])delete a.locks[id];}
 for(const s of Object.values(a.sessions)){
  const p=g.players[s.medic],q=g.players[s.target];
  if(g.result||!valid(p)||!valid(q)||q.lives>=FIRST_AID.maxHearts||q.lives<=0||
     !p.items.some(i=>i.id===s.item&&i.type==="medkit")||p.floor!==q.floor||distance(p,q)>FIRST_AID.reach||p!==q&&!sight(p,q,g)){
    end(g,s);continue;
  }
  const k=key(s.target,s.item);
  if(s.penalty>0){s.penalty=Math.max(0,s.penalty-dt);updatePose(g,s);continue;}
  if(s.challenge){
   s.challenge.elapsed+=dt;
   // A bot still acts through this host-owned timing window; no supplied result.
   if(p.bot&&s.challenge.elapsed/FIRST_AID.needleSeconds>=s.challenge.start&&s.challenge.elapsed/FIRST_AID.needleSeconds<=s.challenge.end)s.challenge=null;
   else if(s.challenge.elapsed>=FIRST_AID.needleSeconds)fail(g,s);
   updatePose(g,s);continue;
  }
  const travel=Math.min(dt,s.next,FIRST_AID.seconds-(a.progress[k]||0));
  a.progress[k]=(a.progress[k]||0)+travel;s.next-=travel;
  if(a.progress[k]>=FIRST_AID.seconds-1e-8){
    const i=p.items.findIndex(i=>i.id===s.item&&i.type==="medkit");
    if(i>=0&&q.lives<FIRST_AID.maxHearts){p.items.splice(i,1);q.lives=Math.min(FIRST_AID.maxHearts,q.lives+1);if(p!==q)scoreEvent(g,p,"heal");}
    for(const x of Object.keys(a.progress))if(x.endsWith(":"+s.item))delete a.progress[x];
    end(g,s,false);continue;
  }
  if(s.next<=1e-8){
    const start=rand(random,.18,.68);
    s.challenge={seq:++a.seq,elapsed:0,start,end:start+.18};s.next=rand(random,FIRST_AID.intervalMin,FIRST_AID.intervalMax);
  }
  updatePose(g,s);
 }
}
export function aidBotInput(g,p,input){
 if(!p.bot||!input)return input;
 if(p.firstAidPose&&![g.ghost,g.partner].some(h=>h?.active&&!isCloaked(h)&&h.floor===p.floor&&distance(h,p)<5&&sight(h,p,g)))return {...input,forward:0,right:0,use:false,ward:false,skill:false,drop:false};
 if(p.job!=="medic")return input;
 const m=p.items.find(i=>i.type==="medkit");
 if(!m)return input;
 const target=Object.keys(g.players).find(id=>canFirstAid(g,p,id,m.id));
 if(target!=null&&!input.ward&&![g.ghost,g.partner].some(h=>h?.active&&!isCloaked(h)&&h.floor===p.floor&&distance(h,p)<7&&sight(h,p,g)))return {...input,forward:0,right:0,use:`heal:start:${target}:${m.id}`,skill:false,drop:false};
 return input;
}
