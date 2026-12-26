// Compare against the exact PR head used as input, not a moving branch.
import {pathToFileURL} from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
import * as post from "../src/hospital-plan.js";
import * as candidate from "../src/game.js";
const baseline=path.resolve(process.argv[2]);
const before=await import(pathToFileURL(path.join(baseline,"src/hospital-plan.js")));
const previous=await import(pathToFileURL(path.join(baseline,"src/game.js")));
for(const f of post.levels){
  const a=before.hospitalPlans[f],b=post.hospitalPlans[f];
  if(f!==post.B)assert.deepEqual(b,a);
  else{
    for(const k of ["rooms","doors","ports","devices","spots","pools"])assert.deepEqual(b[k],a[k],k);
    assert.deepEqual(b.bays.map(({x,z})=>({x,z})),a.bays);
    const parking=p=>p.props.filter(q=>!q.roomName);
    assert.deepEqual(parking(b),parking(a));
    for(const r of b.rooms){
      const edge=p=>{const t=p.props.find(t=>t.kind==="station"&&t.roomName===r.name);return t.z-r.dir*t.d/2;};
      assert(Math.abs(edge(a)-edge(b))<1e-6);
    }
  }
}
for(const k of ["outlines","hospitalFeeds","cores","shafts","elevators"])assert.deepEqual(post[k],before[k]);
const play=({newGame,step},count,ghostType,seed)=>{
  let x=seed;const random=Math.random;
  Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
  try{
    const slots=Array.from({length:count},(_,i)=>i);
    const careers=Object.fromEntries(slots.map(i=>[i,["runner","medic","blind","guard"][i]]));
    const g=newGame(slots,{map:"dorm",investigation:true,ghostType,careers,botSlots:slots,rescuePilot:true,questEnabled:true});
    const spawn={x:g.ghost.x,z:g.ghost.z,floor:g.ghost.floor};
    let firstCatch=null,active=null,i=0;
    for(;i<30122&&!g.result;i++){
      step(g,{},.025);
      if(g.ghost.catches&&firstCatch==null)firstCatch=(i+1)/40;
      if(g.ghost.active&&active==null)active=(i+1)/40;
    }
    assert(g.result&&!g.hospital&&!g.questEnabled);
    return {count,ghostType,seed,result:g.result,elapsed:i/40,firstCatch,active,catches:g.ghost.catches,spawn};
  }finally{Math.random=random;}
};
for(const n of [1,2,4])for(const type of ["warden","doll","blackout"])for(const seed of [4,6]){
  const a=play(previous,n,type,seed),b=play(candidate,n,type,seed);
  assert.deepEqual(b,a);
  console.log(JSON.stringify(b));
}
