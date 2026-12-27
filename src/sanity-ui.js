// Fear is already the local, visibility-filtered state. This meter is only
// its complement for the local survivor and never enters host snapshots.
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
