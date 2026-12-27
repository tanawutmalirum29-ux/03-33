import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addItem, CAPACITY, dropItem, nearbyDrop, pickUpDrop } from "../src/inventory.js";
import { newGame, removePlayer, step } from "../src/game.js";
import { actionAt, interact, mission, scenario } from "../src/story.js";
import { clear, desk, north, panel, radio, sight, south } from "../src/floor.js";
import { foot, height, point, stairs, TURN } from "../src/stairs.js";
import { hideable, storageFor } from "../src/storage.js";

const types = (p) => p.items.map((item) => item.type);

function collect(g, player, number) {
  const { wing, side, z } = desk(number);
  const cupboard = !hideable(number);
  Object.assign(player, {
    x: wing + side * (cupboard ? 4 : 4.6), z: z - (cupboard ? 1.65 : 0),
    floor: Math.floor(number / 100), pitch: storageFor(number) === "lowerDrawers" ? -1.15 : -0.6,
  });
  assert.equal(actionAt(g,player)?.kind, "toggle");
  interact(g,player);
  interact(g,player);
}

const idle = { forward: 0, right: 0, yaw: 0, pitch: 0, light: true };
const act = (game, p, command) => step(game, { [p]: { ...idle, ...command } }, 0.01);

test("a full belt refuses a fifth pickup and leaves it in the open drawer", () => {
  const g = newGame([0, 1]), [a, b] = Object.values(g.players);
  assert.deepEqual(types(a), ["light", "ward"]);
  assert(mission(g,a).title.includes("ฟิวส์"));
  Object.assign(g,{keyRoom:309,wardRoom:307,noteRooms:[302,304,306],evidenceRooms:[202,211]});
  g.fuses[0].room=204;g.fuses[1].room=305;
  collect(g, a, 305);
  assert(mission(g,a).title.includes("ติดตั้งฟิวส์"));
  collect(g, a, 307);
  assert.deepEqual(types(a), ["light", "ward", "fuse", "ward"]);
  assert.deepEqual(types(b), ["light", "ward"]);
  assert.equal(new Set(a.items.map((i) => i.id)).size, CAPACITY);
  assert.equal(addItem(g, "key", a), null);
  collect(g, a, 204);
  assert.equal(actionAt(g, a).kind, "locked");
  assert(!g.fuses[0].taken);
  const firstWard = a.items[1];
  act(g, 0, { drop: firstWard.id });
  assert.equal(a.items.length, 3);
  interact(g, a);
  assert.deepEqual(types(a), ["light", "fuse", "ward", "fuse"]);
  assert.equal(g.drops[0].item, firstWard);
  Object.assign(a, { x:panel.x, z:north, floor:3 });
  assert.equal(actionAt(g,a).items.length,2);
  interact(g,a);
  assert.deepEqual(types(a), ["light", "ward"]);
  assert.equal(g.installed,2);
  assert.equal(g.stage,"bells");
  assert.deepEqual(types(newGame().players[0]), ["light","ward"]);
});

test("drops have a single owner, can transfer once, and append to the recipient even for an older item", () => {
  const g = newGame([0,1,2]), [a,b,c] = Object.values(g.players);
  const ward=a.items[1],light=a.items[0];
  const command = { ...idle, drop:ward.id, use:true };
  step(g,{0:command},0.01);
  assert.equal(command.drop,false);
  assert(a.light);
  act(g,0,{light:true});
  assert(a.light);
  assert.equal(g.drops.length,1);
  const d = g.drops[0];
  assert(clear(d.x,d.z,d.floor) && sight(a,d));
  Object.assign(b,{x:d.x,z:d.z+0.3});
  Object.assign(c,{x:d.x,z:d.z+0.3});
  const snapshot = JSON.parse(JSON.stringify(g));
  assert.equal(actionAt(snapshot,snapshot.players[1]).id,ward.id);
  step(g, { 1:{...idle,use:ward.id}, 2:{...idle,use:ward.id} },0.01);
  assert.deepEqual(types(b), ["light","ward","ward"]);
  assert.equal(b.items.at(-1).id,ward.id);
  assert.deepEqual(types(c),["light","ward"]);
  assert.equal(g.drops.length,0);
  act(g,2,{drop:ward.id});
  assert.equal(g.drops.length,0);
  act(g,1,{drop:ward.id});
  assert(b.light);
  a.z = g.drops[0].z + 1;
  act(g,0,{use:ward.id});
  act(g,0,{light:true});
  assert(a.light);
  assert.deepEqual(types(a),["light","ward"]);
});

