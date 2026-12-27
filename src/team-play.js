import {dormAllowed} from "./dorm-scope.js";
import {interruptFirstAid} from "./first-aid.js";
// The host is the only writer of team state. Incoming packets are intentions,
// never assertions of position, inventory ownership, battery charge or identity.
import { insideHospital } from "./hospital-plan.js";
import { archiveRecords, archiveWatching } from "./archive.js";
import { desk, distance, locationLabel, sight } from "./floor.js";
import {recordTeamRescueReveal} from "./team-hit-reveal.js";
import {samePhotoDimension,dimensionPoint} from "./world-dimension.js";
import { full, itemTypes,itemLimitAllows } from "./inventory.js";

export const TEAM_RULES = Object.freeze({ reach: 2, offer: 12, order: 90, approval: 25, pingCooldown: 2, rescueCooldown:5, rescueReveal:3, rescueRadius:3, danger: 6, ping: 30 });
const slotId = v => (typeof v === "number" || typeof v === "string" && /^[0-9]$/.test(v)) && Number.isInteger(+v) && +v >= 0 && +v <= 9 ? +v : null;
const live = p => !!p && !p.eliminated && !p.downed && !p.obscured;
const real = p => live(p) && !p.bot;
const eligible = (game, slot) => slot !== null && game.ghost.slot !== slot && real(game.players[slot]);
const rescueSender=(game,slot)=>slot!==null&&!!game.players?.[slot]?.downed&&!game.players[slot].bot&&!game.players[slot].eliminated&&!game.players[slot].escaped;
const signalSender=(game,slot,kind)=>kind==="rescue"?rescueSender(game,slot):eligible(game,slot);
const point = p => dimensionPoint(p,{ x:p.x,z:p.z,floor:p.floor });
const rescueTimers=new WeakMap();
export function rescueCallRemaining(game,slot){
 if(!game||!rescueSender(game,slotId(slot))||game.result)return 0;
 if(Number.isFinite(game.rescueCallCooldown))return Math.max(0,game.rescueCallCooldown);
 const deadline=rescueTimers.get(game)?.get(game.players[slot])||0;
 return Math.max(0,deadline-(game.team?.time||0));
}
const bad = reason => ({ ok:false,reason });
const ok = details => ({ ok:true,...details });
export const CALLOUTS=Object.freeze({danger:"ผู้ล่าอยู่ตรงนี้",item:"พบของตรงนี้",rally:"รวมตรงนี้"});
const pingKinds=new Set(Object.keys(CALLOUTS));
export const CALLOUT_SECONDS=5;
export const createTeamState = () => ({ time:0, orders:{}, pings:{}, offers:{}, waiting:{}, lastPing:{}, searched:{}, nextOfferId:1 });

function near(game, from, to) {
  if (from===null || game.ghost.slot===from || !live(game.players[from]) || to===null || game.ghost.slot===to || !live(game.players[to]) || from === to) return false;
  const a=game.players[from], b=game.players[to];
  if (a.hidden || b.hidden || a.camera != null || b.camera != null || a.floor!==b.floor ||
      !(distance(a,b)<=TEAM_RULES.reach) || !sight(a,b,game)) return false;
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
  // Discard any legacy order/approval state; no command can steer a bot.
  if(Object.keys(team.orders??{}).length)team.orders={};
  if(Object.keys(team.waiting??{}).length)team.waiting={};
  for (const [id,ping] of Object.entries(team.pings))
    if (!signalSender(game,+id,ping.kind) || ping.expires<=team.time || (ping.kind==="archive"&&(game.stage!=="bells"||ping.clip<game.rung))) delete team.pings[id];
  for(const [id,ping] of Object.entries(team.pings))if(ping.kind==="rescue"){
    const p=game.players[id];Object.assign(ping,point(p),{worldId:p.worldId||0,room:locationLabel(p,game)});
  }
  for (const [id] of Object.entries(team.lastPing))
    if (!eligible(game,+id)&&!rescueSender(game,+id)) delete team.lastPing[id];
  for (const [id,offer] of Object.entries(team.offers))
    if (offer.type==="light"||offer.expires<=team.time || !near(game,offer.from,offer.to) || !reservedItem(game,offer) ||
        full(game.players[offer.to]) || !itemLimitAllows(game,game.players[offer.to],offer.type)) delete team.offers[id];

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
  game.botMode="free";
  return team;
}
// Deliberately return no team data for ghosts, spectators or AI.
// The caller must use this for local/remote UI projection, not merely hide labels.
export function teamFor(game,slot) {
  const id=slotId(slot);
  if (!eligible(game,id) || game.result) return null;
  const team=game.team;
  if (!team) return null;
  return { ...team, pings:Object.fromEntries(Object.entries(team.pings).filter(([,p])=>p.kind!=="rescue"||samePhotoDimension(game.players[id],p))), offers:Object.fromEntries(Object.entries(team.offers).filter(([,offer])=>offer.from===id||offer.to===id)),lastPing:{} };
}

