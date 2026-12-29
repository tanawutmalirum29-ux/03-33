import test from "node:test";
import assert from "node:assert/strict";
import { Group, PerspectiveCamera, Scene, Vector4 } from "three";
import { newGame, stateFor, step } from "../src/game.js";
import { sanitizeRemoteInput } from "../src/online.js";
import { createVision } from "../src/vision.js";
import { ghostCanSee, hunterVisible } from "../src/hearing.js";
import { thirdPersonCamera,freeOrbitCamera,orbitActorOccluded,playerAim } from "../src/player-camera.js";
import { actorLayer,actorSight,distance,sight } from "../src/floor.js";
import { dormClear } from "../src/dorm-path.js";
import { flights,run,curtains } from "../src/dorm-plan.js";
import { canShowNameTag } from "../src/player-name.js";
import { height } from "../src/stairs.js";

const setup=()=>newGame([0,1,2],{dormV2:true,ghostSlot:2,spawnRandom:()=>.33});
const vision=()=>createVision(new Scene(),new PerspectiveCamera(),{pulse:{value:new Vector4()},blind:{value:0}});

test("a visible shoulder survives a small step at the washroom jamb on the host and hunter client",()=>{
  const game=setup(),h=game.ghost,p=game.players[0],obj=new Group(),v=vision();
  Object.assign(h,{x:8,z:-6,floor:1});
  Object.assign(p,{x:10.75,floor:1});
  for(const z of [-4.8,-4.775,-4.75,-4.725,-4.7,-4.675,-4.65]){
    p.z=z;
    assert(dormClear(game,p.x,p.z,p.floor));
    if(z>=-4.75){
      assert(!sight(h,p,game));
      assert(!ghostCanSee(h,p,game),"a visible shoulder is not a bot or hit-test target");
    }
    assert(hunterVisible(h,p,game));
    assert(!orbitActorOccluded(game,h,p));
    const client=JSON.parse(JSON.stringify(stateFor(game,2)));
    assert.equal(client.players[0].z,z);
    v.actor(obj,client,client.ghost,client.players[0],false);
    assert(obj.visible);
  }
  p.z=-4.45;
  assert(orbitActorOccluded(game,h,p));
  assert.deepEqual(stateFor(game,2).players[0],{obscured:true});
  p.z=-4.75;p.hidden=105;
  assert(!hunterVisible(h,p,game));
  assert.deepEqual(stateFor(game,2).players[0],{hidden:true});
});

test("body samples cannot see through a shut door, privacy panel, or drawn curtain",()=>{
  const g=setup(),a=g.ghost,b=g.players[0];
  Object.assign(a,{floor:1,x:12.3,z:-13.5});
  Object.assign(b,{floor:1,x:15.2,z:-13.5});
  assert(actorSight(g,a,b),"a standing body clears the laundry appliances");
  assert(!actorSight(g,a,{...b,crouch:true}));
  assert(!sight(a,b,g),"physical sight rules are unchanged");
  Object.assign(a,{floor:1,x:13.1,z:-8});
  Object.assign(b,{floor:1,x:15.2,z:-8});
  assert(!actorSight(g,a,b));
  Object.assign(a,{floor:2,x:-9.5,z:-9.3});
  Object.assign(b,{floor:2,x:-10.55,z:-9.3});
  assert(actorSight(g,a,b));
  g.roomDoors[201]={closed:true};
  assert.deepEqual(stateFor(g,2).players[0],{obscured:true});
  const c=curtains[0];
  Object.assign(a,{x:c.x-.4,z:c.z});
  Object.assign(b,{x:c.x+.4,z:c.z});
  assert(actorSight(g,a,b));
  g.dorm.curtains=[c.id];
  assert(!actorSight(g,a,b));
});

test("both perspectives keep bodies on the same physical flight through all nine floor transitions",()=>{
  const g=setup(),a=g.players[1],b=g.players[0],v=vision(),obj=new Group();
  g.dorm.done.push("fireKey");
  for(const s of flights)for(let f=1;f<4;f++){
    for(const up of [true,false]){
      Object.assign(a,{x:s.x,floor:up?f:f+1,z:s.z+(up?.28:-run-.28)});
      Object.assign(g.ghost,{x:a.x,z:a.z,floor:a.floor});
      for(const depth of [0,1.3,3.49,3.5,3.51,5.7,7,7.18]){
        Object.assign(b,{x:s.x,z:s.z-depth,floor:f+Number(depth>=run/2)});
        v.actor(obj,g,a,b,false);
        assert(obj.visible,s.id+" "+f+" "+depth);
        assert(hunterVisible(g.ghost,b,g));
        assert(canShowNameTag(g,1,0,obj.visible,actorSight(g,a,b)));
        assert.equal(stateFor(g,2).players[0].floor,b.floor);
        if(b.floor!==a.floor)assert.equal(distance(a,b),Infinity,"gameplay range is unchanged");
      }
    }
    if(s.id!=="C"){
      Object.assign(a,{x:s.x,z:s.z+2.25,floor:f});
      for(const depth of [3.49,3.5,3.51,5]){
        Object.assign(b,{x:s.x,z:s.z-depth,floor:f+Number(depth>=run/2)});
        assert(actorSight(g,a,b),"approach stays visible from the open lower corridor");
      }
      a.z=s.z+9;b.z=s.z-run;
      assert(!actorLayer(g,a,b),"the solid ceiling still occludes the next floor");
    }
    Object.assign(a,{x:s.x,z:s.z-1,floor:f});
    Object.assign(b,{x:s.x,z:s.z-1,floor:f+1});
    assert(!actorLayer(g,a,b));
    assert(!actorSight(g,a,b));
    b.z=s.z-5; b.x=flights.find(q=>q!==s).x;
    assert(!actorLayer(g,a,b));
  }
  Object.assign(a,{x:8,z:0,floor:2});
  Object.assign(b,{x:8,z:0,floor:3});
  v.actor(obj,g,a,b,false);assert(!obj.visible);
  assert(!actorSight(g,a,b));
});

