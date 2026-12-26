// Offline matched-camera viewer. Pass an output filename to embed all
// WebP pairs for a stand-alone handoff. The repository copy uses URLs.
import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
const root="docs/qa/rf-evidence/",inline=!!process.argv[2];
const read=p=>readFileSync(p,"utf8");
const rows=k=>["views","extra"].flatMap(f=>read("docs/qa/rf-data/"+k+"-"+f+".jsonl").trim().split("\n").map(JSON.parse));
const before=rows("before"),after=rows("after"),names=new Set();
const media={},frames=[];
for(const [i,a] of before.entries()){
  const b=after[i];
  for(const k of ["name","mode","quality","x","z","tx","tz","pitch","viewport","width","height"])assert.deepEqual(a[k],b[k]);
  const id=a.name+(a.mode==="high"?"":"-"+a.mode);
  for(const key of ["before","after"]){
    const src=key+"/"+id+".webp",bytes=readFileSync(root+src);
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    media[src]=inline?"data:image/webp;base64,"+bytes.toString("base64"):src;
  }
  names.add(a.name);
  frames.push([a.name,a.mode,id,+a.x.toFixed(3),+a.z.toFixed(3),a.stats.calls,b.stats.calls,a.stats.triangles,b.stats.triangles]);
}
assert.equal(names.size,87);assert.equal(frames.length,261);
const rooms=JSON.parse(read("docs/qa/rf-data/plan.json")).rooms;
const list=[
 ["พื้นที่ส่วนกลาง",{"deck-top":"ผังดาดฟ้า","old-east":"เสาเดิมใน RF-002","old-west":"เสาเดิมฝั่งตะวันตก","mast-west":"เสาใหม่ฝั่งซ้าย","mast-east":"เสาใหม่ฝั่งขวา","coax-west":"สายฝั่งซ้าย","coax-east":"สายฝั่งขวา",link:"ฐานเสา",tanks:"ถังน้ำ",intake:"ท่อรวม",pumps:"ทางเข้าห้องระบบน้ำ",service:"ทางซ่อมบำรุง",approach:"โถงกลาง",radio:"สถานีวิทยุ",ahus:"หน้าห้อง AHU",cooling:"หน้าห้องน้ำเย็น",rotor:"พัดลมดีเซล"}],
 ["บันไดและลิฟต์",{"stairs-a":"บันได A","stairs-b":"บันได B","stairs-c":"บันได C","stairs-d":"บันได D จากข้างห้อง","stairs-d-clear":"บันได D ทางตรง","lifts-west":"ลิฟต์ L1 และ L2","lifts-east":"ลิฟต์ L3 และ L4"}],
 ["ลาน ฮ. และการอพยพ",{helipad:"ลาน ฮ.",signal:"พลุสัญญาณ",descent:"ลดระดับ",touchdown:"ลงจอด",open:"เปิดประตู",step:"ก้าวขึ้น",inside:"เข้าห้องโดยสาร",closed:"ปิดประตู",takeoff:"บินออก"}],
 ...rooms.map(r=>[r.code+"  "+r.display,Object.fromEntries(Object.entries({sign:"ป้ายหน้าห้อง",entry:"ทางเข้า",inside:"ด้านข้าง",reverse:"มองย้อนกลับ",top:"มุมบน",controls:"แผงควบคุม"}).map(([k,v])=>[r.code+"-"+k,v]))])
];
assert.deepEqual(new Set(list.flatMap(([,q])=>Object.keys(q))),names);
const page=`<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>03:33 · ตรวจภาพดาดฟ้า RF</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0c181f;color:#ecf4ef;font:16px/1.6 "Noto Sans Thai",Tahoma,sans-serif}main{max-width:1470px;margin:auto;padding:clamp(12px,3vw,44px)}header,nav,footer,.labels,.meter{display:flex;align-items:center;gap:12px;flex-wrap:wrap}h1{font-size:clamp(24px,3vw,39px);line-height:1.3;letter-spacing:-.02em;margin:0 0 1rem}header,footer,.meter{justify-content:space-between}header{color:#9be4d3;font-size:14px;letter-spacing:.08em;margin-bottom:12px}small{color:#a0bbb9;letter-spacing:0;font-size:14px}select,button{appearance:auto;border:1px solid #42606a;border-radius:7px;background:#172930;color:inherit;font:inherit;padding:9px;max-width:100%}button{cursor:pointer;padding-inline:17px}button:hover,button:focus-visible{background:#29535c}nav{margin-bottom:20px}label{display:grid;gap:4px;color:#9cbdbe;font-size:14px;flex:1;min-width:min(100%,190px)}select{color:#fff;font-size:16px;width:100%}.viewport{border:1px solid #31505a;position:relative;overflow:hidden;background:#081216;width:min(100%,1120px);margin:auto;touch-action:pan-y;user-select:none}.viewport img{display:block;width:100%;pointer-events:none}.new{position:absolute;inset:0;clip-path:inset(0 0 0 var(--split))}.bar{position:absolute;top:0;bottom:0;left:var(--split);width:2px;background:#a4f6e5}.labels{position:absolute;left:10px;right:10px;top:10px;justify-content:space-between;pointer-events:none}.labels b{font-weight:600;font-size:13px;padding:3px 11px;border-radius:4px;background:#09171ee8;color:#ffd28a}.labels b:last-child{color:#8af3d6}.meter{margin:14px auto;max-width:1120px}.meter input{flex:1;accent-color:#80e1bd;min-width:65px}.meter button{font-size:14px}.caption{border-top:1px solid #34525a;padding-top:15px;margin-top:17px;color:#b8cfd2}footer{font-variant-numeric:tabular-nums}p{margin:5px 0}.count{color:#ffe1a2}#stage{cursor:ew-resize}.portrait{max-width:min(94%,340px,30vh)}@media(max-width:530px){nav{gap:7px}label{min-width:45%}label:first-child{min-width:100%}select{font-size:14px}.labels b{font-size:12px}button{padding-inline:11px}footer{gap:6px}small{font-size:12px}.portrait{max-width:min(94%,37vh)}}@media(max-height:500px){header,h1{display:none}nav{margin-bottom:7px}label{min-width:25%}.viewport{max-width:92vh}.portrait{max-width:27vh}}
</style>
<main><header><b>03:33　/　เวรสุดท้ายของสายฝน</b><small>PR #85　·　RF　/　87 มุม × 3 จอ</small></header>
<h1>ดาดฟ้าโรงพยาบาลร้าง</h1>
<nav><label>พื้นที่<select id="zone"></select></label><label>มุมกล้อง<select id="shot"></select></label><label>จอและกราฟิก<select id="quality"><option value="high">1024 × 576　สูง</option><option value="low">844 × 390　ต่ำ</option><option value="portrait">390 × 844　ต่ำ</option></select></label></nav>
<section id="stage" class="viewport" style="--split:50%"><img id="old" alt="ก่อนแก้"><img class="new" id="now" alt="หลังแก้"><div class="bar"></div><div class="labels"><b>ก่อน · 334c59a</b><b>หลัง · a1a4c45</b></div></section>
<div class="meter"><button id="before">ก่อน</button><input id="slider" type="range" min="0" max="100" value="50" aria-label="สัดส่วนภาพเดิม"><button id="after">หลัง</button></div>
<footer><button id="prev">‹ ก่อนหน้า</button><span class="count" id="count"></span><button id="next">ถัดไป ›</button></footer>
<div class="caption"><p id="info"></p><small>ลากเส้นบนภาพเพื่อเทียบกล้องเดียวกัน หรือใช้ปุ่มก่อนและหลังเพื่อดูเต็มภาพ ภาพมุมบนใช้กล้องตรวจสอบ จังหวะขึ้นเครื่องใช้สถานะจำลองของเกม</small></div></main>
<script>
const media=${JSON.stringify(media)},frames=${JSON.stringify(frames)},list=${JSON.stringify(list)};
const el=id=>document.getElementById(id),zone=el('zone'),shot=el('shot'),mode=el('quality'),stage=el('stage'),slider=el('slider');
const ids=list.flatMap(([,o])=>Object.keys(o));
list.forEach(([n],i)=>zone.add(new Option(n,i)));
function show(){
 const [,,id,x,z,ca,cb,ta,tb]=frames.find(a=>a[0]===shot.value&&a[1]===mode.value);
 el('old').src=media['before/'+id+'.webp'];el('now').src=media['after/'+id+'.webp'];
 stage.classList.toggle('portrait',mode.value==='portrait');
 el('count').textContent='มุมที่ '+(ids.indexOf(shot.value)+1)+' / '+ids.length;
 el('info').textContent='ตำแหน่ง X, Z  ('+x+', '+z+') ม.　·　คำสั่งวาด '+ca+' → '+cb+'　·　สามเหลี่ยม '+ta.toLocaleString()+' → '+tb.toLocaleString();
}
function choose(id){
 if(id)zone.value=list.findIndex(([,o])=>id in o);
 shot.replaceChildren();Object.entries(list[zone.value][1]).forEach(([k,v])=>shot.add(new Option(v,k)));
 if(id)shot.value=id;show();
}
function change(k){choose(ids[(ids.indexOf(shot.value)+k+ids.length)%ids.length])}
zone.onchange=()=>choose();shot.onchange=mode.onchange=show;
el('prev').onclick=()=>change(-1);el('next').onclick=()=>change(1);
function split(n){slider.value=n;stage.style.setProperty('--split',slider.value+'%');el('before').disabled=slider.value==='100';el('after').disabled=slider.value==='0'}
slider.oninput=()=>split(slider.value);el('before').onclick=()=>split(100);el('after').onclick=()=>split(0);
function drag(e){const r=stage.getBoundingClientRect();split(100*(e.clientX-r.left)/r.width)}
stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag(e)};stage.onpointermove=e=>{if(stage.hasPointerCapture(e.pointerId))drag(e)};
choose("old-east");
</script></html>`;
writeFileSync(process.argv[2]??root+"compare.html",page);
