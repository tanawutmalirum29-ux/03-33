import {createMalphasVisual} from "./malphas-visual.js";
import {createRavenVisual} from "./raven-visual.js";
import {hunterMinorView} from "./hunter-minor-tactics.js";
import {createVelcrossVisual} from "./velcross-visual.js";
import {minorExposure} from "./minor-perks.js";
import {watchAction} from "./survivors/kairos-motion.js";
import {createKairosVisual} from "./kairos-visual.js";
import {createOsmanVisual} from "./osman-visual.js";
import {osmanState} from "./osman-world.js";
import {stateFor} from "./game.js";
import {createRomanWallVisual} from "./roman-wall-visual.js";
import {vaultLift,vaultArc} from "./roman-wall-geometry.js";
import {obstacleYaw,breakBeat} from "./break-pose.js";
import {createObstacleArms} from "./hunter-obstacle.js";
import {createHospitalQuestMarkers} from "./hospital-quest-markers.js";
import {createTaskLinkDetachView} from "./task-link-detach-pose.js";
import {createTaskLinkVisual} from "./task-link-visual.js";
import {taskLinkView} from "./task-link.js";
import {magicianSeenBody,magicianTeamDecoys,magicianInvisible} from "./magician.js";
import {createShadowVisual} from "./shadow-visual.js";
import {cursedDollsFor} from "./cursed-doll.js";
import {createCursedDollProps,createForkView} from "./cursed-doll-visual.js";
import {dollEnamel} from "./cursed-doll-surface.js";
import { jobs,ghosts } from "./abilities.js";
import { createTeamHitSilhouettes } from "./team-hit-visual.js";
import { teamHitRevealFor } from "./team-hit-reveal.js";
import { createTraceVisual } from "./trace-perk-visual.js";
import { createNoviceFields } from "./novice-field-visual.js";
import { hunterRespawning } from "./hunter-life-presentation.js";
import { bindHeartGlow, updateHeartGlow, createBloodMarks, createOwnHeartAura } from "./body-cues.js";
import { hunterRenderable,hunterVisible } from "./hearing.js";
import { HUNTER_VISUAL_RANGE } from "./hunter-vision-range.js";
import { buildDormScene } from "./dorm-scene.js";
import { dormVoltages } from "./dorm-lighting.js";
import {dormFeedsFor} from "./dorm-scope.js";
import {shortDorm} from "./map-scope.js";
import { hospitalHideVisual,hospitalInspect } from "./hospital-hide-motion.js";
import {hospitalDoorSkin} from "./hospital-doors.js";
import {createHospitalStairs} from "./hospital-stairwell.js";
import {createHospitalLighting,updateHallFlicker} from "./hospital-lighting.js";
import { hospitalLevel,travelShot } from "./hospital-scene.js";
import { createHospitalLiftCabins, liftSteel } from "./hospital-lift-visual.js";
import { sameLiftTrip } from "./hospital.js";
import { ROOF,B,F1,F2,hospitalFeedsFor,hospitalLevelsFor,elevation,hospitalStairAt } from "./hospital-plan.js";
import { roomLightOn } from "./map-interactions.js";
import { createAttackGuide } from "./attack-guide-visual.js";
import {goldProtected} from "./ghost-perks.js";
import {isCloaked,goldenHint,cloakShadowHints,CLOAK_SHADOW_RANGE} from "./ghost-powers.js";
import { archiveFrame, archiveWatching } from "./archive.js";
import { rescuePair } from "./survivors/rescue-motion.js";
import { rescueAction } from "./rescue.js";
import { doorClosed } from "./room-door.js";
import {speechEchoes} from "./voice-activity.js";
import { makeUnderbedHand, poseUnderbedHand, paintMirror, makeMay, poseMay } from "./haunt-visuals.js";
import { mimicVisible, underbedVisible, mirrorVisible, MIRROR_SITE, mayVisible, crossingVisible } from "./haunt-events.js";
import { orbitCamera } from "./spectator.js";
import { thirdPersonCamera, independentThirdPersonCamera, freeOrbitCamera, FREE_ORBIT, controlAim, cameraOrigin } from "./player-camera.js";
import { weatherAt } from "./weather.js";
import { createNameTags } from "./name-tags.js";
import {createInactivityClock} from "./inactivity-clock.js";
import { createQuestCompletionMarkers } from "./quest-completion-visual.js";
import { treatmentPair } from "./survivors/first-aid-motion.js";
import { makeHuman, poseHuman, firstPersonQuestArms } from "./human-models.js";
import { loadWardrobe } from "./survivors/textures.js";
import { questPresentation, sampleQuestMotion, hospitalBoardingPose, helicopterLanding, hospitalAircraftPose, hospitalFlarePose } from "./quest-motion.js";
import { dollAtlas } from "./doll-atlas.js";
import { createVeilFX } from "./blackout-veil.js";
import { blackoutMaterials } from "./blackout-weave.js";
import { makeGhostModel, poseGhost } from "./ghost-models.js";
import { visualHuman } from "./actor-motion.js";
import { powerLevel } from "./power.js";
import { createStage } from "./staging.js";
import { buildSecurity, cctvTexture } from "./security-models.js";
import { feeds, watching } from "./cameras.js";
import { buildDrops } from "./loot.js";
import { usableLight, canIlluminate, lightRange, LIGHT_NORMAL_RANGE } from "./inventory.js";
import { createVision,hunterRenderFar } from "./vision.js";
import { buildStairwells } from "./stairwell.js";
import { RISE, depth, height, onStair } from "./stairs.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {hospitalConcrete, texture, surfaces, surface, random } from "./materials.js";
import { walls, sides, wings, distance, sight, together, actorLayer, actorDistance } from "./floor.js";
import { buildWing, buildCrossings } from "./hall.js";
import { closetThreat } from "./storage.js";
import { buildProps } from "./props.js";
import { drawSignText } from "./sign-text.js";
import { createViewportSync } from "./viewport.js";
import { chooseTitleGhost, titleGhostPortrait, titleCameraYaw } from "./title-ghost.js";

const PI = Math.PI;
const colors = [0xf3ad43,0x6dc8ec,0xe78276,0x97cd6d,0xb893f9,0xdef69b,0xdb93d9,0x8ee6d0,0xd29963,0xa9c2fa];

// Batch all stationary shapes of a material into one draw call.
function builder(group, materials) {
  const batches = new Map();
  function part(geo, x, y, z, material, tint = 0xffffff, ry = 0, rz = 0, rx = 0) {
    geo.rotateX(rx);
    geo.rotateZ(rz);
    geo.rotateY(ry);
    geo.translate(x, y, z);
    const paint = new T.Color(tint).convertLinearToSRGB();
    const rgb = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) paint.toArray(rgb, i);
    geo.setAttribute("tint", new T.BufferAttribute(rgb, 3));
    const mat = materials[material] ?? material;
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geo);
  }
  function box(x, y, z, w, h, d, ...args) {
    part(new T.BoxGeometry(w, h, d), x, y, z, ...args);
  }
  function ball(x, y, z, w, h, d, ...args) {
    part(new T.SphereGeometry(1, 12, 10).scale(w, h, d), x, y, z, ...args);
  }
  function wire(points, width, color) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    part(new T.TubeGeometry(path, 18, width, 6, false), 0, 0, 0, "plain", color);
  }
  function finish() {
    for (const [mat, shapes] of batches) group.add(new T.Mesh(mergeGeometries(shapes), mat));
  }
  return { part, box, ball, wire, finish };
}