// The shared archive has only completed clips. Accept an index, never a
// claimed room number/coordinate, and limit sharing to the live bell task.
export function archiveShareChoices(game,sender){
  const owner=slotId(sender),p=game?.players[owner];
  if(!game||game.result||game.stage!=="bells"||!eligible(game,owner)||p.hidden||
    (p.camera!=null&&!archiveWatching(p))||!Object.keys(game.players).some(id=>+id!==owner&&eligible(game,+id)))return [];
  return archiveRecords(game).filter(c=>c.index>=game.rung&&c.index<3);
}
export function pingText(p){
  return p?.kind==="rescue"?"ขอความช่วยเหลือ":p?.kind==="archive"?"กริ่ง "+(p.clip+1)+" · "+p.roomNumber:CALLOUTS[p?.kind];
}
// A short sender-specific label; map markers have their own longer lifetime.
// Host rendering must also apply this eligibility, not just guest projection.
export function activeCallout(game,viewer,sender){
 const id=slotId(viewer),from=slotId(sender);
 if(!game||!eligible(game,id)||game.result)return null;
 const p=game.team?.pings?.[from];
 if(!p||!signalSender(game,from,p.kind)||p.expires<=game.team.time||p.kind==="rescue"&&!samePhotoDimension(game.players[id],p))return null;
 return p&&p.owner===from&&(pingKinds.has(p.kind)||p.kind==="archive"||p.kind==="rescue")&&game.team.time<(p.sentAt??p.expires-(p.kind==="danger"?TEAM_RULES.danger:TEAM_RULES.ping))+CALLOUT_SECONDS
   ? {kind:p.kind,text:pingText(p),owner:from}:null;
}
function ping(game,team,owner,msg) {
  if (!pingKinds.has(msg.kind)) return bad("invalid-ping");
  if (team.lastPing[owner]!=null && team.time-team.lastPing[owner]<TEAM_RULES.pingCooldown) return bad("cooldown");
  const player=game.players[owner];
  const p={x:msg.x??player.x,z:msg.z??player.z,floor:msg.floor??player.floor};
  // Map coordinates are not movement authority. Clamp accepted positions to
  // the actual building; room interiors may legitimately contain furniture.
  if(game.dorm){
    if(!dormAllowed(game.dorm,p)||![1,2,3,4].includes(p.floor)||![p.x,p.z].every(Number.isFinite)||Math.abs(p.x)>30||Math.abs(p.z)>24)return bad("invalid-point");
    p.v2=true;
  }else if(game.hospital){if(!insideHospital(p))return bad("invalid-point");
  }else if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || ![2,3].includes(p.floor) ||
      p.x < -7 || p.x >21.2 || p.z < -23.5 || p.z >5.5) return bad("invalid-point");
  const marker={owner,kind:msg.kind,...p,room:locationLabel(p,game),sentAt:team.time,expires:team.time+(msg.kind==="danger"?TEAM_RULES.danger:TEAM_RULES.ping)};
  team.pings[owner]=marker;team.lastPing[owner]=team.time;
  return ok({ping:marker});
}
function archivePing(game,team,owner,msg){
  if(!Number.isInteger(msg.clip)||msg.clip<0||msg.clip>2)return bad("archive-unseen");
  const record=archiveShareChoices(game,owner).find(c=>c.index===msg.clip);
  if(!record)return bad("archive-unseen");
  if(team.lastPing[owner]!=null&&team.time-team.lastPing[owner]<TEAM_RULES.pingCooldown)return bad("cooldown");
  const r=desk(record.room);
  // Map pin is in the known room, not the viewer's location or arbitrary coordinates.
  const marker={owner,kind:"archive",clip:record.index,roomNumber:record.room,room:"ห้อง "+record.room,
    x:r.wing+r.side*4.5,z:r.z,floor:3,sentAt:team.time,expires:team.time+TEAM_RULES.ping};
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
  if(item.type==="light")return bad("light-locked");
  if (!itemLimitAllows(game,game.players[to],item.type)) return bad("fuse-limit");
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
  if(item.type==="light")return bad("light-locked");
  if (full(to)) return bad("full");
  if (!itemLimitAllows(game,to,item.type)) return bad("fuse-limit");
  // Move the exact object, not a clone constructed from an untrusted packet.
  if(item.type==="medkit"&&from.firstAidPose?.item===item.id)interruptFirstAid(game,from);
  from.items.splice(from.items.indexOf(item),1);
  to.items.push(item);
  return ok({offer:o,accepted:true});
}
export function applyTeamMessage(game,sender,msg) {
  const owner=slotId(sender);
  if (!game || game.result) return bad("not-survivor");
  if (!msg || typeof msg!=="object" || Array.isArray(msg)) return bad("invalid-message");
  if(msg.type==="requestRescue"){
    if(!rescueSender(game,owner))return bad("not-survivor");
    if(Object.keys(msg).some(k=>k!=="type"))return bad("invalid-message");
    const team=tickTeam(game,0),p=game.players[owner];
    if(rescueCallRemaining(game,owner)>1e-9)return bad("cooldown");
    const seconds=Math.min(TEAM_RULES.rescueReveal,p.downed.remaining);
    const marker={owner,kind:"rescue",...point(p),room:locationLabel(p,game),sentAt:team.time,expires:team.time+seconds};
    team.pings[owner]=marker;
    let timers=rescueTimers.get(game);if(!timers)rescueTimers.set(game,timers=new WeakMap());
    timers.set(p,team.time+TEAM_RULES.rescueCooldown);
    recordTeamRescueReveal(game,p,seconds,TEAM_RULES.rescueRadius);
    return ok({ping:marker,rescue:true});
  }
  if(!eligible(game,owner))return bad("not-survivor");
  const team=tickTeam(game,0);
  switch (msg.type) {
    case "order": return bad("autonomous");
    case "ping": return ping(game,team,owner,msg);
    case "archivePing": return archivePing(game,team,owner,msg);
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
