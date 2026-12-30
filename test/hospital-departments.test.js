import test from "node:test";
import assert from "node:assert/strict";
import {B,F1,F2,ROOF,levels,hospitalPlans,hospitalPlan,hospitalClear,closedDoors} from "../src/hospital-plan.js";
import {roofRoom} from "../src/hospital-roof-finish.js";
import {newGame,step} from "../src/game.js";
import {hospitalPassable,sight} from "../src/floor.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";

const service={
  [B]:[],[F1]:[1,4,5,8],[F2]:[1,2,8,9,10,11,12,14,17,36,45,46,47],[ROOF]:[1,2,4,5,6,7]
};
const near=(a,b)=>Math.abs(a-b)<1e-6;
const sides=[-1,1];

test("one partition or operable leaf covers every metre of each of the 133 enclosed rooms",()=>{
  let enclosed=0;
  for(const f of levels){
    const {rooms,walls,doors,spots}=hospitalPlans[f];
    assert.deepEqual(rooms.filter(r=>r.service).map(r=>r.id+1),service[f]);
    assert.deepEqual(spots.filter(q=>q.kind==="door").map(q=>q.door).sort(),doors.map(d=>d.id).sort());
    for(const r of rooms){
      if(r.style==="lobby")continue;
      enclosed++;
      for(const axis of ["x","z"])for(const s of sides){
        const horizontal=axis==="x",across=horizontal?"z":"x";
        const length=horizontal?"w":"d",depth=horizontal?"d":"w";
        const pos=r[across]+s*r[depth]/2,lo=r[axis]-r[length]/2,hi=r[axis]+r[length]/2;
        const parts=[];
        for(const b of [...walls,...doors]){
          if(b.edge||!near(b[across],pos)||!near(b[depth],.17))continue;
          const a=Math.max(lo,b[axis]-b[length]/2),end=Math.min(hi,b[axis]+b[length]/2);
          if(end-a<1e-6)continue;
          if(b.id)assert(r.doors.includes(b.id),r.code+" unexpected "+b.id);
          parts.push([a,end]);
        }
        if(!horizontal&&f===F2&&r.z===34&&near(Math.abs(pos),3.15)){
          // The actual notch wall, not a second coincident room wall.
          const edge=walls.find(w=>w.edge&&near(w.x,Math.sign(pos)*3)&&near(Math.abs(w.sin),1));
          assert(near(edge.d/2+Math.abs(edge.x),Math.abs(pos))&&edge.z-edge.w/2<=lo&&edge.z+edge.w/2>=hi);
          parts.push([lo,hi]);
        }
        let cursor=lo;
        for(const [a,end] of parts.sort((a,b)=>a[0]-b[0])){
          assert(near(cursor,a),r.code+" gap or overlap at "+across+"="+pos+" "+cursor+" to "+a);
          cursor=end;
        }
        assert(near(cursor,hi),r.code+" missing return");
      }
    }
  }
  assert.equal(enclosed,133);
});

test("every leaf blocks both roles and sight in either direction until opened, including the entrance",()=>{
  let crossings=0;
  const active=newGame([0],{map:"hospital"}).hospital;
  assert.equal(levels.reduce((n,f)=>n+hospitalPlans[f].doors.length,0),160);
  for(const f of levels)for(const d of hospitalPlan(active,f).doors){
    for(const type of ["warden","shadow"]){
      const g=newGame([0,1],{map:"hospital",ghostSlot:1,ghostType:type});
      Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
      const axis=d.w>d.d?"z":"x";
      const at=t=>({x:d.x,z:d.z,floor:f,[axis]:d[axis]+t});
      for(const slot of type==="warden"?[0,1]:[1])for(const s of sides){
        const p=slot?g.ghost:g.players[0],a=at(-s*.85),b=at(s*.85);
        Object.assign(slot?g.players[0]:g.ghost,{x:0,z:0,floor:f===F1?F2:F1});
        for(const closed of [true,false]){
          g.hospital.closed[d.id]=closed;
          assert.equal(sight(a,b,g),!closed,d.id);
          assert.equal(hospitalPassable(a,b,closedDoors(g,f)),!closed,d.id);
          Object.assign(p,a);
          const yaw=Math.atan2(a.x-b.x,a.z-b.z);
          for(let i=0;i<45&&(p[axis]-d[axis])*s<.72;i++){
            step(g,{[slot]:{yaw,pitch:0,forward:1,right:0,run:true}},.025);
            assert(p.floor===f&&hospitalClear(p.x,p.z,f,g),d.id);
          }
          const travelled=(p[axis]-d[axis])*s;
          assert(closed?travelled<=-.31&&travelled>-.51:travelled>=.72,d.id+" "+type+" "+slot+" "+travelled);
          crossings++;
        }
      }
    }
  }
  assert.equal(crossings,150*3*2*2);
});

