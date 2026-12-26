import { GHOST_ATTACKS } from "./ghost-combat.js";
import { makeHuman, poseHuman } from "./human-models.js";
import { powerLevel } from "./power.js";
import * as T from "three";
import { texture } from "./materials.js";
import { exit, rows } from "./floor.js";
import { RISE } from "./stairs.js";
import { smooth } from "./cinema.js";

const PI = Math.PI;
const ease = t => smooth(Math.min(1, Math.max(0, t)));

// The existing shell has solid outside walls. Dress only its east face, at
// the actual room/window locations. Nothing here changes the collision plan.
function exterior(build, sign, glow) {
  const group = new T.Group();
  const b = build(group);
  const sky = texture(1024, 512, c => {
    const g = c.createRadialGradient(685,178,12,685,178,540);
    g.addColorStop(0,"#344254");
    g.addColorStop(0.14,"#283745");
    g.addColorStop(0.5,"#162530");
    g.addColorStop(1,"#080f1a");
    c.fillStyle = g;
    c.fillRect(0,0,1024,512);
    for (let i = 1; i < 220; i++) {
      const x = 512 + Math.sin(i * 7.4) * 460, y = 240 + Math.cos(i * 1.6) * 188;
      c.fillStyle = "#0b1b2b19";
      c.beginPath();
      c.ellipse(x,y,58+i%67,1+i%7,-0.06,0,2*PI);
      c.fill();
    }
  });
  sky.colorSpace = T.SRGBColorSpace;
  const backdrop = new T.Mesh(new T.PlaneGeometry(68,34), new T.MeshBasicMaterial({ map: sky }));
  backdrop.position.set(10,7,-15);
  backdrop.rotation.y = 0.76;
  group.add(backdrop);
  for (const base of [0, -RISE]) {
    b.box(21.42,base+3.41,-9,0.46,0.23,21.4,"plain",0x343d42);
    b.box(21.29,base-0.21,-9,0.23,0.45,21,"wall");
    for (const z of rows) {
      const lit = base === 0 && z === -16;
      const y = base + 1.96;
      b.box(21.46,y,z,0.15,2.08,3.12,"plain",0x14191c);
      b.box(21.55,y,z,0.04,1.91,2.91,"neon",lit ? 0xffb161 : 0x142433);
      for (let i=-4; i<=4; i++) b.box(21.59,y,z+i*.35,.05,1.96,.04,"plain",0x191613);
      for (const h of [-1,0,1]) b.box(21.59,y+h,z,.11,.07,3.06,"plain",0x171e20);
      b.box(21.56,y-1.07,z,.43,.13,3.32,"wall");
      b.box(21.56,y+1.09,z,.67,.12,3.61,"plain",0x393f3e);
      if (lit) glow(group,21.7,y,z,5.5,4.9,0xff8733,.49);
      b.box(21.56,y-.25,z+2.63,.14,3.8,.14,"plain",0x353331);
      for (const h of [-1.24,.82]) b.box(21.56,y+h,z+2.63,.18,.06,.24,"plain",0x69675b);
    }
  }
  b.part(new T.PlaneGeometry(4.6,1.26),21.72,1.36,-5.52,
    sign("หอพัก", "#142b2b", "#c3ddd5", true),0xffffff,PI/2);
  for (let i = 0; i < 4; i++) {
    const x = 22 + i * 0.35;
    b.wire([[x,3.5,1],[x,2.3-i*.23,-5.5],[x,3.24,-12.5],[x,2.82-i*.16,-18.9],[x,4,-22],[x+14,1,-35],[x+24,4,-46]],.025,0x060605);
  }
  b.box(22.54,-1,-22,.17,10.94,.17,"plain",0x151919);
  b.box(22.54,3.96,-22,1.8,.12,.18,"plain",0x292721);
  b.finish();
  return group;
}