test("capacity, floor, walls, reach, hiding and ghost role are checked by the host", () => {
  const g = newGame([0,1,2],{ghostSlot:2}), [a,b] = Object.values(g.players);
  Object.assign(a,{x:0,z:-4,yaw:-Math.PI/2});
  const {id} = a.items[1];
  a.hidden=301;
  const queue = { ...idle, drop:id };
  step(g,{0:queue},0.01);
  assert(!queue.drop && !g.drops.length);
  a.hidden=0;
  act(g,2,{drop:id});
  assert(!g.drops.length);
  assert(dropItem(g,a,id));
  const d=g.drops[0];
  assert.equal(nearbyDrop(g,b),null);
  Object.assign(b,{x:d.x,z:d.z,floor:2});
  assert(!pickUpDrop(g,b,id));
  Object.assign(b,{x:2.55,z:-4,floor:3});
  assert(!sight(b,d));
  assert(!pickUpDrop(g,b,id));
  Object.assign(b,{x:d.x,z:d.z});
  addItem(g,"ward",b);
  addItem(g,"ward",b);
  assert(!pickUpDrop(g,b,id));
  assert.equal(g.drops.length,1);
  assert.equal(b.items.length,CAPACITY);
});

test("a disconnect releases items even from a closet and another player can finish the task", () => {
  const g = newGame([0,1]), [a,b] = Object.values(g.players);
  const key=addItem(g,"key",a);
  g.stage="case";
  Object.assign(a,{x:-3.4,z:-4.16,hidden:301});
  removePlayer(g,0);
  assert.equal(g.drops.length,2);assert(!g.drops.some(d=>d.item.type==="light"));
  const d=g.drops.find((d)=>d.item.id===key.id);
  Object.assign(b,{x:d.x,z:d.z,pitch:-1});
  assert(pickUpDrop(g,b,key.id));
  addItem(g,"ward",b);
  Object.assign(b,{x:18.8,z:-16,pitch:0});
  interact(g,b);
  assert.equal(g.stage,"radio");
  assert.deepEqual(types(b),["light","ward","ward","tape"]);
  assert(!g.drops.some((d)=>d.item.id===key.id));
});

test("stair landings and steps keep a dropped item in reach on both routes", () => {
  for (const s of stairs) for (const floor of [2,3]) {
    for (const pos of [foot(s,floor), point(s,floor===2?0.9:-0.9,1.9), point(s,0,TURN)]) {
      const game=newGame(), p=game.players[0];
      game.stage="bells";
      Object.assign(p,pos,{floor});
      const {id}=p.items[1];
      assert(dropItem(game,p,id));
      const d=nearbyDrop(game,p);
      assert(d && clear(d.x,d.z,d.floor));
      assert(Math.abs(height(p)-height(d))<1);
      assert(pickUpDrop(game,p,id));
    }
  }
});

test("the host spends the selected ward exactly once and rejects another player's or an obsolete ID", () => {
  const game = newGame([0,1]), [a,b] = Object.values(game.players);
  const first = a.items[1], second = addItem(game,"ward",a);
  Object.assign(game.ghost, { x:a.x, z:a.z-3, floor:a.floor, active:true });
  function use(ward) {
    game.ghost.stun = 0;
    step(game, { 0: { ward, forward:0, right:0, yaw:0, pitch:0, light:false } }, 0.01);
  }
  for (const id of [b.items[1].id, a.items[0].id]) {
    use(id);
    assert.equal(game.ghost.stun, 0);
  }
  use(second.id);
  assert(game.ghost.stun > 0);
  assert.deepEqual(a.items.slice(1), [first]);
  use(second.id);
  assert.equal(game.ghost.stun, 0);
  assert.deepEqual(a.items.slice(1), [first]);
  use(true);
  assert.deepEqual(types(a), ["light"]);
  assert.deepEqual(types(b), ["light","ward"]);
});

test("the fax takes one physical item at a time, in either order and from different people", () => {
  const game = newGame([0,1]), [a,b] = Object.values(game.players);
  game.stage = "evidence";
  game.evidenceRooms = [202,211];
  collect(game,b,211);
  assert.deepEqual(types(a),["light","ward"]);
  assert.deepEqual(types(b),["light","ward","film"]);
  Object.assign(b,{x:radio.x,z:south});
  interact(game,b);
  assert.deepEqual(game.sent,[false,true]);
  assert.equal(game.stage,"evidence");
  collect(game,a,202);
  assert.deepEqual(types(a),["light","ward","log"]);
  Object.assign(a,{x:radio.x,z:south});
  interact(game,a);
  assert.equal(game.stage,"water");
  assert.deepEqual(types(a),["light","ward"]);
  assert.deepEqual(types(b),["light","ward"]);
});

test("cover and orientation screen have the game name, map and episode are round details", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const cover = html.slice(0, html.indexOf('<section id="hud"'));
  assert.match(cover, /<title>03:33<\/title>/);
  assert.match(cover, /<h1 aria-label="03:33">/);
  const visibleCover=cover.slice(cover.indexOf("<body"));
  assert(!visibleCover.includes(scenario.map) && !visibleCover.includes(scenario.episode));
  const prepare=html.split('id="prepare"')[1].split("</section>")[0];
  assert.match(prepare,/data-map/);assert.match(prepare,/data-mode/);assert.match(prepare,/data-episode/);
  const friends=html.split('id="friends"')[1].split("</section>")[0];
  assert.doesNotMatch(friends,/data-map-id|data-episode/);
  const waiting=html.split('id="waiting"')[1].split("</section>")[0];
  assert.match(waiting,/id="lobbyEconomy"[\s\S]*id="lobbyMap"/);
  assert.doesNotMatch(waiting,/data-episode/);
});
