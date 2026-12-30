import test from 'node:test';
import assert from 'node:assert/strict';
import {createBotArena} from '../src/bot-arena.js';
import {dormDollVisibleSearch} from '../src/dorm-ai.js';
import {ghostCanSee,hunterVisible} from '../src/hearing.js';
function fixture(level='expert'){
 const game=createBotArena({map:'dorm',mapScope:'standard',survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:'doll'}]});const g=game.ghost,p=game.players[0];
 Object.assign(g,{x:8,z:-15.5,floor:1,yaw:Math.PI/2});Object.assign(p,{x:15,z:-15.5,floor:1,hidden:0,shield:0});return {game,g,p};
}
test('Expert Evelyn can walk to a truly rendered forward silhouette, not attack from farther away',()=>{
 const {game,g,p}=fixture();assert(hunterVisible(g,p,game));assert(!ghostCanSee(g,p,game));const q=dormDollVisibleSearch(game,g,[[0,p]]);assert(q);assert.equal(q.x,15);p.x+=1;assert.equal(q.x,15);assert(!ghostCanSee(g,p,game));
});
test('Hard Evelyn and hidden/behind/other floor/photo/downed targets get no extra navigation cue',()=>{
 const h=fixture('hard');assert.equal(dormDollVisibleSearch(h.game,h.g,[[0,h.p]]),null);
 for(const kind of ['hidden','behind','floor','world','downed','report']){const {game,g,p}=fixture();if(kind==='hidden')p.hidden=1;if(kind==='behind')g.yaw=-Math.PI/2;if(kind==='floor')p.floor=2;if(kind==='world')p.worldId=1;if(kind==='downed')p.downed={remaining:20};if(kind==='report')game.dorm.done.push('report');assert.equal(dormDollVisibleSearch(game,g,[[0,p]]),null,kind);}
});
