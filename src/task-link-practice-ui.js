import {characterName} from "./character-names.js";
// Only mounted inside the existing local rehearsal panel. No route/action
// enters the multiplayer input protocol through this tool.
const NAME='engineer';
const label=s=>typeof s==='string'?s:s?.name||s?.title||s?.id||'—';
const floorName=(g,n)=>g.hospital?({10:'B1',11:'F1',12:'F2',13:'RF'}[n]||n):'ชั้น '+n;
const stationText=(g,s)=>`${label(s)} · ${floorName(g,s.floor)}${s.room?' · '+s.room:''} · ${s.completedUnits??s.stage??0}/${s.maxUnits??s.steps??0} ส่วน${s.owner!=null?' · มีคนทำ':''}${s.lockedFor>0?' · ปิดกั้น '+Math.ceil(s.lockedFor)+' วิ':''}`;
const usable=(s,source=false)=>s&&s.unlocked&&!s.done&&!s.lockedFor&&!s.linked&&(source?s.sourceSupported&&!s.started&&s.owner==null:s.supported);
const reason=(s,source)=>s.done?'สำเร็จแล้ว':s.lockedFor>0?'ปิดกั้นการเชื่อม':s.linked?'มีสายอยู่แล้ว':!s.unlocked?(s.reason||'ยังไม่ปลดล็อก'):source&&s.started?'ต้นทางเริ่มแล้ว':source&&s.owner!=null?'ต้นทางมีผู้ทำ':source&&!s.sourceSupported||!source&&!s.supported?s.reason||'ไม่รองรับ':s.reason||'';
const mk=(tag,txt,attrs={})=>{const el=document.createElement(tag);el.textContent=txt||'';for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
function info(parent,txt){const p=mk('p',txt);Object.assign(p.style,{margin:'0',lineHeight:'1.35',overflowWrap:'anywhere',fontSize:'clamp(11px, 2.8vmin, 14px)'});parent.append(p);return p;}
export function createTaskLinkPracticeUI({panel,world,read,send,activate}){
 const nav=panel.querySelector('.practiceControlTabs'),body=panel.querySelector('.practiceControlBody');
 const tab=mk('button','เชื่อมประสาน',{'type':'button','data-sandbox-tab':'engineer','aria-pressed':'false'});tab.hidden=true;
 const page=mk('div','',{'data-sandbox-page':'engineer','aria-label':'เครื่องมือฝึกเชื่อมประสาน'});page.hidden=true;body.append(page);
 const layout=mk('div');Object.assign(layout.style,{display:'grid',gap:'6px',alignContent:'start',minWidth:'0'});page.append(layout);
 let source=null,destination=null,chosen=null,filter='ready',pick='source',stamp='',gameRef=null,shown=false,updatedAt=0;
 const summary=info(layout,'—');summary.setAttribute('role','status');
 const choices=mk('div');choices.className='practiceActionGrid';layout.append(choices);
 const controls=mk('div');controls.className='practiceActionGrid';
 const tools=mk('details');tools.append(mk('summary','เครื่องมือวิเคราะห์/รีเซ็ต'));
 const diagnostics=mk('div');diagnostics.className='practiceActionGrid';diagnostics.style.margin='4px 0';tools.append(diagnostics);
 const elButton=(parent,name,fn)=>{const b=mk('button',name,{'type':'button'});b.onclick=fn;parent.append(b);return b;};
 const run=(action,extra={})=>send({action:'taskLink',operation:action,...extra});
 const showAll=elButton(diagnostics,'แสดงสายทั้งหมด',()=>{run('showAll');if(read(world())?.showAll)details.open=true;});
 const clear=elButton(controls,'ยกเลิกสาย',()=>run('cancel'));
 const resetCool=elButton(diagnostics,'รีเซ็ตคูลดาวน์',()=>run('resetCooldown'));
 const resetBlock=elButton(diagnostics,'รีเซ็ตปิดกั้นเครื่อง',()=>run('resetBlocks'));
 const sourcePick=elButton(choices,'เลือกต้นทาง',()=>{pick='source';stamp='';refresh();});
 const destPick=elButton(choices,'เลือกปลายทาง',()=>{pick='destination';stamp='';refresh();});
 const filters=mk('div');filters.className='practiceActionGrid';layout.append(filters);
 const filterButtons=['ready','unsupported','all'].map((key,i)=>elButton(filters,['รองรับ','ไม่รองรับ/ล็อก','ทุกเครื่อง'][i],()=>{filter=key;stamp='';refresh();}));
 const selection=info(layout,'ต้นทาง — · ปลายทาง —');
 const catalogue=mk('div');catalogue.setAttribute('aria-label','รายการสถานีและขั้นตอน');catalogue.className='practiceActionGrid';Object.assign(catalogue.style,{maxHeight:'min(29vmin,150px)',overflowY:'auto',minWidth:'0',overscrollBehavior:'contain',touchAction:'pan-y',padding:'2px'});layout.append(catalogue,controls,tools);
 const add=elButton(choices,"เพิ่มบอท"+characterName("engineer"),()=>run('addEngineer'));
 const go=elButton(controls,'เชื่อมคู่ที่เลือก',()=>run('link',{source,destination}));
 const a50=elButton(controls,'จำลองด้วยตัวเอง 50%',()=>run('advance',{threshold:.5}));
 const a100=elButton(controls,'จำลองด้วยตัวเอง 100%',()=>run('advance',{threshold:1}));
 const cutSrc=elButton(controls,'ผีปลดต้นทาง',()=>run('detach',{end:'source'}));
 const cutDst=elButton(controls,'ผีปลดปลายทาง',()=>run('detach',{end:'destination'}));
 const shock=elButton(controls,'ทดสอบช็อตต้นทาง',()=>run('shock'));
 const resetTask=elButton(diagnostics,'รีเซ็ตเครื่องที่เลือก',()=>run('resetTask',{station:chosen}));
 const goto=elButton(diagnostics,'ไปเครื่องที่เลือก',()=>run('gotoStation',{station:chosen}));
 const prepare=elButton(diagnostics,'ทำขั้นจริงเพื่อปลดล็อก',()=>run('prepareStation',{station:chosen}));
 const audit=elButton(diagnostics,'ตรวจผีเห็นสายผิด',()=>run('audit'));
 const copy=elButton(diagnostics,'คัดลอกรายงาน',async()=>{const d=read(world());const report=JSON.stringify(d,null,2);try{await navigator.clipboard.writeText(report);send({action:'taskLink',operation:'copied'});}catch{const out=mk('textarea',null,{'aria-label':'รายงานเพื่อคัดลอก','readonly':''});out.value=report;out.style.width='100%';layout.append(out);out.focus();out.select();}});
 const details=mk('details');details.append(mk('summary','บันทึกเหตุการณ์/สายที่เชื่อม'));layout.append(details);
 const log=info(details,'—');
 tab.onclick=()=>activate('engineer');
 function reset(){source=destination=chosen=null;filter='ready';pick='source';stamp='';tools.open=details.open=false;}
 function refresh(force=true){
  const g=world(),visible=!!g?.practice&&(g.practice?.side==='ghost'||Object.values(g?.players||{}).some(p=>p.job===NAME));
  tab.hidden=!visible;if(visible&&!tab.isConnected)nav.append(tab);if(!visible&&tab.isConnected)tab.remove();nav.style.gridTemplateColumns=visible?'repeat(4,minmax(0,1fr))':'';
  if(!visible){if(shown){shown=false;activate('system');}return;}
  if(g!==gameRef){gameRef=g;reset();}
  shown=!page.hidden;
  if(!shown)return;
  const now=performance.now();if(!force&&now-updatedAt<200)return;updatedAt=now;const d=read(g);if(!d)return;
  const stations=d.stations||[],links=d.links||[],active=d.active||links.find(l=>String(l.owner??l.slot??l.engineer)===String(d.engineerSlot??d.slot??0));
  if(active){source=active.source?.id??active.source??active.sourceId??source;destination=active.destination?.id??active.target?.id??active.destination??active.target??active.targetId??destination;}
  const src=stations.find(s=>s.id===source),dst=stations.find(s=>s.id===destination),selected=stations.find(s=>s.id===chosen);
  const set=(e,v)=>{if(e.textContent!==v)e.textContent=v;};
  set(summary,`${characterName(NAME)}${d.engineerName?" · "+d.engineerName:""} · ${active?'เชื่อม '+(active.transferred??active.sent??0)+'/2':'ยังไม่เชื่อม'} · คูลดาวน์ ${Math.ceil(d.cooldown||0)} วิ · ห้ามทำ ${Math.ceil(d.shockRemaining||d.questLock||0)} วิ`);
  set(selection,`ต้นทาง: ${src?label(src):'—'} · ปลายทาง: ${dst?label(dst):'—'} · เครื่องตรวจ: ${selected?label(selected):'—'}`);
  showAll.setAttribute('aria-pressed',String(!!d.showAll));sourcePick.setAttribute('aria-pressed',String(pick==='source'));destPick.setAttribute('aria-pressed',String(pick==='destination'));
  filterButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(['ready','unsupported','all'][i]===filter)));
  add.hidden=d.hasEngineer;add.disabled=!d.canAddEngineer||d.hasEngineer;choices.style.gridTemplateColumns=d.hasEngineer?'repeat(2,minmax(0,1fr))':'';go.disabled=!d.hasEngineer||!!active||!usable(src,true)||!usable(dst,false)||source===destination;clear.disabled=!active;a50.disabled=a100.disabled=cutSrc.disabled=cutDst.disabled=shock.disabled=!active;resetTask.disabled=!selected||selected.done;goto.disabled=!d.hasEngineer||!selected?.unlocked||selected.done;prepare.disabled=goto.disabled||!!active||!selected?.sourceSupported;
  const rows=stations.filter(s=>filter==='all'||(filter==='ready'?usable(s,pick==='source'):!usable(s,pick==='source')));
  const sig=JSON.stringify([rows.map(s=>[s.id,s.unlocked,s.done,s.started,s.completedUnits,s.maxUnits,s.owner,reason(s,pick==='source'),Math.ceil(s.lockedFor||0)]),source,destination,chosen,pick,filter,active?.owner]);
  if(sig!==stamp){stamp=sig;catalogue.replaceChildren(...rows.map(s=>{const b=mk('button',stationText(g,s)+(reason(s,pick==='source')?' · '+reason(s,pick==='source'):''),{'type':'button','data-station-id':s.id,'aria-pressed':String(chosen===s.id)});b.onclick=()=>{chosen=s.id;if(!active&&usable(s,pick==='source')){if(pick==='source'){source=s.id;if(destination===source)destination=null;pick='destination';}else destination=s.id;}stamp='';refresh();};return b;}));if(!rows.length)catalogue.append(mk('span','ไม่มีเครื่องในกลุ่มนี้ · ปลดล็อกภารกิจตามเนื้อเรื่องก่อน'));
  }
  set(log,[...(d.showAll?links.map(l=>`${label(l.source)} → ${label(l.destination??l.target)} · ${l.transferred??l.sent??0}/2`):[]),...(d.practiceEvents||[]).slice(-10).map(e=>JSON.stringify(e)),...(d.audit?[JSON.stringify(d.audit)]:[]),...(d.events||[]).slice(-20).map(e=>typeof e==='string'?e:JSON.stringify(e))].join('\n')||'ไม่มีเหตุการณ์');log.style.whiteSpace='pre-wrap';
 }
 return {refresh,tab,page};
}
