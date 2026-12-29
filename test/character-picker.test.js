import test from 'node:test';
import assert from 'node:assert/strict';

// A tiny DOM boundary fixture: verify the actual panel controller, not a
// duplicated selection algorithm. Browser layout is covered separately.
class Node {
 constructor(tag='div'){
  this.tag=tag;this.children=[];this.attrs={};this.hidden=false;this.classes=new Set();this.dataset={};this.style={};this.value='';this.textContent='';
  this.classList={add:(...v)=>v.forEach(x=>this.classes.add(x)),remove:(...v)=>v.forEach(x=>this.classes.delete(x)),contains:v=>this.classes.has(v),toggle:(v,yes)=>yes?this.classes.add(v):this.classes.delete(v)};
 }
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k];}
 focus(){document.activeElement=this;}
 querySelector(selector){if(selector.includes('aria-selected'))return this.children.find(n=>n.attrs['aria-selected']==='true'&&!n.disabled)||null;return null;}
 get firstElementChild(){return this.children[0];}
}
const original=globalThis.document,ids={};
globalThis.document={getElementById:id=>ids[id]??=new Node(),createElement:tag=>new Node(tag),createElementNS:(_,tag)=>new Node(tag),activeElement:null};
ids.popup=new Node();ids.popup.hidden=true;
const {chooseCharacterPopup,choosePerkPopup,chooseMinorPerksPopup,chooseFrom,hidePopup}=await import('../src/panels.js');
const {jobs,ghosts}=await import('../src/abilities.js');
const roles=data=>Object.entries(data).map(([key,role])=>({key,name:role.name,skill:role.skill,detail:role.detail,image:'data:image/webp;base64,fixture-'+key}));
const preview=()=>ids.choiceList.children[0];
const select=()=>ids.choiceList.children[1].children;
const detail=()=>preview().children[1];
const confirm=()=>preview().children[2];

