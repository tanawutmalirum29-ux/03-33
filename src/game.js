// จุดเริ่มต้นสำหรับปรับความยาก เวลาเป็นวินาที ระยะทางเป็นเมตร
export const RULES = {
  seconds: 213,
  penalty: 25,
  walk: 2.9,
  sprint: 4.7,
  ghostSpeed: 1.38,
  flashlightReach: 14,
};

const botSpeed = { easy: 0.7, normal: 1, hard: 1.55 };
export const rows = [-2, -9, -16];
export const sides = [-1, 1];
export const exit = { x: 0, z: 2.2 };
export const walls = [],
  furniture = [];
const block = (x, z, w, d) => ({ x, z, w, d });
for (const side of sides) {
  walls.push(block(side * 7.1, -9, 0.2, 21));
  for (const z of [1.5, -5.5, -12.5, -19.5]) walls.push(block(side * 4.5, z, 5.2, 0.2));
  for (const z of rows) {
    for (const end of sides) walls.push(block(side * 1.9, z + end * 2.15, 0.2, 2.7));
    furniture.push(block(side * 3.4, z - 3.1, 1.65, 0.62), block(side * 2.72, z - 0.61, 1.48, 0.12));
    furniture.push(block(side * 6.14, z, 1, 1.5), block(side * 5.56, z + 2.01, 2.72, 1.36));
  }
}
walls.push(block(0, 2.3, 4, 0.2), block(0, -19.6, 4, 0.2));
for (const side of sides) walls.push(block(side * 1.9, 1.9, 0.2, 0.8));
const solid = [...walls, ...furniture];
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inside = (box, x, z, r) => Math.abs(box.x - x) < box.w / 2 + r && Math.abs(box.z - z) < box.d / 2 + r;
export function clear(x, z) {
  return !solid.some((box) => inside(box, x, z, 0.23));
}

function spawn(slot) {
  return { x: [0, -0.82, 0.82, -0.42, 0.42][slot], z: slot >= 3 ? 1.46 : 0.62 };
}

export function newGame(slots = [0], { ghostSlot = null, difficulty = "normal" } = {}) {
  const players = {};
  for (const slot of slots) {
    if (slot !== ghostSlot) players[slot] = { ...spawn(slot), yaw: 0, pitch: 0, light: true, hits: 0 };
  }
  return {
    players,
    seconds: RULES.seconds,
    result: "",
    fuses: rows.map((z) => ({ x: Math.random() < 0.5 ? -6.14 : 6.14, z, taken: false })),
    ghost: {
      slot: ghostSlot,
      difficulty,
      catches: 0,
      x: 0,
      z: -18.5,
      yaw: 0,
      frozen: false,
      active: false,
      delay: 0,
    },
  };
}

export function removePlayer(game, slot) {
  if (game.ghost.slot === slot) {
    game.ghost.slot = null;
    return;
  }
  delete game.players[slot];
  if (!game.result && !Object.keys(game.players).length) game.result = "abandoned";
}

export function interaction(game, player) {
  const fuse = game.fuses.find((f) => !f.taken && distance(f, player) < 2.1);
  if (fuse) return "fuse";
  if (distance(exit, player) < 1.5) return game.fuses.every((f) => f.taken) ? "escape" : "locked";
  return "";
}

function move(player, input, dt) {
  const { yaw, forward, right, run } = input;
  const amount = ((run ? RULES.sprint : RULES.walk) * dt) / Math.max(1, Math.hypot(forward, right));
  const x = player.x + (Math.cos(yaw) * right - Math.sin(yaw) * forward) * amount;
  const z = player.z - (Math.cos(yaw) * forward + Math.sin(yaw) * right) * amount;
  if (clear(x, player.z)) player.x = x;
  if (clear(player.x, z)) player.z = z;
}

function roomDoor(p) {
  if (Math.abs(p.x) < 1.65) return null;
  const z = rows.find((center) => Math.abs(p.z - center) < 3.5);
  return z === undefined ? null : { x: Math.sign(p.x) * 1.49, z };
}

