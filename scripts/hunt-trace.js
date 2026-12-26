// Optional offline benchmark diagnostics. Never used by the playable game.
import { distance } from "../src/floor.js";
import { ghostCanSee } from "../src/hearing.js";
import { botSpeed } from "../src/hunt.js";
import { onStair } from "../src/stairs.js";
const rounded=n=>Math.round(n*100)/100;
export function huntTrace(game,dt=.025){
 let prev=null,lastNoise=0,stuck=0,stuckEvents=[],lastStuck=null;
 const data={active:0,stopped:0,stun:0,beam:0,recovering:0,route:0,trail:0,visible:0,roam:0,stationary:0,
  expiredFar:0,reachedClues:0,heard:0,farNewClues:0,stairs:0,stuckRoute:0,stuckTrail:0,highestStuck:0};
 return {
  tick(t){
   const g=game.ghost;if(!g.active)return;
   data.active+=dt;
   if(g.delay){data.recovering+=dt;data.stopped+=dt;}
   else if(g.stun){data.stun+=dt;data.stopped+=dt;}
   else if(g.frozen){data.beam+=dt;data.stopped+=dt;}
   else {
    if(g.routeTo)data.route+=dt;
    if(onStair(g))data.stairs+=dt;
    if(g.trail)data.trail+=dt;else if(!g.routeTo&&!g.search)data.roam+=dt;
    if(Object.values(game.players).some(p=>!p.shield&&!p.downed&&ghostCanSee(g,p,game)))data.visible+=dt;
    if(g.motion<.04){
     data.stationary+=dt;stuck+=dt;
     if(g.routeTo)data.stuckRoute+=dt;
     if(g.trail)data.stuckTrail+=dt;
     if(stuck>=1&&!lastStuck){lastStuck={at:rounded(t),x:rounded(g.x),z:rounded(g.z),floor:g.floor,route:g.routeTo?.id,trail:g.trail?{x:rounded(g.trail.x),z:rounded(g.trail.z),floor:g.trail.floor}:null};}
    }else{
     if(lastStuck){stuckEvents.push({...lastStuck,duration:rounded(stuck)});lastStuck=null;}
     data.highestStuck=Math.max(stuck,data.highestStuck);stuck=0;
    }
   }
   if(g.noiseSeq!==lastNoise){data.heard+=g.noiseSeq-lastNoise;lastNoise=g.noiseSeq;
    if(g.trail){
     const d=distance(g,g.trail), visible=Object.values(game.players).some(p=>!p.shield&&!p.downed&&ghostCanSee(g,p,game));
     if(!visible&&Number.isFinite(d)&&d>botSpeed(game)*g.trail.ttl)data.farNewClues++;
    }
   }
   if(prev&&!g.trail&&!g.delay&&!g.stun&&!g.frozen){
     const d=distance(g,prev);
     if(d<.15)data.reachedClues++;
     else if(prev.ttl<=dt+.001)data.expiredFar++;
   }
   prev=g.trail?{...g.trail}:null;
  },
  finish(){
   if(lastStuck)stuckEvents.push({...lastStuck,duration:rounded(stuck)});
   data.highestStuck=Math.max(stuck,data.highestStuck);
   return {...Object.fromEntries(Object.entries(data).map(([k,v])=>[k,rounded(v)])),longestStalls:stuckEvents.sort((a,b)=>b.duration-a.duration).slice(0,5)};
  }
 };
}