test("every marked cross passage has clear mouths and a straight route for both controllers",()=>{
  const g=newGame([0],{map:"hospital"});
  for(const f of levels){
    const plan=hospitalPlans[f];
    assert.equal(plan.passages.length,[3,4,9,1][f-B]);
    for(const q of plan.passages){
      assert(q.w>=1.2&&q.d>0,q.from);
      for(const s of sides){
        const a={x:q.x,z:q.z+s*(q.d/2+.46),floor:f},b={...a,z:q.z-s*(q.d/2+.46)};
        assert(hospitalPassable(a,b,closedDoors(g,f)),q.from);
        assert.equal(hospitalWaypoint(a,b,g),b,q.from);
      }
    }
    for(const r of plan.rooms.filter(r=>r.service)){
      const a={...r.service,z:r.z},b=r.links[1];
      assert(hospitalPassable(a,b,closedDoors(g,f)),r.code);
    }
  }
});

test("the store and ENT bays have a full step between desk and refuge, and grocery aisles are real",()=>{
  const plan=hospitalPlans[F1];
  for(const i of [38,48]){
    const r=plan.rooms[i-1],s=r.hides[0].shelter;
    const body=plan.props.find(q=>q.x===s.x&&q.z===s.z);
    const desk=plan.props.find(q=>q.roomName===r.name&&q.kind==="station");
    assert(Math.hypot(Math.abs(body.x-desk.x)-(desk.w+body.w)/2,Math.abs(body.z-desk.z)-(desk.d+body.d)/2)>1.15);
  }
  const store=plan.rooms[23];
  assert.equal(plan.props.filter(q=>q.roomName===store.name&&q.model==="grocery").length,3);
  for(const u of [-2.63,0,2.92])assert(hospitalPassable({...store.spawn,x:store.x+u,z:store.z-1.7},{...store.spawn,x:store.x+u,z:store.z+1.7},[]));
});

test("roof service runs are overhead in the renderer and leave an unobstructed walk underneath",()=>{
  const plan=hospitalPlans[ROOF];
  for(const [i,width,underside] of [[5,15.63,2.6115],[6,15.05,2.6975]]){
    const r=plan.rooms[i],parts=[];
    roofRoom({box:(x,y,z,w,h,d)=>parts.push({x,y,z,w,h,d}),part:()=>{}},r,plan,()=>{},()=>{});
    const run=parts.find(p=>near(p.w,width));
    assert(run,r.code);
    const low=Math.min(...parts.filter(p=>near(p.z,run.z)&&near(p.y,run.y)).map(p=>p.y-p.h/2));
    assert(near(low,underside),r.code);
    assert(hospitalPassable({...r.spawn,z:run.z-.9},{...r.spawn,z:run.z+.9},[]),r.code);
  }
});

test("former gaps resolve to either one partition or an explicitly measured crossing",()=>{
  for(const [f,total] of [[B,13],[F1,22],[F2,37]]){
    const {rooms,passages}=hospitalPlans[f];
    let adjacent=0;
    for(const left of rooms){
      const right=rooms.filter(b=>b.x>left.x&&Math.abs(left.z-b.z)<1).sort((a,b)=>a.x-b.x)[0];
      if(!right)continue;
      const gap=right.x-left.x-(left.w+right.w)/2;
      if(gap>5)continue; // main approaches, escape gate and the external notch
      const cut=passages.find(v=>v.from===left.code&&v.to===right.code);
      assert(near(gap,cut?cut.w+.17:0),left.code+" to "+right.code);
      // The original 4 x 5 clinic rows on each floor were already joined.
      if((f===F1&&left.id>=29&&right.id>=29)||(f===F2&&left.id>=40&&right.id>=40))continue;
      adjacent++;
    }
    assert.equal(adjacent,total);
  }
  const plan=hospitalPlans[ROOF],source=plan.rooms[3],store=plan.rooms[8];
  const start={x:33,z:source.z+source.d/2+.34,floor:ROOF};
  const end={x:33,z:store.front-.34,floor:ROOF};
  assert(near(store.front-(source.z+source.d/2)-.17,5.83));
  assert(hospitalPassable(start,end,[]));
  assert(hospitalPassable(end,store.entry,[]));
});
