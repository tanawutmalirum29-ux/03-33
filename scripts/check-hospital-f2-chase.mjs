// Start a visible chase at the front of every through-room. No forced
// target or speed override. Use sprint inputs and the normal AI hunter.
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {hospitalPlans,hospitalClear,F2} from "../src/hospital-plan.js";
import {ghostCanSee} from "../src/hearing.js";
const plan=hospitalPlans[F2],dt=.025;
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
let seed=295384;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
for(const r of plan.rooms){
  const rear=plan.doors.find(d=>d.roomCode===r.code&&d.w>d.d&&d.z!==r.front);
  if(!rear)continue;
  for(const ghostType of ["warden","doll","blackout"]){
    const g=newGame([0],{map:"hospital",questEnabled:true,ghostType}),p=g.players[0],a=g.ghost;
    Object.assign(a,r.entry,{active:true,wakeRemaining:0});
    Object.assign(p,r.spawn);
    assert(ghostCanSee(a,p,g)&&a.slot===null);
    const goal={x:rear.x,z:rear.z+r.dir*.86,floor:F2};
    const escape={...goal,x:goal.x+Math.sign(r.x-rear.x)*2.7};
    let steps=0,nearest=dist(p,a),crossed=false,through=false,trail=false;
    for(;steps<240&&!g.result&&!a.catches&&!through;steps++){
      const n=hospitalWaypoint(p,crossed?escape:goal,g);
      assert(n,r.code);
      const yaw=Math.atan2(p.x-n.x,p.z-n.z);
      const forward=Math.min(1,dist(p,n)*8);
      step(g,{0:{yaw,pitch:0,forward,right:0,run:true,light:false}},dt);
      for(const who of [a,p])assert(who.floor===F2&&hospitalClear(who.x,who.z,F2,g),r.code);
      nearest=Math.min(nearest,dist(p,a));trail||=!!a.trail;
      crossed||=(p.z-rear.z)*r.dir>.65;
      through||=(a.z-rear.z)*r.dir>.23;
    }
    console.log(JSON.stringify({room:r.code,ghostType,trail,crossed,through,caught:a.catches,steps,nearest:+nearest.toFixed(2),x:p.x,z:p.z,hunterX:a.x,hunterZ:a.z}));
  }
}