export function createScene(canvas) {
  const titleGhost=chooseTitleGhost(), titlePortrait=titleGhostPortrait(titleGhost);
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "low-power" });
  const scene = new T.Scene();
  scene.background = new T.Color(0x101d1e);
  const camera = new T.PerspectiveCamera(70, 1, 0.045, 52);
  camera.rotation.order = "YXZ";
  const u = { roomMask:{value:new T.Vector2()},lamp: { value: 0 }, lampRange:{value:LIGHT_NORMAL_RANGE}, time: { value: 0 }, restored: { value: 0 }, power: { value: 1 }, exposure: { value: 1.05 } };
  u.dorm={value:new T.Vector3()};
  u.dormLightMap={value:null};
  u.dormVariableMap={value:null};
  u.dormVoltage={value:new Float32Array(4)};
  u.hospital={value:0};
  u.hospitalLightMap={value:null};
  u.hallOutages={value:[B,F1,F2].map(()=>new T.Vector3())};
  u.cabinHeights={value:new T.Vector4()};
  u.hospitalSignal={value:new T.Vector4()};
  u.glowGain = { value: 1 };
  u.storm = { value: 0 };
  u.shadowPass = { value: -1 };
  u.cloakShadow = { value: new T.Vector4() };
  u.cloakShadow2 = { value: new T.Vector4() };
  u.blind = { value: 0 };
  u.ghostSight = { value: 0 };
  u.menuKey = { value: new T.Vector4(0,0,0,0) };
  u.pulse = { value: new T.Vector4() };
  u.playerView={value:0};u.playerEye={value:new T.Vector3()};u.playerLook={value:new T.Vector3(0,0,-1)};
  u.voicePulses={value:Array.from({length:4},()=>new T.Vector4())};u.voiceFloors={value:new T.Vector4()};
  u.hauntDimA={value:new T.Vector4()};u.hauntDimB={value:new T.Vector4()};
  const tex = surfaces();
  const materials = {};
  let portraits;
  loadWardrobe(materials,u);
  for (const [name, mode] of Object.entries({ plain: 0, wall: 1, tile: 2, plaster: 3, wood: 0, neon: 4, window: 5 })) {
    materials[name] = surface(tex[name] || tex.plain, mode, u);
  }
  function glow(group, x, y, z, w, h, color, opacity) {
    const obj = new T.Sprite(
      new T.SpriteMaterial({
        map: tex.glow,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    obj.position.set(x, y, z);
    obj.scale.set(w, h, 1);
    group.add(obj);
    return obj;
  }

  const classic=new T.Group();scene.add(classic);
  const dormScenes=new Map(),hospitalTowers=new Map();
  let dormScene;
  // Three has updated both world matrices here, before uploading instances.
  scene.onBeforeRender=(_renderer,_scene,lens)=>{
    if(dormScene?.root.visible)dormScene.cull(lens);
  };
  const shell = new T.Group();
  const architecture = builder(shell, materials);
  // Printed labels and room plates receive scene light; they do not emit it.
  const sign = (text, background, color) =>
    surface(
      texture(256, 96, (c) => {
        c.fillStyle = background;
        c.fillRect(0, 0, 256, 96);
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.strokeRect(6, 6, 244, 84);
        c.fillStyle = color;
        drawSignText(c, text, 256, 96);
      }),
      0,
      u,
    );

  for (const w of walls) architecture.box(w.x, 1.675, w.z, w.w, 3.35, w.d, "wall");
  architecture.box(7.1, -0.05, -9, 28.6, 0.1, 29, "tile");
  architecture.box(7.1, 3.4, -9, 28.6, 0.1, 29, "plaster");
  architecture.finish();
  const rig = { hands: [], doors: [], lamps: [] };
  const floors = new Map();
  const build = (group) => builder(group, materials);
  // Keep both layouts resident. Share the static building shell and draw
  // just the current floor outside a stairwell.
  for (const number of [3, 2]) {
    const level = new T.Group();
    level.position.y = number === 2 ? -RISE : 0;
    level.add(number === 2 ? shell.clone() : shell);
    classic.add(level);
    const sections = wings.map((wing) => {
      const group = new T.Group();
      group.position.x = wing;
      level.add(group);
      buildWing(wing, group, build(group), glow, sign, number, build, rig);
      return group;
    });
    const links = build(level);
    buildCrossings(level, links, glow, sign, number, build, rig);
    links.finish();
    const props = new T.Group();
    level.add(props);
    floors.set(number, { level, sections, props, update: buildProps(props, build, glow, sign, number) });
  }
  const mirrorMaterial=surface(texture(256,384,(c,w,h)=>paintMirror(c,w,h)),0,u);
  mirrorMaterial.uniforms.mirrorImage={value:texture(256,384,(c,w,h)=>paintMirror(c,w,h,true))};
  mirrorMaterial.uniforms.mirrorPresence={value:0};
  mirrorMaterial.defines.HAUNTED_MIRROR=1;
  const mirror=build(floors.get(3).level);
  const {x:mx,y:my,z:mz,width:mw,height:mh}=MIRROR_SITE;
  mirror.box(mx+.014,my,mz,.065,mh+.12,mw+.12,"wood",0x423a2e);
  for(const side of sides){
    mirror.box(mx-.023,my+side*(mh/2+.023),mz,.055,.045,mw+.09,"plain",0x7b7360);
    mirror.box(mx-.023,my,mz+side*(mw/2+.023),.055,mh,.045,"plain",0x716957);
  }
  mirror.part(new T.PlaneGeometry(mw,mh),mx-.024,my,mz,mirrorMaterial,0xffffff,-PI/2);
  mirror.finish();
  const security = buildSecurity(classic, build, sign, glow, surface(cctvTexture(texture), 4, u));
  const drops = buildDrops(scene, build, glow, sign);
  const gates = buildStairwells(classic, build, sign, glow);
  const hospitalFloors=new Map();
  const lightMaps=new Map();
  let transitScene,hospitalLiftCabins,hospitalStairs;
  function showHospitalLevel(floor,game,t,viewer){
    const h=game.hospital,key=(h.profileId??"full")+":"+floor;
    if(!hospitalLevelsFor(h).includes(floor))return;
    if(!hospitalFloors.has(key)){
      const level=hospitalLevel(floor,build,sign,glow,h);
      hospitalFloors.set(key,level);scene.add(level.group);
    }
    const level=hospitalFloors.get(key);level.group.visible=true;
    level.update(game,t,viewer,qualityRange,u.hallOutages.value[floor-B]);
  }
  function showFloor(self, game, t, hunting, shot, viewer=null, localDim=null, reduceDormEffects=false) {
    classic.visible=!game?.dorm&&!game?.hospital;
    if(hospitalLiftCabins)hospitalLiftCabins.root.visible=false;
    if(hospitalStairs)hospitalStairs.visible=false;
    u.hospital.value=game?.hospital?self.floor-B+1:0;
    for(const level of hospitalFloors.values())level.group.visible=false;
    if(game?.dorm){
      const key=shortDorm(game.dorm)?game.dorm.profileId:"full";
      if(dormScene)dormScene.root.visible=false;
      if(!dormScenes.has(key))dormScenes.set(key,buildDormScene(scene,builder,materials,glow,u,game.dorm));
      dormScene=dormScenes.get(key);
      dormScene.root.visible=true;
      dormScene.update(game,self,t,hunting,shot,reduceDormEffects);
      u.dorm.value.set(1,game.dorm.power,Number(game.dorm.done.includes("unlock")));
      drops(shot?null:game,self,t);
      return;
    }
    u.dorm.value.set(0,0,0);
    if(dormScene)dormScene.root.visible=false;
    const step = onStair(self), current = self?.floor ?? 3;
    u.hospital.value=game?.hospital?current-B+1:0;
    for(const level of hospitalFloors.values())level.group.visible=false;
    if(game?.hospital){
      materials.liftSteel??=surface(liftSteel(),0,u);
      materials.hospitalDoor??=surface(hospitalDoorSkin(),0,u);
      materials.hospitalConcrete??=surface(hospitalConcrete(),3,u);
      if(hospitalLevelsFor(game.hospital).length>1){
        const levels=hospitalLevelsFor(game.hospital);
        if(!hospitalTowers.has(levels.length))hospitalTowers.set(levels.length,createHospitalStairs(scene,build,levels));
        hospitalStairs=hospitalTowers.get(levels.length);
        hospitalStairs.visible=true;
        hospitalLiftCabins??=createHospitalLiftCabins(scene,build,sign);
        hospitalLiftCabins.update(game,height(self));
        u.cabinHeights.value=hospitalLiftCabins.heights;
      }
      if(current===ROOF){
        const h=game.hospital,post=game.result==="won"&&h.escapedRoute===3?self.hospitalBoarding:null;
        const signal=hospitalFlarePose(h,post),wired=(h.routeProgress?.[3]||0)>=2?2:0;
        u.hospitalSignal.value.set(signal?.x??0,signal?elevation(ROOF)+signal.y:0,signal?.z??0,wired+(signal?.glow??0));
      }
      const key=game.hospital.profileId??"full";
      if(!lightMaps.has(key))lightMaps.set(key,createHospitalLighting(game.hospital));
      const hospitalLighting=lightMaps.get(key);
      hospitalLighting.update(game);
      u.hospitalLightMap.value=hospitalLighting.map;
      for(const f of floors.values())f.level.visible=false;
      showHospitalLevel(current,game,t,self);
      if(current===F1&&(Math.abs(self.x)>46||Math.abs(self.z)>36)){
        showHospitalLevel(F2,game,t,self);showHospitalLevel(ROOF,game,t,self);
      }
      const ride=self.transit,stair=hospitalStairAt(self);
      if(ride&&ride.kind!=="vent"){
        // A live moving cabin shares the shaft and actual interpolated
        // height. Render only the closest floor and its immediate neighbor;
        // parked cars remain visible from ordinary floor cameras.
        const f=ride.kind==="lift"?[B,F1,F2,ROOF].sort((a,b)=>Math.abs(elevation(a)-height(self))-Math.abs(elevation(b)-height(self)))[0]:ride.end?.floor;
        if(f!=null&&f!==current)showHospitalLevel(f,game,t,self);
      }else if(stair){
        const other=current+(self.x<stair.x?1:-1);
        if(other>=B&&other<=ROOF)showHospitalLevel(other,game,t,self);
      }else if(current===F1&&Math.abs(self.x)>48&&Math.abs(self.z)<23){
        showHospitalLevel(current-1,game,t,self);
      }
      drops(shot?null:game,self,t);
      return;
    }
    const turn = step && depth(step,self) > 3.4;
    for (const [id, f] of floors) {
      f.level.visible = id === current || !!turn;
      if (!f.level.visible) continue;
      for (const [index, part] of f.sections.entries())
        part.visible = !step || wings[index] === step.x;
      f.props.visible = id === current;
      if (f.props.visible) f.update(game,t,hunting,shot,viewer);
    }
    for (const fixture of rig.lamps){
      const {lamp,circuit,halo,opacity,x,z,floor}=fixture;
      lamp.visible=fixture.roomNumber?roomLightOn(game,fixture.roomNumber):powerLevel(game)>=circuit;
      if(halo){
        const dip=localDim?.floor===floor&&localDim.z===z?localDim.lamps.find(d=>d.x===x)?.dim:0;
        halo.material.opacity=opacity*(1-.88*(dip||0));
      }
    }
    for(const {number,hinge,open,closed} of rig.roomDoors||[])
      hinge.rotation.y=doorClosed(game,number)?closed:open;
    security(game);
    gates(game);
    drops(shot ? null : game, self, t);
  }
  const vision = createVision(scene, camera, u);
  const teamHitSilhouettes=createTeamHitSilhouettes(renderer);
  const nameTags=createNameTags(scene,camera);
  const obstacleArms=createObstacleArms(scene);
  const taskLinkVisual=createTaskLinkVisual(scene),taskLinkDetachArms=createTaskLinkDetachView(camera);
  const bloodMarks=createBloodMarks(scene),ownHeartAura=createOwnHeartAura(scene),noviceFields=createNoviceFields(scene),traceVisual=createTraceVisual(scene);
  const questCompletionMarkers=createQuestCompletionMarkers(scene),inactivityClock=createInactivityClock(scene),hospitalQuestMarkers=createHospitalQuestMarkers(scene),romanWallVisual=createRomanWallVisual(scene,materials),kairosVisual=createKairosVisual(scene,materials),ravenVisual=createRavenVisual(scene,materials);
  const attackGuideVisual=createAttackGuide(scene),partnerGuide=createAttackGuide(scene);
  const dot=document.getElementById("dot"),aimScreen=new T.Vector3();
  let aimWasOffset=false;
  // Only the occupant sees the spirit, at arm's length inside the wardrobe.
  const spirit = makeClosetSpirit({ ...materials, porcelain: surface(tex.plaster, 4, u) });
  spirit.visible = false;
  camera.add(spirit);
  scene.add(camera);
  // Lazy role rigs: a slot owns at most one human model; all shaders are shared.
  // Keep the two narrative memory figures independent of playable models.
  const shadowVisual=createShadowVisual(scene);
  const ghost = new T.Group();ghost.userData.osmanLiveColor=true;
  scene.add(ghost);
  const variants = new Map();
  // Allocate the nurse atlas once, only if this scene needs her.
  let blackoutMats,veilFX,partnerModel,partnerBlackoutMats;
  function ghostModel(type){
    if(type==="blackout"){
      blackoutMats??=blackoutMaterials(u,tex.plain);
      veilFX??=createVeilFX(scene,camera,blackoutMats);
      return makeGhostModel(blackoutMats,type);
    }
    if(type==="doll")materials.doll??=surface(dollAtlas(),0,u);
    if(type==="cursedDoll")materials.cursedDoll??=surface(dollEnamel(),0,u);
    return makeGhostModel(materials,type);
  }
  function partnerGhost(type){
    if(partnerModel?.name===type)return partnerModel;
    if(partnerModel)releaseModel(partnerModel);
    if(type==="blackout")partnerBlackoutMats??=blackoutMaterials(u,tex.plain);
    else if(type==="doll")materials.doll??=surface(dollAtlas(),0,u);
    else if(type==="cursedDoll")materials.cursedDoll??=surface(dollEnamel(),0,u);
    partnerModel=makeGhostModel(type==="blackout"?partnerBlackoutMats:materials,type);
    partnerModel.userData.osmanLiveColor=true;scene.add(partnerModel);return partnerModel;
  }
  let selectedGhost;
  function selectGhost(type="warden") {
    if (selectedGhost?.name === type) return selectedGhost;
    vision.appearance(ghost,null);
    if (selectedGhost) selectedGhost.visible=false;
    if(!variants.has(type)) {
      const obj=ghostModel(type);
      obj.name=type;ghost.add(obj);variants.set(type,obj);
    }
    selectedGhost=variants.get(type);selectedGhost.visible=true;
    delete ghost.userData.mode;
    return selectedGhost;
  }
  const wardGlow = glow(ghost, 0, 1.1, 0, 1.86, 2.78, 0xff9944, 0.72);
  wardGlow.visible = false;
  const partnerWard=glow(scene,0,1.1,0,1.86,2.78,0xff9944,.72),partnerGold=glow(scene,0,1.1,0,1.65,2.65,0xffd35e,.66);
  partnerWard.visible=partnerGold.visible=false;
  const goldGlow=new T.Group();scene.add(goldGlow);goldGlow.visible=false;
  glow(goldGlow,0,1.1,0,1.65,2.65,0xffd35e,.66);
  const goldSparks=Array.from({length:6},(_,i)=>glow(goldGlow,Math.sin(i*1.7)*.48,.38+i*.29,Math.cos(i*1.7)*.48,.23,.23,0xfff2b0,.9));
  const placedCursedDolls=createCursedDollProps(scene,materials,()=>ghostModel("cursedDoll"));
  const forkView=createForkView(camera,materials);
  const friends = colors.map(() => null),magicianModels=new Map();
  const magicianSelfVeil=new T.MeshBasicMaterial({color:0xa2a6ca,transparent:true,opacity:.19,depthWrite:false,depthTest:true});
  // Anonymous, depth-tested shapes for a blind passenger. Do not reveal
  // names/faces through a lift's walls, or any actor in another car.
  const liftEcho=new T.MeshBasicMaterial({color:0xb2cbd2,transparent:true,opacity:.72,depthTest:true,depthWrite:false});
  let mimic=null,underbed=null,underbedHaze=null,may=null,archiveMother=null;
  // Geometry is private to the model; materials are shared across the entire world.
  function releaseModel(obj) {
    if(!obj)return;
    const geometries=new Set();
    obj.traverse(part=>{if(part.geometry)geometries.add(part.geometry);});
    const aidGear=obj.userData.rig?.firstAidGear;
    for(const group of [aidGear?.root,aidGear?.supplies])group?.traverse(part=>{if(part.geometry)geometries.add(part.geometry);});
    for(const geo of geometries)geo.dispose();
    vision.releaseOwnedMaterials(obj);
    for(const mat of obj.userData.ownedMaterials || [])mat.dispose();
    obj.removeFromParent();
  }
  function detailLevel(obj,range) {
    if(!obj.userData.detail) {
      const nodes=[];obj.traverse(node=>{
        if(node.isGroup&&(node.name==="fingers"||node.name==="thumb"||node.name.startsWith("sparks.")))nodes.push(node);
      });obj.userData.detail=nodes;
    }
    const close=range<9;
    for(const node of obj.userData.detail)node.visible=close;
  }
  function friendAt(slot,job) {
    const old=friends[slot];
    if(old?.name===job)return old;
    releaseModel(old);
    const obj=makeHuman(materials,job,colors[slot]);
    bindHeartGlow(obj);
    obj.name=job;obj.userData.osmanLiveColor=true;scene.add(obj);friends[slot]=obj;
    return obj;
  }
  const osmanVisual=createOsmanVisual(scene,materials,releaseModel,colors,u);
  const velcrossVisual=createVelcrossVisual(scene),malphasVisual=createMalphasVisual(scene);
  const minorObstacle=new T.Group();minorObstacle.visible=false;scene.add(minorObstacle);
  const minorSilhouette=new T.Group();minorSilhouette.name="last-observed-silhouette";minorSilhouette.visible=false;scene.add(minorSilhouette);
  const silhouetteMat=new T.MeshBasicMaterial({color:0xf1b16c,transparent:true,opacity:.35,depthTest:false,depthWrite:false});
  const silhouetteParts=[[new T.SphereGeometry(.12,12,8),0,1.65,0],[new T.CapsuleGeometry(.16,.38,5,10),0,1.26,0]];
  for(const side of [-1,1]){silhouetteParts.push([new T.CapsuleGeometry(.055,.40,4,8),side*.23,1.2,0],[new T.CapsuleGeometry(.07,.64,4,8),side*.10,.48,0]);}
  for(const [geo,x,y,z] of silhouetteParts){const mesh=new T.Mesh(geo,silhouetteMat);mesh.position.set(x,y,z);minorSilhouette.add(mesh);}
  const minorObstacleMat=new T.MeshBasicMaterial({color:0xffb743,transparent:true,opacity:.8,depthWrite:false,depthTest:false,side:T.DoubleSide});
  const minorRing=new T.Mesh(new T.RingGeometry(.45,.60,32),minorObstacleMat);minorRing.rotation.x=-Math.PI/2;minorRing.position.y=.025;minorObstacle.add(minorRing);
  const minorDiamond=new T.Mesh(new T.OctahedronGeometry(.16),minorObstacleMat);minorDiamond.position.y=1.5;minorObstacle.add(minorDiamond);
  const memory = [makeMemoryFigure(materials,colors[1],1), makeMemoryFigure(materials,colors[3],3)];
  for(const obj of memory){scene.add(obj);obj.visible=false;}
  const stage = createStage({ scene, build, glow, sign, rig, camera, u, vision, ghost, selectGhost, poseGhost, wardGlow, friends:memory, tex, materials });
  let lastActorFrame,workEyeDrop=0,previousBoom;
  let filming = false;
  const dust = new T.BufferGeometry();
  const xyz = [];
  for (const x of wings) for (let i = 0; i < 440; i++) xyz.push(x + random() * 3.6 - 1.8, random() * 3.3, 4 - random() * 26);
  dust.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xc3eee4,
      map: tex.glow,
      size: 0.013,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    }),
  );
  scene.add(motes);

  let lowQuality = false,qualityRange=28;
  const syncViewport = createViewportSync(canvas, renderer, camera, () => document.hidden,
    () => document.documentElement.classList.contains("turned"));
  function resize(low,quality) {
    qualityRange=({low:19,normal:28,high:39,ultra:53})[quality]??28;
    lowQuality = low;
    return syncViewport(lowQuality);
  }
  function render(time, game, me, view, shot) {
    u.lampRange.value=LIGHT_NORMAL_RANGE;
    if(game&&osmanState(game)&&!game.result)game=stateFor(game,me);
    const bloodGame=game;osmanVisual.hide();velcrossVisual.hide();malphasVisual.hide();minorObstacle.visible=false;minorSilhouette.visible=false;if(!game||game.result||shot)osmanVisual.clear();
    if(dot)dot.style.visibility="";
    traceVisual.hide();shadowVisual.hide();placedCursedDolls.hide();forkView.hide();taskLinkVisual.hide(!game||!!game.result||!!shot);taskLinkDetachArms.hide();obstacleArms.hide();
    // A host may control either hunter; render that hunter as self without
    // ever changing the authoritative primary/partner ordering.
    if(game?.partner?.slot===me&&me!=null)game={...game,ghost:game.partner,partner:game.ghost};
    // Recheck the real element right before each draw. Some WebKit resume
    // paths change its geometry without dispatching a window resize.
    if (!syncViewport(lowQuality)) return false;
    const t = time * 0.001;
    teamHitSilhouettes.observe(bloodGame,t);
    traceVisual.observe(game,t,shot?null:game?.players?.[me]);
    motes.visible=!game?.dorm&&!game?.hospital;
    const dt=lastActorFrame==null ? 1/60 : Math.min(.1,Math.max(0,t-lastActorFrame));
    lastActorFrame=t;
    u.time.value = t;
    const normalHunterView=!!game&&!game.result&&!shot&&game.ghost?.slot===me;
    const far=normalHunterView?hunterRenderFar(game):52;
    if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix();}
    u.hospitalSignal.value.set(0,0,0,0);
    if(game?.hospital)updateHallFlicker(u.hallOutages.value,t,view.reduceHaunt);
    u.storm.value=view.reduceHaunt||game?.dorm?0:weatherAt(t).flash;
    // Fixture faults belong to the building. Hunters and CCTV feeds suppress
    // private haunt effects but still see the same electrical state.
    if(game?.dorm)dormVoltages(game,!!(view.reduceHaunt||shot),u.dormVoltage.value);
    u.shadowPass.value = -1;
    u.cloakShadow.value.set(0,0,0,0);u.cloakShadow2.value.set(0,0,0,0);
    u.playerView.value=0;
    u.menuKey.value.set(0,0,0,0);
    for(const model of magicianModels.values())model.visible=false;
    bloodMarks.hide();ownHeartAura.hide();noviceFields.hide();nameTags.hide();questCompletionMarkers.hide();inactivityClock.hide();hospitalQuestMarkers.hide();romanWallVisual.hide();kairosVisual.hide();ravenVisual.hide();attackGuideVisual.hide();partnerGuide.hide();veilFX?.hide();
    if(partnerModel)partnerModel.visible=false;partnerWard.visible=partnerGold.visible=false;
    if(blackoutMats)blackoutMats.ash.uniforms.ownView.value=0;
    if(hospitalLiftCabins)hospitalLiftCabins.root.visible=false;
    if(hospitalStairs)hospitalStairs.visible=false;
    if(mimic)mimic.visible=false;
    if(underbed)underbed.visible=false;
    if(underbedHaze)underbedHaze.visible=false;
    if(may)may.visible=false;
    if(archiveMother)archiveMother.visible=false;
    mirrorMaterial.uniforms.mirrorPresence.value=0;
    u.hauntDimA.value.set(0,0,0,0);u.hauntDimB.value.set(0,0,0,0);
    if(partnerModel)partnerModel.visible=false;
    if (shot) {
      for(const obj of friends)if(obj)obj.visible=false;
      canvas.classList.remove("blind", "surveillance");
      vision.update(null);
      scene.background.setHex(0x101d1e);
      spirit.visible = false;
      const [x,,z] = shot.lens;
      const self = { floor: shot.floor, x, z };
      showFloor(self,game,t,false,shot);
      if (!game?.dorm&&!game?.hospital&&shot.action === "outside") {
        const lower = floors.get(2);
        lower.level.visible = true;
        lower.props.visible = false;
        for (const part of lower.sections) part.visible = true;
      }
      motes.position.y = (self.floor === 2 ? -RISE : 0) + .11*Math.sin(t*.61);
      goldGlow.visible=false;
      stage.pose(shot,game,view.exposure);
      renderer.render(scene, camera);
      filming = true;
      return true;
    }
    if (filming) {
      stage.reset();
      filming = false;
    }
    // Post-result presentation only. The host has already committed and
    // broadcast victory; no cinematic actor position enters simulation.
    const boardingSlot=game?.hospital?.escapedBy,boardingActor=game?.players?.[boardingSlot];
    const boarding=game?.result==="won"&&game.hospital?.escapedRoute===3&&Number.isFinite(view.hospitalBoarding)?
      hospitalBoardingPose(boardingActor,view.hospitalBoarding):null;
    if(boarding){
      for(const obj of [...friends,...memory])if(obj)obj.visible=false;
      ghost.visible=wardGlow.visible=goldGlow.visible=spirit.visible=false;
      vision.update(null);canvas.classList.remove("blind","surveillance");
      scene.background.setHex(0x182d43);
      const at={floor:ROOF,x:helicopterLanding.x,z:helicopterLanding.z,hospitalBoarding:view.hospitalBoarding};
      showFloor(at,game,t,false,{action:"boarding"});
      u.lamp.value=.55;u.power.value=1;u.restored.value=2;u.exposure.value=(view.exposure||1)*1.20;
      const y=elevation(ROOF),obj=friendAt(Number(boardingSlot),boardingActor.job);
      if(obj){
        firstPersonQuestArms(obj,false);vision.appearance(obj,null);obj.visible=boarding.visible;
        obj.position.set(boarding.x,y+boarding.y,boarding.z);obj.rotation.y=boarding.yaw;
        detailLevel(obj,3);poseHuman(obj,{...visualHuman(boardingActor),questPose:null,moving:boarding.moving,crouch:boarding.crouch,boardingDuck:boarding.duck,boardingSeat:boarding.settled,fear:0},dt,t);
        const lamp=obj.getObjectByName("lamp");if(lamp)lamp.visible=false;
      }
      const craft=hospitalAircraftPose(game.hospital,view.hospitalBoarding);
      // Continuous roof-side camera: follow the real cinematic aircraft
      // as it climbs and flies away; no gameplay position or camera teleport.
      const k=Math.max(0,Math.min(1,(view.hospitalBoarding-.60)/.16)),track=k*k*(3-2*k);
      camera.position.set(helicopterLanding.x+5.15+1.35*track,y+2.1+.6*track,helicopterLanding.z+4.3+1.4*track);
      camera.lookAt((craft?.x??helicopterLanding.x)+.65*(1-track),
        y+1.40+(craft?.y??0),craft?.z??helicopterLanding.z);
      renderer.render(scene,camera);return true;
    }
    const g = game?.ghost;
    const hunting = g?.slot === me;
    if(hunting&&hunterRespawning(g)){
      // No free scouting from an eliminated hunter camera. Keep the
      // normal renderer alive while HUD shows the authoritative countdown.
      ghost.visible=wardGlow.visible=goldGlow.visible=spirit.visible=false;
      for(const obj of friends)if(obj)obj.visible=false;
      renderer.setClearColor(0x080b0d,1);renderer.clear(true,true,true);
      return true;
    }
    const spectating = !!game?.players[me]?.eliminated && !hunting;
    const watched = spectating ? game.players[view.spectateSlot] : null;
    const player = hunting ? g : spectating ? (watched && !watched.eliminated ? watched : null) : me===-1&&view.watchPoint?view.watchPoint:game?.players[me];
    const ride=game?.hospital&&player?.transit;
    if(ride?.kind==="vent"&&!transitScene)transitScene=travelShot(build,sign);
    if(ride?.kind==="vent"){
      vision.update(null);
      u.hospital.value=2;
      u.hospitalLightMap.value=null;
      canvas.classList.remove("blind","surveillance");
      transitScene.pose(camera,player,u);
      // The camera belongs to the main scene, outside this cutaway's graph.
      camera.updateMatrixWorld();
      renderer.render(transitScene.scene,camera);
      return true;
    }
    if(ride){
      canvas.classList.remove("blind","surveillance");
      showFloor(player,game,t,hunting);

      vision.update(null); // A new cabin cannot inherit an old cane/listen overlay.
      u.blind.value=u.ghostSight.value=0;u.exposure.value=view.exposure*1.17;u.lamp.value=.56;
      camera.position.set(player.x,height(player)+1.58,player.z);
      camera.rotation.set(ride.kind==="lift"?(view.pitch??player.pitch??0):(ride.pitch??0),ride.kind==="lift"?(view.yaw??player.yaw):(ride.look??view.yaw),0,"YXZ");
      for(const o of [...friends,ghost,partnerModel,spirit,wardGlow,goldGlow])if(o)o.visible=false;
      if(ride.kind==="lift"){
        const material=player.job==="blind"?liftEcho:hunting?vision.ghostColor:null;
        // World-positioned fellow riders stay synchronized with the shared
        // cabin, not with whichever actor first opened this local view.
        for(const [slot,q] of Object.entries(game.players)){
          if(!q?.job||q.eliminated||q===player||!sameLiftTrip(player,q))continue;
          const obj=friendAt(Number(slot),q.job);
          obj.visible=true;vision.appearance(obj,material);
          obj.position.set(q.x,height(q),q.z);obj.rotation.y=(q.transit.look??q.yaw)+PI;
          const lamp=obj.getObjectByName("lamp");if(lamp)lamp.visible=false;
          firstPersonQuestArms(obj,false);detailLevel(obj,2);poseHuman(obj,visualHuman({...q,motion:0,running:false},0,null),dt,t);
        }
        for(const [i,q] of [g,game.partner].entries()){
          if(!q?.active||q===player||isCloaked(q)||!sameLiftTrip(player,q))continue;
          let obj,model;
          if(!i){obj=ghost;model=selectGhost(q.type);}
          else{
            obj=model=partnerGhost(q.type);
          }
          obj.visible=true;vision.appearance(obj,material);
          obj.position.set(q.x,height(q),q.z);obj.rotation.y=q.yaw;
          detailLevel(model,2);poseGhost(model,{...q,modelYaw:q.yaw,moving:0},dt,t);
        }
      }
      renderer.render(scene,camera);
      return true;
    }
    const blind = !spectating && player?.job === "blind";
    const recording=!spectating&&!hunting&&archiveWatching(player)?archiveFrame(game,player.archiveTime):null;
    if(recording){
      // Hide every live actor, item, label and effect; the recording is
      // recreated from the shared architectural scene with one local actor.
      for(const obj of [...friends,...memory])if(obj)obj.visible=false;
      ghost.visible=wardGlow.visible=goldGlow.visible=spirit.visible=false;
      if(!archiveMother){archiveMother=makeHuman(materials,"medic",undefined,{archiveMother:true});scene.add(archiveMother);}
      const {camera:feed,look,actor}=recording;
      const archived={...game,stage:"search",installed:2,roomDoor:{closed:false},players:{},drops:[]};
      showFloor(feed,archived,t,false,{action:"archive"});
      floors.get(3).props.visible=false;
      vision.update(blind?{...feed,job:"blind"}:null,[],false,game?.hospital,game?.dorm);
      canvas.classList.toggle("blind",blind);canvas.classList.add("surveillance");
      scene.background.setHex(0x101d1e);u.lamp.value=0;u.power.value=1;u.restored.value=2;
      u.storm.value=0;u.exposure.value=view.exposure*1.33;
      camera.position.set(feed.x,feed.y,feed.z);camera.lookAt(look.x,look.y,look.z);
      archiveMother.position.set(actor.x,0,actor.z);archiveMother.rotation.y=actor.yaw+PI;
      archiveMother.getObjectByName("gear").visible=false;archiveMother.getObjectByName("lamp").visible=false;
      poseHuman(archiveMother,actor,player.archivePaused?0:dt,recording.time);
      archiveMother.visible=true;
      motes.position.y=0;
      renderer.render(scene,camera);return true;
    }
    const feed = !spectating && watching(player) && (game.hospital?hospitalFeedsFor(game.hospital):game.dorm?dormFeedsFor(game.dorm):feeds)[player.camera];
    // Reuse one renderer. The active lens sees the actual scene and actors,
    // while the simulation leaves the observer standing at the terminal.
    const self = feed ? (blind ? { ...feed, job: "blind", camera: player.camera } : feed) : player;
    osmanVisual.update(game,self,t,dt);
    canvas.classList.toggle("surveillance", !!feed);
    canvas.classList.toggle("blind", blind);
    if(spectating&&!self){
      // A guest may receive an elimination just before the reliable result.
      // Never reveal the menu scene or a free camera during that gap.
      renderer.setClearColor(0x080b0d,1);renderer.clear(true,true,true);
      return true;
    }
    const localDim=!hunting&&!spectating&&!feed&&!view.suppressHaunt&&!view.reduceHaunt&&self?.job?crossingVisible(game,me):null;
    if(localDim){
      [u.hauntDimA,u.hauntDimB].forEach((uniform,i)=>{
        const lamp=localDim.lamps[i];uniform.value.set(lamp.x,localDim.z,lamp.dim,Number(localDim.floor===2));
      });
    }
    const traceAim=!!(view.traceAim&&hunting&&!spectating&&!feed);
    const freeOrbit=!traceAim&&!spectating&&!feed&&view.perspective===FREE_ORBIT;
    const aim=(view.perspective===3||freeOrbit)&&!view.explicitAim&&!traceAim?controlAim(view,self):{yaw:view.yaw,pitch:view.pitch};
    showFloor(self,game,t,hunting,null,!feed&&!spectating?{...self,...aim}:null,localDim,!!(view.reduceHaunt||view.suppressHaunt||feed||spectating));
    if(!hunting&&!spectating&&!feed)hospitalQuestMarkers.update(game,self,t,view.questMarkerTask);
    romanWallVisual.update(game,self,view.romanPreview,!hunting&&!feed&&!spectating&&self?.job==="roman",dt);
    const timeView=kairosVisual.update(game,self,t,{enabled:!feed&&!spectating});ravenVisual.update(game,self,!feed&&!spectating);
    const speaking=!feed&&!spectating&&!self?.hidden?new Map((view.speakers||[]).map(s=>[s.slot,s])):new Map();
    const echoes=blind&&!feed?speechEchoes(game,player,view.speakers):[];
    const echoSlots=new Set(echoes.map(s=>s.slot));
    const shelter=self?.hospitalHide&&!feed&&!spectating?hospitalHideVisual(self.hospitalHide):null;
    // Keep the last shoulder view only while the player is on a free
    // approach. Blend into the low shelter lens before it enters the prop.
    const shelterBoom=shelter&&view.perspective===3&&shelter.phase!=="hidden"?
      thirdPersonCamera(game,{...self,hidden:0,crouch:shelter.bend>.35},shelter.yaw+PI,0):null;
    // Retract immediately for solid walls, ease back out after a doorway.
    // Limit only the swept length, never interpolate a camera through walls.
    const continuous=game?.dorm&&self&&previousBoom&&previousBoom.mode===view.perspective&&
      previousBoom.me===me&&t>previousBoom.t&&t-previousBoom.t<.25&&
      Math.hypot(self.x-previousBoom.x,self.z-previousBoom.z)<1.5;
    const limit=continuous?previousBoom.length+dt*6:Infinity;
    const shoulder=freeOrbit?freeOrbitCamera:view.explicitAim?thirdPersonCamera:independentThirdPersonCamera;
    const lens3=self&&!traceAim&&!spectating&&!feed&&!self.hidden&&!self.downed&&!shelter&&(view.perspective===3||freeOrbit)
      ?shoulder(game,self,view.yaw,view.pitch,limit):null;
    previousBoom=lens3?.extension!=null?{me,t,x:self.x,z:self.z,mode:view.perspective,length:lens3.extension}:null;
    const third=!!lens3?.third;let shoulderAimVisible=true;
    const origin=hunting?cameraOrigin(lens3,self):null;
    if(third){
      u.playerView.value=1;
      u.playerEye.value.set(lens3.eye.x,lens3.eye.y,lens3.eye.z);
      u.playerLook.value.set(lens3.direction.x,lens3.direction.y,lens3.direction.z);
    }
    vision.update(spectating ? null : self,echoes,third,game?.hospital,game?.dorm);
    scene.background.setHex(game?.hospital&&self?.floor===ROOF?0x182d43:0x101d1e);
    u.exposure.value = view.exposure * (feed ? 1.65 : 1) * (!feed&&!spectating?minorExposure(self):1);
    u.lamp.value = self && !feed && !self.hidden && !hunting && (spectating?self.light:view.light) && canIlluminate(self) ? (spectating?.64:1)*(usableLight(self)?1:.55) : 0;
    if(u.lamp.value>0)u.lampRange.value=lightRange(self);
    u.power.value = self ? 1 : 1.4;
    u.restored.value = powerLevel(game);
    const mask=game?.roomLights||0;u.roomMask.value.set(mask&4095,(mask>>>12)&4095);
    const since = (time - view.effect?.at) / 1000;
    if (game && since >= 0 && since < 2.1) {
      const strength = Math.sin(PI * since / 2.1);
      u.shadowPass.value = since / 2.1;
      u.exposure.value *= 1 + (view.reduceHaunt?0:strength) * (view.effect.power ? .35 : -.21);
      rig.paper.position.y = 2 + (view.effect.fax ? .18 * strength : 0);
    } else rig.paper.position.y = 2;
    if (feed) {
      camera.position.set(feed.x, height(feed) + feed.y, feed.z);
      camera.rotation.set(feed.pitch, feed.yaw, 0, "YXZ");
    } else if (spectating) {
      const lens=orbitCamera(game,self,view.yaw,view.pitch,view.spectateZoom);
      camera.position.set(lens.position.x,lens.position.y,lens.position.z);
      if(lens.distance>.025)camera.lookAt(lens.aim.x,lens.aim.y,lens.aim.z);
      else camera.rotation.set(0,view.yaw,0,"YXZ");
    } else if (third) {
      camera.position.set(lens3.position.x,lens3.position.y,lens3.position.z);
      camera.lookAt(lens3.framing.x,lens3.framing.y,lens3.framing.z);
      camera.updateMatrixWorld();
      aimScreen.set(lens3.aim.x,lens3.aim.y,lens3.aim.z).project(camera);
      if(dot&&!freeOrbit){
        const inFrame=aimScreen.z>=-1&&aimScreen.z<=1&&Math.abs(aimScreen.x)<=1&&Math.abs(aimScreen.y)<=1;
        shoulderAimVisible=inFrame;
        if(inFrame){dot.style.left=(50+50*aimScreen.x).toFixed(2)+"%";dot.style.top=(50-50*aimScreen.y).toFixed(2)+"%";aimWasOffset=true;}
      }
    } else if(shelter) {
      const y=height(self)+shelter.eye;
      camera.position.set(shelter.x,y,shelter.z);
      camera.rotation.set(0,shelter.yaw,0,"YXZ");
      // Shoulder lens is collision-tested at the real approach; never use
      // a third-person boom inside furniture. Blend only while on the aisle.
      const blend=shelterBoom?.third?Math.max(0,1-shelter.slide*5):0;
      if(blend>.001){
        const q=new T.Quaternion().setFromEuler(new T.Euler(0,shelter.yaw+PI,0,"YXZ"));
        camera.position.lerp(new T.Vector3(shelterBoom.position.x,shelterBoom.position.y,shelterBoom.position.z),blend);
        camera.quaternion.slerp(q,blend);
      }
    } else if (self) {
      const inspect=game?.hospital&&hunting?hospitalInspect(self.wardrobeSearch):0;
      const work=!hunting&&!spectating&&!feed?sampleQuestMotion(questPresentation(game,self)):null;
      const support=!hunting&&!spectating&&!feed&&rescuePair(game.players,me);
      const targetDrop=support&&!support.patient?(self.crouch?.08:.5)*(1-T.MathUtils.smoothstep(support.progress,.55,.95)):self.firstAidPose?(self.crouch?.08:.52):work?work.amount*(.055+work.crouch+work.bend*.26):0;
      workEyeDrop+=(targetDrop-workEyeDrop)*(1-Math.exp(-dt*14));
      // Briefly follow the hands in first person. This never writes to
      // control aim, and reduced motion keeps its original horizon.
      const follow=view.reduceHaunt||view.suppressHaunt?0:
        self.vault?vaultArc(self):self.breakWall?(breakBeat(self)?.weight||0):0;
      camera.position.set(self.x, height(self) + vaultLift(self) -.19*follow + (self.hidden>=1000?.23:self.downed?.75:self.crouch&&!self.type?1.13:1.57)-.48*inspect-workEyeDrop, self.z);
      camera.rotation.set(aim.pitch-.25*inspect-.23*follow*T.MathUtils.smoothstep(aim.pitch,-.93,-.23), aim.yaw, 0, "YXZ");
    } else {
      workEyeDrop=0;camera.position.set(0.16, g ? 1.27 : titlePortrait.cameraY, 1.09);
      // Keep the floor mark fixed and allow headroom for taller hunters.
      u.menuKey.value.set(.93,2.05,-.22,.92);
      camera.rotation.set(
        -0.012,
        titleCameraYaw(camera.aspect),
        0,
        "YXZ",
      );
    }
    if((!third||freeOrbit)&&aimWasOffset&&dot){dot.style.left="";dot.style.top="";aimWasOffset=false;}
    if(dot)dot.style.visibility=third&&(freeOrbit||!shoulderAimVisible)?"hidden":"";
    traceVisual.update(game,self,view,camera,!feed&&!spectating&&!self?.hidden,t);
    if(normalHunterView&&!feed&&!spectating)shadowVisual.update(game,g,view,me);
    if(!feed&&!spectating){
      velcrossVisual.update(game,self,aim,t);malphasVisual.update(game,self,aim,t);
      const tactics=hunterMinorView(game,self),cue=tactics?.escape,silhouette=tactics?.silhouette;
      if(silhouette&&silhouette.floor===self?.floor){minorSilhouette.visible=true;minorSilhouette.position.set(silhouette.x,height({...self,...silhouette}),silhouette.z);minorSilhouette.rotation.y=silhouette.yaw+Math.PI;silhouetteMat.opacity=.37*Math.min(1,silhouette.remaining/.6);}
      if(cue&&cue.floor===self?.floor){minorObstacle.visible=true;minorObstacle.position.set(cue.x,height({...self,...cue}),cue.z);minorDiamond.rotation.y=t*2;minorObstacleMat.opacity=.65+.25*Math.sin(t*8);}
    }
    const threat = spectating||self?.hospitalHide ? 0 : closetThreat(self);
    spirit.visible = threat > 0;
    if (spirit.visible) {
      const approach = 1 - (1 - threat) ** 2;
      spirit.position.set((1 - approach) * 0.53, -0.055 + Math.sin(t * 2) * 0.009, -0.67 + 0.31 * approach);
      spirit.rotation.set(-0.14, -0.33 * (1 - approach), 0.26 * Math.sin(t * 1.5));
    }
    if(game&&self&&!game.result)placedCursedDolls.update(cursedDollsFor(bloodGame,self),self);
    const model = selectGhost(g?.type || titleGhost);
    // This is purely a local render setting. Never reduce smoke for another
    // observer, nor carry the owner opacity into a menu or lobby portrait.
    if(blackoutMats)blackoutMats.ash.uniforms.ownView.value=Number(!!(g?.type==="blackout"&&hunting&&self&&!spectating&&!feed));
    let masked=false;
    if(spectating){
      ghost.visible=!!g?.active&&!isCloaked(g)&&(!g.delay||g.rescueRecovery)&&actorLayer(game,self,g);
      vision.appearance(ghost,null);
    }else masked=g && self && vision.actor(ghost, game, self, g, true,echoSlots.has(g.slot));
    if(third&&hunting&&!hunterRespawning(g)){ghost.visible=true;vision.appearance(ghost,vision.ghostColor);masked=false;}
    const falling=h=>(h?.type==="shadow"||h?.type==="cursedDoll")&&hunterRespawning(h)&&h.respawnRemaining>9.2;
    const fallingVisible=h=>falling(h)&&self&&together(self,h)&&sight(self,h,game);
    if(fallingVisible(g)&&!hunting){ghost.visible=true;vision.appearance(ghost,null);}
    if(g?.practiceAbsent||hunterRespawning(g)&&!fallingVisible(g))ghost.visible=false;
    if (!g) {
      ghost.visible = true;
      vision.appearance(ghost, null);
    }
    ghost.position.set(g?.x ?? titlePortrait.x, g ? height(g)+vaultLift(g) : 0, g?.z ?? titlePortrait.z);
    ghost.rotation.set(0,obstacleYaw(g,third&&hunting&&!g?.osmanPhoto?aim.yaw+PI:(g?.yaw ?? titlePortrait.yaw)),0);
    veilFX?.update(game,spectating||feed?null:self,model,ghost.visible,hunting,third,dt,view.reduceHaunt);
    const shadows=game&&self&&!hunting&&!spectating&&!feed?cloakShadowHints(game,self):[];
    // Preserve the faint 18% floor contact shadow for each cloaked hunter.
    for(const [index,shadowAt] of shadows.entries()){
      const fade=T.MathUtils.smoothstep(distance(self,shadowAt),2.8,CLOAK_SHADOW_RANGE);
      (index?u.cloakShadow2:u.cloakShadow).value.set(shadowAt.x,shadowAt.z,height(shadowAt),.18*(1-fade));
    }
    const shortDoll=model.name==="cursedDoll",dollGlowScale=shortDoll?.55:1;
    wardGlow.position.y=1.1*dollGlowScale;wardGlow.scale.set(1.86*dollGlowScale,2.78*dollGlowScale,1);
    const goldAt=g&&self&&(isCloaked(g)&&!hunting?goldenHint(game,self):goldProtected(g)&&(ghost.visible||hunting&&third)&&!masked?g:null);
    goldGlow.visible=!!goldAt;
    if(goldAt){goldGlow.position.set(goldAt.x,height(goldAt),goldAt.z);goldGlow.scale.setScalar(dollGlowScale);
      for(const [i,spark] of goldSparks.entries())spark.material.opacity=.48+.42*(.5+.5*Math.sin(t*3+i*1.7));
    }
    wardGlow.visible = !hunterRespawning(g)&&!!g?.stun && !masked && !isCloaked(g);
    const ownDetach=!!(hunting&&!third&&!spectating&&!feed&&g?.taskLinkDetach&&!g?.stun&&!g?.frozen&&!game.result&&!g.transit&&!hunterRespawning(g));
    const ownObstacle=!!(normalHunterView&&!third&&!spectating&&!feed&&!game.result&&g.active&&
      !hunterRespawning(g)&&!g.stun&&!g.frozen&&(g.vault||g.breakWall||g.type==="malphas"&&(g.malphasCharge||g.attack?.charged&&g.attack.phase==="strike")));
    const ownFork=shortDoll&&!ownDetach&&!ownObstacle&&hunting&&!third&&!spectating&&!feed&&g?.active&&!hunterRespawning(g)&&!game.result&&!g.transit;
    if(ghost.visible||ownFork||ownDetach||ownObstacle) {
      detailLevel(model,self&&g?actorDistance(game,self,g):0);
      // Head tracks the actual visible victim, without changing AI or aim.
      const victim=g?.victim!=null ? game.players[g.victim] : null;
      const offset=victim && !victim.hidden && sight(g,victim,game) ?
        Math.atan2(victim.x-g.x,victim.z-g.z)-(g.yaw||0) : !g ? titlePortrait.lookYaw : 0;
      poseGhost(model,{...(ghost.visible&&!masked&&!hunting&&!spectating&&!feed?view.malphasModelPose?.(0,g)||g:g),hopeEyesVisible:!!g&&ghost.visible&&!masked&&!hunterRespawning(g)&&!isCloaked(g),portrait:!g,modelYaw:ghost.rotation.y,moving:g?.motion||0,lookYaw:Math.atan2(Math.sin(offset),Math.cos(offset)),lookPitch:g?(g.pitch??.37):titlePortrait.lookPitch},dt,t);
      if(ownObstacle)obstacleArms.show(model.userData.rig);
      if(ownFork)forkView.show(model.userData.rig);
      if(ownDetach)taskLinkDetachArms.show(model.userData.rig);
      if(g&&self&&!hunting&&speaking.has(g.slot)&&(echoSlots.has(g.slot)||sight(self,g,game)))
        nameTags.showVoice(g.slot,g,ghost,echoSlots.has(g.slot));
    }
    traceVisual.body(0,g,ghost,hunting,t);
    const partner=game?.partner;
    if(partner&&self&&(partner.active||fallingVisible(partner))&&!partner.transit&&(!hunterRespawning(partner)||fallingVisible(partner))&&!partner.obscured&&!isCloaked(partner)&&
      Number.isFinite(partner.x)&&Number.isFinite(partner.z)&&actorLayer(game,self,partner)){
      const other=partnerGhost(partner.type);
      let hopeMasked=false;
      if(hunting){other.visible=(!partner.delay||!!partner.rescueRecovery)&&(third?hunterRenderable:hunterVisible)(self,partner,game);vision.appearance(other,other.visible?vision.ghostColor:null);}
      else if(spectating){other.visible=!partner.delay||!!partner.rescueRecovery;vision.appearance(other,null);}
      else {
        const outline=vision.actor(other,game,self,partner,true,echoSlots.has(partner.slot));hopeMasked=outline;
      }
      if(fallingVisible(partner)){other.visible=true;vision.appearance(other,null);}
      if(other.visible){
        other.position.set(partner.x,height(partner)+vaultLift(partner),partner.z);other.rotation.set(0,obstacleYaw(partner,partner.yaw),0);
        detailLevel(other,actorDistance(game,self,partner));
        poseGhost(other,{...(!hopeMasked&&!hunting&&!spectating&&!feed?view.malphasModelPose?.(1,partner)||partner:partner),hopeEyesVisible:!hopeMasked&&!hunterRespawning(partner),modelYaw:other.rotation.y,moving:partner.motion,lookPitch:partner.pitch},dt,t);
        traceVisual.body(1,partner,other,false,t);
        const partnerScale=partner.type==="cursedDoll"?.55:1;
        partnerWard.visible=!!partner.stun;partnerWard.position.set(partner.x,height(partner)+1.1*partnerScale,partner.z);partnerWard.scale.set(1.86*partnerScale,2.78*partnerScale,1);
        partnerGold.visible=goldProtected(partner);partnerGold.position.set(partner.x,height(partner)+1.1*partnerScale,partner.z);partnerGold.scale.set(1.65*partnerScale,2.65*partnerScale,1);
        if(partner.slot!=null&&speaking.has(partner.slot)&&(echoSlots.has(partner.slot)||sight(self,partner,game)))nameTags.showVoice(partner.slot,partner,other,echoSlots.has(partner.slot));
      }
    }
    if(game&&self&&!feed&&!spectating){
      attackGuideVisual.update(game,self,hunting,aim.yaw+PI);
      if(partner&&!hunting)partnerGuide.update({...game,ghost:partner},self,false,aim.yaw+PI);
    }
    if(hunting&&g?.perk==="listen"&&g.listenTime>0&&!spectating&&!feed){
      for(const [index,mark] of (g.listenMarks||[]).entries())if(mark.floor===self.floor)nameTags.showListenMark(index,mark);
    }
    const assisting=!hunting&&!spectating&&!feed&&self?rescueAction(game,self):null;
    for (let i=0;i<friends.length;i++) {
      const real=game?.players[i],p=hunting&&real?magicianSeenBody(game,i,real,self,origin):real;
      if (!p?.job || !self || p.eliminated) {if(friends[i]){friends[i].visible=false;updateHeartGlow(friends[i],null,dt,false);}continue;}
      const obj=friendAt(i,p.job);
      let shadow=false;
      if(spectating){
        // No x-ray cane/guard effects in spectator mode, even when the
        // watched player uses them. All models use ordinary depth testing.
        obj.visible=!p.hidden&&actorLayer(game,self,p);
        vision.appearance(obj,null);
      }else shadow=vision.actor(obj,game,self,p,false,echoSlots.has(i));
      const ownThird=(third||shelterBoom?.third&&shelter.slide<.16)&&!hunting&&i===me;
      const work=questPresentation(game,p);
      const ownTherapy=p.job==="psychologist"&&p.power>0&&!p.downed&&!p.hidden&&!p.hospitalHide;
      const ownLinkPose=(p.job==="engineer"&&p.animation?.kind==="taskLink"||p.taskLinkShock>0)&&!p.downed&&!p.hidden&&!p.hospitalHide;
      const ownWatch=p.job==="kairos"&&watchAction(p.animation?.kind)&&!p.downed&&!p.vault&&!p.hospitalHide;
      const support=rescuePair(game.players,i);
      const ownWork=(!!support||!!p.vault||!!work||ownTherapy||!!p.firstAidPose||ownLinkPose||ownWatch)&&!third&&!hunting&&!spectating&&!feed&&i===me&&!self.hidden&&!self.transit;
      if(ownThird||ownWork){obj.visible=true;vision.appearance(obj,ownThird&&magicianInvisible(p)?magicianSelfVeil:null);shadow=false;}
      // Restore body meshes before a camera change, cancellation or a
      // different role. The first-person camera still uses normal depth.
      firstPersonQuestArms(obj,ownWork);
      updateHeartGlow(obj,p,dt,obj.visible&&(!shadow||hunting)&&!blind&&!feed&&!p.hidden&&(ownThird||sight(self,p,game)),ownThird?view.heartbeatPresentation:null);
      // A first-person player disappears from this loop on cancellation.
      // Clear the last pose now so switching camera later cannot replay it.
      if(!obj.visible&&!p.firstAidPose&&(obj.userData.rig.motion.treatment||obj.userData.rig.motion.assist))poseHuman(obj,visualHuman(p,0,work),0,t);
      if (obj.visible) {
        const shelterPose=hospitalHideVisual(p.hospitalHide);
        obj.position.set(shelterPose?.x??p.x, height(p)+vaultLift(p), shelterPose?.z??p.z);
        const aid=p.firstAidPose,peer=aid&&aid.role!=="self"?game.players[aid.role==="patient"?aid.medic:aid.target]:null;
        const pair=treatmentPair(p,peer);
        const facing=work?.yaw??support?.yaw??pair?.yaw??((shelterPose?.yaw??(ownThird&&!p.vault?aim.yaw:p.yaw)) + PI);
        if((support||obj.userData.rig.motion.assist||pair||obj.userData.rig.motion.treatment)&&!work&&!shelterPose&&dt){
          const turn=facing-obj.rotation.y;
          obj.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*16));
        }else obj.rotation.y=facing;
        const lamp=obj.getObjectByName("lamp");if(lamp)lamp.visible=!ownWork&&(ownThird?view.light:p.light)&&canIlluminate(p)&&!shadow;
        const fear=g?.active&&!g.delay&&sight(p,g,game)?Math.max(0,1-distance(p,g)/6):0;
        detailLevel(obj,actorDistance(game,self,p));
        // Reuse the viewer's filtered clock data. A distant or hidden
        // anchor must never require sending its position to animate a coat.
        const kairosRemaining=p.job==="kairos"?(i===me?timeView?.own:timeView?.markers?.find(a=>a.id===String(i)))?.remaining:0;
        poseHuman(obj,{kairosRemaining,...visualHuman(ownThird&&!p.vault?{...p,...aim}:p,fear,work),aidDistance:pair?.distance,
          rescuePair:support,rescuing:false,aidHeight:pair?height(peer)-height(p):0,questPropsVisible:!shadow||hunting},dt,t);
        if(ownThird&&!spectating&&!feed&&!game.result&&!p.hidden){
          const cameraAt={...p,x:camera.position.x,z:camera.position.z};
          ownHeartAura.update(obj,p,sight(cameraAt,p,game),view.heartbeatPresentation);
        }
        const voice=speaking.has(i)&&i!==me;
        const named=!hunting&&!blind&&assisting?.slot!==String(i)&&nameTags.show(game,spectating?view.spectateSlot:me,i,obj,!!feed,voice);
        if(voice&&!named&&(echoSlots.has(i)||sight(self,p,game)))nameTags.showVoice(i,p,obj,echoSlots.has(i));
      }
    }
    // Survivors retain their teammate's real body and can also see a
    // friendly duplicate. The hunter already uses the one apparent body
    // in the regular friend loop; neither side gains another player slot.
    if(game&&self&&!hunting&&!feed&&!spectating)for(const d of magicianTeamDecoys(game,self)){
      let obj=magicianModels.get(d.owner);
      if(!obj){obj=makeHuman(materials,"magician",colors[d.owner]);obj.userData.osmanLiveColor=true;scene.add(obj);magicianModels.set(d.owner,obj);}
      obj.position.set(d.x,height(d),d.z);obj.rotation.set(0,d.yaw+PI,0);
      vision.actor(obj,game,self,d,false,false);
      const lamp=obj.getObjectByName("lamp");if(lamp)lamp.visible=false;
      if(obj.visible){detailLevel(obj,actorDistance(game,self,d));poseHuman(obj,visualHuman(d),dt,t);}
    }
    // One local ephemeral actor; never add it to game.players, CCTV,
    // nameplates, collision, targeting or the spectator camera.
    const illusion=!hunting&&!spectating&&!feed&&!view.suppressHaunt&&!view.reduceHaunt&&self?.job&&mimicVisible(game,me);
    if(illusion){
      const {event,at}=illusion,key=event.job+":"+event.colorSlot;
      if(!mimic||mimic.userData.mimicKey!==key){
        releaseModel(mimic);mimic=makeHuman(materials,event.job,colors[event.colorSlot]??colors[1]);
        mimic.userData.mimicKey=key;scene.add(mimic);
      }
      mimic.position.set(at.x,height(at),at.z);mimic.rotation.set(0,at.yaw+PI,0);
      vision.actor(mimic,{ghost:g,players:{}},self,at,false);
      const lamp=mimic.getObjectByName("lamp");if(lamp)lamp.visible=false;
      if(mimic.visible){detailLevel(mimic,distance(self,at));poseHuman(mimic,visualHuman(at),dt,t);}
    }
    const bed=!hunting&&!spectating&&!feed&&!view.suppressHaunt&&!view.reduceHaunt&&self?.job&&underbedVisible(game,me);
    if(bed){
      const {at}=bed;
      if(blind){
        if(!underbedHaze){
          underbedHaze=new T.Sprite(new T.SpriteMaterial({map:tex.glow,color:0x989b99,transparent:true,opacity:.34,depthTest:true,depthWrite:false}));
          underbedHaze.scale.set(.27,.67,1);scene.add(underbedHaze);
        }
        underbedHaze.position.set(at.x,at.y+.43,at.z);
        underbedHaze.visible=at.reach>.18;
      }else{
        if(!underbed){underbed=makeUnderbedHand(build);scene.add(underbed);}
        poseUnderbedHand(underbed,at);underbed.visible=true;
      }
    }
    const memoryChild=!hunting&&!spectating&&!feed&&!view.suppressHaunt&&!view.reduceHaunt&&self?.job&&mayVisible(game,me);
    if(memoryChild){
      const {at}=memoryChild,y=height(at);
      if(!may){may=makeMay(build);scene.add(may);}
      poseMay(may,at,y);
      // An apparition is not a real actor. Even during cane echo, use
      // ordinary nearby anonymous blind perception only, with child-sized haze.
      vision.actor(may,{players:{},ghost:g},self,at,false);

    }
    const glass=!hunting&&!spectating&&!feed&&!blind&&!view.suppressHaunt&&!view.reduceHaunt&&self?.job&&mirrorVisible(game,me);
    if(glass)mirrorMaterial.uniforms.mirrorPresence.value=glass.presence;
    bloodMarks.update(bloodGame,self,!blind&&!feed&&!spectating);
    noviceFields.update(game,self,t,!blind);
    // Never hand the raw host link graph to a ghost/spectator renderer.
    // bloodGame retains the true primary/partner ownership map.
    const linkAllowed=!!game&&!!self&&!feed&&!spectating&&!self.hidden&&!game.result;
    if(linkAllowed)taskLinkVisual.update(game,self,camera,taskLinkView(bloodGame,me,{presentationOnly:true}),
      {time:t,hunter:hunting,allowed:true,range:blind?5.5:hunting?HUNTER_VISUAL_RANGE:camera.far});
    else taskLinkVisual.hide(true);
    motes.position.y = (self?.floor === 2 ? -RISE : 0) + 0.11 * Math.sin(t * 0.61);
    if(hunting&&!spectating)questCompletionMarkers.update(bloodGame,self,camera);else questCompletionMarkers.hide();
    inactivityClock.update(bloodGame,self,t,hunting&&!feed,camera);
    if (blind || hunting) {
      // Sprites use a built-in material and do not inherit the fog shader.
      // Respect the current viewer radius for ordinary halos.
      const sprites = [];
      const point = new T.Vector3();
      scene.traverseVisible((obj) => {
        if (obj.isSprite && !(blind&&obj.userData.voiceCue) && obj.getWorldPosition(point).distanceTo(third?u.playerEye.value:camera.position) > (blind?5.5:HUNTER_VISUAL_RANGE)) {
          sprites.push(obj);
          obj.visible = false;
        }
      });
      osmanVisual.render(renderer,camera,game?.osman);
      for (const obj of sprites) obj.visible = true;
    } else osmanVisual.render(renderer,camera,game?.osman);
    if(game&&!game.result&&!shot&&!spectating&&!feed&&(hunting?game.partner:player?.job))
      teamHitSilhouettes.render(teamHitRevealFor(bloodGame,me),game,camera,dt,t);
    return true;
  }

  // Use actual job/type portraits, not a generic old mesh per slot.
  // Each temporary model is disposed after the one-time photograph.
  function lobbyPortraits(only=null) {
    if (portraits&&!only) return portraits;
    const lens = new T.PerspectiveCamera(42, 4 / 5, 0.045, 52);
    renderer.setSize(320, 400, false);
    renderer.setPixelRatio(1);
    romanWallVisual.hide();kairosVisual.hide();ravenVisual.hide();velcrossVisual.hide();malphasVisual.hide();minorObstacle.visible=false;minorSilhouette.visible=false;hospitalQuestMarkers.hide();inactivityClock.hide();placedCursedDolls.hide();forkView.hide();taskLinkVisual.hide(true);taskLinkDetachArms.hide();obstacleArms.hide();bloodMarks.hide();ownHeartAura.hide();noviceFields.hide();ghost.visible=false;veilFX?.hide();
    if(blackoutMats)blackoutMats.ash.uniforms.ownView.value=0;
    if(mimic)mimic.visible=false;
    if(underbed)underbed.visible=false;
    if(underbedHaze)underbedHaze.visible=false;
    if(may)may.visible=false;
    if(archiveMother)archiveMother.visible=false;
    mirrorMaterial.uniforms.mirrorPresence.value=0;
    u.hauntDimA.value.set(0,0,0,0);u.hauntDimB.value.set(0,0,0,0);
    nameTags.hide();
    for (const obj of [...friends,...memory,...magicianModels.values()]) if(obj)obj.visible=false;
    if(partnerModel)partnerModel.visible=false;partnerWard.visible=partnerGold.visible=false;
    showFloor(null,null,0,false);
    vision.update(null);
    u.playerView.value=0;
    u.menuKey.value.set(0,0,0,0);
    const take=(type,human)=>{
      const obj=human?makeHuman(materials,type):ghostModel(type);
      scene.add(obj);
      const center=human ? .96 : type==="cursedDoll"?.61:1.15;
      const z=human ? .35 : type==="cursedDoll"?-.82:.80;
      lens.position.set(0,center,z);
      lens.lookAt(0,center,-2.55);
      obj.position.set(0,0,-2.55);
      obj.rotation.y=type==="osman"?.52:type==="malphas"?-.31:type==="velcross"?-.31:type==="kairos"?-.27:.15;
      // A portrait is a single frame. Settle the pose before taking it.
      if(human)poseHuman(obj,{moving:0,light:true,photoAiming:type==="journalist",
        kairosPortrait:type==="kairos",therapy:type==="psychologist",action:type==="novice"?"skill":type==="engineer"?"taskLink":"",actionProgress:.5},0,.1);
      else if(type==="osman")poseGhost(obj,{active:true,type,lookYaw:-.32,lookPitch:.24},0,.1);
      else poseGhost(obj,{active:true,moving:0,type},1,.1);
      u.lamp.value=.85;u.exposure.value=1.3;
      renderer.render(scene,lens);
      const url=canvas.toDataURL("image/webp",.9);
      releaseModel(obj);
      return url;
    };
    const result = {
      humans:Object.fromEntries(Object.keys(jobs).filter(k=>!only||k===only).map(k=>[k,take(k,true)])),
      ghosts:Object.fromEntries(Object.keys(ghosts).filter(k=>!only||k===only).map(k=>[k,take(k,false)])),
    };
    if(!only)portraits=result;
    render(performance.now(), null, 0, { exposure: 1.05 });
    return result;
  }
  // Only the opt-in V2 QA overlay calls these. Count every renderer pass
  // in that frame; restore the default auto-reset for ordinary rendering.
  function profileStart(){renderer.info.autoReset=false;renderer.info.reset();}
  function profileEnd(){
    const {render:r,memory:m}=renderer.info;
    const stats={calls:r.calls,triangles:r.triangles,geometries:m.geometries,textures:m.textures,
      programs:renderer.info.programs?.length??null,width:canvas.width,height:canvas.height};
    renderer.info.autoReset=true;
    return stats;
  }
  return { resize, render, lobbyPortraits, profileStart, profileEnd };
}

