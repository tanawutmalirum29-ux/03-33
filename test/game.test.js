import { attackRules, swinging } from "../src/ghost-combat.js";
import test from "node:test";
import assert from "node:assert/strict";
import { stairs, point, foot, TURN } from "../src/stairs.js";
import { hideable, storageFor } from "../src/storage.js";
import { newGame, RULES, step } from "../src/game.js";
import { clear, distance, exit, panel, radio, desk, north, south, bells, wings, patrol, waypoint, rooms, sight } from "../src/floor.js";
import { wardCount, addItem, usableLight } from "../src/inventory.js";
import { boost } from "../src/abilities.js";
import { actionAt, ending, mission, noteDesk, wardDesk } from "../src/story.js";

const idle = { forward: 0, right: 0, run: false, light: false, yaw: 0, pitch: 0 };
function act(game, changes, slot = 0) {
  step(game, { [slot]: { ...idle, ...changes } }, 1 / 60);
}

test("a fresh round is locked, has one fuse on each floor and no active ghost", () => {
  const g = newGame();
  assert.deepEqual(
    g.fuses.map((f) => Math.floor(f.room/100)),
    [3, 2],
  );
  assert.equal(g.ghost.active, false);
  Object.assign(g.players[0], { floor: 2, x: exit.x, z: exit.z - 1 });
  act(g, { use: true });
  assert.equal(actionAt(g, g.players[0]).kind, "locked");
  assert.equal(g.result, "");
});

