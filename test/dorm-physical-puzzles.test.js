import { nextDuct } from "../src/dorm-vent.js";
import test from "node:test";
import assert from "node:assert/strict";
import { boardFor, advanceBoard, press, puzzleView } from "../src/dorm-puzzles.js";
import { tasks } from "../src/dorm-quests.js";

const game={order:[308,310,311],dorm:{spares:6,power:0,done:[]}};
const ids=["tools","breaker","roll","footage","photo","bell1","safe","unlock","tape","report","front","fire"];
// Solve the public interface with exactly the same permitted inputs (a single
// gesture/step). For concealed memory tasks observe the normal timed display.
function solve(id){
  const b=boardFor(game,id);
  let phase=-1,steps=0,elapsed=0,seen={},echo=[],pulse=-1;
  while(!b.finished&&steps<400&&elapsed<80){
    const v=puzzleView(game,b,1);
    if(v.phaseIndex!==phase){phase=v.phaseIndex;seen={};echo=[];pulse=-1;}
    if(v.type==="pairs")v.buttons.forEach((x,i)=>{if(x!=="?")seen[i]=x;});
    if(v.type==="echo"&&v.pulse>=0&&v.pulse!==pulse)echo.push(v.pulse);
    pulse=v.pulse;
    let i=-1;
    const free=j=>!v.marks.includes(j);
    if(!v.busy)switch(v.type){
      case "vent":i=nextDuct(v);break;
      case "combination":i=v.position===v.targets[v.count]?2:1;break;
      case "match":i=v.buttons.findIndex((s,j)=>free(j)&&v.readout.endsWith(s));break;
      case "circuit":i=!v.turns?0:v.turns.findIndex((n,j)=>n!==v.goal[j]);if(v.turns&&i<0)i=v.turns.length;break;
      case "register":{const {source,records}=v.ledger;const record=records.find(r=>r.name===source.name);i=!record?1:record.room===source.room?0:2;break;}
      case "frames":case "splice":i=v.buttons.indexOf([...v.buttons].sort()[v.count]);break;
      case "pairs":{
        const up=v.buttons.findIndex((s,j)=>free(j)&&s!=="?");
        if(up>=0)i=v.buttons.findIndex((s,j)=>j!==up&&free(j)&&seen[j]===seen[up]);
        else i=v.buttons.findIndex((s,j)=>free(j)&&seen[j]&&v.buttons.some((_,k)=>k!==j&&free(k)&&seen[k]===seen[j]));
        if(i<0)i=v.buttons.findIndex((s,j)=>free(j)&&s==="?"&&!seen[j]);
        break;
      }
      case "echo":i=echo[v.count]??3;break;
      case "keypad":i=v.count===3?11:v.buttons.indexOf(game.order.map(x=>x%10).join("")[v.count]);break;
      case "pins":i=v.pins.findIndex((n,j)=>n!==v.goal[j]);break;
      case "tune":i=v.strength===100?4:v.phaseIndex?1:2;break;
      case "timing":if(Math.abs(v.needle-v.goal)<=5)i=0;break;
      case "balance":i=v.pressure===v.goal?2:v.pressure>v.goal?0:1;break;
    }
    if(i>=0){
      const kind=v.gestures[i];
      const gesture={kind};
      if(kind==="lift"||kind==="turn")gesture.direction=v.type==="tune"&&i<2?-1:1;
      const before=b.step;
      press(game,b,i,gesture);
      assert.equal(b.step,before+1,id+" valid action");
      steps++;
    }
    advanceBoard(b,.025);elapsed+=.025;
  }
  assert.ok(b.finished,id+" solved from public work view");
  return {step:b.step,phase:b.phaseIndex,total:b.plan.length,zone:b.zone};
}
for(const id of [...ids,...Object.keys(tasks).filter(id=>id.startsWith("audit")||id==="frontKey"||id==="roofRelay")])test("active physical puzzle completes from public view: "+id,()=>{
  const result=solve(id);
  assert.ok(result.step>=4);
  assert.equal(result.phase,result.total-1);
  assert.ok(result.total>=2);
  if(id==="roll")assert.equal(result.step,20,"all twenty unique ledger judgments");
  if(id==="footage"||id==="tape")assert.ok(result.step>18,"18 clips plus actual alignment operations");
  if(id==="breaker")assert.equal(result.zone,0,"chosen breaker zone survives continuity-test and return-wire stages");
});
test("gesture input cannot set target, extra displacement, wrong mechanism, or invalid detent",()=>{
  const b=boardFor(game,"breaker");
  for(const malformed of [{kind:"dock"},{kind:"tap",direction:10},{kind:"tap",complete:true},null,[]]){
    assert.equal(press(game,b,0,malformed),false);assert.equal(b.step,0);
  }
  assert.equal(press(game,b,0,{kind:"tap"}),false);assert.equal(b.zone,0);
  const before=b.turns.slice();
  for(const invalid of [{kind:"turn",direction:0},{kind:"turn",direction:4},{kind:"turn",direction:1,target:99},{kind:"lift",direction:1}]){
    press(game,b,0,invalid);assert.deepEqual(b.turns,before);assert.equal(b.step,1);
  }
  press(game,b,0,{kind:"turn",direction:-1});
  assert.equal(b.turns[0],(before[0]+3)%4);
  assert.deepEqual(b.turns.slice(1),before.slice(1));
});
test("tap/keyboard path is still one reversible operation; marked pieces cannot be resubmitted",()=>{
  const b=boardFor(game,"tools"),v=puzzleView(game,b,1);
  const i=v.buttons.findIndex(s=>v.readout.endsWith(s));
  press(game,b,i);
  assert.equal(b.step,1);
  press(game,b,i,{kind:"dock"});
  assert.equal(b.step,1);
  assert.equal(b.chosen.length,1);
});

test("ledger uses independent public source and record entries with all three outcomes; no forged row advance",()=>{
  const b=boardFor(game,"roll"),outcomes=new Set(),seen=new Set();
  while(!b.finished){
    const v=puzzleView(game,b,1),{source,records}=v.ledger;
    const record=records.find(r=>r.name===source.name);
    const answer=!record?1:record.room===source.room?0:2;
    assert.equal(records.length,4);
    assert.equal(v.marks.length,0);
    assert.ok(!Object.hasOwn(v.ledger,"answer"));
    seen.add(source.room+":"+source.name);
    outcomes.add(answer);
    const before=b.step;
    press(game,b,answer,{kind:"tap",row:99});
    assert.equal(b.step,before);
    press(game,b,answer);
  }
  assert.equal(seen.size,20);
  assert.deepEqual([...outcomes].sort(),[0,1,2]);
});
