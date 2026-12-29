// Read-only QA after each actual host tick. This observer must never enter AI.
import {distance,sight} from "../src/floor.js";
import {wardCount,remainingLightStuns,lightCharge} from "../src/inventory.js";
import {scoreSnapshot} from "../src/score-system.js";
import {hospitalCaseProgress,hospitalEscapePlans} from "../src/hospital.js";
import {completedWork,dormRoutes} from "../src/dorm-quests.js";
import {exitOpeningState} from "../src/exit-opening.js";
import {hunters} from "../src/hunters.js";
import {samePhotoDimension} from "../src/world-dimension.js";
import {ghostCanSee} from "../src/hearing.js";
export function observeSurvivalBudget(game){
 let next=0,previous=new Map();const events=[],periodic=[];
 const point=p=>[+p.x.toFixed(2),+p.z.toFixed(2),p.floor];
 function tick(){
  const t=game.team.time,work=game.hospital?hospitalCaseProgress(game.hospital).done:completedWork(game);
  const route=game.hospital?hospitalEscapePlans(game.hospital).map((_,i)=>i):dormRoutes(game);
  const gate=route.map(id=>+exitOpeningState(game.hospital??game,id).elapsed.toFixed(2));
  for(const [slot,p] of Object.entries(game.players)){
   const g=hunters(game).filter(h=>h.active&&samePhotoDimension(h,p)).sort((a,b)=>distance(p,a)-distance(p,b))[0];
   const near=g?distance(g,p):Infinity;
   const status=p.eliminated?"dead":p.escaped?"escaped":p.downed?"down":"active";
   const s={slot,role:p.job,t:+t.toFixed(3),point:point(p),status,hits:p.hits,lives:p.lives,self:p.selfRevives||0,ward:wardCount(p),stuns:remainingLightStuns(p),battery:p.items.filter(q=>q.type==="light").map(q=>+lightCharge(q).toFixed(2)),skill:p.recharge,work,gate,down:p.downed?{remaining:p.downed.remaining,self:!!p.downed.self,progress:p.downed.progress}:null,near:Number.isFinite(near)?+near.toFixed(2):null,visible:!!(g&&ghostCanSee(g,p,game)),hunter:g?point(g):null,attack:g?.attack?.phase??null,score:scoreSnapshot(game,p)};
   const prev=previous.get(slot);
   if(!prev||["status","hits","lives","self","ward","stuns","work"].some(k=>prev[k]!==s[k]))events.push(s);
   previous.set(slot,s);if(t+1e-8>=next)periodic.push(s);
  }
  if(t+1e-8>=next)next+=2;
 }
 return {tick,finish:()=>({events,periodic})};
}