// Cross both floors and wings with ordinary movement and actions; cover
// mixed-floor loot assignments and all six bell orders, including the optional ending.
test("both wings can be completed with every assignment and the normal bot running", (t) => {
  // Reproducible room/respawn choices: seed 3 exposed a prior loss when
  // the route driver emptied the torch or failed to aim it at the ghost.
  let seed=3;
  t.mock.method(Math,"random",()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;});
  class RoundLost extends Error {}
  function play(mask,first,second,attempt){
    seed=3+mask*101+first*7+second*17+attempt*131;
    const g = newGame(), p = g.players[0];
    // Same finite ground supplies as the current investigation round,
    // picked up via ordinary movement and actual E input. The legacy
    // route checks retain all 96 quest/ending permutations.
    const supplies=newGame([0],{investigation:true}).drops.filter(d=>d.item.type==="light");
    for(const d of supplies)g.drops.push({...d,item:{...d.item,id:g.nextItemId++}});
    g.order = [first, second, bells.find((n) => n !== first && n !== second)];
    const upper = mask & 8 ? [307,308,309,310,311,312] : [301,302,303,304,305,306];
    const lower = mask & 4 ? [207,209,211,212] : [202,203,204,205,206];
    const swap = (list, i) => [list[i], ...list.filter((_,j)=>i!==j)];
    const u = swap(upper, mask & 3), l = swap(lower, (mask>>1)&3);
    g.fuses[0].room=u[0]; g.fuses[1].room=l[0];
    const [u1,u2]=u.filter(n=>n!==u[0]&&n!==312);
    const [l1,l2]=l.slice(1,3);
    const choices=[u1,u2,l1,l2];
    const rotate=mask%4;
    [g.keyRoom,g.wardRoom,...g.evidenceRooms]=choices.slice(rotate).concat(choices.slice(0,rotate));
    g.noteRooms=u.filter(n=>![u[0],g.keyRoom,g.wardRoom,...g.evidenceRooms].includes(n));
    const read = mask % 2 === 0;
    g.ghost.roamSeed=1+mask*37+first*3+second+attempt*197;
    function walk(x, z, abortOnCatch=false) {
      const target = {x,z}, initialHits = p.hits, initialFloor=p.floor;
      for (let i = 0; i < 2400 && (distance(p,target) > 0.07 || (!abortOnCatch&&p.floor!==initialFloor)); i++) {
        if(abortOnCatch&&p.hits!==initialHits)return false;
        if(p.eliminated||g.result==="lost")throw new RoundLost(`lost mask=${mask} order=${g.order} stage=${g.stage} goal=${x},${z}`);
        // A room respawn may be on the other floor. Use the actual stairs
        // and doors to recover; no fixture teleports.
        if(!abortOnCatch&&p.floor!==initialFloor)changeFloor(initialFloor);
        let next = abortOnCatch ? target : waypoint(p,target);
        assert.ok(next);
        // A genuine player can move sideways/backwards while aiming the
        // flashlight at a visible approaching ghost, conserving its finite
        // battery elsewhere. Keep the 96 complete-route assertions intact.
        const close=g.ghost.active&&!g.ghost.delay&&!g.ghost.stun&&!g.ghost.huntRest&&distance(p,g.ghost)<5.4&&sight(p,g.ghost);
        const dashThreat=!!g.ghost.dash&&g.ghost.dash.phase!=="impact"&&distance(p,g.ghost)<9.3&&sight(p,g.ghost);
        const danger=(close&&distance(p,g.ghost)<5)||dashThreat;
        // With a two-second charge a late beam is no longer a dodge.
        // Read the real wind-up and use ordinary strafe/backpedal input
        // to step out of the locked reach/cone. Never teleport or pause AI.
        const hunter=g.ghost;
        if(!abortOnCatch&&dashThreat&&!p.shield){
          // The new prepared dash can strike before its nominal endpoint.
          // Dodge the actual visible locked lane rather than guessing a
          // normal walking attack's shorter advance.
          const d=hunter.dash,yaw=d.yaw,reach=attackRules(hunter).reach;
          const ax=Math.sin(yaw),az=Math.cos(yaw);
          const options=Array.from({length:16},(_,i)=>{
            const a=i*Math.PI/8,x=p.x+Math.sin(a)*.8,z=p.z+Math.cos(a)*.8;
            const dx=x-hunter.x,dz=z-hunter.z,along=dx*ax+dz*az;
            const t=Math.max(0,Math.min(d.distance,along));
            const laneGap=Math.hypot(dx-ax*t,dz-az*t);
            const behind=along<-.1;
            return {point:{x,z,floor:p.floor},score:laneGap+(behind?.6:0),legal:clear(x,z,p.floor,g.stage!=="search",g.installed>=2,g)};
          }).filter(o=>o.legal).sort((a,b)=>b.score-a.score);
          const reachable=options.find(o=>waypoint(p,o.point)===o.point);
          if(reachable)next=reachable.point;
        }else if(!abortOnCatch&&danger&&!p.shield&&swinging(hunter)&&distance(p,hunter)<attackRules(hunter).reach+1.5){
          const yaw=hunter.attack.yaw,reach=attackRules(hunter).reach,limit=Math.cos(attackRules(hunter).angle*Math.PI/360);
          const lead=Math.min(1.4,Math.max(0,hunter.attack.remaining*RULES.ghostSprint));
          const predicted={...hunter,x:hunter.x+Math.sin(yaw)*lead,z:hunter.z+Math.cos(yaw)*lead};
          const safeMove=Array.from({length:16},(_,i)=>{
            const a=i*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a),x=p.x+.7*dx,z=p.z+.7*dz;
            const point={x,z,floor:p.floor},d=distance(predicted,point),cos=((x-predicted.x)*Math.sin(yaw)+(z-predicted.z)*Math.cos(yaw))/Math.max(.001,Math.hypot(x-predicted.x,z-predicted.z));
            return {point,d,score:Math.max(d-reach,(limit-cos)*1.8),clear:clear(x,z,p.floor,g.stage!=="search",g.installed>=2,g)};
          }).filter(o=>o.clear).sort((a,b)=>b.score-a.score||b.d-a.d).find(o=>waypoint(p,o.point)===o.point);
          if(safeMove)next=safeMove.point;
        }
        const run=!!(!g.ghost.active||g.ghost.delay||g.ghost.huntRest||close||dashThreat);
        const useTorch=close&&!p.shield&&usableLight(p)&&(distance(p,hunter)<5||p.beamCharge>0&&distance(p,hunter)<5);
        const skill=danger&&!p.shield&&p.recharge===0;
        const factor=skill&&p.job==="runner"?1.2:boost(p);
        const dx=next.x-p.x,dz=next.z-p.z,length=Math.hypot(dx,dz)||1;
        const yaw=close||dashThreat?Math.atan2(p.x-g.ghost.x,p.z-g.ghost.z):Math.atan2(-dx,-dz);
        const amount=Math.min(1,length*60/((run?RULES.sprint:RULES.walk)*factor));
        act(g,{ward:(close||dashThreat)&&distance(p,hunter)<=6&&!p.shield&&!hunter.stunRest&&!hunter.frozen&&wardCount(p)>0&&hunter.dash?.phase!=="travel"&&(hunter.dash?.phase==="windup"||hunter.attack?.phase==="strike"||hunter.windup>.15||distance(p,hunter)<2.1),
          skill,run,light:useTorch,yaw,
          forward:amount*(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/length,
          right:amount*(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/length});
      }
      if(abortOnCatch&&p.hits!==initialHits)return false;
      assert.ok(distance(p, target) < 0.1, "could not reach " + x + "," + z + " after " + p.hits + " catches at " + p.x + "," + p.z);
      return true;
    }
    function use(kind, pitch = 0, yaw=p.yaw) {
      // Look directly at the authored interaction instead of retaining
      // the evasive camera from the final movement frame.
      p.pitch = pitch;p.yaw=yaw;
      assert.equal(actionAt(g, p)?.kind, kind,JSON.stringify({mask,kind,stage:g.stage,prompt:actionAt(g,p),items:p.items.map(i=>[i.type,i.battery])}));
      act(g, { use: true, pitch,yaw });
    }
    function visit(room, kind) {
      const { wing, z, side } = room;
      walk(wing, z);
      if(["fuse","key","collect","ward"].includes(kind)&&p.items.length===4){
        const empty=p.items.find(i=>i.type==="light"&&!i.battery);
        const expendable=empty||p.items.find(i=>i.type==="ward")||p.items.filter(i=>i.type==="light").sort((a,b)=>a.battery-b.battery)[0];
        if(expendable)act(g,{drop:expendable.id});
        assert(p.items.length<4,"free a real slot before entering the target room");
      }
      const container = ["fuse", "note", "key", "collect","ward"].includes(kind);
      const cupboard = container && !hideable(room.number);
      walk(wing + side * (cupboard ? 4 : 4.55), z);
      if (cupboard) walk(wing + side * 4, z - 1.65);
      const pitch = container ? (storageFor(room.number) === "lowerDrawers" ? -1.15 : -0.6) : 0;
      const yaw=Math.atan2(p.x-room.x,p.z-room.z);
      if (container) use("toggle", pitch,yaw);
      use(kind, pitch,yaw);
      if (cupboard) walk(wing + side * 4, z);
      walk(wing, z);
    }
    function pickSpare(floor){
      const spare=g.drops.find(d=>d.floor===floor&&d.item.type==="light"&&d.item.battery>0);
      if(!spare)return;
      if(p.items.length===4){const empty=p.items.find(i=>i.type==="light"&&!i.battery);if(empty)act(g,{drop:empty.id});}
      if(p.items.length===4)return;
      crossWing(spare.x<7?0:14.2);walk(spare.x,spare.z);
      p.pitch=-1.12;assert.equal(actionAt(g,p)?.kind,"pickup");act(g,{use:spare.item.id,pitch:-1.12});
      assert(p.items.some(i=>i.id===spare.item.id));
    }
    function crossWing(wing) {
      if (Math.abs(wing-p.x)>7) {walk(Math.abs(p.x)<Math.abs(p.x-14.2)?0:14.2,north);walk(wing,north);}
    }
    function changeFloor(floor,s=stairs[0]) {
      // A catch can respawn the player while crossing the landing, possibly
      // already on the destination level. Re-plan from the actual floor rather
      // than try to walk up the now-inaccessible opposite flight.
      for(let attempt=0;attempt<6;attempt++){
        if(p.floor===floor)return;
        crossWing(s.x);walk(s.x,s.landing);
        const from=p.floor,side=from===3?-0.91:0.91;
        const path=[foot(s,from),point(s,side,TURN),point(s,-side,TURN),foot(s,floor),{x:s.x,z:s.landing}];
        if(path.every(at=>walk(at.x,at.z,true))){assert.equal(p.floor,floor);return;}
      }
      assert.fail("could not complete stairs after recovery attempts");
    }
    if(Math.floor(g.wardRoom/100)===3){crossWing(wardDesk(g).wing);visit(wardDesk(g),"ward");}
    crossWing(desk(g.fuses[0].room).wing);
    visit(desk(g.fuses[0].room),"fuse");
    assert(g.fuses[0].taken);
    if(read) for(let i=0;i<3;i++)visit(noteDesk(g,i),"note");
    walk(desk(g.fuses[0].room).wing,north);walk(panel.x,north);use("panel");
    assert.equal(g.installed,1);assert.equal(g.stage,"search");pickSpare(3);
    walk(0,north);changeFloor(2);crossWing(desk(g.fuses[1].room).wing);
    visit(desk(g.fuses[1].room),"fuse");
    if(Math.floor(g.wardRoom/100)===2){crossWing(wardDesk(g).wing);visit(wardDesk(g),"ward");}
    pickSpare(2);
    assert(g.fuses[1].taken);
    assert.equal(mission(g).target,"panel");
    const carried=()=>p.items.map(({type})=>type);
    assert.equal(carried().filter(type=>type==="fuse").length,1);
    changeFloor(3);walk(0,north);walk(panel.x,north);use("panel");
    assert.equal(g.installed,2);assert.equal(g.stage,"bells");
    assert(!carried().includes("fuse"));walk(wings[1],north);
    for (const n of g.order) {
      assert.equal(mission(g).target, n);
      visit(desk(n), "bell");
    }
    changeFloor(Math.floor(g.keyRoom/100));crossWing(desk(g.keyRoom).wing);visit(desk(g.keyRoom), "key");
    changeFloor(3);crossWing(wings[1]);
    assert.equal(carried().at(-1), "key");
    visit(desk(312), "case");
    assert(!carried().includes("key"));
    assert.equal(carried().at(-1), "tape");
    walk(wings[1], south);
    walk(radio.x, south);
    use("radio");
    assert(!carried().includes("tape"));
    const stair = stairs[mask & 1];
    walk(stair.x, south);
    changeFloor(2,stair);
    assert.equal(p.floor, 2);
    function go(room, kind) {changeFloor(Math.floor(room.number/100));crossWing(room.wing);visit(room,kind);}
    go(desk(g.evidenceRooms[0]), "collect");
    if (read) go(desk(201), "note");
    go(desk(g.evidenceRooms[1]), "collect");
    if (read) go(desk(208), "note");
    assert.equal(g.stage, "fax");
    assert.deepEqual(carried().slice(-2), ["log", "film"]);
    changeFloor(2);crossWing(wings[1]);walk(wings[1], south);
    walk(radio.x, south);
    use("fax");
    assert(!carried().some((type) => ["log", "film"].includes(type)));
    walk(0, south);
    go(desk(205), "water");
    walk(0, north);
    walk(wings[1], north);
    go(desk(212), "water");
    walk(wings[1], north);
    walk(panel.x, north);
    use("pump");
    walk(wings[1], north);
    walk(exit.x, south);
    use("escape");
    assert.equal(g.result, "won");
    assert.equal(ending(g)[0], read ? "ปลายสายที่เงียบลง" : "สายที่ไม่ได้รับ");
  }
  // The strengthened ghost and batteries intentionally make losses
  // possible. A route is still accepted only after a complete actual
  // normal-AI win, with the same quest/ending assertions; retry only a
  // real terminal defeat, never an assertion or broken path.
  let completed=0,defeats=0;
  for(let mask=0;mask<16;mask++)for(const first of bells)for(const second of bells){
    if(first===second)continue;
    let last;
    for(let attempt=0;attempt<8;attempt++){
      try{play(mask,first,second,attempt);completed++;last=null;break;}
      catch(error){if(!(error instanceof RoundLost))throw error;defeats++;last=error;}
    }
    if(last)throw last;
  }
  assert.equal(completed,96);
  t.diagnostic("normal-AI complete routes "+completed+", actual defeated attempts "+defeats);
});