// A cracked, elongated porcelain mask with black sockets and hooked fingers.
// This is a local encounter and has no position in the hallway simulation.
function makeClosetSpirit(mats) {
  const group = new T.Group();
  const { ball, wire, finish } = builder(group, mats);
  ball(0, 0.014, -0.042, 0.147, 0.203, 0.117, "plain", 0x120d0e);
  ball(0, 0.012, 0.001, 0.115, 0.163, 0.097, "porcelain", 0xe3dcc9);
  ball(0, -0.069, 0.011, 0.083, 0.119, 0.073, "porcelain", 0xc2b29a);
  ball(0, -0.09, 0.078, 0.038, 0.065, 0.02, "plain", 0x1c0708);
  ball(0, -0.009, 0.096, 0.013, 0.029, 0.012, "porcelain", 0x998477);
  for (const s of sides) {
    ball(0.048 * s, 0.042, 0.088, 0.038, 0.029, 0.016, "plain", 0x0c080a, 0, s * 0.21);
    ball(0.044 * s, 0.039, 0.104, 0.005, 0.006, 0.003, "neon", 0xffd499);
    for (let i = 0; i < 4; i++) {
      const x = s * (0.03 + 0.009 * i);
      wire([[x, 0.03, 0.097], [x, 0.001, 0.095], [x * 1.24, -0.027 - i * 0.007, 0.082]], 0.0024, 0x280b08);
      const dx = s * (0.16 + i * 0.024);
      wire([[dx, -0.26, 0], [dx * 1.08, -0.08, 0.018], [dx * 0.87, 0.014 - i * 0.012, 0.045],
        [dx * 0.78, -0.009 - i * 0.012, 0.083]], 0.01, 0xa6a184);
    }
    for (let i = 0; i < 15; i++) {
      const x = s * (0.088 + random() * 0.062);
      wire([[s * 0.01, 0.194, -0.021], [x * 0.83, 0.133, 0.073], [x, 0.025, 0.081],
        [x * 0.87, -0.25 - random() * 0.2, 0.044]], 0.005, 0x161113);
    }
  }
  wire([[0.02, 0.147, 0.059], [-0.004, 0.119, 0.078], [0.019, 0.094, 0.087],
    [-0.022, 0.065, 0.096], [-0.014, 0.046, 0.098]], 0.002, 0x221211);
  finish();
  return group;
}

