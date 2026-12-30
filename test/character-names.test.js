import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {CHARACTER_NAMES,characterName,syncCharacterNameLabels} from '../src/character-names.js';
import {jobs,ghosts,skillOf} from '../src/abilities.js';
import {ROLE_PORTRAITS} from '../src/role-portrait-assets.js';
import {createRoom,chooseAbilities,chooseName,addBot,chooseBotCareer} from '../src/room.js';
import {newGame,stateFor} from '../src/game.js';
import {createPracticeGame,practiceOptions} from '../src/practice.js';
const expected={
 runner:['ไค','Kai'],medic:['ไอริน','Irene'],blind:['เรน','Ren'],guard:['อัคร','Akara'],novice:['ตะวัน','Tawan'],electrician:['เลออน','Leon'],journalist:['นารา','Nara'],psychologist:['เอเลน','Elaine'],magician:['ลูเซียน','Lucian'],engineer:['อีธาน','Ethan'],roman:['โรมัน','Roman'],kairos:['ไครอส','Kairos'],raven:['เรเวน','Raven'],
 warden:['มอร์แกน','Morgan'],doll:['เอเวลิน','Evelyn'],blackout:['น็อกซ์','Nox'],cursedDoll:['ลิลิธ','Lilith'],shadow:['เวสเปอร์','Vesper'],osman:['ออสมัน','Osman'],velcross:['เวลครอส','Velcross'],malphas:['มัลเฟส','Malphas'],
};
test('the exact stable gameplay IDs use one Thai-only display label and bilingual metadata',()=>{
 assert.deepEqual(Object.keys(CHARACTER_NAMES).sort(),Object.keys(expected).sort());
 assert.deepEqual([...Object.keys(jobs),...Object.keys(ghosts)].sort(),Object.keys(expected).sort());
 for(const [id,[th,en]] of Object.entries(expected)){
  assert.deepEqual(CHARACTER_NAMES[id],{th,en});assert.equal(characterName(id),th);assert.equal((jobs[id]||ghosts[id]).name,th);assert.equal(skillOf(jobs[id]?{job:id}:{type:id}).name,th);assert(ROLE_PORTRAITS[id]);
 }
 assert.equal(new Set(Object.values(expected).map(v=>v[0])).size,21);assert.equal(characterName('__proto__'),'');
 assert.equal(jobs.guard.cooldown,28);assert.equal(jobs.engineer.cooldown,20);assert.equal(ghosts.blackout.cooldown,25);
});
test('static guide, accessibility, social image alt and README roster agree with the registry',()=>{
 const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const readme=fs.readFileSync(new URL('../README.md',import.meta.url),'utf8');
 for(const [id,[th]] of Object.entries(expected))assert(readme.includes('| '+th+' | '+(jobs[id]||ghosts[id]).skill+' |'),id);
 for(const m of html.matchAll(/<span data-character-name="([^"]+)">([^<]+)<\/span>/g))assert.equal(m[2],characterName(m[1]));
 assert(html.includes('content="03:33 '+characterName('warden')+'ในทางเดินหอพักร้าง"'));
 assert(html.includes('aria-label="ช่องเล็งกล้อง'+characterName('journalist')+'"'));
 assert(html.includes('aria-label="'+characterName('cursedDoll')+'"'));
 const fake=(dataset)=>({dataset,textContent:'stale',attrs:{},setAttribute(k,v){this.attrs[k]=v;}});
 const guide=fake({characterName:'blind'}),aria=fake({characterName:'journalist',characterPrefix:'ช่องเล็งกล้อง',characterAttribute:'aria-label'}),meta=fake({characterName:'warden',characterPrefix:'03:33 ',characterSuffix:'ในทางเดินหอพักร้าง',characterAttribute:'content'}),nickname=fake({characterName:'custom'});
 syncCharacterNameLabels({querySelectorAll:()=>[guide,aria,meta,nickname]});assert.equal(guide.textContent,'เรน');assert.equal(aria.attrs['aria-label'],'ช่องเล็งกล้องนารา');assert.equal(meta.attrs.content,'03:33 มอร์แกนในทางเดินหอพักร้าง');assert.equal(nickname.textContent,'stale');
});
test('solo, practice, lobby, server frames retain role IDs and player nicknames',()=>{
 // Same stable identity passes into every mode; the role label is local
 // metadata, not a player nickname or network protocol field.
 for(const role of Object.keys(jobs)){
  const cfg=practiceOptions({job:role});assert.equal(cfg.job,role);
  const practice=createPracticeGame({job:role,count:0});assert.equal(practice.players[0].job,role);
  const solo=newGame([0],{careers:{0:role},names:{0:'ชื่อผู้เล่น'}});assert.equal(solo.players[0].job,role);assert.equal(stateFor(solo,0).players[0].name,solo.players[0].name);
  const lobby=createRoom('normal','ชื่อผู้เล่น','dorm');chooseAbilities(lobby,0,role,null);assert.equal(lobby.careers[0],role);assert.equal(lobby.names[0],solo.players[0].name);
 }
 for(const role of Object.keys(ghosts)){
  const cfg=practiceOptions({side:'ghost',ghostType:role});assert.equal(cfg.ghostType,role);
  const g=createPracticeGame({side:'ghost',ghostType:role,count:1});assert.equal(g.ghost.type,role);
 }
 const lobby=createRoom('normal','ชื่อผู้เล่น','dorm');chooseName(lobby,0,'ผู้เฝ้าชั้น');assert.equal(lobby.names[0],'ผู้เฝ้าชั้น','arbitrary player chosen nickname is not silently renamed');
 assert(addBot(lobby));const slot=lobby.botSlots[0];assert(chooseBotCareer(lobby,0,slot,'engineer'));assert.equal(lobby.careers[slot],'engineer');
});
