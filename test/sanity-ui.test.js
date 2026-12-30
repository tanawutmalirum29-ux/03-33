import test from 'node:test';
import assert from 'node:assert/strict';
import {sanityPercent,applySanityBadge} from '../src/sanity-ui.js';
import {initialFear,advanceFear,FEAR_RULES} from '../src/fear.js';

test('sanity display is the complement of real local fear; stress lowers it and safe conditions restore it',()=>{
 const calm=initialFear();assert.equal(sanityPercent(calm),100);
 let afraid=calm;for(let i=0;i<100;i++)afraid=advanceFear(afraid,.1,{eligible:true,lit:false,companion:false,nearby:true,lastHeart:false,witness:0});
 assert.equal(sanityPercent(afraid),85);
 let recover=afraid;for(let i=0;i<70;i++)recover=advanceFear(recover,.1,{eligible:true,lit:true,companion:false,nearby:false,lastHeart:false,witness:0});
 assert.equal(sanityPercent(recover),Math.round(85+FEAR_RULES.recover*2*100));
 assert.equal(sanityPercent({level:-1}),100);assert.equal(sanityPercent({level:2}),0);assert.equal(sanityPercent({level:NaN}),100);
});
test('sanity badge and own row receive an accessible exact percent with no rerender or network state',()=>{
 const attrs={},rowAttrs={},style={};
 const badge={dataset:{},style:{setProperty:(p,v)=>style[p]=v},setAttribute:(p,v)=>attrs[p]=v,
  closest:()=>({dataset:{rosterLabel:'คุณ เหลือ 2 หัวใจ'},setAttribute:(p,v)=>rowAttrs[p]=v})};
 applySanityBadge(badge,23);
 assert.equal(attrs['aria-label'],'สติ 23%');assert.equal(attrs['aria-valuenow'],'23');
 assert.equal(rowAttrs['aria-label'],'คุณ เหลือ 2 หัวใจ · สติ 23%');assert.equal(style['--sanity-loss'],'77%');assert.equal(style['--sanity'],'0.23');assert.equal(badge.dataset.low,'true');
 applySanityBadge(badge,100);assert.equal(style['--sanity-loss'],'0%');assert.equal(badge.dataset.low,'false');
 for(const percent of [75,50,25,0]){applySanityBadge(badge,percent);assert.equal(style['--sanity-loss'],(100-percent)+'%');assert.equal(attrs['aria-valuenow'],String(percent));}
 assert.equal(badge.title,undefined,'no visible percent tooltip');
});

test('eight-slot roster keeps a meter per living teammate, updates in place and hides all from hunters',async()=>{
 class Node {
  constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.className='';this.textContent='';this.style={setProperty(){}};this.classList={toggle(){},remove(){},add(){}};}
  append(...children){for(const c of children){c.parentElement=this;this.children.push(c);}}
  replaceChildren(...c){this.children=[];this.append(...c);}
  setAttribute(k,v){this.attrs[k]=v;}
  getAttribute(k){return this.attrs[k];}
  set innerHTML(v){this.html=v;for(const name of ['sanityDim','sanityBright'])if(v.includes(name)){const n=new Node('svg');n.className=name;this.append(n);}}
  querySelectorAll(selector){const match=n=>selector[0]==='.'?n.className.split(' ').includes(selector.slice(1)):selector==='button'?n.tag==='button':false;return this.children.flatMap(n=>[...(match(n)?[n]:[]),...n.querySelectorAll(selector)]);}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
  closest(s){return s==='.rosterPlayer'&&this.className==='rosterPlayer'?this:this.parentElement?.closest(s)||null;}
 }
 const ids={};const original=globalThis.document;globalThis.document={createElement:t=>new Node(t),getElementById:id=>ids[id]??=new Node()};
 try{
  const {createTeamUI}=await import('../src/team-ui.js');
  const team=createTeamUI(()=>{},()=>null,()=>{}),players=Object.fromEntries(Array.from({length:8},(_,i)=>[i,{name:'สมาชิกชื่อยาว'+i,lives:2,job:'student'}]));
  const game={players,ghost:{slot:8},partner:{slot:9},teamSanity:Object.fromEntries(Object.keys(players).map(id=>[id,100])),team:{offers:{},callouts:{}}};
  team.refresh(game,0,true);const roster=ids.playerRoster,own=roster.children[0],badge=own.querySelector('.rosterSanity');
  assert.equal(roster.children.length,8);assert.equal(roster.dataset.large,'true');assert.equal(roster.querySelectorAll('.rosterSanity').length,8);assert(badge);
  assert.equal(roster.querySelectorAll('.sanityDim').length,8);assert.equal(roster.querySelectorAll('.sanityBright').length,8);assert.equal(roster.querySelectorAll('.sanityValue').length,0);
  assert(!badge.html.includes('%'));
  const friend=roster.children[3],friendBadge=friend.querySelector('.rosterSanity');
  game.teamSanity[0]=41;game.teamSanity[3]=12;team.refresh(game,0,true);assert.equal(own.querySelector('.rosterSanity'),badge);assert.match(own.getAttribute('aria-label'),/สติ 41%/);
  assert.equal(friend.querySelector('.rosterSanity'),friendBadge);assert.match(friend.getAttribute('aria-label'),/สติ 12%/);
  players[0].eliminated=true;team.refresh(game,0,true);assert.equal(roster.querySelectorAll('.rosterSanity').length,7);
  game.roundRoster=players;team.refresh(game,8,false);assert.equal(roster.querySelectorAll('.rosterSanity').length,0);
  team.refresh(game,9,false);assert.equal(roster.querySelectorAll('.rosterSanity').length,0);
 }finally{globalThis.document=original;}
});

