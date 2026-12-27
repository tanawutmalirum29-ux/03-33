// Keep the same warning visible across puzzle close, resume and free movement.
// Only the player who made the mistake receives the countdown.
export function showQuestExposure(doc,exposure){
  const byId=id=>doc.getElementById(id);
  const warning=byId("questExposure");
  if(!(exposure?.ttl>0)){
    if(!warning.hidden)warning.hidden=true;
    return;
  }
  const parent=!byId("questPanel").hidden?byId("questPanel"):
    !byId("dormWork").hidden?byId("workDesk"):byId("hud");
  if(warning.parentElement!==parent)parent.append(warning);
  const seconds=String(Math.ceil(exposure.ttl));
  if(warning.dataset.time!==seconds){
    warning.dataset.time=seconds;
    warning.querySelector("span").textContent="หมุดจุดพลาด · "+seconds+" วิ";
  }
  if(warning.hidden)warning.hidden=false;
}
