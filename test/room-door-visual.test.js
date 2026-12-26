import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {buildWing} from "../src/hall.js";
import {clear,roomsOn,wings,furniture,walls} from "../src/floor.js";
import {roomDoors,roomDoorSpec,roomDoorState} from "../src/room-door.js";
import {newGame} from "../src/game.js";

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,JSON.stringify({a,b}));
const wallOverlap=bounds=>walls.some(w=>Math.min(bounds.max.x,w.x+w.w/2)-Math.max(bounds.min.x,w.x-w.w/2)>1e-6&&Math.min(bounds.max.z,w.z+w.d/2)-Math.max(bounds.min.z,w.z-w.d/2)>1e-6);

test("all 23 rendered ordinary doors swing inward from one fixed jamb with exact open collision footprint and no half-height divider",()=>{
  let count=0;
  for(const floor of [2,3])for(const wing of wings){
    const group=new T.Group();group.position.x=wing;
    const rig={hands:[],lamps:[]};const staticBoxes=[];
    const build=parent=>({
      part(geo,x,y,z,material){geo.dispose();},
      box(x,y,z,w,h,d,material){
        if(parent===group){staticBoxes.push({x,y,z,w,h,d,material});return;}
        const mesh=new T.Mesh(new T.BoxGeometry(w,h,d));mesh.position.set(x,y,z);parent.add(mesh);
      },
      wire(){},finish(){},
    });
    buildWing(wing,group,build(group),()=>null,()=>({}),floor,build,rig);
    const authored=roomsOn(floor).filter(r=>r.wing===wing&&r.number!==210);
    assert.equal(rig.roomDoors.length,authored.length);
    for(const {number,hinge,leaf,open,closed} of rig.roomDoors){
      const room=authored.find(r=>r.number===number),d=roomDoorSpec(number);
      const body=leaf.children[0],handle=leaf.children.find(o=>o.geometry?.parameters.width===.11);
      assert.equal(body.geometry.parameters.height,2.38);
      assert.equal(hinge.parent,group);assert.equal(leaf.parent,hinge);
      const hingePos=hinge.position.clone();count++;
      hinge.rotation.y=closed;group.updateMatrixWorld(true);
      let bounds=new T.Box3().setFromObject(body),center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
      near(center.x,d.x);near(center.z,d.z);near(bounds.min.y,.01);near(bounds.max.y,2.39);
      near(size.x,.12);near(size.z,1.48);
      assert(!wallOverlap(bounds),"closed leaf does not clip masonry");
      assert(handle.getWorldPosition(new T.Vector3()).z>d.z+.45,"latch at opposite jamb");
      hinge.rotation.y=open;group.updateMatrixWorld(true);
      bounds=new T.Box3().setFromObject(body);center=bounds.getCenter(new T.Vector3());size=bounds.getSize(new T.Vector3());
      near(center.x,room.wing+room.side*2.72);near(center.z,room.z-.61);
      near(size.x,1.48);near(size.z,.12);near(bounds.max.y,2.39);
      assert(!wallOverlap(bounds),"open leaf does not clip masonry");
      assert(hinge.position.equals(hingePos),"jamb pivot cannot travel");
      const slab=furniture.find(b=>b.openDoor===(floor===2?number+100:number));
      near(slab.x,center.x);near(slab.z,center.z);near(slab.w,size.x);near(slab.d,size.z);
      const oldDivider=staticBoxes.filter(b=>Math.abs(b.x-room.side*2.72)<.02&&Math.abs(b.z-(room.z-.61))<.02);
      assert.equal(oldDivider.length,0,"no stationary half-height stand-in");
      const oldRail=staticBoxes.filter(b=>Math.abs(b.x-room.side*2)<.02&&Math.abs(b.z-(room.z-.78))<.02&&b.d>3);
      assert.equal(oldRail.length,0,"no obsolete slide rail");
    }
  }
  assert.equal(count,23);
});

