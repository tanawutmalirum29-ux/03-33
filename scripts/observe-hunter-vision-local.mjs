// Read-only QA observer, never imported by runtime AI. Samples each 0.25s
// after host simulation; does not change state or consume RNG.
import {ghostCanSee,hunterVisible} from "../src/hearing.js";
import {distance,sight} from "../src/floor.js";
import {samePhotoDimension} from "../src/world-dimension.js";
import {hospitalCaseComplete} from "../src/hospital.js";
import {exitIsOpen} from "../src/exit-opening.js";
export function observeHunterBottlenecks(game){
 const g=game.ghost,totals={},stalls=[],trace=[],events=[],opportunities={},soundKinds={};let seenNoise=0;
 let next=0,last=null,start=null,prevCatches=0,prevPhase=null,prevOpen=-1;
 const pos=p=>({x:+p.x.toFixed(2),z:+p.z.toFixed(2),floor:p.floor});
 function tick(){
   const time=game.team.time;if(time+1e-6<next)return;next+=.25;
   const phase=game.hospital?(hospitalCaseComplete(game.hospital)?"exit":"work"):(game.dorm.done.includes("report")?"exit":"work");
   const exits=game.hospital?Object.keys(game.hospital.exitOpenings||{}).filter(id=>exitIsOpen(game.hospital,+id)).length:Number(game.dorm.done.includes("front"))+Number(game.dorm.done.includes("rear"));
   const photo=!!g.worldId,active=g.active&&!g.wakeRemaining&&g.hearts!==0;
   const people=Object.values(game.players).filter(p=>!p.downed&&!p.eliminated&&!p.escaped&&!p.shield&&samePhotoDimension(p,g));
   const visible=photo?[]:people.filter(p=>ghostCanSee(g,p,game));
   const near=photo?null:Math.min(Infinity,...people.filter(p=>p.floor===g.floor).map(p=>Math.hypot(g.x-p.x,g.z-p.z)));
   if(!photo&&active&&!g.stun&&!g.frozen&&!g.attack){
     const f={x:Math.sin(g.yaw),z:Math.cos(g.yaw)};
     const actual=people.filter(p=>{const d=distance(g,p);return p.floor===g.floor&&d>5.4&&d<=25&&((p.x-g.x)*f.x+(p.z-g.z)*f.z)/d>=Math.cos(Math.PI/4)&&hunterVisible(g,p,game)&&sight(g,p,game);});
     if(!visible.length&&actual.length){
       const dist=Math.min(...actual.map(p=>distance(g,p)));
       const key=phase+":"+(dist<=10?"5.4-10":dist<=15?"10-15":"15-25");opportunities[key]=(opportunities[key]||0)+.25;
     }
   }
   for(const e of g.noises??[]){if(e.id>seenNoise){soundKinds[e.kind]=(soundKinds[e.kind]||0)+1;seenNoise=Math.max(seenNoise,e.id);}}

   const moved=last&&last.floor===g.floor?Math.hypot(g.x-last.x,g.z-last.z):0;
   const mode=!active?"inactive":g.stun||g.frozen?"stun":g.transit?"transit":g.attack?"attack:"+g.attack.phase:g.osmanPhoto||photo?"photo":g.dash||g.shadowActive||g.shadowReform?"skill":g.wardrobeSearch||g.doorPush||g.breakWall||g.vault?"interaction":visible.length?"visible":g.trail?.ttl>0?"trail":g.roam?"patrol":"idle";
   const key=phase+":"+mode;const a=totals[key]??={seconds:0,distance:0,stationary:0,nearUnseen:0};
   a.seconds+=.25;a.distance+=moved;if(moved<.025)a.stationary+=.25;
   if(!visible.length&&Number.isFinite(near)&&near<=5.4)a.nearUnseen+=.25;
   const shouldMove=["patrol","trail","visible","idle"].includes(mode)&&active;
   if(shouldMove&&moved<.025){
     if(!start||start.mode!==mode||start.pos.floor!==g.floor)start={at:time,mode,pos:pos(g),roam:g.roam?pos(g.roam):null,trail:g.trail?pos(g.trail):null};
     if(time-start.at>=3&&(!start.last||time-start.last>=5)){stalls.push({...start,until:time,near:Number.isFinite(near)?+near.toFixed(2):null});start.last=time;}
   }else start=null;
   if(prevPhase!==phase||prevOpen!==exits||prevCatches!==g.catches){events.push({time:+time.toFixed(2),phase,exits,catches:g.catches,pos:pos(g)});prevPhase=phase;prevOpen=exits;prevCatches=g.catches;}
   if(trace.length===0||time-trace.at(-1).time>=1){trace.push({time:+time.toFixed(2),phase,exits,mode,pos:pos(g),visible:visible.length,near:Number.isFinite(near)?+near.toFixed(1):null,moved:+moved.toFixed(3),roam:g.roam?pos(g.roam):null,trail:g.trail?pos(g.trail):null,stun:g.stun||0,hearts:g.hearts,catches:g.catches});}
   last=pos(g);
 }
 return {tick,finish:()=>({totals,stalls,events,trace,opportunities,soundKinds})};
}