test('all current character tiles preview one real skill detail and require explicit confirmation',()=>{
 const opener=new Node('button'),picked=[];chooseCharacterPopup(opener,'เลือกตัวละคร',roles(jobs),'runner',id=>picked.push(id));
 assert.equal(select().length,Object.keys(jobs).length);assert.equal(ids.choiceList.attrs.role,'group');assert.equal(select().filter(t=>t.attrs['aria-selected']==='true').length,1);
 assert.equal(document.activeElement.value,'runner');assert.match(detail().children[0].textContent,/ไค/);
 const journalist=select().find(t=>t.value==='journalist');assert(journalist);
 assert.equal(journalist.children.length,1);assert.equal(journalist.children[0].tag,'img');assert.equal(journalist.title,jobs.journalist.name+' · '+jobs.journalist.skill);assert.equal(journalist.attrs['aria-label'],journalist.title);
 journalist.onclick();assert.deepEqual(picked,[]);assert.equal(detail().children[0].textContent,jobs.journalist.name);assert.equal(detail().children[1].textContent,jobs.journalist.skill);assert.equal(detail().children[2].textContent,jobs.journalist.detail);assert.equal(preview().children[0].children[0].className,'characterHero');assert.equal(preview().children[0].children[0].src,journalist.children[0].src);assert.equal(journalist.attrs['aria-selected'],'true');
 assert.equal(confirm().attrs['aria-label'],'ยืนยัน · '+jobs.journalist.name);confirm().onclick();assert.deepEqual(picked,['journalist']);assert(ids.popup.hidden);assert.equal(document.activeElement,opener);
});
test('bot takeover and random ghost tiles preview safely; cancel and other dialog layouts are unrelated',()=>{
 const opener=new Node('button'),picked=[];const special=[...roles(ghosts),{key:'random',name:'สุ่มชนิดผี',detail:'สุ่มเมื่อเริ่มเกม',icon:'#i-perk-random'},{key:'take-seat',name:'เล่นเป็นผีเอง',detail:'แทนบอทผี',icon:'#i-person'}];
 chooseCharacterPopup(opener,'เลือกชนิดผี',special,'warden',id=>picked.push(id));assert.equal(select().length,Object.keys(ghosts).length+2);
 select().find(t=>t.value==='take-seat').onclick();assert.equal(detail().children[1].style.visibility,'hidden');assert.equal(detail().children[2].scrollTop,0);hidePopup();assert.deepEqual(picked,[]);
 chooseCharacterPopup(opener,'เลือกชนิดผี',special,'warden',id=>picked.push(id));select().find(t=>t.value==='random').onclick();confirm().onclick();assert.deepEqual(picked,['random']);
 chooseFrom(opener,'ความยาก',[{key:'normal',name:'ปกติ'}],'normal',id=>picked.push(id));
 assert.equal(ids.choiceList.attrs.role,'listbox');assert(!ids.choiceList.classList.contains('characterList'));assert(!ids.popupCard.classList.contains('characterPicker'));
 ids.choiceList.children[0].onclick();assert.deepEqual(picked,['random','normal']);
});
test('perk previews share fixed role layout, use one icon per tile and require valid explicit confirmation',()=>{
 const opener=new Node('button'),picked=[];
 const items=[{key:'random',name:'สุ่มเปิร์ก',detail:'สุ่มเหมือนปกติ'},{key:'none',name:'ไม่มีเปิร์ก',detail:'ห้องฝึก'},{key:'golden',name:'ร่างทอง',detail:'ต้านสตั้น 5 วิ · คูลดาวน์ 45 วิ'},{key:'restless',name:'วิญญาณไม่สงบ',detail:'ลดคูลดาวน์',disabled:true}];
 choosePerkPopup(opener,items,'random',id=>picked.push(id));
 assert(ids.choiceList.classList.contains('perkList'));assert(ids.popupCard.classList.contains('perkPicker'));
 assert.equal(select().length,4);assert.equal(select()[0].children[0].tag,'svg');assert.equal(select()[0].children[0].children[0].attrs.href,'#i-perk-random');
 const unavailable=select().find(t=>t.value==='restless');assert.equal(unavailable.dataset.unavailable,'true');assert(!unavailable.disabled);
 unavailable.onclick();assert(confirm().disabled);assert.match(detail().children[2].textContent,/ใช้กับตัวละคร/);confirm().onclick();assert.deepEqual(picked,[]);
 select().find(t=>t.value==='golden').onclick();assert.equal(detail().children[2].textContent,items[2].detail);assert.equal(preview().children[0].children[0].children[0].attrs.href,'#i-perk-golden');
 assert(!confirm().disabled);assert.deepEqual(picked,[]);confirm().onclick();assert.deepEqual(picked,['golden']);
 choosePerkPopup(opener,items,'random',id=>picked.push(id));select().find(t=>t.value==='none').onclick();confirm().onclick();assert.deepEqual(picked,['golden','none']);
 chooseFrom(opener,'ความยาก',[{key:'normal',name:'ปกติ'}],'normal',()=>{});assert(!ids.choiceList.classList.contains('perkList'));assert(!ids.popupCard.classList.contains('perkPicker'));
 hidePopup();
});
test('minor perk picker permits two, deselects, cancels, confirms, and resets other dialog layout',()=>{
 const opener=new Node('button'),picked=[];
 chooseMinorPerksPopup(opener,'survivors',['nightEyes'],ids=>picked.push(ids));
 const opts=ids.choiceList.children,find=id=>opts.find(q=>q.value===id);
 assert.equal(find('nightEyes').attrs['aria-pressed'],'true');
 find('steadyHands').onclick();
 assert.equal(find('softStep').disabled,true);
 find('nightEyes').onclick();assert.equal(find('softStep').disabled,false);
 find('softStep').onclick();assert.deepEqual(picked,[]);hidePopup();
 assert.deepEqual(picked,[]);
 chooseMinorPerksPopup(opener,'hunters',['nightSight'],ids=>picked.push(ids));
 ids.choiceList.children.find(q=>q.value==='resilient').onclick();
 ids.choiceList.children.at(-1).onclick();
 assert.deepEqual(picked,[['nightSight','resilient']]);assert.equal(document.activeElement,opener);
 chooseFrom(opener,'ความยาก',[{key:'normal',name:'ปกติ'}],'normal',()=>{});
 assert(!ids.choiceList.classList.contains('minorPerkList'));hidePopup();
});
test.after(()=>{globalThis.document=original;});
