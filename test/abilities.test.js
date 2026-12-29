import test from "node:test";
import assert from "node:assert/strict";
import { isCloaked, dashing } from "../src/ghost-powers.js";
import { activate, guardCanStun, guardDashReady, tickGuardDash, guardUsesLeft, jobs } from "../src/abilities.js";
import { ECHO, hearingChance, revealed, tap, wave } from "../src/echo.js";
import { newGame, step, RULES } from "../src/game.js";
import { addGhostBot, chooseAbilities, chooseRole, createRoom, syncMembers } from "../src/room.js";
import { foot, height, onStair, point, stairs, START, RUN, TURN } from "../src/stairs.js";
import { actionAt } from "../src/story.js";

const dt = 0.025;
const idle = { forward: 0, right: 0, yaw: 0, pitch: 0, light: false };
const act = (game, changes = {}, slot = 0) => step(game, { [slot]: { ...idle, ...changes } }, dt);
function wait(game, seconds) {
  for (let i = 0; i < Math.round(seconds / dt); i++) step(game, {}, dt);
}

test("players pick their own career and only the current ghost or bot owner picks its skill", () => {
  const room = createRoom();
  syncMembers(room,[1,2]);
  assert(addGhostBot(room));
  chooseAbilities(room,0,"guard","blackout");
  chooseAbilities(room,1,"blind","doll");
  assert.equal(room.ghostType,"blackout");
  assert.equal(room.careers[1],"blind");
  chooseRole(room,2,"ghost");
  chooseAbilities(room,2,"medic","doll");
  chooseAbilities(room,0,"fake","warden");
  const game = newGame(room.slots,room);
  assert.equal(game.players[0].job,"guard");
  assert.equal(game.players[1].job,"blind");
  assert.equal(game.ghost.type,"doll");
  syncMembers(room,[2]);
  syncMembers(room,[1,2]);
  assert.equal(room.careers[1],"runner");
});

test("all three ghosts stop under a charged beam but retain movement and abilities under gaze alone", () => {
  for(const ghostType of ["warden","doll","blackout"])for(const ghostSlot of [1,0,null]){
    const game=newGame(ghostSlot===null?[0]:[0,1],{ghostSlot,ghostType});
    const p=game.players[ghostSlot===0?1:0],g=game.ghost;
    Object.assign(p,{x:0,z:-4,yaw:0,pitch:0,light:true,shield:8});
    Object.assign(g,{floor:3,x:0,z:-6,yaw:1,pitch:.13,active:true,skillLock:0});
    if(ghostSlot===null)p.shield=0;
    if(ghostSlot===null)g.recharge=99;
    wait(game,2);
    const start=g.z;
    if(ghostSlot!==null)act(game,{forward:1,run:true,yaw:Math.PI,pitch:.7,skill:ghostType!=="blackout"},ghostSlot);
    else step(game,{},dt);
    assert(g.frozen);
    assert.equal(g.z,start);
    assert.equal(g.power,0);
    p.light=false;
    if(ghostSlot!==null){
      act(game,{forward:1,run:true,yaw:Math.PI,pitch:.7,skill:true},ghostSlot);
      if(ghostType==="doll")assert.equal(g.power,0);else assert(g.power>0);assert.equal(g.pitch,.7);
      if(ghostType==="warden"){assert(dashing(g));wait(game,1);}
    }else {p.z+=1.25;wait(game,.4);}
    assert(!g.frozen,"gaze is not a stun condition");
    assert.notEqual(g.z,start);
  }
});

