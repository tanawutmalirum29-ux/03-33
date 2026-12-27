// The displayed meter is the complement of the host-calculated fear.
export function sanityPercent(fear){
  const level=Number.isFinite(fear?.level)?Math.max(0,Math.min(1,fear.level)):0;
  return Math.round((1-level)*100);
}
// Wire/authority uses one decimal point: enough for slow fear rates,
// compact across eight survivors. The separate display helper stays integer.
export function hostSanityPercent(fear){
  const level=Number.isFinite(fear?.level)?Math.max(0,Math.min(1,fear.level)):0;
  return Math.round((1-level)*1000)/10;
}
const badgeInterpolation=new WeakMap();
const DISPLAY_MS=160;
function badgePercent(badge,target,now){
  if(!Number.isFinite(now)){badgeInterpolation.delete(badge);return target;}
  let state=badgeInterpolation.get(badge);
  if(!state||now<state.at){state={from:target,to:target,at:now};badgeInterpolation.set(badge,state);return target;}
  const fraction=Math.min(1,Math.max(0,(now-state.at)/DISPLAY_MS));
  const current=state.from+(state.to-state.from)*fraction;
  if(target!==state.to){state={from:current,to:target,at:now};badgeInterpolation.set(badge,state);}
  return current;
}
export function applySanityBadge(badge,percent,now){
  if(!badge)return;
  const target=Number.isFinite(percent)?Math.max(0,Math.min(100,percent)):100;
  const current=badgePercent(badge,target,now),safe=Math.round(current);
  const visual=String(Math.round(current*100)/10000);
  if(badge.dataset.sanityVisual!==visual){
    badge.dataset.sanityVisual=visual;badge.style.setProperty("--sanity",visual);
    // Clip only the bright layer. Loss advances from the brain's top,
    // while the remaining sanity stays visible from the bottom.
    badge.style.setProperty("--sanity-loss",`${Math.round((100-current)*100)/100}%`);
  }
  if(badge.dataset.sanity===String(safe))return;
  badge.dataset.sanity=String(safe);
  badge.dataset.low=String(safe<=25);
  badge.setAttribute('aria-label',`สติ ${safe}%`);
  badge.setAttribute('aria-valuenow',String(safe));
  const row=badge.closest?.('.rosterPlayer');
  if(row?.dataset.rosterLabel)row.setAttribute('aria-label',`${row.dataset.rosterLabel} · สติ ${safe}%`);
}


// The host's percentage is the sole gameplay input for heartbeat/audio.
export function sanityFear(game,player,slot){
 const id=slot??Object.keys(game?.players||{}).find(key=>game.players[key]===player);
 const value=game?.teamSanity?.[id];
 return Number.isFinite(value)?1-Math.max(0,Math.min(100,value))/100:0;
}