test("walls and furniture block movement but doorways are open", () => {
  assert(!clear(1.9, -4));
  assert(!clear(-6.14, -9));
  assert(clear(1.9, -2));
  assert(clear(-1.9, -9));
});
test("a ready guard can protect a nearby teammate even when someone else is closer to the ghost", () => {
  const g = newGame([0, 2],{careers:{2:"guard"}});
  Object.assign(g.ghost, { active: true, floor:3, x:0, z: -4 });
  Object.assign(g.players[0], { z: -3, light: false });
  Object.assign(g.players[2], { x: 0, z:-1.5, light: true });
  step(g,{2:{...idle,light:true,skill:true}},0.02);
  assert(g.players[2].guardDash);
  for(let i=0;i<26&&!g.ghost.stun;i++)step(g,{2:{...idle,light:true}},.02);
  assert(g.ghost.stun>1.9&&g.ghost.stun<=2);
  assert(!g.ghost.frozen);
  assert.equal(g.ghost.windup,0);
  assert(g.players[2].recharge>27);
  assert.equal(g.players[2].guardUses,1);
  assert(g.players[0].hits===0);
});

test("one pickup per fuse, progress survives getting caught", () => {
  const g = newGame([0, 1]),
    f = g.fuses[0];
  f.room = 301; g.keyRoom=309;g.noteRooms=[302,304,306];g.wardRoom=307;g.evidenceRooms=[202,211];
  for (const p of Object.values(g.players)) Object.assign(p, { x: -4.6, z: -2 });
  act(g, { use: true });
  assert(!f.taken);
  step(g, { 0: { ...idle, use: true }, 1: { ...idle, use: true } }, 0.02);
  assert.equal(g.fuses.filter((f) => f.taken).length, 1);
  assert(!g.ghost.active);
  Object.assign(g.ghost, { x: -4.6, z: -2,floor:3 });
  for (let i = 0; i < 249; i++) step(g, {}, 0.02);
  assert(g.ghost.active);
  assert.equal(g.players[0].hits, 0);
  for (let i = 0; i < 35; i++) step(g, {}, 0.02);
  assert.equal(g.players[0].hits, 1);
  assert(clear(g.players[0].x,g.players[0].z,g.players[0].floor,false,false));
  assert.equal(g.players[0].lives,1);
  assert(g.seconds < RULES.seconds - RULES.penalty);
  assert(f.taken);
});
test("time runs out and the game remains over until a restart", () => {
  const g = newGame();
  g.seconds = 0.01;
  act(g, {});
  assert.equal(g.result, "lost");
  assert.equal(g.seconds, 0);
  const p = structuredClone(g.players[0]);
  act(g, { forward: 1 });
  assert.deepEqual(g.players[0], p);
});