test("pulse expands from the cane, crosses walls and shares only four out of nine seconds across both floors", () => {
  const game = newGame([0,1,2,3],{careers:{0:"blind"},ghostSlot:3});
  const [p, ally, other] = Object.values(game.players);
  other.floor = 2;
  Object.assign(game.ghost,{x:-4,z:-9,floor:3,active:true});
  act(game,{skill:true});
  assert.equal(p.power,ECHO.duration);
  assert(!revealed(game,p));
  const point = { ...p.echo };
  p.x += 1;
  wait(game,1.5);
  assert(revealed(game,p) && revealed(game,ally));
  assert(revealed(game,other) && wave(p,other));
  game.ghost.floor = 2;
  assert(revealed(game,p) && revealed(game,ally) && revealed(game,other));
  act(game,{skill:true});
  assert.deepEqual(p.echo,point);
  wait(game,2.6);
  assert(revealed(game,p) && !revealed(game,ally));
  wait(game,5);
  assert(!revealed(game,p));
  assert(p.recharge > 0);
});

test("cane hearing falls off with distance and cover, reveals only the impact and respects floors", () => {
  const game = newGame([0],{careers:{0:"blind"}});
  const g = game.ghost,p = game.players[0];
  Object.assign(g,{x:0,z:-4,floor:3,active:true});
  Object.assign(p,{x:0,z:-3});
  const near = hearingChance(g,p);
  assert(near > hearingChance(g,{...p,z:1}));
  assert(hearingChance(g,{...p,x:4,z:-4}) < hearingChance(g,{...p,z:0}));
  assert.equal(hearingChance(g,{...p,floor:2}),0);
  assert.equal(hearingChance(g,{...p,z:20}),0);
  tap(game,p,()=>0.99);
  assert(!g.trail && !g.heard);
  tap(game,p,()=>0.01);
  p.x = 1;
  assert.equal(g.trail.x,0);
  assert.equal(g.heard.x,0);
  g.slot = 1;
  g.trail = null;
  tap(game,p,()=>0.01);
  assert(g.heard && !g.trail);
  wait(game,4.1);
  assert(!g.noises.some(c=>c.kind==="cane")); // actual fear sounds may still be heard
});

test("personal powers retain separate cooldowns and the guard stuns without shortening wards", () => {
  const game = newGame([0,1,2,3],{careers:{0:"medic",1:"runner",2:"guard"},ghostSlot:3,ghostType:"blackout"});
  const g = game.ghost,[p,runner,guard] = Object.values(game.players);
  Object.assign(g,{active:true,skillLock:0,floor:3,x:0,z:-3});
  guard.floor = 2;
  act(game,{skill:true});
  assert(!p.shield && !runner.shield && !guard.shield);
  const before=runner.z;
  act(game,{skill:true,run:true,forward:1},1);
  assert(!runner.running && runner.power);
  assert(Math.abs(before-runner.z-RULES.walk*1.2*dt)<1e-8);
  assert(!guardCanStun(game,guard));
  guard.floor=3;activate(game,g);assert(isCloaked(g));assert(!guardCanStun(game,guard));
  // A mistimed dash spends a use but cannot stun an intangible ghost.
  const start={x:guard.x,z:guard.z};activate(game,guard);tickGuardDash(game,guard,jobs.guard.duration);assert.equal(g.stun,0);assert.equal(guardUsesLeft(guard),2);
  g.power=0;guard.recharge=0;Object.assign(guard,start,{yaw:0});g.x=guard.x;g.z=guard.z-3;
  assert(guardCanStun(game,guard));activate(game,guard);assert.equal(g.stun,0);tickGuardDash(game,guard,.6);assert.equal(g.stun,2.2);
  assert.equal(guard.recharge,jobs.guard.cooldown);assert(!isCloaked(g));
  // A subsequent guard's valid stun does not shorten a longer ward.
  step(game,{},.2);guard.recharge=0;g.stun=3.5;Object.assign(guard,start,{yaw:0});
  activate(game,guard);tickGuardDash(game,guard,.6);assert.equal(g.stun,3.5);assert.equal(guard.recharge,28);assert.equal(guardUsesLeft(guard),0);
  wait(game,5.1);
  assert.equal(g.stun,0);
  assert(guard.recharge>0);
  assert.equal(game.scan,undefined);
});

