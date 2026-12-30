import test from "node:test";
import assert from "node:assert/strict";
import {BotArena} from "../src/bot-arena.js";
import {botView,stateFor} from "../src/game.js";
import {advanceRound,newTeamRound} from "../src/team-round.js";
import {characterName} from "../src/character-names.js";
import {osmanState,cameraControl,cameraPortal,resetOsmanCooldown,beginOsmanCapture,advanceOsmanWorld,crossOsmanPortal,closeOsmanWorld} from "../src/osman-world.js";
import {mapDimension} from "../src/world-dimension.js";

function seeded(run){
  let seed=1415;
  const original=Math.random;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  try{return run();}finally{Math.random=original;}
}

for(const map of ["dorm","hospital"]){
  for(const difficulty of ["easy","normal","hard","expert"])test(map+" "+difficulty+": watching a bot does not affect the friends host, even at uneven frame rates",()=>{
    const slots=[0,1,2,3],careers=["runner","guard","novice","magician"];
    const options={map,mapScope:"full",dormV2:true,botSlots:slots,careers,names:careers.map(characterName),
      humanPerks:["solidarity","mastery","economy","mastery"],ghostType:"warden",ghostPerk:"golden",
      secondGhost:{type:"shadow",perk:"restless"},difficulty};
    const frames=Array.from({length:32},(_,i)=>[.016,.028,.033,.009][i%4]);
    const host=seeded(()=>{
      const g=newTeamRound(slots,options);
      for(const dt of frames)advanceRound(g,{},dt);
      return g;
    });
    const observed=seeded(()=>{
      const a=new BotArena({map,mapScope:"full",hunterCount:2,survivorsLevel:difficulty,huntersLevel:difficulty,survivors:careers.map((role,i)=>({role,perk:options.humanPerks[i]})),hunters:[{role:"warden",perk:"golden"},{role:"shadow",perk:"restless"}]});
      for(const [i,dt] of frames.entries()){
        a.select(i%6);
        a.advance(dt);
        a.withView((frame,actor,id)=>{
          assert(Number.isFinite(actor.x));
          if(id!=null)assert.deepEqual(frame,stateFor(a.game,id));
        });
      }
      return a.game;
    });
    assert.deepEqual(Object.keys(observed.players),slots.map(String));
    assert.deepEqual(observed,host);
  });
}

for(const map of ["dorm","hospital","arena"])for(const index of [0,1]){
  test(map+": follow Osman across worlds and retain real-world views in hunter seat "+(index+1)+" enters a photo",()=>seeded(()=>{
    const hunters=[{role:"osman"},{role:"shadow"}];
    if(index)hunters.reverse();
    const a=new BotArena({map,mapScope:"full",survivorCount:8,hunterCount:2,hunters});
    const g=a.game,first=g.ghost,second=g.partner,realMap=g.dorm??g.hospital;
    const h=index?second:first,c=g.photoCameras[0];
    Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,skillLock:0,delay:0});
    resetOsmanCooldown(g,h);
    assert(beginOsmanCapture(g,h,c.id));
    advanceOsmanWorld(g,1.55);
    const world=osmanState(g).world,portal=cameraPortal(c);
    assert(world);
    const at=d=>({...portal,x:portal.x+d*Math.sin(c.yaw),z:portal.z+d*Math.cos(c.yaw)});
    Object.assign(h,at(.2));
    a.select(8+index);
    a.withView((view,p)=>assert.equal(p.type,"osman"));
    assert(crossOsmanPortal(g,h,at(-.2)));
    a.advance(.025);
    assert.equal(a.index,8+index);
    assert(!a.waiting);
    assert.equal(botView(g,h,null).osman.inside,true);
    assert.match(a.technique,/^โลกภาพถ่าย/);
    a.cycle(-1);assert.notEqual(a.index,8+index);
    const initial=Object.values(g.players).map(p=>[p.x,p.z]);
    const frozen=[...world.echoes.values()].map(e=>[e.pose.x,e.pose.z]);
    const start=g.team.time;
    for(const seat of [8+index,6,9-index,8+index,0]){
      a.select(seat);
      const inPhoto=seat===8+index;
      assert.equal(a.index,seat);
      assert.match(a.technique,inPhoto?/^โลกภาพถ่าย/:/^โลกจริง/);
      a.withView((view,p,slot)=>{
        assert.equal(view.osman.inside,inPhoto);
        if(inPhoto){assert.equal(view.osman.echoes.length,8);assert.equal(p.type,"osman");}
        else assert.equal(view.osman.echoes,undefined);
        assert(Number.isFinite(p.x)&&Number.isFinite(p.z));
        assert.equal(p.x,a.current.actor.x);
        const other=slot==null?view.partner:index?view.partner:view.ghost;
        assert(other.obscured&&!("x" in other));
        assert.equal(g.ghost,first);assert.equal(g.partner,second);
        assert.equal(mapDimension(g),0);
        assert.equal(g.dorm??g.hospital,realMap);
      });
      a.advance(.1);
    }
    assert(g.team.time>=start+.49);
    assert.notDeepEqual(Object.values(g.players).map(p=>[p.x,p.z]),initial);
    assert.deepEqual([...world.echoes.values()].map(e=>[e.pose.x,e.pose.z]),frozen);
    a.select(8+index);
    assert.throws(()=>a.withView(()=>{throw Error("render");}),/render/);
    assert.equal(g.ghost,first);assert.equal(g.partner,second);assert.equal(mapDimension(g),0);
    assert.throws(()=>botView(g,{...h,worldId:0},null),/Unknown/);
    // With nobody outside, show the real tripod's surroundings. No
    // synthetic actor is ever added to the roster.
    const others=[...Object.values(g.players),index?first:second];
    a.select(0);
    for(const actor of others)actor.worldId=world.id;
    assert(a.waiting);
    assert(a.camera.watchPoint);
    a.withView((view,point,slot)=>{
      assert.equal(slot,-1);assert.equal(view.osman.inside,false);
      assert(Number.isFinite(point.x));assert.equal(Object.keys(view.players).length,8);
      assert(!view.osman.echoes);
    });
    a.select(8+index);assert(!a.waiting);
    a.withView((view,p)=>{assert(view.osman.inside);assert.equal(p.type,"osman");});
    for(const actor of others)actor.worldId=0;
    closeOsmanWorld(g);
    a.select(8+index);
    assert.equal(a.index,8+index);
    a.withView((view,p)=>{assert(!view.osman.inside);assert.equal(p.type,"osman");assert(Number.isFinite(p.x));});
    assert.doesNotMatch(a.technique,/^โลกภาพถ่าย/);
  }));
}
