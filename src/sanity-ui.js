// The displayed meter is the complement of the host-calculated fear.
export function sanityPercent(fear){
  const level=Number.isFinite(fear?.level)?Math.max(0,Math.min(1,fear.level)):0;
  return Math.round((1-level)*100);
}
export function applySanityBadge(badge,percent){
  if(!badge)return;
  const safe=Number.isFinite(percent)?Math.round(Math.max(0,Math.min(100,percent))):100;
  if(badge.dataset.sanity===String(safe))return;
  badge.dataset.sanity=String(safe);
  badge.dataset.low=String(safe<=25);
  badge.style.setProperty('--sanity',String(safe/100));
  badge.setAttribute('aria-label',`สติ ${safe}%`);
  badge.setAttribute('aria-valuenow',String(safe));
  badge.title=`สติ ${safe}%`;
  const row=badge.closest?.('.rosterPlayer');
  if(row?.dataset.rosterLabel)row.setAttribute('aria-label',`${row.dataset.rosterLabel} · สติ ${safe}%`);
  const value=badge.querySelector('.sanityValue');if(value)value.textContent=`${safe}%`;
}


// The host's percentage is the sole gameplay input for heartbeat/audio.
export function sanityFear(game,player,slot){
 const id=slot??Object.keys(game?.players||{}).find(key=>game.players[key]===player);
 const value=game?.teamSanity?.[id];
 return Number.isFinite(value)?1-Math.max(0,Math.min(100,value))/100:0;
}