function sight(a, b) {
  // Segment against wall rectangles. A ray must pass through the doorway.
  for (const box of walls) {
    const dx = b.x - a.x || 1e-8,
      dz = b.z - a.z || 1e-8;
    const x1 = (box.x - box.w / 2 - a.x) / dx,
      x2 = (box.x + box.w / 2 - a.x) / dx;
    const z1 = (box.z - box.d / 2 - a.z) / dz,
      z2 = (box.z + box.d / 2 - a.z) / dz;
    if (Math.max(0, Math.min(x1, x2), Math.min(z1, z2)) <= Math.min(1, Math.max(x1, x2), Math.max(z1, z2)))
      return false;
  }
  return true;
}

export function lit(p, ghost) {
  if (!p.light) return false;
  const d = distance(p, ghost);
  if (d > RULES.flashlightReach) return false;
  const aim = ((p.x - ghost.x) * Math.sin(p.yaw) + (p.z - ghost.z) * Math.cos(p.yaw)) * Math.cos(p.pitch);
  return aim > d * 0.928 && sight(p, ghost);
}

function haunt(game, inputs, dt) {
  const g = game.ghost;
  const controlled = g.slot !== null;
  const input = controlled && inputs[g.slot];
  // The model faces +Z, the first-person camera looks along -Z.
  if (input) g.yaw = input.yaw + Math.PI;
  if (!g.active) {
    // Scout unseen until the first fuse. Nobody can be caught yet.
    if (input) move(g, input, dt);
    return;
  }
  g.delay = Math.max(0, g.delay - dt);
  const team = Object.entries(game.players).sort(([, a], [, b]) => distance(a, g) - distance(b, g));
  g.frozen = team.some(([, p]) => lit(p, g));
  const [slot, target] = team[0];
  if (!controlled) g.yaw = Math.atan2(target.x - g.x, target.z - g.z);
  if (g.frozen || g.delay > 0) return;

  if (distance(target, g) < 0.88 && sight(g, target)) {
    target.hits++;
    g.catches++;
    Object.assign(target, spawn(slot));
    game.seconds -= RULES.penalty;
    Object.assign(g, { x: 0, z: -18.5, delay: 2 });
    return;
  }
  if (controlled) {
    if (input) move(g, input, dt);
    return;
  }
  let waypoint = target;
  if (!sight(g, target)) {
    // Approach each opening straight on so the ghost cannot snag on a doorpost.
    const entry = roomDoor(target),
      leave = roomDoor(g);
    const insideRoom = (door) => door && { x: Math.sign(door.x) * 2.35, z: door.z };
    const route = [insideRoom(entry), entry, leave, insideRoom(leave)];
    waypoint = route.find((p) => p && distance(p, g) > 0.03 && sight(g, p)) || { x: 0, z: g.z };
  }
  const base = RULES.ghostSpeed + 0.24 * (game.fuses.filter((f) => f.taken).length - 1);
  const speed = base * botSpeed[g.difficulty];
  const k = Math.min(1, (speed * dt) / (distance(g, waypoint) || 1));
  g.x += (waypoint.x - g.x) * k;
  g.z += (waypoint.z - g.z) * k;
}

// Runs on the solo player or the friend's computer that created the room.
export function step(game, inputs, dt) {
  if (game.result) return;
  for (const [slot, player] of Object.entries(game.players)) {
    const input = inputs[slot];
    if (!input) continue;
    Object.assign(player, { yaw: input.yaw, pitch: input.pitch, light: input.light });
    move(player, input, dt);
    if (!input.use) continue;
    input.use = false;
    const action = interaction(game, player);
    if (action === "fuse") {
      game.fuses.find((f) => !f.taken && distance(f, player) < 2.1).taken = true;
      game.ghost.active = true;
    } else if (action === "escape") {
      game.result = "won";
      return;
    }
  }
  haunt(game, inputs, dt);
  game.seconds = Math.max(0, game.seconds - dt);
  if (game.seconds === 0) game.result = "lost";
}
