import {jobs,ghosts} from "./abilities.js";
import {HUMAN_PERKS} from "./survivor-perks.js";
import {PERKS} from "./ghost-perks.js";
const labels={survivors:"ฝ่ายผู้รอดชีวิตชนะ",hunter:"ฝ่ายผู้ล่าชนะ",draw:"เสมอ"};
const statuses={
 escaped:"หนีสำเร็จ",dead:"เสียชีวิต",disconnected:"ออกจากเกม", "not-escaped":"หนีไม่ทัน",active:"จบรอบ",
};
const valid=result=>result&&Object.hasOwn(labels,result.winner)&&Array.isArray(result.survivors)&&Array.isArray(result.hunters)&&
 result.total===result.survivors.length&&result.total>0&&Number.isInteger(result.escaped)&&result.escaped>=0&&result.escaped<=result.total;
function verdict(result,me){
 const team=result.hunters.some(p=>p.slot!=null&&p.slot===me)?"hunter":result.survivors.some(p=>p.slot===me)?"survivors":null;
 return !team||result.winner==="draw"?result.winner:result.winner===team?"win":"loss";
}
export function roundSummaryTitle(game,me){
 const result=game?.roundOutcome;
 if(!game?.result||game.result==="abandoned"||!valid(result))return null;
 const outcome=verdict(result,me);
 if(Object.hasOwn(labels,outcome))return labels[outcome];
 return (outcome==="win"?"คุณชนะ":"คุณแพ้")+" · "+labels[result.winner];
}
const node=(doc,tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
function icon(doc,id){
 const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg"),use=doc.createElementNS("http://www.w3.org/2000/svg","use");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");use.setAttribute("href","#i-"+id);svg.append(use);return svg;
}
function actorCard(doc,p,hunter,me,portraits){
 const key=hunter?p.type:p.job,role=(hunter?ghosts:jobs)[key]?.name||(hunter?"ผู้ล่า":"ผู้รอดชีวิต");
 const status=Object.hasOwn(statuses,p.status)?p.status:"not-escaped";
 const card=node(doc,"article","roundActor");card.dataset.status=status;
 if(p.slot!=null&&p.slot===me)card.classList.add("roundSelf");
 const image=node(doc,"div","roundPortrait");
 const src=(hunter?portraits?.ghosts:portraits?.humans)?.[key];
 if(src){const img=node(doc,"img");img.src=src;img.dataset.role=key;img.alt=role;img.draggable=false;image.append(img);}
 else image.append(node(doc,"span","roundPortraitFallback",role));
 const badges=node(doc,"div","roundBadges");badges.append(node(doc,"span","roundActorType",p.bot?"AI":p.slot!=null?"P"+(Number(p.slot)+1):"ผู้ล่า"));
 if(p.slot!=null&&p.slot===me)badges.append(node(doc,"span","roundYou","คุณ"));
 image.append(badges);
 const body=node(doc,"div","roundActorBody");
 const name=typeof p.name==="string"&&p.name.trim()?p.name:p.bot?"บอท":role;
 const identity=node(doc,"div","roundIdentity");
 identity.append(node(doc,"strong","roundActorName",name),node(doc,"span","roundActorRole",role));
 const statusLabel=statuses[status]+(p.disconnected&&status!=="disconnected"?" · ออกภายหลัง":"");
 body.append(identity,node(doc,"span","roundStatus",statusLabel));
 const perk=(hunter?PERKS:HUMAN_PERKS)[p.perk];
 const badge=node(doc,"span","roundPerkHead");
 badge.setAttribute("role","img");
 badge.setAttribute("aria-label",perk?"เปิร์ก "+perk.name+" · "+perk.detail:"ไม่มีเปิร์ก");
 badge.append(icon(doc,"perk-"+(perk?p.perk:"none")));
 image.append(badge);
 card.append(image,body);return card;
}
function teamPanel(doc,result,team,me,portraits){
 const hunter=team==="hunter",players=hunter?result.hunters:result.survivors;
 const panel=node(doc,"div","teamPanel roundTeam");panel.dataset.team=team;
 const head=node(doc,"div","teamHead roundTeamHead"),title=node(doc,"h3");
 const name=hunter?"ผู้ล่า":"ผู้รอดชีวิต";
 title.append(icon(doc,hunter?"ghost":"people"),name);
 const badge=node(doc,"span","roundTeamBadge",result.winner==="draw"?"เสมอ":result.winner===team?"ชนะ":"แพ้");
 badge.dataset.result=result.winner==="draw"?"draw":result.winner===team?"win":"loss";
 head.append(title,node(doc,"span","teamCount",players.length),badge);
 const grid=node(doc,"div","teamList roundTeamGrid");
 grid.tabIndex=0;
 grid.setAttribute("role","region");
 grid.setAttribute("aria-label","ผลการเล่นของ"+name);
 for(const p of players)grid.append(actorCard(doc,p,hunter,me,portraits));
 panel.append(head,grid);return panel;
}
// This view receives the authoritative terminal roster only. Never derive a
// survivor score from currently connected actors or reveal perks mid-round.
export function renderRoundSummary(root,game,me,portraits){
 const doc=root.ownerDocument,score=doc.getElementById("roundScore");
 root.replaceChildren();root.hidden=true;delete root.dataset.winner;delete root.dataset.verdict;
 score.replaceChildren();score.hidden=true;
 const result=game?.roundOutcome;
 if(!game?.result||game.result==="abandoned"||!valid(result))return false;
 const metric=node(doc,"div","roundScoreMetric");
 metric.append(node(doc,"span",null,"หนีสำเร็จ"),node(doc,"b",null,result.escaped+" / "+result.total));
 const bar=node(doc,"div","roundScoreBar");
 bar.setAttribute("role","progressbar");
 bar.setAttribute("aria-label","จำนวนผู้รอดชีวิตที่หนีสำเร็จ");
 bar.setAttribute("aria-valuemin","0");
 bar.setAttribute("aria-valuemax",String(result.total));
 bar.setAttribute("aria-valuenow",String(result.escaped));
 for(let i=0;i<result.total;i++)bar.append(node(doc,"i",i<result.escaped?"escaped":""));
 score.append(metric,bar);
 score.hidden=false;
 const teams=node(doc,"div","teamColumns roundTeams");
 teams.append(teamPanel(doc,result,"survivors",me,portraits),teamPanel(doc,result,"hunter",me,portraits));
 root.dataset.winner=result.winner;
 root.dataset.verdict=verdict(result,me);
 root.append(teams);root.hidden=false;return true;
}
