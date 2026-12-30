// Per-round compact facts recorded where ordinary simulation resolves the
// event. No score RPC, backend or per-frame network traffic. Browsers can
// independently derive the same totals from the terminal roster.
export const SCORE_RULES=Object.freeze({
 hunter:Object.freeze({chaseSeconds:2,heartsHit:100,downs:150,deaths:300,skill:80,interrupt:50}),
 survivor:Object.freeze({questPercent:3,quests:150,delaySeconds:3,escapeChase:100,skill:80,stop:60,rescue:150,heal:100,exitOpen:200,escaped:300})
});
const rounds=new WeakMap();
const ZERO=Object.freeze({});
const living=p=>p&&!p.eliminated&&!p.escaped&&!p.downed;
const finite=v=>Number.isFinite(v)&&v>=0?v:0;
const keyFor=(g,p)=>!p?null:p===g.ghost||p===g.partner?"h"+Number(!!p.secondary):Object.entries(g.players??{}).find(([,a])=>a===p)?.[0]??null;
export function initScore(g){rounds.set(g,{rows:new Map(),quests:new Map(),captures:new WeakMap(),zoneOwners:new WeakMap(),skillSeen:new WeakMap(),activeSkills:new WeakMap(),chase:new Map(),sample:0});}
function row(g,key){const st=rounds.get(g);if(!st||key==null)return null;let r=st.rows.get(key);if(!r){r=Object.create(null);st.rows.set(key,r)}return r}
function add(g,key,kind,amount=1){if(g.result||!(amount>0)||!Number.isFinite(amount)||!Object.hasOwn(key?.startsWith("h")?SCORE_RULES.hunter:SCORE_RULES.survivor,kind))return false;const r=row(g,key);if(!r)return false;r[kind]=(r[kind]||0)+amount;return true}
export function scoreEvent(g,actor,kind,amount=1){return add(g,keyFor(g,actor),kind,amount)}
export function scoreSnapshotByKey(g,key){const r=rounds.get(g)?.rows.get(key);return Object.freeze(Object.fromEntries(Object.entries(r??ZERO).map(([k,v])=>[k,Math.round(v*1000)/1000])))}
export function scoreSnapshot(g,actor){return scoreSnapshotByKey(g,keyFor(g,actor))}
export function scoreTotal(facts={},hunter=false){const rules=hunter?SCORE_RULES.hunter:SCORE_RULES.survivor;let total=0;for(const [k,rate] of Object.entries(rules))total+=Math.round(finite(facts[k])*rate);return total}
export function scoreBreakdown(facts={},hunter=false){const rules=hunter?SCORE_RULES.hunter:SCORE_RULES.survivor;return Object.fromEntries(Object.entries(rules).map(([k,rate])=>[k,Math.round(finite(facts[k])*rate)]))}
export function scoreImpact(g,h,p,hearts){const s=rounds.get(g);if(!s)return;const key=keyFor(g,h);s.captures.set(p,key);add(g,key,"heartsHit",hearts)}
export function scoreCollapse(g,p,dead=false){const s=rounds.get(g),key=s?.captures.get(p);add(g,key,dead?"deaths":"downs");if(dead)s?.captures.delete(p)}
export function scoreRecovered(g,p){rounds.get(g)?.captures.delete(p)}
// Every committed unit of the authored puzzle is credited once, including
// work before the last player arrives. Completion bonus is proportional.
export function scoreQuestUnit(g,actor,id,index,steps){
 const s=rounds.get(g),key=keyFor(g,actor);if(!s||g.result||key==null||!Number.isInteger(index)||index<0||!Number.isInteger(steps)||steps<=index)return false;
 let q=s.quests.get(id);if(!q){q={steps,units:new Map(),completed:false};s.quests.set(id,q)}
 if(q.completed||q.steps!==steps||q.units.has(index))return false;
 q.units.set(index,key);return add(g,key,"questPercent",100/steps)
}
export function scoreQuestComplete(g,id){
 const q=rounds.get(g)?.quests.get(id);if(!q||q.completed||g.result)return false;q.completed=true;
 for(const key of q.units.values())add(g,key,"quests",1/q.steps);
 return true
}
export function scoreWholeQuest(g,p,id){if(!scoreQuestUnit(g,p,id,0,1))return false;return scoreQuestComplete(g,id)}
export function scoreZoneOwner(g,zone,p){rounds.get(g)?.zoneOwners.set(zone,keyFor(g,p))}
export function scoreZoneEffect(g,zone,kind="skill"){return add(g,rounds.get(g)?.zoneOwners.get(zone),kind)}
export function beginScoreSkill(g,p){const s=rounds.get(g);if(s)s.activeSkills.set(p,(s.activeSkills.get(p)||0)+1)}
export function scoreActiveSkill(g,p){const seq=rounds.get(g)?.activeSkills.get(p);return seq?scoreSkillEpisode(g,p,"cast:"+seq):false}
// One reward per real timed skill episode, not each frame.
export function scoreSkillEpisode(g,p,episode){const s=rounds.get(g);if(!s)return false;let seen=s.skillSeen.get(p);if(!seen){seen=new Set();s.skillSeen.set(p,seen)}if(seen.has(episode))return false;seen.add(episode);return scoreEvent(g,p,"skill")}
const close=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Called at a low frequency from the game loop; existing map sight is
// supplied by the caller. No extra pathfinder and no per-actor broadcast.
export function tickScoreChase(g,dt,visible){
 const s=rounds.get(g);if(!s||g.result||!(dt>0))return;s.sample+=dt;if(s.sample<.25-1e-9)return;
 const elapsed=s.sample;s.sample=0;
 const delayed=new Set(),lostCandidates=new Set();
 for(const h of [g.ghost,g.partner].filter(Boolean)){
  const hk=keyFor(g,h);let chase=s.chase.get(hk);if(!chase){chase={target:null,confirmed:0,paid:0,lost:0};s.chase.set(hk,chase)}
  const prev=chase.position,current={x:h.x,z:h.z,floor:h.floor,world:h.worldId||0};chase.position=current;
  // Measure the host's displacement over the whole scoring interval.
  // An alternating collision/route correction can have a nonzero last-frame
  // velocity even when the hunter remains in one spot for minutes.
  const continuous=prev&&prev.floor===current.floor&&prev.world===current.world&&close(prev,current)<=20*elapsed;
  const vx=continuous?(current.x-prev.x)/elapsed:0,vz=continuous?(current.z-prev.z)/elapsed:0;
  const enabled=h.active&&h.hearts!==0&&!h.delay&&!h.stun&&!h.frozen&&!h.transit;
  const candidates=enabled?Object.entries(g.players).filter(([id,p])=>{
   if(!living(p)||p.hidden||p.hospitalHide||p.transit||p.floor!==h.floor)return false;
   const d=close(h,p),range=h.slot==null?5.4:14;if(d>range||d<.05)return false;
   const dx=p.x-h.x,dz=p.z-h.z,pursuit=(vx*dx+vz*dz)/d;
   const fleeing=((p.motionX||0)*dx+(p.motionZ||0)*dz)/d;
   const tracked=String(h.victim)===id||String(h.trail?.slot)===id;
   const front=Math.sin(h.yaw||0)*dx+Math.cos(h.yaw||0)*dz;
   return (pursuit>.35&&(tracked||front>d*.35))&&(fleeing>.15||p.running||tracked||d<3)&&visible(h,p);
  }).sort((a,b)=>Number(b[0]===chase.target)-Number(a[0]===chase.target)||close(h,a[1])-close(h,b[1])):[];
  const target=candidates[0]?.[0];
  if(target&&chase.target===target){
   chase.confirmed+=elapsed;chase.lost=0;
   if(chase.confirmed>=1){chase.paid+=elapsed;add(g,hk,"chaseSeconds",elapsed);delayed.add(target)}
  }else{
   if(chase.target){chase.lost+=elapsed;const p=g.players[chase.target];if(!living(p)){chase.target=null;chase.confirmed=chase.paid=chase.lost=0}
    else if(chase.lost>=2){if(chase.confirmed>=3&&!h.delay&&!h.stun&&!h.frozen&&(h.floor!==p.floor||close(h,p)>=5.4||!visible(h,p)))lostCandidates.add(chase.target);chase.target=null;chase.confirmed=chase.paid=chase.lost=0}}
   if(!chase.target&&target){chase.target=target;chase.confirmed=elapsed;chase.paid=chase.lost=0}
  }
 }
 for(const id of lostCandidates)if(!delayed.has(id)&&![...s.chase.values()].some(c=>c.target===id&&c.lost===0))add(g,id,"escapeChase");
 // Two hunters may independently chase one person; the survivor's
 // duration is elapsed wall-clock time, never multiplied by pursuers.
 for(const id of delayed){add(g,id,"delaySeconds",elapsed);const p=g.players[id];if(p?.job==="runner"&&p.power>0&&p.motion>.2)scoreActiveSkill(g,p)}
 return true
}
export function scoreAwards(result){
 const best=(rows,metric)=>{let winner=null,value=0;for(const p of rows??[]){const n=metric(p);if(n>value){winner=p;value=n}}return winner};
 const s=result?.survivors??[],h=result?.hunters??[];
 return [{label:"MVP ผู้รอดชีวิต",row:best(s,p=>scoreTotal(p.performance,false))},{label:"MVP ผู้ล่า",row:best(h,p=>scoreTotal(p.performance,true))},
 {label:"นักทำเควสยอดเยี่ยม",row:best(s,p=>finite(p.performance?.questPercent))},{label:"นักถ่วงเวลายอดเยี่ยม",row:best(s,p=>finite(p.performance?.delaySeconds))},
 {label:"ผู้ช่วยเหลือยอดเยี่ยม",row:best(s,p=>finite(p.performance?.rescue)+finite(p.performance?.heal))}].filter(x=>x.row);
}