test("the open collision slab follows each real open panel; closed panel has no phantom interior obstruction, CCTV keeps separate shutter",()=>{
  const game=newGame([0],{investigation:true});
  game.installed=2;
  for(const d of roomDoors()){
    const slab=furniture.find(b=>b.openDoor===(d.floor===2?d.number+100:d.number));
    assert(!clear(slab.x,slab.z,d.floor,true,true,game),String(d.number));
    assert(clear(d.x,d.z,d.floor,true,true,game),String(d.number));
    const state=roomDoorState();state.closed=true;
    if(d.number===303)game.roomDoor=state;else game.roomDoors[d.number]=state;
    assert(clear(slab.x,slab.z,d.floor,true,true,game),"no invisible open panel behind closed door "+d.number);
    assert(!clear(d.x,d.z,d.floor,true,true,game),"closed slab "+d.number);
    state.closed=false;
  }
  const cctv=furniture.find(b=>b.openDoor===310);
  assert(clear(cctv.x,cctv.z,2,true,true,game));
  assert(!roomDoorSpec(210));
});

test("voluntary opening refuses occupied open-leaf footprint; forced opening safely displaces blocking human/ghost without trapping or crossing walls",async()=>{
  const {roomDoorAction,useRoomDoor,forceRoomDoor,doorClosed,openDoorSlab,DOOR_RULES}=await import("../src/room-door.js");
  const {audioSnapshot,gameSoundCues}=await import("../src/audio.js");
  for(const n of [204,205,303,308]){
    const d=roomDoorSpec(n),slab=openDoorSlab(d),g=newGame([0,1,2],{ghostSlot:2,investigation:true});
    const p=g.players[0],blocker=g.players[1],ghost=g.ghost;
    const user={x:d.x-d.side*.62,z:d.z,floor:d.floor,yaw:-d.side*Math.PI/2,pitch:0};
    Object.assign(p,user);
    Object.assign(blocker,{x:d.x+d.side*3,z:d.z,floor:d.floor});
    Object.assign(ghost,{x:d.x-d.side*1.2,z:d.z+.4,floor:d.floor,active:true,delay:0,stun:0});
    const beforeClose=audioSnapshot(g,p);assert(useRoomDoor(g,p));assert(doorClosed(g,n));
    assert(gameSoundCues(beforeClose,audioSnapshot(g,p)).includes("wardrobeClose"));
    Object.assign(blocker,{x:slab.x,z:slab.z,floor:d.floor});
    assert(clear(blocker.x,blocker.z,blocker.floor,true,true,g));
    assert.equal(roomDoorAction(g,p).kind,"locked");
    assert(!useRoomDoor(g,p));assert(doorClosed(g,n));
    Object.assign(ghost,{x:d.x-d.side*.63,z:d.z,floor:d.floor});
    const beforeForce=audioSnapshot(g,p);assert(forceRoomDoor(g,ghost,DOOR_RULES.force,d));
    assert(gameSoundCues(beforeForce,audioSnapshot(g,p)).includes("doorOpen"));
    assert(!doorClosed(g,n));assert.equal(blocker.x,slab.x);assert.equal(blocker.floor,d.floor);
    assert(Math.abs(blocker.z-slab.z)<.40&&clear(blocker.x,blocker.z,blocker.floor,true,true,g));
    // Ghost occupying precisely the leaf footprint likewise blocks normal opening.
    Object.assign(ghost,{x:d.x-d.side*1.2,z:d.z+.4,floor:d.floor});
    assert(useRoomDoor(g,p));Object.assign(ghost,{x:slab.x,z:slab.z,floor:d.floor});
    assert.equal(roomDoorAction(g,p).kind,"locked");assert(!useRoomDoor(g,p));
    Object.assign(ghost,{x:d.x+d.side*.42,z:d.z-.56,floor:d.floor});
    assert(forceRoomDoor(g,ghost,DOOR_RULES.force,d));
    assert(!doorClosed(g,n));assert(clear(ghost.x,ghost.z,ghost.floor,true,true,g));
  }
});
