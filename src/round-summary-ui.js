import {jobs,ghosts} from "./abilities.js";
import {HUMAN_PERKS} from "./survivor-perks.js";
import {PERKS} from "./ghost-perks.js";
const labels={survivors:"ฝ่ายผู้รอดชีวิตชนะ",hunter:"ฝ่ายผู้ล่าชนะ",draw:"เสมอ"};
const statuses={
 escaped:"หนีสำเร็จ",dead:"เสียชีวิต",disconnected:"ออกจากเกม / หลุด", "not-escaped":"หนีไม่ทัน",active:"จบรอบ",
};
const valid=result=>result&&Object.hasOwn(labels,result.winner)&&Number.isInteger(result.escaped)&&Number.isInteger(result.total)&&result.total>0&&result.escaped>=0&&result.escaped<=result.total&&Array.isArray(result.survivors)&&Array.isArray(result.hunters);
export function roundSummaryTitle(game,me){
 const result=game?.roundOutcome;
 if(!game?.result||game.result==="abandoned"||!valid(result))return null;
 const team=result.hunters.some(p=>p.slot!=null&&p.slot===me)?"hunter":result.survivors.some(p=>p.slot===me)?"survivors":null;
 if(!team||result.winner==="draw")return labels[result.winner];
 return (result.winner===team?"คุณชนะ":"คุณแพ้")+" · "+labels[result.winner];
}
const node=(doc,tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
function perkIcon(doc,id){
 const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg"),use=doc.createElementNS("http://www.w3.org/2000/svg","use");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");use.setAttribute("href","#i-perk-"+id);svg.append(use);return svg;
}
function actorCard(doc,p,hunter,me,portraits){
 const key=hunter?p.type:p.job,role=(hunter?ghosts:jobs)[key]?.name||(hunter?"ผู้ล่า":"ผู้รอดชีวิต");
 const status=Object.hasOwn(statuses,p.status)?p.status:"not-escaped";
 const card=node(doc,"article","roundActor");card.dataset.status=status;
 if(p.slot!=null&&p.slot===me)card.classList.add("roundSelf");
 const image=node(doc,"div","roundPortrait");
 const src=(hunter?portraits?.ghosts:portraits?.humans)?.[key];
 if(src){const img=node(doc,"img");img.src=src;img.alt=role;img.draggable=false;image.append(img);}
 else image.append(node(doc,"span","roundPortraitFallback",role));
 const badges=node(doc,"div","roundBadges");badges.append(node(doc,"span","roundActorType",p.bot?"AI":p.slot!=null?"P"+(Number(p.slot)+1):"ผู้ล่า"));
 if(p.slot!=null&&p.slot===me)badges.append(node(doc,"span","roundYou","คุณ"));
 image.append(badges);
 const body=node(doc,"div","roundActorBody");
 const name=typeof p.name==="string"&&p.name.trim()?p.name:p.bot?"บอท":role;
 body.append(node(doc,"strong","roundActorName",name),node(doc,"span","roundActorRole",role),node(doc,"span","roundStatus",statuses[status]));
 const stats=hunter?(Number.isFinite(p.catches)?"จับ "+p.catches+" ครั้ง":""):
   [Number.isFinite(p.lives)?"หัวใจ "+p.lives+"/2":"",Number.isFinite(p.hits)?"โดนตี "+p.hits:""].filter(Boolean).join(" · ");
 if(stats)body.append(node(doc,"small","roundActorStats",stats));
 if(status==="escaped"&&(typeof p.escapeRoute==="string"&&p.escapeRoute.trim()||Number.isInteger(p.escapeRoute)&&p.escapeRoute>=0&&p.escapeRoute<4)){
  const route={front:"ประตูหน้า",fire:"ทางหนีไฟ",rear:"ทางหลังอาคาร",0:"ประตูหน้า",1:"ทางออกฉุกเฉิน",2:"ลานจอดรถ",3:"เฮลิคอปเตอร์"}[p.escapeRoute]||p.escapeRoute;
  body.append(node(doc,"small","roundEscapeRoute","ทางออก: "+route));
 }
 if(p.disconnected&&status!=="disconnected")body.append(node(doc,"small","roundActorStats","ออกจากเกม / หลุดภายหลัง"));
 const perk=(hunter?PERKS:HUMAN_PERKS)[p.perk],info=node(doc,"div","roundActorPerk");
 if(perk){
  const head=node(doc,"div","roundPerkHead");head.append(perkIcon(doc,p.perk),node(doc,"b",null,perk.name));
  info.append(head,node(doc,"small","roundPerkDescription",perk.detail));
 }else info.append(node(doc,"small","roundNoPerk","ไม่มีเปิร์ก"));
 body.append(info);card.append(image,body);return card;
}
function teamPanel(doc,result,team,me,portraits){
 const hunter=team==="hunter",players=hunter?result.hunters:result.survivors;
 const panel=node(doc,"div","roundTeam");panel.dataset.team=team;
 const head=node(doc,"div","roundTeamHead");
 head.append(node(doc,"h3",null,(hunter?"ผู้ล่า ":"ผู้รอดชีวิต ")+players.length),node(doc,"span","roundTeamBadge",result.winner==="draw"?"เสมอ":result.winner===team?"ชนะ":"แพ้"));
 head.lastElementChild.dataset.result=result.winner==="draw"?"draw":result.winner===team?"win":"loss";
 const grid=node(doc,"div","roundTeamGrid");
 for(const p of players)grid.append(actorCard(doc,p,hunter,me,portraits));
 panel.append(head,grid);return panel;
}
// This view receives the authoritative terminal roster only. Never derive a
// survivor score from currently connected actors or reveal perks mid-round.
export function renderRoundSummary(root,game,me,portraits){
 root.replaceChildren();root.hidden=true;delete root.dataset.winner;
 const result=game?.roundOutcome;
 if(!game?.result||!valid(result))return false;
 const doc=root.ownerDocument;
 const score=node(doc,"div","roundScore");
 const metric=node(doc,"div","roundScoreMetric");metric.append(node(doc,"b",null,result.escaped+" / "+result.total),node(doc,"span",null,"คนหนีสำเร็จ"));
 const rule=node(doc,"div","roundScoreRule",labels[result.winner]);
 const bar=node(doc,"div","roundScoreBar");bar.setAttribute("role","progressbar");bar.setAttribute("aria-label","จำนวนผู้รอดชีวิตที่หนีสำเร็จ");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax",String(result.total));bar.setAttribute("aria-valuenow",String(result.escaped));
 const fill=node(doc,"i");fill.style.width=(result.escaped/result.total*100)+"%";bar.append(fill);score.append(metric,rule,bar);
 const teams=node(doc,"div","roundTeams");teams.append(teamPanel(doc,result,"survivors",me,portraits),teamPanel(doc,result,"hunter",me,portraits));
 root.dataset.winner=result.winner;root.append(score,teams);root.hidden=false;return true;
}
