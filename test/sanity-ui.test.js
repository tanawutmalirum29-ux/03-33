import test from 'node:test';
import assert from 'node:assert/strict';
import {sanityPercent,applySanityBadge} from '../src/sanity-ui.js';
import {initialFear,advanceFear,FEAR_RULES} from '../src/fear.js';

test('sanity display is the complement of real local fear; stress lowers it and safe conditions restore it',()=>{
 const calm=initialFear();assert.equal(sanityPercent(calm),100);
 const afraid=advanceFear(calm,10,{eligible:true,lit:false,companion:false,nearby:true,lastHeart:false,witness:0});
 assert.equal(sanityPercent(afraid),0);
 const recover=advanceFear(afraid,2,{eligible:true,lit:true,companion:false,nearby:false,lastHeart:false,witness:0});
 assert.equal(sanityPercent(recover),Math.round(FEAR_RULES.recover*2*100));
 assert.equal(sanityPercent({level:-1}),100);assert.equal(sanityPercent({level:2}),0);assert.equal(sanityPercent({level:NaN}),100);
});
test('sanity badge and own row receive an accessible exact percent with no rerender or network state',()=>{
 const attrs={},rowAttrs={},value={textContent:''},style={};
 const badge={dataset:{},style:{setProperty:(p,v)=>style[p]=v},setAttribute:(p,v)=>attrs[p]=v,
  querySelector:()=>value,closest:()=>({dataset:{rosterLabel:'คุณ เหลือ 2 หัวใจ'},setAttribute:(p,v)=>rowAttrs[p]=v})};
 applySanityBadge(badge,23);
 assert.equal(attrs['aria-label'],'สติ 23%');assert.equal(attrs['aria-valuenow'],'23');
 assert.equal(rowAttrs['aria-label'],'คุณ เหลือ 2 หัวใจ · สติ 23%');assert.equal(value.textContent,'23%');assert.equal(style['--sanity'],'0.23');assert.equal(badge.dataset.low,'true');
 applySanityBadge(badge,100);assert.equal(value.textContent,'100%');assert.equal(badge.dataset.low,'false');
});

test('eight-slot roster keeps exactly one own sanity meter, updates it in place and removes it for a hunter or eliminated self',async()=>{
 class Node {
  constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.className='';this.textContent='';this.style={setProperty(){}};this.classList={toggle(){},remove(){},add(){}};}
  append(...children){for(const c of children){c.parentElement=this;this.children.push(c);}}
  replaceChildren(...c){this.children=[];this.append(...c);}
  setAttribute(k,v){this.attrs[k]=v;}
  getAttribute(k){return this.attrs[k];}
  set innerHTML(v){if(v.includes('sanityValue')){const n=new Node('span');n.className='sanityValue';this.append(n);}}
  querySelectorAll(selector){const match=n=>selector[0]==='.'?n.className.split(' ').includes(selector.slice(1)):selector==='button'?n.tag==='button':false;return this.children.flatMap(n=>[...(match(n)?[n]:[]),...n.querySelectorAll(selector)]);}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
  closest(s){return s==='.rosterPlayer'&&this.className==='rosterPlayer'?this:this.parentElement?.closest(s)||null;}
 }
 const ids={};const original=globalThis.document;globalThis.document={createElement:t=>new Node(t),getElementById:id=>ids[id]??=new Node()};
 try{
  const {createTeamUI}=await import('../src/team-ui.js');
  const team=createTeamUI(()=>{},()=>null,()=>{}),players=Object.fromEntries(Array.from({length:8},(_,i)=>[i,{name:'สมาชิกชื่อยาว'+i,lives:2,job:'student'}]));
  const game={players,ghost:{slot:8},team:{offers:{},callouts:{}}};
  team.refresh(game,0,true);const roster=ids.playerRoster,own=roster.children[0],badge=own.querySelector('.rosterSanity');
  assert.equal(roster.children.length,8);assert.equal(roster.dataset.large,'true');assert.equal(roster.querySelectorAll('.rosterSanity').length,1);assert(badge);
  team.updateSanity(41);assert.equal(own.querySelector('.rosterSanity'),badge);assert.match(own.getAttribute('aria-label'),/สติ 41%/);
  players[0].eliminated=true;team.refresh(game,0,true);assert.equal(roster.querySelectorAll('.rosterSanity').length,0);
  game.roundRoster=players;team.refresh(game,8,false);assert.equal(roster.querySelectorAll('.rosterSanity').length,0);
 }finally{globalThis.document=original;}
});
