import test from "node:test";
import assert from "node:assert/strict";
import {Lobby} from "../src/online.js";
test("economy mode respects large aggregate frame batches without penalizing normal mode in either live map",()=>{
 for(const map of ["dorm","hospital"]){
  const host={host:true,economy:true,events:{map,dormV2:map==="dorm"},connected:()=>[],frameBytesEMA:18000,frameBatchBytes:18000};
  assert.equal(Lobby.prototype.frameInterval.call(host),240);
  host.frameBytesEMA=30000;assert.equal(Lobby.prototype.frameInterval.call(host),250);
  host.frameBytesEMA=6000;host.frameBatchBytes=6000;assert.equal(Lobby.prototype.frameInterval.call(host),100);
  host.economy=false;assert.equal(Lobby.prototype.frameInterval.call(host),50);
  host.economy=true;host.host=false;assert.equal(Lobby.prototype.frameInterval.call(host),50);
 }
});