test("switching wings is possible from every room and the patrol never intersects furniture", () => {
  for (const room of rooms) for (const corner of patrol) {
    const p = { x: room.wing + room.side * 4.6, z: room.z };
    for (let i = 0; i < 200 && distance(p, corner) > 0.03; i++) {
      const next = waypoint(p, corner);
      assert.ok(next);
      const k = Math.min(1, 0.35 / distance(p, next));
      p.x += (next.x - p.x) * k;
      p.z += (next.z - p.z) * k;
      assert(clear(p.x, p.z));
    }
    assert.ok(distance(p, corner) < 0.03, "no path from " + room.number);
  }
});

test("missing items block later tasks, wrong bell resets only the circuit, and teammates can install different pieces", () => {
  const g = newGame([0, 1]);
  Object.assign(g,{keyRoom:309, wardRoom:307,noteRooms:[302,304,306],evidenceRooms:[202,211]});g.fuses[0].room=301;g.fuses[1].room=203;
  const visit = (slot, at) => {
    const p = g.players[slot];
    const cupboard = at.number && !hideable(at.number) && ![...bells, 205, 212].includes(at.number);
    Object.assign(p, { floor: at.floor || (at.number ? Math.floor(at.number/100) : 3), x: at.side ? at.wing + at.side * (cupboard ? 4 : 4.6) : at.x,
      z: at.side ? at.z - (cupboard ? 1.65 : 0) : at.z > 0 ? south : north });
    act(g, { use: true, pitch: storageFor(at.number) === "lowerDrawers" ? -1.15 : 0 }, slot);
  };
  for (const target of [panel, desk(g.keyRoom), desk(312), radio, exit]) {
    visit(0, target);
    assert.equal(actionAt(g, g.players[0]).kind, "locked");
  }
  for (const [i, f] of g.fuses.entries()) {
    const room = desk(f.room);
    visit(i % 2, room);
    visit(i % 2, room);
  }
  visit(0, panel);
  assert.equal(g.installed, 1);
  visit(1, panel);
  assert.equal(g.installed,2);
  visit(0, desk(g.order[0]));
  visit(1, desk(g.order[2]));
  assert.equal(g.rung, 0);
  assert.equal(g.mistakes, 1);
  assert.equal(g.stage, "bells");
  for (const n of g.order) visit(1, desk(n));
  visit(1, desk(g.keyRoom));
  visit(1, desk(g.keyRoom));
  visit(0, desk(312));
  assert.equal(g.stage, "case");
  visit(1, desk(312));
  visit(1, radio);
  visit(0, exit);
  assert.equal(g.result, "");
  assert.equal(g.stage, "evidence");
  for (const [i, n] of g.evidenceRooms.entries()) {
    const room = { ...desk(n), floor: 2 };
    visit(i, room);
    visit(i, room);
  }
  visit(0, { ...radio, floor: 2 });
  assert.equal(g.stage, "fax");
  visit(1, { ...radio, floor: 2 });
  visit(0, { ...desk(205), floor: 2 });
  visit(1, { ...desk(212), floor: 2 });
  visit(0, { ...panel, floor: 2 });
  visit(0, exit);
  assert.equal(g.result, "won");
});

