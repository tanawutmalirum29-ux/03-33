import test from "node:test";
import assert from "node:assert/strict";
import { questView,questBotRequest } from "../src/quest-work.js";
import { newGame, step, RULES } from "../src/game.js";
import { pendingClue, clueText, CLUE_TOTAL, SOLO_CLUE_TOTAL, COMPACT_CLUE_TOTAL, STANDARD_CLUE_TOTAL, nextValve, huntPressure } from "../src/investigation.js";
import { actionAt, interact, mission } from "../src/story.js";
import { desk, clear } from "../src/floor.js";
import { hideable, storageFor, opened } from "../src/storage.js";
import { addItem, pickUpDrop } from "../src/inventory.js";
function stand(p,number){
  const r=desk(number),cabinet=!hideable(number);
  Object.assign(p,{floor:Math.floor(number/100),x:r.wing+r.side*(cabinet?4:4.6),z:r.z-(cabinet?1.65:0),
    pitch:storageFor(number)==="lowerDrawers"?-1.15:-.6,yaw:0});
}
function complete(g,p){
  const slot=Number(Object.keys(g.players).find(k=>g.players[k]===p));
  interact(g,p);
  for(let n=0;questView(g,p)&&n<2400;n++)step(g,{[slot]:{yaw:p.yaw,pitch:p.pitch,forward:0,right:0,run:false,light:false,use:questBotRequest(g,p)}},.025);
  assert.equal(questView(g,p),null);
}
const make=(seed,slots,opts)=>{
  const old=Math.random;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  try{return newGame(slots,{investigation:true,...opts});}finally{Math.random=old}
};
test("real investigation gates four phases, only current room advances, and clues don't fill inventory",()=>{
  for(const slots of [[0],[0,1],[0,1,2],[0,1,2,3]]){
    const game=make(41,slots,{}),p=game.players[0]; game.installed=2; game.ghost.active=false;game.ghost.delay=9999;
    for(const stage of ["bells","key","evidence","water"]){
      game.stage=stage;
      let clue=pendingClue(game);
      assert(clue&&mission(game,p).hint.includes(String(clue.room)));
      const size=p.items.length;
      // Attempt the objective before collecting its clue: host won't advance.
      if(stage==="bells"){
        const b=desk(game.order[0]);Object.assign(p,{floor:3,x:b.wing+b.side*4.6,z:b.z,pitch:0});
        assert.equal(actionAt(game,p)?.kind,"locked");interact(game,p);assert.equal(game.rung,0);
      }
      while((clue=pendingClue(game))){
        stand(p,clue.room);
        if(!opened(game,storageFor(clue.room),clue.room)){
          assert.equal(actionAt(game,p)?.kind,"toggle",String(clue.room));interact(game,p);
        }
        assert.equal(actionAt(game,p)?.kind,"clue",String(clue.room));
        const before=game.investigation.records.length;
        complete(game,p);
        assert.equal(game.investigation.records.length,before+1);
        assert.equal(p.items.length,size);
        assert(clueText(game,clue).length>10);
        assert.notEqual(pendingClue(game)?.index,clue.index);
      }
      assert.equal(p.items.length,size);
    }
    assert.equal(game.investigation.records.length,[0,SOLO_CLUE_TOTAL,COMPACT_CLUE_TOTAL,STANDARD_CLUE_TOTAL,CLUE_TOTAL][slots.length]);
    const wrong=nextValve(game)===205?212:205;
    const valve=desk(wrong);Object.assign(p,{floor:2,x:valve.wing+valve.side*4.6,z:valve.z,pitch:0});
    assert.equal(actionAt(game,p)?.kind,"locked");interact(game,p);assert.deepEqual(game.water,[false,false]);
    for(let i=0;i<2;i++){
      const n=nextValve(game),v=desk(n);Object.assign(p,{floor:2,x:v.wing+v.side*4.6,z:v.z,pitch:0});
      assert.equal(actionAt(game,p)?.kind,"water");complete(game,p);
    }
    assert.equal(game.stage,"pump");
  }
});

test("finite physical backup lights preserve item IDs and charge; hunt pressure grows without changing human ghost rules",()=>{
  const game=make(2,[0,1],{}),p=game.players[0];
  assert.equal(game.seconds,753);assert.equal(game.drops.length,3);
  assert(game.drops.every(d=>clear(d.x,d.z,d.floor,false)));assert.equal(game.drops.filter(d=>d.item.type==="light").length,2);
  const d=game.drops[0];Object.assign(p,{x:d.x,z:d.z,floor:d.floor});
  assert(pickUpDrop(game,p,d.item.id));assert(p.items.includes(d.item));assert.equal(d.item.battery,90);
  assert(!game.drops.some(x=>x.item.id===d.item.id));
  let prev=0;
  for(const stage of ["search","bells","key","radio","evidence","fax","water","pump","exit"]){
    game.stage=stage;assert(huntPressure(game)>=prev);prev=huntPressure(game);
  }
  assert(prev<=.15);
});

test("compact and full investigations finish using real navigation and ordinary host interactions",()=>{
  for(const count of [1,3]){
    const slots=Array.from({length:count+1},(_,i)=>i);
    const g=make(9,slots,{ghostSlot:count,botSlots:slots.slice(0,count),difficulty:"normal"});
    // Isolate navigation from a player ghost deliberately camping a passage.
    Object.assign(g.ghost,{x:17.3,z:-9,floor:2,delay:9999});
    for(let n=0;n<Math.ceil(RULES.seconds/.025)+2&&!g.result;n++)step(g,{},.025);
    assert.equal(g.result,"won",JSON.stringify({count,stage:g.stage,records:g.investigation.records.length,time:g.seconds}));
    assert.equal(g.investigation.records.length,[0,SOLO_CLUE_TOTAL,COMPACT_CLUE_TOTAL,STANDARD_CLUE_TOTAL,CLUE_TOTAL][count]);
    assert(g.sent.every(Boolean)&&g.water.every(Boolean));
  }
});
