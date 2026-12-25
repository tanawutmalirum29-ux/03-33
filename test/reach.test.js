import test from "node:test";
import assert from "node:assert/strict";
import { newGame } from "../src/game.js";
import { REACH } from "../src/reach.js";
import { actionAt, actionButtonLabel, interact } from "../src/story.js";
import { containerAt, fileDrawers, locker, opened } from "../src/storage.js";
import { desk, sight } from "../src/floor.js";
import { atTerminal, terminal } from "../src/cameras.js";
import { nearbyDrop, pickUpDrop } from "../src/inventory.js";

test("loose items are reachable 25cm farther, not through walls or floors",()=>{
  const game=newGame(),p=game.players[0];
  Object.assign(p,{x:0,z:-9,floor:3});
  game.drops.push({x:0,z:-11.12,floor:3,item:{id:100,type:"fuse"}});
  assert.equal(nearbyDrop(game,p)?.item.id,100);
  game.drops[0].z=p.z-REACH.pickup-.01;
  assert.equal(nearbyDrop(game,p),null);
  game.drops[0].z=-11.12;
  assert(pickUpDrop(game,p,100));
  game.drops.push({x:0,z:-9,floor:2,item:{id:101,type:"log"}});
  assert.equal(nearbyDrop(game,p),null);
  Object.assign(p,{x:0,z:-4});game.drops[0]={x:2.1,z:-4,floor:3,item:{id:101,type:"log"}};
  assert(!sight(p,game.drops[0]));assert.equal(nearbyDrop(game,p),null);
});

test("drawer and wardrobe interaction extends 25cm and nearest visible prop wins",()=>{
  const game=newGame(),p=game.players[0],room=desk(301),cab=locker(301);
  game.fuses[0].room=301;game.keyRoom=309;game.wardRoom=307;game.evidenceRooms=[202,211];game.noteRooms=[302,304,306];
  Object.assign(p,{x:room.x+2.15,z:room.z,floor:3,pitch:0});
  assert.equal(containerAt(game,p)?.number,301);
  assert.equal(containerAt(game,p)?.type,"drawers");
  assert.equal(actionButtonLabel(game,actionAt(game,p)),"เปิด");
  interact(game,p);assert(opened(game,"drawers",301));
  assert(["หยิบ","อ่าน"].includes(actionButtonLabel(game,actionAt(game,p))));
  interact(game,p);
  assert.equal(actionButtonLabel(game,actionAt(game,p)),"ปิด");
  interact(game,p);assert(!opened(game,"drawers",301));
  Object.assign(p,{x:cab.x,z:cab.z+2.15});
  assert.equal(actionButtonLabel(game,actionAt(game,p)),"เข้า");
  interact(game,p);assert.equal(p.hidden,301);
  assert.equal(actionButtonLabel(game,actionAt(game,p)),"ออก");
  p.hidden=0;
  Object.assign(p,{x:room.x+2.26,z:room.z,pitch:0});
  assert.equal(containerAt(game,p),undefined);
  // Cabinet lies behind the hallway partition at this position.
  Object.assign(p,{x:cab.x+2.1,z:cab.z});assert(!sight(p,cab));
  assert(!containerAt(game,p));
});
test("filing drawers and surveillance terminal have consistent expanded reach",()=>{
  const g=newGame(),p=g.players[0],tray=fileDrawers.find(r=>r.number===209&&r.index===3);
  Object.assign(p,{x:tray.x,z:tray.z-2.3,floor:2,yaw:Math.PI,pitch:Math.atan2(tray.y-1.57,2.3)});
  const a=actionAt(g,p);
  assert.equal(a?.type,"files");assert.equal(a.index,3);
  assert.equal(actionButtonLabel(g,a),"เปิด");
  interact(g,p);assert.equal(actionButtonLabel(g,actionAt(g,p)),"ปิด");
  p.z=tray.z-2.41;
  assert.notEqual(containerAt(g,p)?.type,"files");
  Object.assign(p,{x:terminal.x-2.2,z:terminal.z,yaw:-Math.PI/2,pitch:0});
  assert(!atTerminal(g,p));g.stage="evidence";g.installed=2;assert(atTerminal(g,p));
  assert.equal(actionAt(g,p).kind,"camera");
  assert.equal(actionButtonLabel(g,actionAt(g,p)),"ดูกล้อง");
  interact(g,p);assert.equal(p.camera,0);
  assert.equal(actionButtonLabel(g,actionAt(g,p)),"ออก");
});
test("all mission verbs and blocked/ward states have compact labels",()=>{
  const game=newGame();
  const labels={pickup:"หยิบ",collect:"หยิบ",ward:"หยิบ",fuse:"หยิบ",key:"หยิบ",note:"อ่าน",hide:"เข้า",leave:"ออก",camera:"ดูกล้อง",stopCamera:"ออก",panel:"ใส่ฟิวส์",bell:"กดกริ่ง",case:"ไขกล่อง",radio:"เปิดเทป",fax:"ส่ง",water:"หมุน",pump:"เปิด",escape:"เปิด",locked:"ใช้ไม่ได้"};
  for(const [kind,label] of Object.entries(labels)) assert.equal(actionButtonLabel(game,{kind}),label);
  assert.equal(actionButtonLabel(game,null),"ใช้");
  assert.equal(actionButtonLabel(game,{kind:"locked"},true),"ใช้ยันต์");
});