test('host meters update from real fear without a ghost perk, survive serialization and stay private from both hunters',async(t)=>{
 const {newGame,stateFor,step,removePlayer}=await import('../src/game.js');
 const {tickTeamSanity}=await import('../src/fear-awareness.js');
 let random=2;
 t.mock.method(Math,'random',()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/2**32));
 for(const map of ['dorm','hospital'])for(const seed of [2,6]){
  random=seed;const spawnRandom=Math.random;
  const g=newGame([0,1,8,9],{map,dormV2:map==='dorm',ghostSlot:8,secondGhost:{slot:9,type:'doll'},spawnRandom});
  const a=g.players[0],b=g.players[1],h=g.ghost;
  // Adjacent unobstructed points; second human occupies another floor.
  Object.assign(h,{x:a.x,z:a.z,floor:a.floor,active:true,delay:0,stun:0,wakeRemaining:0});
  // Randomized spawning may already put a on the roof. Use a genuinely
  // different floor, rather than accidentally placing b beside the hunter.
  const top=map==='hospital'?13:4;
  b.floor=a.floor===top?top-1:top;
  assert.notEqual(b.floor,a.floor);
  const start=stateFor(g,0);assert.equal(start.teamSanity[0],100);
  for(let i=0;i<10;i++)tickTeamSanity(g,.2);
  assert(g.teamSanity[0]<100);assert.equal(g.teamSanity[1],100);
  assert.deepEqual(stateFor(g,0).teamSanity,JSON.parse(JSON.stringify(stateFor(g,1))).teamSanity);
  for(const id of [8,9])assert.equal(stateFor(g,id).teamSanity,undefined);
  const before=g.teamSanity[0];h.active=false;a.light=true;
  for(let i=0;i<10;i++)tickTeamSanity(g,.2);
  assert(g.teamSanity[0]===before,"torch alone never grants recovery (and two seconds is below safe dwell)");
  b.floor=a.floor;b.x=a.x;b.z=a.z;
  for(let i=0;i<45;i++)tickTeamSanity(g,.2);
  assert(g.teamSanity[0]>before);
  removePlayer(g,1);assert.equal(g.teamSanity[1],undefined);
  const next=newGame([0,1],{map,dormV2:map==='dorm'});assert.equal(next.teamSanity[0],100);
  // Normal host stepping drives the meter (no client report).
  Object.assign(next.ghost,{x:next.players[0].x,z:next.players[0].z,floor:next.players[0].floor,active:true,delay:0,wakeRemaining:0,stun:0,slot:8});
  for(let i=0;i<24;i++)step(next,{},.025);
  assert(next.teamSanity[0]<100);
 }
});
