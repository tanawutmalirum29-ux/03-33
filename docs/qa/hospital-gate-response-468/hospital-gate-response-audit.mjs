// Host-only QA, no runtime policy mutation or RNG.
// Capture actual public opening event, selected goal, legal visibility,
// chase/interaction and physical arrival. Do not infer gate from later escapes.
import {hospitalCaseComplete,hospitalEscapePlans} from "../src/hospital.js";
import {exitIsOpen} from "../src/exit-opening.js";
import {ghostCanSee} from "../src/hearing.js";
import {sight} from "../src/floor.js";
import {samePhotoDimension} from "../src/world-dimension.js";
export function observeGateResponse(game){
 const g=game.ghost,events=[],samples=[],known=new Set(),escaped=new Set();
 let next=0,caseAt=null,lastSig="",lastCatch=0;
 const pos=p=>p?{x:+p.x.toFixed(2),z:+p.z.toFixed(2),floor:p.floor}:null;
 const plans=hospitalEscapePlans(game.hospital);
 const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const gateState=q=>{const same=g.floor===q.floor&&!g.worldId&&!g.transit,d=same?range(g,q):null;
   return {route:q.route,distance:d==null?null:+d.toFixed(2),sight:!!(same&&d<=28&&sight(g,q,game)),arrived:!!(same&&d<1.2&&sight(g,q,game))};};
 function tick(){
   if(!hospitalCaseComplete(game.hospital))return;
   const t=+game.team.time.toFixed(3);
   if(caseAt==null){caseAt=t;lastCatch=g.catches;events.push({time:t,event:"case",catches:g.catches,pos:pos(g)});}
   const open=plans.filter(p=>exitIsOpen(game.hospital,p.exit.route)).map(p=>p.exit.route);
   for(const id of open)if(!known.has(id)){known.add(id);events.push({time:t,event:"open",id,pos:pos(g),roam:pos(g.roam),roamRoute:g.roam?.exitRoute??null,catches:g.catches,trail:pos(g.trail),attack:g.attack?.phase??null});}
   for(const [id,p] of Object.entries(game.players))if(p.escaped&&!escaped.has(id)){escaped.add(id);events.push({time:t,event:"escape",slot:id,route:p.escapeRoute,pos:pos(g),catches:g.catches});}
   if(g.catches!==lastCatch){lastCatch=g.catches;events.push({time:t,event:"hit",catches:g.catches,pos:pos(g),open});}
   if(t+1e-6<next)return;next=t+.25;
   const seen=Object.values(game.players).filter(p=>!p.downed&&!p.eliminated&&!p.shield&&samePhotoDimension(p,g)&&ghostCanSee(g,p,game)).length;
   const mode=g.transit?"transit":g.stun||g.frozen?"stun":g.attack?"attack:"+g.attack.phase:g.shadowActive||g.shadowRush||g.dash?"skill":g.worldId?"photo":seen?"visible":g.trail?.ttl>0?"trail":g.roam?"patrol":"idle";
   const gates=plans.map(p=>gateState(p.exit));
   const s={time:t,pos:pos(g),mode,open,roam:pos(g.roam),roamRoute:g.roam?.exitRoute??null,trail:pos(g.trail),visible:seen,catches:g.catches,gates};
   const key=JSON.stringify([mode,open,s.roamRoute,s.roam,gates.map(q=>[q.route,q.sight,q.arrived])]);
   if(key!==lastSig){lastSig=key;events.push({...s,event:"state"});}
   samples.push(s);
 }
 return {tick,finish:()=>({caseAt,events,samples})};
}