test("a ward spends on miss, but only a visible, aimed hit interrupts capture for both roles", () => {
  for (const ghostSlot of [null, 1]) {
    const g = newGame(ghostSlot ? [0, 1] : [0], { ghostSlot }), p = g.players[0];
    Object.assign(g.ghost, { active: true, floor:3, x: 0, z: -4 });
    Object.assign(p, { x: 4, z: -4 });
    act(g, { ward: true });
    assert.equal(wardCount(p), 0);assert.equal(g.ghost.stun,0);
    addItem(g,"ward",p);
    Object.assign(p, { x: 0, z: -3.5 });
    if(ghostSlot!==null)act(g,{attack:true,yaw:Math.PI},ghostSlot);
    for (let i = 0; i < 12; i++) act(g, {});
    assert(g.ghost.windup > 0);
    act(g, { ward: true });
    assert.equal(wardCount(p), 0);
    assert.equal(g.ghost.windup, 0);
    assert(g.ghost.stun > 3.4&&g.ghost.stun<=3.5);
    for (let i = 0; i < 100; i++) act(g, {});
    assert.equal(p.hits, 0);
    const room = wardDesk(g);
    const cupboard = !hideable(room.number);
    Object.assign(p, { x: room.wing + room.side * (cupboard ? 4 : 4.6), z: room.z - (cupboard ? 1.65 : 0), floor: Math.floor(room.number/100) });
    const pitch=storageFor(room.number)==="lowerDrawers"?-1.15:-.6;
    act(g, { use: true,pitch });
    act(g, { use: true,pitch });
    assert.equal(wardCount(p), 1);
  }
});

