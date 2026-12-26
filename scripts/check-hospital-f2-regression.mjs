// Compare against the exact PR head used as input, not a moving branch.
import {pathToFileURL} from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
import * as post from "../src/hospital-plan.js";
import * as candidate from "../src/game.js";
const baseline=path.resolve(process.argv[2]);
const before=await import(pathToFileURL(path.join(baseline,"src/hospital-plan.js")));
const previous=await import(pathToFileURL(path.join(baseline,"src/game.js")));
for(const f of [post.B,post.F1])assert.deepEqual(post.hospitalPlans[f],before.hospitalPlans[f]);
const base=before.hospitalPlans[post.F2],current=post.hospitalPlans[post.F2];
assert.equal(current.rooms.length,base.rooms.length);
for(const r of current.rooms){
  const original=base.rooms[r.id];
  for(const k of ["id","code","floor","name","x","z","d","dir","front","entry","station","warp","spawn","bedsideBell"])
    assert.deepEqual(r[k],original[k],r.code+" "+k);
  if(!["F2-039","F2-040"].includes(r.code))assert.equal(r.w,original.w);
  assert.deepEqual(r.hides.map(q=>q.id),original.hides.map(q=>q.id));
}
for(const [i,original] of base.spots.entries()){
  for(const k of ["id","kind","roomCode","door"])assert.deepEqual(current.spots[i][k],original[k],"spot "+original.id+" "+k);
}
assert.equal(current.spots.length,base.spots.length+6);
for(const k of ["grounds","outlines","hospitalFeeds","cores","shafts","elevators"])assert.deepEqual(post[k],before[k]);
const start=(source,n,seed)=>{
  const original=Math.random;
  try{
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    return source.newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:8});
  }finally{Math.random=original;}
};
for(let n=1;n<=8;n++)for(const seed of [4,6,219,12345]){
  const a=start(previous,n,seed),b=start(candidate,n,seed);
  for(const key of ["drops","fuses","seconds","players","ghost","hospital"])assert.deepEqual(b[key],a[key],key);
}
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