// One reusable handset. The deck and the bedside table are already in the map.
function handset(build, glow) {
  const phone = new T.Group();
  const b = build(phone);
  b.box(0,0,0,.136,.018,.25,"plain",0x141816);
  b.box(0,.009,0,.129,.003,.244,"plain",0x41413a);
  b.finish();
  const screen = texture(256,480,c => {
    const g = c.createLinearGradient(0,0,0,480);
    g.addColorStop(0,"#263f49");
    g.addColorStop(1,"#060b0d");
    c.fillStyle = g;
    c.fillRect(0,0,256,480);
    c.fillStyle = "#dbf7ee";
    c.textAlign = "center";
    c.font = "24px monospace";
    c.fillText("03:33",128,40);
    c.font = "bold 90px monospace";
    c.fillText("312",128,210);
    c.font = "25px 'Noto Sans Thai', sans-serif";
  });
  screen.colorSpace = T.SRGBColorSpace;
  const display = new T.Mesh(new T.PlaneGeometry(.121,.229), new T.MeshBasicMaterial({ map: screen }));
  display.rotation.x = -PI/2;
  display.position.y = .011;
  const halo = glow(phone,0,.04,0,.84,.57,0x85efff,.53);
  phone.add(display);
  let lastState;
  function showCall(connected) {
    if (lastState !== connected) {
      const c = screen.image.getContext("2d");
      c.fillStyle = "#132128";
      c.fillRect(0,230,256,250);
      c.fillStyle = "#dbf7ee";
      c.fillText(connected ? "กำลังสนทนา" : "สายเรียกเข้า",128,265);
      for (const [x,color] of connected ? [[128,"#ec4f37"]] : [[61,"#ec4f37"],[195,"#43cf91"]]) {
        c.beginPath();
        c.arc(x,397,34,0,2*PI);
        c.fillStyle = color;
        c.fill();
        c.lineWidth = 7;
        c.strokeStyle = "#fff";
        c.beginPath();
        c.arc(x,397,15,x===195 ? PI/2 : PI,x===195 ? PI : PI*2);
        c.stroke();
      }
      screen.needsUpdate = true;
      lastState = connected;
    }
  }
  return { phone, display, halo, showCall };
}

