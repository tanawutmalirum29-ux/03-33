import test from "node:test";
import assert from "node:assert/strict";
import {botLevels,hunterLevel,survivorLevel,readyToSwing} from "../src/bot-level.js";
import {BotArena,createBotArena} from "../src/bot-arena.js";
import {arenaOptions,shuffleArena} from "../src/arena-config.js";
import {newTeamRound,advanceRound} from "../src/team-round.js";
import {ghosts} from "../src/abilities.js";
import {beginAttack,attackRules} from "../src/ghost-combat.js";
import {interceptPoint} from "../src/bot-pursuit.js";
import {compareThreats,specialistDefense} from "../src/arena-tactics.js";
import {createRoom,cycleRoomDifficulty,roomFor} from "../src/room.js";
import {practiceOptions} from "../src/practice.js";
import {botChaseSpeed,ghostProfile} from "../src/hunt-tuning.js";

const levels=["easy","normal","hard","expert"];
function round(map,difficulty,ghostType="warden"){
  const game=newTeamRound([0],{map,dormV2:true,ghostType,difficulty,careers:["medic"],spawnRandom:()=>.35});
  const [x,z,floor]=map==="dorm"?[-5,-19,1]:[-6,0,11];
  const p=game.players[0],g=game.ghost;
  Object.assign(g,{x,z,floor,yaw:Math.PI/2,skillLock:30,active:true,wakeRemaining:0,delay:0,recharge:30});
  Object.assign(p,{x:x+1.5,z,floor,yaw:-Math.PI/2,shield:0,light:false,items:[]});
  return {game,p,g};
}
test("team level selection is independent of the observer, roster, map and lobby defaults",()=>{
  const options={survivorsLevel:"normal",huntersLevel:"easy",hunterCount:2};
  const a=new BotArena(shuffleArena(options,()=>.45));
  assert.equal(a.level,botLevels.normal);
  assert.equal(a.game.ghost.difficulty,"easy");
  assert.equal(a.game.partner.difficulty,"easy");
  for(const i of [a.survivors,a.survivors+1]){
    a.select(i);
    assert.equal(a.level,botLevels.easy);
  }
  for(const invalid of ["fake","__proto__","constructor",null]){
    const cfg=arenaOptions({survivorsLevel:invalid,huntersLevel:invalid});
    assert.equal(cfg.survivorsLevel,"expert");
    assert.equal(cfg.huntersLevel,"expert");
  }
  const {game}=round("hospital","normal");
  assert.equal(survivorLevel(game),botLevels.normal);
  assert.equal(hunterLevel(game),botLevels.normal);
});
for(const map of ["dorm","hospital"]){
  test(map+": a friends host can select the same four levels as practice and spectators",()=>{
    const room=createRoom("expert","Host",map);
    for(const difficulty of levels){
      assert(cycleRoomDifficulty(room,0));
      assert.equal(roomFor(room,0).difficulty,difficulty);
      assert.equal(practiceOptions({map,difficulty}).difficulty,difficulty);
      assert(!cycleRoomDifficulty(room,1));
    }
  });
  test(map+": every hunter responds progressively sooner without changing reach, speed or windup",()=>{
    for(const type of Object.keys(ghosts)){
      const times=[];
      let rules,speed;
      for(const level of levels){
        const {game,g}=round(map,level,type);
        rules??=attackRules(g);speed??=botChaseSpeed(game);
        assert.equal(attackRules(g),rules);assert.equal(botChaseSpeed(game),speed);
        for(let i=0;i<20&&!g.attack;i++)advanceRound(game,{},.025);
        assert.equal(g.attack?.phase,"windup",type+" "+level);
        times.push(Math.round(game.team.time*1000));
      }
      assert.deepEqual(times,[225,150,75,25],type);
    }
  });
  test(map+": progressive survivor reactions to a locked swing use legal turns",()=>{
    const times=[];
    for(const level of levels){
      const {game,p,g}=round(map,level);
      p.bot=true;
      assert(beginAttack(g));
      const windup=attackRules(g).windup;
      for(let n=0;n<=10;n++){
        g.attack.remaining=windup-.025*n;
        const action=specialistDefense(game,p,g);
        if(!action)continue;
        assert.equal(action.forward,1);assert(Number.isFinite(action.yaw));
        times.push(n*25);break;
      }
    }
    assert.deepEqual(times,[200,125,50,0]);
  });
}
test("all levels forecast visible motion, shorten their lead after a reversal and lose sight behind cover",()=>{
  for(const type of Object.keys(ghosts)){
    let previous=0;
    for(const level of levels){
      const {game,g,p}=round("dorm",level,type),target=["0",p];
      Object.assign(p,{x:g.x+4,motionZ:3.8,motionX:0});
      const lead=interceptPoint(game,g,target,4.5).z-p.z;
      assert(lead>previous);previous=lead;
      game.team.time+=.025;p.motionZ=-3.8;
      const shorter=p.z-interceptPoint(game,g,target,4.5).z;
      assert(shorter>0&&shorter<lead);
      p.hidden=101;
      assert.equal(interceptPoint(game,g,target,4.5),null);
    }
  }
});
test("lost contact, changing targets and a second hunter cannot inherit a pending melee decision",()=>{
  const {game,g,p}=round("dorm","normal"),target=["0",p],other={...g};
  assert(!readyToSwing(game,g,target));
  game.team.time+=.1;
  assert(!readyToSwing(game,g,null));
  assert(!readyToSwing(game,g,target));
  game.team.time+=.075;
  assert(!readyToSwing(game,g,target));
  game.team.time+=.05;
  assert(!readyToSwing(game,other,target));
  assert(readyToSwing(game,g,target));
  assert(!readyToSwing(game,g,["1",{...p}]));
});
test("experienced survivors prioritize a committed strike on their lane over a closer idle hunter",()=>{
  for(const level of levels){
    const {game,g,p}=round("hospital",level);
    const idle={...g,x:p.x-.8};
    assert(beginAttack(g));
    assert.equal(compareThreats(game,p,g,idle)<0,["hard","expert"].includes(level));
    g.attack.yaw=-Math.PI/2;
    assert(compareThreats(game,p,g,idle)>0);
  }
});


test("expert keeps a legitimate remembered sighting longer, with unchanged walking speed",()=>{
 const memories=levels.map(d=>ghostProfile({difficulty:d}).memory);
 assert(memories.every((v,i)=>i===0||v>memories[i-1]));
 assert.deepEqual(levels.map(d=>botChaseSpeed({ghost:{difficulty:d}})),[4.5,4.5,4.5,4.5]);
});

test("expert round creation actually uses expert patrol memory, both hunters",()=>{
 const game=createBotArena({map:"dorm",survivorCount:8,hunterCount:2,survivorsLevel:"hard",huntersLevel:"expert"});
 for(const hunter of [game.ghost,game.partner]){
  assert.equal(hunter.difficulty,"expert");
  assert.equal(ghostProfile(hunter).memory,8);
  assert.equal(botChaseSpeed({ghost:hunter}),4.5);
 }
});