test("a guard cannot stun across floors, outside dash range, through walls or a closed shutter, or when unavailable",()=>{
  const game=newGame([0,1],{ghostSlot:1,careers:{0:"guard"}}),p=game.players[0],g=game.ghost;
  Object.assign(p,{x:0,z:-8,floor:3,yaw:Math.PI});
  Object.assign(g,{x:0,z:-4,floor:3,active:true});
  assert(guardCanStun(game,p));
  for(const changed of [
    {yaw:0},{floor:2},{x:4,z:-4},{z:-11},{hidden:301},{eliminated:true},{camera:0},{recharge:1},
  ]){
    const before={...p};Object.assign(p,changed);
    assert(!guardCanStun(game,p),JSON.stringify(changed));
    const recharge=p.recharge,ready=guardDashReady(game,p);activate(game,p);
    if(ready){tickGuardDash(game,p,.7);assert(p.recharge>recharge);}else assert.equal(p.recharge,recharge);
    assert.equal(g.stun,0);
    Object.assign(p,before,{guardUses:before.guardUses||0});delete p.guardDash;delete p.guardDaze;
  }
  for(const changed of [{active:false},{delay:1}]){
    const before={...g};Object.assign(g,changed);
    assert(!guardCanStun(game,p));activate(game,p);assert.equal(p.recharge,0);
    Object.assign(g,before);
  }
  Object.assign(p,{x:14.6,z:-9,floor:2,yaw:-Math.PI/2});Object.assign(g,{x:17.5,z:-9,floor:2});
  game.installed=1;
  assert(!guardCanStun(game,p));activate(game,p);tickGuardDash(game,p,.7);assert.equal(g.stun,0);assert.equal(p.guardDaze,.2);step(game,{},.2);
  Object.assign(p,{x:14.6,z:-9,floor:2,yaw:-Math.PI/2,recharge:0});game.installed=2;
  assert(guardCanStun(game,p));activate(game,p);tickGuardDash(game,p,.6);assert.equal(g.stun,2.2);
});

test("both roles can stop, reverse and walk continuously up and down both flights without a floor jump", () => {
  for (const s of stairs) for (const slot of [0,1]) {
    const game = newGame([0,1],{ghostSlot:1});
    const p = slot ? game.ghost : game.players[0];
    game.ghost.active=true;game.ghost.floor=3;
    function walk(target) {
      const slice=dt/2, pace=slot?RULES.ghostSpeed:RULES.walk;
      for (let n=0; n<320 && Math.hypot(p.x-target.x,p.z-target.z) > 0.06; n++) {
        const h = height(p),gap=Math.hypot(p.x-target.x,p.z-target.z);
        step(game,{[slot]:{...idle,forward:Math.min(1,gap/(pace*slice)),yaw:Math.atan2(p.x-target.x,p.z-target.z)}},slice);
        assert(Math.abs(height(p)-h)<0.06, "height must be continuous");
      }
      assert(Math.hypot(p.x-target.x,p.z-target.z)<0.06);
    }
    Object.assign(p,foot(s,3));
    if (s.id === "fire") {
      for (let i=0;i<24;i++) act(game,{forward:1,yaw:0},slot);
      assert(!onStair(p));
      game.stage = "bells";
    }
    walk(point(s,-0.91,1.9));
    assert(onStair(p) && height(p) < -0.8);
    const paused = height(p);
    wait(game,0.5);
    assert.equal(height(p),paused);
    walk(point(s,-0.91,0.65));
    for (let i=0;i<28;i++) act(game,{right:s.dir},slot);
    assert.equal(p.floor,3);
    walk(point(s,-0.91,TURN));
    walk(point(s,0.91,TURN));
    walk(foot(s,2));
    assert.equal(p.floor,2);
    assert.equal(height(p),-3.8);
    walk(point(s,0.91,TURN));
    walk(point(s,-0.91,TURN));
    walk(foot(s,3));
    assert.equal(p.floor,3);
    assert.equal(height(p),0);
  }
});

