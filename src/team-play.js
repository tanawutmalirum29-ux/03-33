// The host is the only writer of team state. Incoming packets are intentions,
// never assertions of position, inventory ownership, battery charge or identity.
import { desk, distance, locationLabel, sight, wings } from "./floor.js";
import { full, usableLight, itemTypes } from "./inventory.js";
import { cctvDoor, cctvUnlocked } from "./power.js";

export const TEAM_RULES = Object.freeze({ reach: 2, offer: 12, order: 90, approval: 25, pingCooldown: 2, danger: 6, ping: 30 });
const slotId = v => (typeof v === "number" || typeof v === "string" && /^[0-4]$/.test(v)) && Number.isInteger(+v) && +v >= 0 && +v <= 4 ? +v : null;
const live = p => !!p && !p.eliminated && !p.obscured;
const real = p => live(p) && !p.bot;
const eligible = (game, slot) => slot !== null && game.ghost.slot !== slot && real(game.players[slot]);
const point = p => ({ x:p.x,z:p.z,floor:p.floor });
const bad = reason => ({ ok:false,reason });
const ok = details => ({ ok:true,...details });
const kinds = new Set(["follow","stay","search","help","cancel","approve"]);
const pingKinds = new Set(["danger","item","rally"]);
export const createTeamState = () => ({ time:0, orders:{}, pings:{}, offers:{}, waiting:{}, lastPing:{}, searched:{}, nextOfferId:1 });

function near(game, from, to) {
  if (from===null || game.ghost.slot===from || !live(game.players[from]) || to===null || game.ghost.slot===to || !live(game.players[to]) || from === to) return false;
  const a=game.players[from], b=game.players[to];
  if (a.hidden || b.hidden || a.camera != null || b.camera != null || a.floor!==b.floor ||
      !(distance(a,b)<=TEAM_RULES.reach) || !sight(a,b)) return false;
  // floor.sight handles static walls, but the powered CCTV door is dynamic.
  if (a.floor===2 && !cctvUnlocked(game) && (a.x-cctvDoor.x)*(b.x-cctvDoor.x)<=0 && a.x!==b.x) {
    const t=(cctvDoor.x-a.x)/(b.x-a.x);
    if (Math.abs(a.z+(b.z-a.z)*t-cctvDoor.z)<cctvDoor.d/2) return false;
  }
  return true;
}
export function canTransfer(game,from,to) { return near(game,slotId(from),slotId(to)); }
export function nearbyTeammates(game, slot) {
  const from=slotId(slot);
  return Object.keys(game.players).map(slotId).filter(to=>near(game,from,to));
}
const reservedItem = (game,offer) => game.players[offer.from]?.items?.find(item=>item.id===offer.itemId&&item.type===offer.type);
function clean(game,team) {
  if (game.result) {
    team.orders={};team.pings={};team.offers={};team.waiting={};team.lastPing={};
    return;
  }
  for (const [id,order] of Object.entries(team.orders)) {
    const bot=game.players[id];
    if (!eligible(game,order.owner) || !live(bot) || !bot.bot || order.expires<=team.time ||
        order.kind==="help" && !live(game.players[order.friend]) ||
        order.kind==="search" && order.stage!==game.stage ||
        order.kind==="approve" && (order.stage!==game.stage || team.waiting[id]?.key!==order.key)) delete team.orders[id];
  }
  for (const [id,ping] of Object.entries(team.pings))
    if (!eligible(game,+id) || ping.expires<=team.time) delete team.pings[id];
  for (const [id] of Object.entries(team.lastPing))
    if (!eligible(game,+id)) delete team.lastPing[id];
  for (const [id,offer] of Object.entries(team.offers))
    if (offer.expires<=team.time || !near(game,offer.from,offer.to) || !reservedItem(game,offer) ||
        full(game.players[offer.to])) delete team.offers[id];
  for (const [id,wait] of Object.entries(team.waiting))
    if (!live(game.players[id]) || !game.players[id].bot || wait.stage!==game.stage) delete team.waiting[id];
}
export function searchPhase(game) {
  return game.stage+":"+(game.investigation?.records?.length||0);
}
export function recordSearched(game,action) {
  if(!action?.number||!["drawers","lowerDrawers","cupboards","files"].includes(action.type))return;
  const team=game.team??=createTeamState();
  const key=action.number+":"+action.type+(action.type==="files"?":"+action.index:"");
  (team.searched??={})[key]={room:action.number,type:action.type,index:action.index,phase:searchPhase(game)};
}
export function searchedLocations(game) {
  return Object.values(game.team?.searched||{}).filter(s=>s.phase===searchPhase(game));
}
export function tickTeam(game,dt=0) {
  const team=game.team??=createTeamState();
  team.time += Number.isFinite(dt) ? Math.max(0,dt) : 0;
  clean(game,team);
  if(game.botMode==="assistant"&&!Object.values(game.players).some(real))game.botMode="free";
  return team;
}
// Deliberately return no team data for ghosts, spectators or AI.
// The caller must use this for local/remote UI projection, not merely hide labels.
export function teamFor(game,slot) {
  const id=slotId(slot);
  if (!eligible(game,id) || game.result) return null;
  const team=game.team;
  if (!team) return null;
  return { ...team, offers:Object.fromEntries(Object.entries(team.offers).filter(([,offer])=>offer.from===id||offer.to===id)),lastPing:{} };
}