export function createStage({ scene, build, glow, sign, rig, camera, u, vision, ghost, selectGhost, poseGhost, wardGlow, friends, tex, materials }) {
  const outside = exterior(build,sign,glow);
  const { phone, display, halo, showCall } = handset(build,glow);
  const light = new T.Group();
  const portal = build(light);
  portal.box(exit.x,1.24-RISE,5.21,2.3,2.48,.02,"neon",0xffedbd);
  portal.finish();
  const flare = glow(light,exit.x,1.48-RISE,4.94,6.6,5.7,0xffdf9c,1);
  scene.add(outside,phone,light);

  // Reuse the two long-haired player meshes as figures in the memory.
  const family = friends;
  const footprint = new T.PlaneGeometry(1.2,2.7);
  const shadows = family.map(() => {
    const shadow = new T.Mesh(footprint, new T.MeshBasicMaterial({
      color: 0x090803, transparent: true, depthWrite: false, map: tex.glow,
    }));
    shadow.rotation.x = -PI/2;
    scene.add(shadow);
    return shadow;
  });
  // Backlight the silhouettes and swing the legs about the hip, without
  // duplicating the player geometry or changing the player shader.
  const silhouettes = family.map(() => new T.ShaderMaterial({
    uniforms: { gait: { value: 0 }, reach: { value: 0 } },
    vertexShader: `
      uniform float gait, reach;
      attribute vec3 tint;
      varying vec3 shade;
      varying float edge, warmth;
      void main(){
        shade = tint;
        vec3 p = position;
        if (p.y < .82 && abs(p.x) < .22) {
          float a = gait * sign(p.x);
          p.yz = mat2(cos(a),sin(a),-sin(a),cos(a)) * (p.yz-vec2(.82,0.)) + vec2(.82,0.);
        }
        if (abs(p.x) > .22 && p.y < 1.36 && p.x*reach > 0.) {
          p.y += abs(reach) * (1.36-p.y);
          p.x += reach * (1.36-p.y)*.55;
        }
        vec4 eye = modelViewMatrix * vec4(p,1.);
        vec3 n = normalize(normalMatrix * normal);
        edge = pow(1.-abs(dot(n,normalize(-eye.xyz))),2.);
        warmth = .35 * max(0.,n.y) + .42 * max(0.,n.x);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 shade;
      varying float edge, warmth;
      void main() {
        gl_FragColor = vec4(vec3(.04,.038,.051) + shade*.18 + vec3(.57,.32,.14)*(warmth*.29+edge),1.);
      }`,
  }));
  const backlight = glow(scene,exit.x,1.25-RISE,4.85,5.6,4.9,0xffb465,.55);
  // Only create the owner and the chain if the optional film plays. All
  // objects belong to the staged reconstruction, never the playable map.
  let owner,chain,lockBody,links;
  const chainStart = new T.Vector3(exit.x-.31,1.01-RISE,exit.z-.24);
  const chainEnd = new T.Vector3(exit.x+.31,1.01-RISE,exit.z-.24);
  const tip=new T.Vector3(), toward=new T.Vector3(), across=new T.Vector3();
  const chainAxis=new T.Vector3(1,0,0),upChain=new T.Vector3(0,1,0);
  function ensureChain(){
    if(owner)return;
    owner=makeHuman(materials,"guard",0x9b8261,{archiveOwner:true});
    owner.name="archive-owner";owner.visible=false;scene.add(owner);
    chain=new T.Group();chain.name="archive-chain";scene.add(chain);
    const geo=new T.TorusGeometry(.034,.008,7,16).scale(1.38,.81,1);
    const mat=materials.plain;
    const paint=new T.Color(0xa49a85).convertLinearToSRGB(),rgb=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)paint.toArray(rgb,i);
    geo.setAttribute("tint",new T.BufferAttribute(rgb,3));
    // Small individual links, only visible during the two bonus shots.
    links=Array.from({length:14},()=>{const m=new T.Mesh(geo,mat);chain.add(m);return m;});
    lockBody=new T.Group();const b=build(lockBody);
    b.part(new T.TorusGeometry(.045,.009,8,22).scale(.78,1,1),0,.035,0,"plain",0x969184);
    b.box(0,-.015,0,.088,.083,.036,"plain",0xa58442);
    b.box(0,-.028,-.020,.012,.024,.004,"plain",0x242122);
    b.finish();chain.add(lockBody);
    chain.visible=false;
  }
  function poseChain(action,t){
    ensureChain();
    const proof=action==="chainProof";
    const arrival=ease(t/1.8),fasten=ease((t-2.05)/1.45),leave=ease((t-4.15)/2.2);
    owner.visible=!proof&&leave<.999;
    chain.visible=true;
    if(owner.visible){
      owner.position.set(exit.x-.24-.35*leave,-RISE,3.43+.93*arrival-.82*leave);
      owner.rotation.set(0,PI*leave,0);
      poseHuman(owner,{moving:t<1.8?.65:leave>0?1.05:0,yaw:PI*leave,action:t>=1.85&&t<3.85?"panel":"",actionProgress:ease((t-1.85)/2)},.08,t);
      owner.getObjectByName("gear").visible=false;
      owner.getObjectByName("lamp").visible=false;
      owner.updateMatrixWorld(true);
      owner.userData.rig.limbs[1].wrist.localToWorld(tip.set(0,-.055,.015));
    }else tip.copy(chainEnd);
    // One end follows the actor's wrist until it meets the second handle.
    tip.lerp(chainEnd,proof?1:fasten);
    const installed=proof||fasten>.99;
    const from=installed?chainStart:across.copy(tip).addScaledVector(upChain,-.47).lerp(chainStart,arrival);
    for(let i=0;i<links.length;i++){
      const q=i/(links.length-1);
      const m=links[i];
      m.position.copy(from).lerp(tip,q);
      m.position.y-=Math.sin(q*PI)*(.08+(1-fasten)*.045);
      toward.copy(tip).sub(from);
      toward.y-=Math.cos(q*PI)*.13;
      if(toward.lengthSq()<.0001)toward.set(1,0,0);
      m.quaternion.setFromUnitVectors(chainAxis,toward.normalize());
      m.rotateX(i%2?PI/2:0);
    }
    lockBody.visible=installed;
    lockBody.position.copy(chainStart).lerp(chainEnd,.5);
    lockBody.position.y-=.10;
    lockBody.position.z-=.015;
  }

  function reset() {
    if(owner)owner.visible=chain.visible=false;
    outside.visible = phone.visible = light.visible = backlight.visible = false;
    for (const { pivot, angle } of rig.hands) pivot.rotation.x = angle;
    for (const { leaf } of rig.doors) leaf.rotation.y = 0;
    for (const shadow of shadows) shadow.visible = false;
    for (const obj of family) {
      obj.visible=false;
      obj.getObjectByName("gear").visible = true;
      obj.scale.setScalar(1);
      obj.rotation.set(0,0,0);
      vision.appearance(obj,null);
    }
    camera.fov = 70;
    camera.updateProjectionMatrix();
  }
  reset();

  function pose(frame, game, exposure) {
    const { action, lens, elapsed: t, progress: p, floor, lamp = 0 } = frame;
    const base = floor === 2 ? -RISE : 0;
    const [x,y,z,ax,ay,az,fov] = lens;
    camera.position.set(x,base+y,z);
    camera.lookAt(ax,base+ay,az);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    u.exposure.value = exposure;
    u.lamp.value = lamp;
    u.power.value = 1;
    u.restored.value = powerLevel(game);
    const chainShot=action==="chainOwner"||action==="chainProof";
    if(chainShot)poseChain(action,t);
    else if(owner)owner.visible=chain.visible=false;
    outside.visible = action === "outside";
    if (outside.visible) u.exposure.value *= .72 + .55 * Math.exp(-Math.pow((t-5.1)*6,2));
    if (action === "locked") {
      u.exposure.value *= .5 + .42 * Math.exp(-t) + .08*Math.sin(t*6);
      u.lamp.value = .33 * (1-p);
    }
    if (action === "blackout") {
      u.exposure.value *= 1 - .86 * ease((t-3.7)*4) - .55 * Math.exp(-Math.pow((t-2.4)*7,2));
    }
    const home = action === "homeRing" || action === "home";
    phone.visible = home || action === "ring" || action === "call";
    if (phone.visible) {
      if (home) phone.position.set(-6.14,.976,-9);
      else phone.position.set(6.9,1.767,4.85);
      phone.rotation.y = home ? PI/2 : PI;
      display.visible = halo.visible = action !== "home";
      const connected = action === "call" || (action === "homeRing" && t > 4.3);
      const buzz = !connected && halo.visible && t < 3.1 && t%2.2 < .8;
      showCall(connected);
      if (buzz) phone.position.x += .003 * Math.sin(81*t);
      halo.material.opacity = buzz ? .65 : .23;
      if (home) {
        u.exposure.value *= action === "home" ? 1.28 : .62;
        u.lamp.value = action === "home" ? .32 : 0;
      }
    }
    const tick = action === "tick";
    const minutes = tick ? ease((t-.84)*5) : 0;
    const seconds = tick ? Math.floor(t) + ease((t%1-.84)*6.25) : 0;
    const turns = [minutes / 360, minutes / 30, seconds / 30];
    rig.hands.forEach(({ pivot, angle }, i) => pivot.rotation.x = angle + turns[i]*PI);
    const release = action === "release";
    const open = release ? ease((t-1.8)/2.25) : action === "escape" ? ease(t/4.4) : 0;
    light.visible = open > 0;
    flare.material.opacity = open * .85;
    backlight.visible = action === "memory" || action === "together" || release;
    backlight.material.opacity = (.68+.04*Math.sin(t*3)) * (1-open);
    for (const { leaf, side } of rig.doors) {
      const shake = action === "locked" ? Math.sin(35*t)*.08*Math.exp(-t*2) : 0;
      leaf.rotation.y = -side * (open * 1.52 + shake);
    }
    for (const obj of friends) obj.visible = false;
    for (const [i, obj] of family.entries()) {
      const memory = action === "memory";
      const meet = memory ? ease((p-.1)/.8) : 1;
      const shadow = shadows[i];
      obj.visible = shadow.visible = (memory || action === "together" || release) && (action !== "release" || t < 5.29);
      if (!obj.visible) continue;
      const silhouette = silhouettes[i];
      vision.appearance(obj,silhouette);
      obj.getObjectByName("gear").visible = false;
      obj.children.at(-1).visible = false;
      obj.scale.setScalar(i ? .72 : 1);
      const turn = release ? ease((t-.6)/1.65) : 0;
      const stride = release ? ease((t-2.65)/2.7) : 0;
      const walk = memory && !i ? Math.sin(meet*PI) : Math.sin(stride*PI);
      const pace = Math.sin((memory ? meet*6 : stride*3)*PI)*walk;
      silhouette.uniforms.gait.value = pace*.36;
      silhouette.uniforms.reach.value = i ? -.48*turn : .05*turn;
      const offset = (i ? 1 : -1) * (.51-.22*turn);
      obj.position.set(exit.x + offset - (!i ? (1-meet)*.53 : 0), base + .037*Math.abs(pace),
        4.22 + stride*1.08 - .4*turn*(1-stride) - (!i ? (1-meet)*2.21 : 0));
      obj.rotation.set(0, (i ? -1 : 1) * (1-turn) * (i ? 1.57 : .25+1.32*meet), .022*pace);
      shadow.position.set(obj.position.x,base+.023,obj.position.z-.45);
      shadow.material.opacity = .9*(1-stride);
    }
    ghost.visible = action === "caught" || action === "localImpact";
    if(action==="localImpact"){
      vision.appearance(ghost,null);wardGlow.visible=false;
      const type=frame.impactType,model=selectGhost(type),rules=GHOST_ATTACKS[type]||GHOST_ATTACKS.warden;
      const age=frame.impactAge+t;
      const attack=age<rules.strike?{phase:"strike",remaining:rules.strike-age}:
        {phase:"recovery",outcome:"hit",duration:3.5,remaining:3.5-(age-rules.strike),strikeElapsed:frame.impactAge};
      ghost.position.set(frame.point.x,base+frame.ghostY,frame.point.z);
      ghost.rotation.set(0,frame.angle+PI,0);
      poseGhost(model,{type,active:true,delay:0,frozen:false,stun:0,attack,moving:0},1/60,t);
      u.lamp.value=.65;u.exposure.value=exposure*1.15;
    }else if (ghost.visible) {
      vision.appearance(ghost,null);
      const model=selectGhost(game.ghost.type);
      poseGhost(model,{...game.ghost,active:true,delay:0,frozen:false,stun:0,windup:.65*p,moving:0},.08,t);
      wardGlow.visible = false;
      const dist = 1.1 - .48*ease(t/2.6);
      const angle = frame.angle;
      ghost.position.set(x+Math.sin(angle)*dist, base+frame.from[1]-1.46-.16*p, z+Math.cos(angle)*dist);
      ghost.rotation.set(.09*p,angle+PI,.16*Math.sin(5*t),"YXZ");
      camera.rotateZ(.28*p);
      u.lamp.value = .53 + .15*Math.sin(t*13);
    }
  }
  return { pose, reset };
}
