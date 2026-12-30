import {distance,sight} from "../src/floor.js";
import {ghostCanSee} from "../src/hearing.js";
import {attackRules,attackYaw,meleeBarrierBlocked} from "../src/ghost-combat.js";
import {cursedDollStatus,cursedDollsFor} from "../src/cursed-doll.js";
export function observeRoleAttack(game){
 const g=game.ghost, attacks=[],dolls=[],events=[];let seq=0,attack=null,prev=null,priorDoll="",next=20,place=0,swap=0;
 const position=p=>({x:p.x,z:p.z,floor:p.floor});
 function tick(){
  let time=game.team.time;
  const people=Object.entries(game.players).filter(([,p])=>!p.eliminated&&!p.downed&&!p.escaped&&!p.hidden&&!p.shield&&ghostCanSee(g,p,game));
  const state=()=>({time,position:position(g),yaw:g.yaw,visible:people.map(([slot,p])=>({slot,...position(p),d:distance(g,p),bearing:attackYaw(g,p),vx:p.motionX,vz:p.motionZ,barrier:meleeBarrierBlocked(game,g,p)}))});
  if(g.attackSeq!==seq){seq=g.attackSeq;attack={seq,previous:prev,start:state(),bearing:g.attack?.yaw,contact:null};attacks.push(attack);}
  if(attack&&g.attack?.phase==="recovery"&&!attack.contact){attack.contact={...state(),outcome:g.attack.outcome};}
  prev=state();
  if(g.type==="cursedDoll"&&time>=next){next=time+.5;
   const status=cursedDollStatus(game,g),props=cursedDollsFor(game,g),key=JSON.stringify({status,props});
   if(key!==priorDoll){dolls.push({time,pos:position(g),status,props,visible:people.length,trail:g.trail?position(g.trail):null,noises:g.noises?.filter(x=>x.ttl>0).map(x=>x.kind),search:!!g.search});priorDoll=key;}
  }
  if((g.cursedPlaceSeq||0)!==place||(g.cursedSwapSeq||0)!==swap){place=g.cursedPlaceSeq||0;swap=g.cursedSwapSeq||0;events.push({time,place,swap,pos:position(g)});}
 }
 return {tick,finish:()=>({attacks,dolls,events})};
}