test("a bot only tracks what it sees or hears and forgets the last position", () => {
  const g = newGame(), p = g.players[0];
  Object.assign(g.ghost, { active: true, floor:3, x: 0, z: -4 });
  Object.assign(p, { x: 3, z: -3.4 });
  act(g, {});
  assert.equal(g.ghost.trail, null);
  act(g, { run: true, right: 1 });
  assert.equal(g.ghost.trail.x, p.x);
  const heard = p.x;
  Object.assign(p, { x: 4.5, z: -16 });
  act(g, {});
  assert.equal(g.ghost.trail.x, heard);
  for (let i = 0; i < 220; i++) act(g, {});
  assert.equal(g.ghost.trail, null);
});

test("a late flashlight cannot cancel a close attack before two seconds, and the wound shield and hit recovery prevent repeat catches", () => {
  const g = newGame(), p = g.players[0];
  Object.assign(g.ghost, { active: true, floor:3, x:0, z: p.z - 1 });
  for (let i = 0; i < 12; i++) act(g, {});
  assert(g.ghost.windup > 0);
  const windup=g.ghost.windup;
  act(g, { light: true });
  assert(g.ghost.windup>0&&!g.ghost.frozen&&windup>0);
  for (let i = 0; i < 45; i++) act(g, {light:false});
  assert.equal(p.hits, 1);
  assert(p.shield > 0);
  Object.assign(g.ghost, { x:p.x, z:p.z, floor:p.floor, delay: 0 });
  for (let i = 0; i < 50; i++) act(g, {});
  assert.equal(p.hits, 1);
});