test("dorm shoulder and orbit lenses clear low props and retract at walls without changing aim",()=>{
  const game=setup(),p=game.players[0];
  for(const lens of [thirdPersonCamera,freeOrbitCamera]){
    for(let i=0;i<=50;i++){
      Object.assign(p,{x:11.2+i*.06,z:-5.3,floor:1,yaw:0,pitch:-.11});
      const cam=lens(game,p,p.yaw,p.pitch);
      assert(cam.third);assert(cam.position.z<-3.08);
      assert.deepEqual(cam.direction,playerAim(p,p.yaw,p.pitch).direction);
    }
    Object.assign(p,{x:13.25,z:-7.69,floor:1});
    const above=lens(game,p,Math.PI,0);
    assert(above.third&&above.position.z<-8.4,"lens fits over WC");
    assert(above.position.z>-8.92);
    assert(!dormClear(game,13.1,-8.49,1),"body cannot walk through WC");
    Object.assign(p,{x:-20,z:-9.57,floor:2});
    const stairs=lens(game,p,0,.33);
    assert(stairs.third&&stairs.position.z>-8);
    assert(stairs.position.y>height({...p,floor:1,z:stairs.position.z})+.27);
    p.hidden=101;assert(!lens(game,p,0,0).third);p.hidden=0;
  }
});

test("a Roman barricade blocks feet and a low lens but leaves room for the vault camera",()=>{
  const game=setup(),p={v2:true,floor:2,x:8,z:0,yaw:0,pitch:0};
  const reach=thirdPersonCamera(game,p,0,0).extension;
  assert.ok(reach>2&&dormClear(game,8,1,2));
  game.romanWalls=[{id:1,ax:6.1,bx:9.75,az:1,bz:1,floor:2}];
  assert.ok(!dormClear(game,8,1,2));
  assert.ok(!dormClear(game,8,1,2,.14,1.1));
  assert.equal(thirdPersonCamera(game,p,0,0).extension,reach);
  const vault={...p,z:1,vault:{duration:.85,remaining:.425}};
  const eyeLift=playerAim(vault,0,0).eye.y-playerAim(p,0,0).eye.y;
  const framingLift=freeOrbitCamera(game,vault,0,0).framing.y-freeOrbitCamera(game,p,0,0).framing.y;
  assert.ok(Math.abs(eyeLift-.82)<1e-6&&Math.abs(framingLift-eyeLift)<1e-6);
  assert.ok(thirdPersonCamera(game,vault,0,0).third);
});

test("third-person and orbit projection use the swept lens around the washroom corner",()=>{
  const game=setup(),p=game.players[0],h=game.ghost,obj=new Group(),v=vision();
  Object.assign(h,{floor:1,x:8,z:-6,active:true,wakeRemaining:0});
  Object.assign(p,{floor:1,x:10.75,z:-4.45});
  const input={forward:0,right:0,yaw:-2.7,pitch:0,viewYaw:-2.7,viewPitch:0};
  assert(!actorSight(game,h,p));
  assert.deepEqual(stateFor(game,2).players[0],{obscured:true});
  for(const viewMode of [3,"free"]){
    const packet=sanitizeRemoteInput({...input,viewMode,position:p});
    assert(!packet.position);
    step(game,{2:packet},.025);
    const client=stateFor(game,2);
    assert.equal(client.players[0].job,p.job);
    assert(!ghostCanSee(h,p,game));
    v.update(client.ghost,[],true,null,client.dorm);
    v.actor(obj,client,client.ghost,client.players[0],false);
    assert(obj.visible);
    p.hidden=101;assert.deepEqual(stateFor(game,2).players[0],{hidden:true});p.hidden=0;
    p.worldId=4;assert.deepEqual(stateFor(game,2).players[0],{obscured:true});delete p.worldId;
  }
  step(game,{2:{...input,viewMode:1}},.025);
  assert.deepEqual(stateFor(game,2).players[0],{obscured:true});
  v.update(h,[],false,null,game.dorm);v.actor(obj,game,h,p,false);
  assert(!obj.visible);
  step(game,{2:{...input,viewMode:3,viewYaw:Infinity,position:p}},.025);
  assert.deepEqual(stateFor(game,2).players[0],{obscured:true});
});
