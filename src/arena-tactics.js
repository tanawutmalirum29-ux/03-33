// Offline exhibition policy. The caller supplies only the current visible
// opponent. Movement, charges, collision and damage still run in game.step.
import {guardCanStun,GUARD_DASH} from "./abilities.js";
import {magicianReady,magicianInvisible} from "./magician.js";
import {noviceBotReady} from "./novice-field.js";
import {dormClear} from "./dorm-path.js";
import {distance} from "./floor.js";
import {goldProtected} from "./ghost-perks.js";
import {dashProtected} from "./ghost-powers.js";

function lane(game,p,yaw,length){
  for(let d=.12;d<length+.12;d+=.12){
    if(!dormClear(game,p.x-Math.sin(yaw)*d,p.z-Math.cos(yaw)*d,p.floor))return d-.12;
  }
  return length;
}
export function specialistDefense(game,p,g){
  const d=distance(p,g),yaw=Math.atan2(p.x-g.x,p.z-g.z);
  const input={yaw,pitch:0,forward:0,right:0};
  if(p.guardDash)return {...input,yaw:p.guardDash.yaw};
  // Spend a limited charge only when it will actually catch the hunter.
  if(noviceBotReady(game,p))return {...input,skill:true,forward:lane(game,p,yaw+Math.PI,.6)>=.6?-1:0};
  if(p.job==="guard"&&guardCanStun(game,{...p,yaw})&&lane(game,p,yaw,d)>=d-GUARD_DASH.contact)
    return {...input,skill:true};
  // Send the decoy down the escape lane and cut away from its heading.
  if(magicianReady(game,p)&&!p.work&&!p.exitPose){
    const away=yaw+Math.PI;
    const heading=[away,away+1.2,away-1.2].map(a=>({a,clear:lane(game,p,a,2.4)}))
      .sort((a,b)=>b.clear-a.clear)[0].a;
    const right=lane(game,p,heading-Math.PI/2,1)>lane(game,p,heading+Math.PI/2,1)?1:-1;
    return {...input,yaw:heading,skill:true,right};
  }
  // Read the committed dash bearing, then strafe toward the longer open
  // lane. Don't burn wards against a protected travelling dash.
  if(g.dash&&g.dash.phase!=="impact"){
    const a=g.dash.yaw,dx=p.x-g.x,dz=p.z-g.z;
    if(dx*Math.sin(a)+dz*Math.cos(a)>0&&Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<1.65){
      const left=lane(game,p,a+Math.PI/2,2),right=lane(game,p,a-Math.PI/2,2);
      if(Math.max(left,right)>.65)return {...input,yaw:a,right:right>left?1:-1,skill:p.job==="runner"&&!p.recharge};
    }
  }
  // Leave the decoy to draw pursuit. Sprint out of a protected hunter's
  // reach instead of revealing the real body with a flashlight.
  if(magicianInvisible(p)||dashProtected(g)||goldProtected(g))return {flee:true};
  return null;
}
