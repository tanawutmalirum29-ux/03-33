import test from 'node:test';
import assert from 'node:assert/strict';
import {liftPickerState,liftDestinationRequest} from '../src/lift-ui.js';
const levels=[10,11,12,13], actor={floor:11};
const cabin={kind:'lift',port:{name:'L1'}};

test('a call button outside, closed doors and absent cabin cannot offer or select a floor',()=>{
 for(const access of [null,{kind:'liftCall'},{kind:'busy'},{kind:'locked'},{kind:'stairs'},{kind:'ramp'}]){
  assert.equal(liftPickerState(access,actor,levels),null);
  assert.equal(liftDestinationRequest(access,actor,levels,12),null);
 }
});
test('physical cabin gives all destination buttons except current floor and sends only valid requests',()=>{
 const state=liftPickerState(cabin,actor,levels);
 assert.equal(state.name,'L1');assert.equal(state.floor,11);
 assert.deepEqual(state.floors.map(c=>c.disabled),[false,true,false,false]);
 assert.equal(liftDestinationRequest(cabin,actor,levels,11),null);
 assert.equal(liftDestinationRequest(cabin,actor,levels,12),'lift:12');
 assert.equal(liftDestinationRequest(cabin,actor,levels,99),null);
});
test('all passengers share already selected destination; stale menu and inability invalidate the request',()=>{
 const selected={...cabin,destination:13};
 assert.deepEqual(liftPickerState(selected,actor,levels).floors.map(c=>[c.selected,c.disabled]),[[false,true],[false,true],[false,true],[true,false]]);
 assert.equal(liftDestinationRequest(selected,actor,levels,12),null);
 assert.equal(liftDestinationRequest(selected,actor,levels,13),'lift:13');
 for(const unavailable of [{...actor,downed:true},{...actor,eliminated:true},{...actor,transit:{kind:'lift'}},null]){
  assert.equal(liftPickerState(cabin,unavailable,levels),null);
  assert.equal(liftDestinationRequest(cabin,unavailable,levels,13),null);
 }
});