function makeMemoryFigure(mats, color, slot) {
  const group = new T.Group();
  const { ball, box, finish } = builder(group, mats);
  // The work lights, masks and packs come off for the memory at the exit.
  const gear = new T.Group();
  group.add(gear);
  gear.name = "gear";
  const equipment = builder(gear, mats);
  const skin = [0xbd815c, 0xdba37b, 0xb37050, 0xd9976a, 0xca916f][slot];
  const hair = [0x231b17, 0x201b20, 0x40271f, 0x181915, 0x352528][slot];
  const strap = 0x242831;
  for (const s of sides) {
    box(s * 0.115, 0.43, 0, 0.171, 0.82, 0.2, "plain", 0x393d4a);
    box(s * 0.115, 0.066, 0.035, 0.195, 0.13, 0.32, "plain", 0x161412);
    box(s * 0.265, 1.13, 0.018, 0.141, 0.46, 0.22, "plain", color, 0, s * 0.09);
    box(s * 0.284, 0.88, 0.02, 0.14, 0.11, 0.21, "plain", strap);
    box(s * 0.284, 0.77, 0.03, 0.115, 0.13, 0.15, "plain", skin);
    box(s * 0.266, 1.16, 0.02, 0.148, 0.04, 0.23, "plain", 0xbfbc9f, 0, s * 0.09);
    // Backpack webbing, buckles and folded collar.
    box(s * 0.147, 1.17, 0.162, 0.062, 0.48, 0.04, "plain", strap, 0, -s * 0.095);
    box(s * 0.148, 1.18, 0.188, 0.069, 0.052, 0.019, "plain", 0x858477);
    box(s * 0.148, 1.18, 0.199, 0.047, 0.026, 0.01, "plain", strap);
    box(s * 0.069, 1.365, 0.149, 0.078, 0.145, 0.045, "plain", color, 0, -s * 0.48);
  }
  box(0, 1.085, 0, 0.43, 0.61, 0.32, "plain", color);
  equipment.box(0, 1.065, -0.206, 0.34, 0.41, 0.145, "plain", 0x383d37);
  box(0, 1.085, 0.163, 0.014, 0.61, 0.012, "plain", strap);
  box(0, 1.38, 0, 0.22, 0.15, 0.23, "plain", strap);
  ball(0, 1.57, 0, 0.164, 0.207, 0.165, "plain", skin);
  ball(0, 1.66, -0.038, 0.185, 0.15, 0.18, "plain", hair);
  if (slot === 1 || slot === 3) ball(0, 1.56, -0.1, 0.186, 0.235, 0.135, "plain", hair);
  for (const s of sides) {
    ball(s * 0.158, 1.55, 0, 0.03, 0.045, 0.025, "plain", skin);
    ball(s * 0.061, 1.572, 0.151, 0.017, 0.024, 0.012, "plain", 0x161517);
    box(s * 0.063, 1.608, 0.151, 0.052, 0.012, 0.014, "plain", hair, s * 0.39, s * 0.12);
  }
  equipment.ball(0, 1.472, 0.087, 0.149, 0.106, 0.105, "plain", 0x25282b);
  equipment.ball(0, 1.664, -0.01, 0.192, 0.055, 0.189, "plain", 0x191b1c);
  equipment.box(0, 1.667, 0.17, 0.135, 0.092, 0.056, "plain", strap);
  equipment.ball(0, 1.667, 0.2, 0.047, 0.047, 0.017, "plain", 0x797974);
  equipment.finish();
  finish();
  const b = builder(group, mats);
  b.ball(0, 1.667, 0.211, 0.036, 0.036, 0.014, "neon", 0xfff7bf);
  b.finish();
  return group;
}