test("a bot changes levels by a staircase, and containers on different levels do not share contents", () => {
  const game = newGame([0,1]), p=game.players[0], q=game.players[1], g=game.ghost;
  Object.assign(p,{x:-4.6,z:-2});
  Object.assign(q,{x:-4.6,z:-2,floor:2});
  act(game,{ use:true });
  assert.equal(actionAt(game,q).text,"เปิดลิ้นชักบน");
  p.floor=2;
  Object.assign(g,{active:true,x:0,z:-6,floor:3});
  wait(game,1);
  assert.equal(g.floor,3);
  let sawStair=false;
  for (let i=0; i<2600 && (g.floor===3 || onStair(g)); i++) {
    step(game,{},dt);
    if (onStair(g)) sawStair=true;
  }
  assert(sawStair && g.floor===2 && !onStair(g));
});

test("watching a ghost on stairs cannot stop it, but a guard's same-flight stun can", () => {
  for (const s of stairs) {
    const game = newGame([0,1], { ghostSlot:1, ghostType:"doll",careers:{0:"guard"} });
    game.stage="bells";
    const p = game.players[0], g = game.ghost;
    Object.assign(p,point(s,-0.91,0.5),{ yaw:s.dir===1? Math.PI : 0, pitch:-0.52, light:false });
    Object.assign(g,point(s,-0.91,2.9),{ active:true,floor:3 });
    const before = height(g);
    act(game,{skill:true,forward:1,run:true,yaw:s.dir===1?Math.PI:0},1);
    assert(!g.frozen&&g.power===0&&height(g)!==before);
    assert(guardCanStun(game,p));
    act(game,{skill:true,yaw:p.yaw});
    for(let i=0;i<24&&!g.stun;i++)act(game,{yaw:p.yaw});
    assert(g.stun>.83&&g.stun<=.88+1e-9&&!g.power);
    const stopped=height(g);
    act(game,{skill:true,forward:1,run:true,yaw:s.dir===1?Math.PI:0},1);
    assert.equal(height(g),stopped);
    Object.assign(g,point(s,0.91,0.5),{floor:2,stun:0});
    p.recharge=0;
    assert(!guardCanStun(game,p));
    activate(game,p);tickGuardDash(game,p,.6);
    assert.equal(g.stun,0);
  }
});

test("every tread accepts normal look, strafe, stop and backpedal controls without a stair action", () => {
  for (const s of stairs) for (const floor of [2, 3]) for (const slot of [0, 1]) {
    const game = newGame([0, 1], { ghostSlot: 1 });
    game.stage = "bells";
    const p = slot ? game.ghost : game.players[0];
    game.ghost.active=true;game.ghost.floor=3;
    for (let i = 0; i < 10; i++) {
      const start = point(s, floor === 3 ? -0.91 : 0.91, START + (i + 0.5) * RUN / 10);
      Object.assign(p, start, { floor });
      const y = height(p);
      if (!slot) assert(!actionAt(game, p));
      const yaw = s.dir > 0 ? Math.PI : 0;
      act(game, { yaw, forward: 1 }, slot);
      assert.equal(Math.sign(height(p) - y), floor === 3 ? -1 : 1);
      act(game, { yaw, forward: -1 }, slot);
      assert(Math.abs(p.z - start.z) < 1e-6);
      act(game, { yaw, right: 1 }, slot);
      assert.notEqual(p.x, start.x);
      const at = [p.x, p.z, height(p), p.floor];
      for (let n = 0; n < 40; n++) act(game, { yaw: n / 10, pitch: 0.37, use: true }, slot);
      assert.deepEqual([p.x, p.z, height(p), p.floor], at);
      assert.equal(p.yaw, 3.9 + (slot ? Math.PI : 0));
      assert.equal(p.pitch, 0.37);
      assert.equal(p.floor, floor);
    }
  }
});

test("blind and novice new base cooldowns are enforced by host skill activation",()=>{
 for(const [job,seconds] of [["blind",30],["novice",45]]){
   const game=newGame([0,1],{ghostSlot:1,careers:{0:job}}),p=game.players[0];
   activate(game,p);assert.equal(p.recharge,seconds);assert.equal(jobs[job].cooldown,seconds);
 }
});