function order(game,team,owner,msg) {
  const bot=slotId(msg.bot), p=game.players[bot], kind=msg.kind;
  if (!kinds.has(kind) || !live(p) || !p.bot) return bad("invalid-bot");
  const current=team.orders[bot];
  if (current && current.owner!==owner) return bad("reserved");
  if (kind==="cancel") {
    if (!current) return bad("no-order");
    delete team.orders[bot];
    return ok({});
  }
  const o={owner,bot,kind,target:null,friend:null,floor:null,wing:null,stage:game.stage,expires:team.time+TEAM_RULES.order};
  if (kind==="stay") o.target=point(p);
  if (kind==="help") {
    const friend=msg.friend==null?owner:slotId(msg.friend);
    if (friend===bot || !live(game.players[friend])) return bad("invalid-friend");
    o.friend=friend;
  }
  if (kind==="follow") o.friend=owner;
  if (kind==="search") {
    const a=game.players[owner];
    o.floor=msg.floor??a.floor;
    o.wing=msg.wing??(a.x<7.1?wings[0]:wings[1]);
    if (![2,3].includes(o.floor) || !wings.includes(o.wing)) return bad("invalid-region");
    // Restrict the early search to already disclosed floor/wing clues, not
    // hidden exact rooms. A search target cannot unlock a closed stair/door.
    if (game.stage==="search"&&!game.fuses.some(f=>!f.taken&&Math.floor(f.room/100)===o.floor&&desk(f.room)?.wing===o.wing))
      return bad("no-clue");
  }
  if (kind==="approve") {
    const wait=team.waiting[bot];
    if (!wait || wait.stage!==game.stage || typeof wait.key!=="string" || !wait.key.length) return bad("not-waiting");
    o.key=wait.key;o.approvalKind=wait.kind;o.room=wait.room??null;o.expires=team.time+TEAM_RULES.approval;
  }
  team.orders[bot]=o;
  return ok({order:o});
}
function ping(game,team,owner,msg) {
  if (!pingKinds.has(msg.kind)) return bad("invalid-ping");
  if (team.lastPing[owner]!=null && team.time-team.lastPing[owner]<TEAM_RULES.pingCooldown) return bad("cooldown");
  const player=game.players[owner];
  const p={x:msg.x??player.x,z:msg.z??player.z,floor:msg.floor??player.floor};
  // Map coordinates are not movement authority. Clamp accepted positions to
  // the actual building; room interiors may legitimately contain furniture.
  if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || ![2,3].includes(p.floor) ||
      p.x < -7 || p.x >21.2 || p.z < -23.5 || p.z >5.5) return bad("invalid-point");
  const marker={owner,kind:msg.kind,...p,room:locationLabel(p),expires:team.time+(msg.kind==="danger"?TEAM_RULES.danger:TEAM_RULES.ping)};
  team.pings[owner]=marker;team.lastPing[owner]=team.time;
  return ok({ping:marker});
}
function offer(game,team,from,msg) {
  const to=slotId(msg.to);
  if (!near(game,from,to)) return bad("out-of-reach");
  if (full(game.players[to])) return bad("full");
  if (team.offers[from]) return bad("reserved");
  const item=game.players[from].items.find(item=>item.id===msg.itemId);
  if (!item||!Object.hasOwn(itemTypes,item.type)) return bad("item-missing");
  const o={id:team.nextOfferId++,from,to,itemId:item.id,type:item.type,expires:team.time+TEAM_RULES.offer};
  team.offers[from]=o;
  // An AI recipient explicitly accepts a valid offer on the host; human
  // recipients always see the offer and must press Accept themselves.
  if(game.players[to].bot)return respond(game,team,to,{type:"accept",id:o.id});
  return ok({offer:o});
}
function respond(game,team,slot,msg) {
  const o=Object.values(team.offers).find(o=>o.id===msg.id);
  if (!o) return bad("offer-missing");
  if (msg.type==="cancelOffer") {
    if (o.from!==slot) return bad("not-owner");
    delete team.offers[o.from];
    return ok({});
  }
  if (o.to!==slot) return bad("not-recipient");
  delete team.offers[o.from]; // consume once, even if a late acceptance fails
  if (msg.type==="reject") return ok({});
  if (!near(game,o.from,o.to)) return bad("out-of-reach");
  const from=game.players[o.from],to=game.players[o.to],item=reservedItem(game,o);
  if (!item) return bad("item-missing");
  if (full(to)) return bad("full");
  // Move the exact object, not a clone constructed from an untrusted packet.
  // Battery may have drained since the offer; preserve its current charge.
  from.items.splice(from.items.indexOf(item),1);
  to.items.push(item);
  if (item.type==="light"&&!usableLight(from)) from.light=false;
  return ok({offer:o,accepted:true});
}
export function applyTeamMessage(game,sender,msg) {
  const owner=slotId(sender);
  if (!game || game.result || !eligible(game,owner)) return bad("not-survivor");
  if (!msg || typeof msg!=="object" || Array.isArray(msg)) return bad("invalid-message");
  const team=tickTeam(game,0);
  switch (msg.type) {
    case "order": return order(game,team,owner,msg);
    case "ping": return ping(game,team,owner,msg);
    case "offer": return offer(game,team,owner,msg);
    case "requestItem": {
      const from=slotId(msg.from);
      if (!live(game.players[from]) || !game.players[from].bot) return bad("invalid-bot");
      return offer(game,team,from,{to:owner,itemId:msg.itemId});
    }
    case "accept":case "reject":case "cancelOffer":return respond(game,team,owner,msg);
    default:return bad("invalid-message");
  }
}
