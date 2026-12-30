import { HUNTER_VISUAL_RANGE } from "./hunter-vision-range.js";
import * as T from "three";

// Reproducible wear, stains and cracks. All textures are made on this device.
let seed = 137;
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

export function texture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  paint(ctx, w, h);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

function patina(ctx, w, h, amount, streaks) {
  for (let i = 0; i < 270; i++) {
    const x = random() * w,
      y = random() * h,
      r = random() * 75 + 2;
    const shade = ctx.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, i % 5 ? "rgba(24,18,12,.16)" : "rgba(241,237,200,.19)");
    shade.addColorStop(1, "rgba(20,25,20,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < streaks; i++) {
    const x = random() * w,
      y = random() * h;
    ctx.fillStyle = "rgba(33,22,10," + random() * 0.31 + ")";
    ctx.fillRect(x, y, 1 + 4 * random(), 5 + 110 * Math.pow(random(), 4));
  }
  for (let i = 0; i < 180; i++) {
    let x = random() * w,
      y = random() * h;
    ctx.fillStyle = i % 3 ? "#28201740" : "#e5e1c852";
    for (let j = 0; j < 24; j++) {
      x += random() * 7 - 3.5;
      y += random() * 8 - 4;
      ctx.fillRect(x, y, random() * 5, random() * 6);
    }
  }
  const pixels = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (random() - 0.5) * amount;
    for (let c = 0; c < 3; c++) pixels.data[i + c] += grain;
  }
  ctx.putImageData(pixels, 0, 0);
}

export function surfaces() {
  return {
    wall: texture(512, 512, (c, w, h) => {
      for (const [color, y] of [
        ["#c6c3a9", 0],
        ["#3c544d", 253],
        ["#cdc9b3", 259],
        ["#43736a", 264],
        ["#243532", 488],
      ]) {
        c.fillStyle = color;
        c.fillRect(0, y, w, h - y);
      }
      patina(c, w, h, 43, 1300);
      c.strokeStyle = "#1b1a1666";
      for (let i = 0; i < 9; i++) {
        let x = random() * w,
          y = random() * h;
        c.beginPath();
        c.moveTo(x, y);
        for (let j = 0; j < 20; j++) c.lineTo((x += random() * 10 - 4), (y += random() * 8 - 2));
        c.stroke();
      }
    }),
    tile: texture(512, 512, (c, w, h) => {
      c.fillStyle = "#474e4c";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = "hsl(161 6% " + (44 + random() * 15) + "%)";
          c.fillRect(i * 128 + 2, j * 128 + 2, 126, 126);
          c.strokeStyle = "#e0e5d781";
          c.strokeRect(i * 128 + 2, j * 128 + 2, 125, 125);
        }
      patina(c, w, h, 27, 0);
    }),
    plaster: texture(256, 256, (c, w, h) => {
      c.fillStyle = "#aaa99e";
      c.fillRect(0, 0, w, h);
      patina(c, w, h, 44, 70);
    }),
    wood: texture(256, 512, (c, w, h) => {
      c.fillStyle = "#90715b";
      c.fillRect(0, 0, w, h);
      patina(c, w, h, 36, 2300);
    }),
    plain: texture(2, 2, (c) => {
      c.fillStyle = "white";
      c.fillRect(0, 0, 2, 2);
    }),
    glow: texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.2, "rgba(255,255,255,.47)");
      g.addColorStop(0.55, "rgba(255,255,255,.12)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  };
}

// Salt-and-pepper aggregate and older patches in the concrete. Keep this
// local to the hospital rather than reusing the mould pattern on every step.
export function hospitalConcrete(){
  return texture(384,384,(ctx,w,h)=>{
    let seed=785;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    ctx.fillStyle="#b5b8ae";ctx.fillRect(0,0,w,h);
    for(let j=0;j<250;j++){
      const x=rand()*w,y=rand()*h,r=1+rand()**2*61;
      const stain=ctx.createRadialGradient(x,y,0,x,y,r);
      stain.addColorStop(0,j%4?"#302b2138":"#f0dcac36");
      stain.addColorStop(1,"#3a352800");ctx.fillStyle=stain;
      ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    const image=ctx.getImageData(0,0,w,h);
    for(let i=0;i<image.data.length;i+=4){
      const grain=(rand()-.5)*43-(rand()<.048?rand()*108:0);
      for(let k=0;k<3;k++)image.data[i+k]+=grain;
    }
    ctx.putImageData(image,0,0);
  });
}

// Painted light pools instead of many point lights and shadow maps.
export function surface(map, mode, uniforms) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, lampRange:uniforms.lampRange??{value:14}, hallOutages:uniforms.hallOutages??{value:new Float32Array(9)},
      cabinHeights:uniforms.cabinHeights??{value:new T.Vector4()}, hospitalLightMap:uniforms.hospitalLightMap??{value:null},
      dormLightMap:uniforms.dormLightMap??{value:null},
      dormVariableMap:uniforms.dormVariableMap??{value:null}, dormVoltage:uniforms.dormVoltage??{value:new Float32Array(4)},
      dorm:uniforms.dorm??{value:new T.Vector3()}, hospitalSignal:uniforms.hospitalSignal??{value:new T.Vector4()}, cloakShadow:uniforms.cloakShadow??{value:new T.Vector4()}, cloakShadow2:uniforms.cloakShadow2??{value:new T.Vector4()}, actorVision:{value:0}, roomMask:uniforms.roomMask??{value:new T.Vector2()}, playerView:uniforms.playerView??{value:0},playerEye:uniforms.playerEye??{value:new T.Vector3()},playerLook:uniforms.playerLook??{value:new T.Vector3(0,0,-1)}, voicePulses:uniforms.voicePulses??{value:Array.from({length:4},()=>new T.Vector4())}, voiceFloors:uniforms.voiceFloors??{value:new T.Vector4()}, hauntDimA:uniforms.hauntDimA??{value:new T.Vector4()}, hauntDimB:uniforms.hauntDimB??{value:new T.Vector4()}, image: { value: map }, mode: { value: mode } },
    vertexShader: `
      attribute vec3 tint;
      uniform float hospital;
      #ifdef BLACKOUT_CLOTH
        attribute vec2 wear;
        varying vec2 fray;
      #endif
      varying vec3 pos, vNormalWorld, color, eye;
      varying float lower;
      varying vec2 vUv;
      void main() {
        vec4 localPoint=vec4(position,1.);
        #ifdef USE_INSTANCING
          localPoint=instanceMatrix*localPoint;
        #endif
        vec4 p = modelMatrix * localPoint;
        lower = hospital>.5?0.:step(p.y,-.23);
        pos = p.xyz + vec3(0.,lower*3.8,0.);
        eye = (viewMatrix * p).xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          color = instanceColor;
          vNormalWorld = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        #else
          color = tint;
        #endif
        #ifdef BLACKOUT_CLOTH
          fray=wear;
        #endif
        gl_Position = projectionMatrix * vec4(eye,1.);
      }`,
    fragmentShader: `
      uniform vec3 dorm;
      uniform sampler2D image, dormLightMap, dormVariableMap, hospitalLightMap;
      uniform vec4 dormVoltage;
      #ifdef HAUNTED_MIRROR
        uniform sampler2D mirrorImage;
        uniform float mirrorPresence;
      #endif
      uniform float hospital, mode, lamp, lampRange, power, time, exposure, restored, blind, ghostSight, actorVision, shadowPass, glowGain, storm;
      uniform vec4 pulse, menuKey, hauntDimA, hauntDimB, cloakShadow, cloakShadow2; uniform vec2 roomMask;
      uniform vec4 voicePulses[4], voiceFloors;
      uniform vec4 hospitalSignal, cabinHeights;
      uniform vec3 hallOutages[3];
      uniform float playerView; uniform vec3 playerEye, playerLook;
      varying vec3 pos, vNormalWorld, color, eye;
      varying float lower;
      varying vec2 vUv;
      #ifdef BLACKOUT_CLOTH
        varying vec2 fray;
      #endif
      #ifdef BLACKOUT_BODY
        uniform vec4 veil;
        uniform float wholeVeil;
        uniform sampler2D sootMap;
      #endif
      float localDim(vec4 lampDim){ return lampDim.z*(1.-step(.5,abs(lower-lampDim.w)))*(1.-smoothstep(.85,3.1,distance(pos.xz,lampDim.xy))); }
      float fall(vec3 p) { return 1. / (1. + dot(p,p)); }
      void main(){
        vec2 uv = vUv;
        vec3 norm = vNormalWorld;
        if(mode == 1.) uv = vec2((abs(norm.z) > .5 ? pos.x : pos.z)/3.4, pos.y/3.35);
        // In a stairwell several storeys share the frame. Resolve the
        // surface's own level so its paint and lighting stay put as we turn.
        float levelY=pos.y<-.012?-4.:pos.y<4.788?0.:pos.y<8.988?4.8:9.;
        float hospitalY=pos.y-levelY;
        float storeyH=levelY<0.?4.:levelY<1.?4.8:levelY<5.?4.2:3.5;
        vec2 core=abs(pos.xz)-vec2(41.,21.);
        if(mode==1. && hospital>.5){
          float paintY=hospitalY;
          if(abs(core.x)<2.74 && core.y>.025 && core.y<6.95){
            // On the inside face the paint follows the run, then meets
            // at the same height on both sides of the half landing.
            float t=.5*min(1.,core.y/4.);
            if(pos.x>sign(pos.x)*41.)t=1.-t;
            float base=mix(-4.,0.,t);
            float middle=mix(0.,4.8,t),upper=mix(4.8,9.,t);
            if(pos.y>middle-.28)base=middle;
            if(pos.y>upper-.28)base=upper;
            paintY=max(0.,pos.y-base);
          }
          uv.y=.01+.49*min(1.,paintY/1.42)+.49*clamp((paintY-1.42)/(storeyH-1.42),0.,1.);
        }
        if(mode == 1. && dorm.x>.5) uv.y=mod(pos.y+.01,3.8)/3.53;
        if(mode == 2.) uv = pos.xz/2.55;
        if(mode == 6.) uv = (abs(norm.y)>.5?pos.xz:vec2(abs(norm.z)>.5?pos.x:pos.z,mod(pos.y+.01,3.8)))/1.24;
        if(mode == 3.) uv = pos.xz/3.25;
        // All hospital floors use these finishes vertically (cubicles, washable
        // liners, bodywork). Floor projection would stretch a single row.
        if(hospital>.5 && abs(norm.y)<.5 && (mode==2.||mode==3.))
          uv=vec2(abs(norm.z)>.5?pos.x:pos.z,pos.y)/(mode==2.?2.55:3.25);
        #ifdef BLACKOUT_CLOTH
          // Distances to real torn borders are in metres. Perforate the
          // burnt yarn, keeping only isolated hot spots along the edge.
          vec4 yarn=texture2D(image,uv);
          float edge=fray.x-.014*(yarn.a-.32)-.012*(yarn.g-.5);
          float holes=yarn.g+.20*yarn.a+.09*yarn.b;
          if(edge<0. || holes>1.01+min(.14,edge*2.))discard;
          float singe=(1.-smoothstep(.0,.024,edge));
          float heat=fray.y*smoothstep(.54,.83,yarn.b+.34*(yarn.a-.5));
          heat*=1.-smoothstep(.0,.006+.006*yarn.a,edge);
          vec3 tex=color*(.29+.93*yarn.r+.39*yarn.g+.36*(yarn.a-.5));
          tex=mix(tex,tex*vec3(.86,.53,.38),singe);
        #elif defined(HAUNTED_MIRROR)
          vec3 tex = mix(texture2D(image,uv).rgb,texture2D(mirrorImage,uv).rgb,mirrorPresence) * color;
        #else
          vec3 tex = texture2D(image,uv).rgb * color;
        #endif
        float d = length(eye);
        vec3 worldPos=pos-vec3(0.,lower*3.8,0.);
        #ifdef BLACKOUT_CLOTH
          vec3 viewDir=normalize(cameraPosition-worldPos);
          norm=normalize(norm);
          if(dot(norm,viewDir)<0.)norm=-norm;
        #endif
        float actorDist=playerView>.5?distance(worldPos,playerEye):d;
        float haunted=hauntDimA.z+hauntDimB.z>.001?max(localDim(hauntDimA),localDim(hauntDimB)):0.;
        float wing = step(7.1,pos.x);
        float localX = pos.x - wing*14.2;
        float x = abs(localX);
        float crossing = step(10.6,abs(pos.z+9.));
        float hall = max(crossing,1. - smoothstep(1.82,2.20,x));
        float dz = pos.z-(1.5-7.*clamp(floor((1.5-pos.z)/7.+.5),0.,3.));
        float flicker = 1. + .04*sin(time*12.) + .06*sin(time*5.);
        vec3 bulb = vec3(-localX,3.15-pos.y,-dz);
        if (crossing > .5) {
          dz = mod(pos.x+1.775,3.55)-1.775;
          bulb = vec3(-dz,3.08-pos.y,12.5-abs(pos.z+9.));
        }
        // The same circuit numbering used by the actual ceiling fixtures.
        float fixture = clamp(floor((1.5-pos.z)/7.+.5),0.,3.);
        float circuit = mod(fixture+lower+wing,3.);
        if(crossing>.5) circuit=mod(clamp(floor(pos.x/3.55+.5),0.,4.)+lower,3.);
        float energized = step(circuit,restored);
        float pool = fall(bulb * vec3(.53,.44,.82)) * (.37+.89*max(0.,dot(normalize(bulb),norm)));
        vec3 lit = vec3(.11,.15,.17);
        vec3 tint = mix(vec3(.59,1.06,1.09),vec3(1.28,.76,.44)*(.48+.34*restored),wing);
        if (crossing > .5) tint = vec3(.72,.93,.83);
        if (lower > .5) tint = mix(vec3(.59,1.,.77),vec3(1.04,.52,.38),wing);
        lit += tint*pool*hall*flicker*(.06+.94*energized);
        float ri=clamp(floor((-2.-pos.z)/7.+.5),0.,2.);
        float bi=wing*6.+ri*2.+step(0.,localX);
        float mask=mix(roomMask.x,roomMask.y,lower);
        float switched=mod(floor(mask/exp2(bi)),2.)*step(mod(ri+1.+lower+wing,3.),restored);
        float inside=step(1.98,x)*(1.-crossing);
        vec3 roomBulb=vec3(sign(localX)*4.4-localX,3.0-pos.y,-2.-ri*7.-pos.z);
        lit+=vec3(.78,.76,.60)*switched*inside*fall(roomBulb*vec3(.6,.44,.72))*(.45+.8*max(0.,dot(normalize(roomBulb),norm)));
        // Only the real window edge contributes cold ambient spill. Rooms
        // stay dim between strikes, rather than glowing uniformly.
        float roomZ = abs(mod(pos.z+5.5,7.)-3.5);
        float exterior = wing < .5 ? step(localX,0.) : step(0.,localX);
        // Room 210 has a blackout shutter, not an exposed window.
        float shutter = lower*wing*step(0.,localX)*(1.-step(3.5,abs(pos.z+9.)));
        float windowNear = exterior*(1.-shutter)*smoothstep(3.0,6.8,x)*(1.-smoothstep(.7,2.9,roomZ));
        vec3 rainy = mix(vec3(.15,.22,.29),vec3(.16,.19,.22),wing);
        lit += rainy*(1.-hall)*(.18+.57*windowNear);
        lit += vec3(.54,.64,.78)*storm*(1.-hall)*windowNear;
        float red = fall((vec3(localX,pos.yz)-vec3(1.66,2.3,-.75))*vec3(.98,.84,1.09))
                  + fall((vec3(localX,pos.yz)-vec3(1.66,2.3,-14.75))*vec3(.98,.84,1.09));
        lit += vec3(.81,.046,.025)*red*hall;
        lit += vec3(.02,.85,.48)*fall(pos-vec3(0.,2.5,5.1))*hall;
        float ao = smoothstep(0.,.43,pos.y)*(1.-smoothstep(3.03,3.35,pos.y));
        if (mode==2. || mode==3.) ao = min(1.,abs(x-1.82)*2.8+.13+crossing);
        lit *= .56+.44*ao;
        vec3 reflection=vec3(0.);
        if(dorm.x>.5){
          float level=clamp(floor((worldPos.y+.15)/3.8)+3.,1.,4.);
          float zone=level<1.5?0.:level>3.5?5.:1.+2.*(level-2.)+step(0.,pos.x);
          float enabled=mod(floor(dorm.y/exp2(zone)),2.);
          float burnt=1.-step(.5,abs(level-3.));
          // Dorm V2 private rooms: 5.5m radial depth, 4m longitudinal bays.
          // Room masks use floor 3 low bits and floor 2 high bits; the six
          // west/east bays start at z=-12. Classic lighting above is unchanged.
          float room=step(10.,abs(pos.x))*step(abs(pos.x),15.5)*step(abs(pos.z),12.)*step(1.5,level)*step(level,3.5);
          float bit=clamp(floor((pos.z+12.)/4.),0.,5.)+6.*step(0.,pos.x);
          float on=mod(floor(mix(roomMask.y,roomMask.x,burnt)/exp2(bit)),2.);
          float localY=worldPos.y-(level-3.)*3.8;
          // Each floor occupies one quadrant. Sample slightly out from the
          // wall face to avoid borrowing light through the 14 cm partitions.
          vec2 cell=vec2(mod(level-1.,2.),floor((level-1.)*.5));
          vec2 uvMap=(pos.xz+norm.xz*.07)/vec2(64.,48.)+.5;
          vec2 lightUV=(cell+clamp(uvMap,.002,.998))*.5;
          vec4 field=texture2D(dormLightMap,lightUV);
          vec4 variable=texture2D(dormVariableMap,lightUV)*dormVoltage;
          float sky=field.a*(1.-room);
          float outside=max(smoothstep(22.,23.,abs(pos.x)),smoothstep(15.5,16.5,abs(pos.z)));
          float landing=smoothstep(18.2,19.7,abs(pos.x));
          energized=enabled*mix(1.-burnt*dorm.z,on,room);
          // Only the failing fixture dims. Keep overlapping steady pools
          // and their floor reflections, including at the edge of a dip.
          float fieldMain=max(field.r,max(variable.r,max(variable.g,variable.b)));
          float mains=energized*pow(fieldMain,.71);
          // Stair markers and outdoor lamps have independent supplies.
          float standby=field.g*(1.-room)*(1.-energized*(1.-max(outside,landing)));
          standby=max(standby,variable.a*(1.-energized)*(1.-room));
          vec3 fluorescent=mix(vec3(.82,1.,.92),vec3(1.,.68,.46),burnt);
          vec3 emergency=vec3(1.,.52,.21)*standby;
          float up=max(0.,norm.y);
          float bounce=.78+.22*smoothstep(.0,.42,localY)+.12*up;
          float angle=.78+.23*max(0.,dot(norm,vec3(-.34,.78,.52)))+.11*abs(norm.x);
          float overhead=.70+.32*smoothstep(.0,3.35,localY)+.18*up;
          // Cold moonlight at openings, a dark neutral interior and a few
          // warm islands of battery light. No residual mains during outage.
          lit=(vec3(.082,.111,.139)+vec3(.105,.177,.25)*sky)*angle*bounce;
          lit+=(fluorescent*mains+emergency*(.52+.45*smoothstep(1.,3.3,localY)))*overhead*angle;
          float contact=field.b*(1.-smoothstep(.02,.46,localY));
          tex*=1.-.57*contact;
          if(mode==2.||mode==6.){
            // Glazed and worn surfaces catch a grazing highlight from
            // actual nearby sources, never from an unpowered strip.
            float sheen=pow(1.-clamp(dot(norm,normalize(cameraPosition-worldPos)),0.,1.),3.);
            reflection=(fluorescent*mains*fieldMain+emergency)*(.025+.19*sheen)*tex.r;
          }
          hall=0.;
        }else if(hospital>.5){
          // One light field sample replaces the repeated grid of lights.
          // Offset along the face normal to sample our side of a partition.
          vec2 cell=vec2(levelY==0.||levelY==9.?1.:0.,step(4.,levelY));
          vec2 at=clamp((pos.xz+.115*norm.xz)/vec2(144.,124.)+.5,.002,.998);
          vec4 field=texture2D(hospitalLightMap,(cell+at)*.5);
          // Unstable pools never overlap each other. Keep steady light
          // from adjacent tubes and room switches even during an outage.
          if(levelY!=9. && field.a>0.){
            vec3 outage=levelY<0.?hallOutages[0]:levelY==0.?hallOutages[1]:hallOutages[2];
            if(distance(pos.xz,outage.xy)>=outage.z)field.r=max(field.r,field.a);
          }
          float y=hospitalY;
          float up=max(norm.y,0.);
          float angle=.77+.23*max(0.,dot(norm,vec3(-.34,.80,.49)))+.10*abs(norm.x);
          float bounce=.79+.21*smoothstep(.04,.72,y)+.15*up;
          vec3 sources=vec3(.58,.88,.89)*field.r+vec3(1.,.56,.29)*field.g;
          lit=vec3(.095,.139,.169)*angle*bounce;
          lit+=sources*(.48+.23*smoothstep(.0,storeyH,y)+.19*up)*angle;
          // The window edges and exterior apron pick up cool night sky.
          if(levelY==0.){
            float apron=max(smoothstep(48.,52.,abs(pos.x)),smoothstep(38.,42.,abs(pos.z)));
            float glass=(1.-smoothstep(1.,5.,abs(abs(pos.x)-7.)))*smoothstep(35.,40.,abs(pos.z));
            lit+=vec3(.092,.16,.22)*max(apron,glass);
          }
          // Shielded landing lamps remain on the backup circuit. Distance
          // to a real diffuser keeps both flights lit across floor changes.
          if(abs(core.x)<2.87 && core.y>-.15 && core.y<7.1){
            float dy=min(abs(pos.y-.04),min(abs(pos.y-4.44),abs(pos.y-8.94)));
            float light=fall(vec3(core.x*.46,(core.y-6.79)*.41,dy*.50));
            lit=vec3(.082,.13,.157)+vec3(.58,.77,.73)*light*(.79+.2*up);
          }
          if(levelY==9.){
            // Packed w=2*completed real landing-light wiring + flare glow.
            // Only roof surfaces receive the bounded red signal reflection.
            float wired=step(1.5,hospitalSignal.w);
            float flare=clamp(hospitalSignal.w-2.*wired,0.,1.);
            lit+=(1.-field.a)*(vec3(.074,.12,.174)*(.88+.32*norm.y)+vec3(.59,.69,.91)*storm)+
              wired*vec3(.25,.66,.48)*fall(vec3(length(pos.xz-vec2(-19.,-9.))-13.7,y,0.));
            if(flare>.001){
              vec3 signal=hospitalSignal.xyz-worldPos;
              float dist=length(signal);
              lit+=vec3(1.52,.21,.044)*flare*fall(signal*.36)*(1.-smoothstep(7.,13.,dist))*(.30+.70*max(0.,dot(signal/max(.001,dist),norm)));
            }
          }
          // A moving car is between storeys. Its lamp and passengers
          // use the actual cabin height, even with the doors closed.
          float carX=abs(abs(pos.x)-15.)-2.;
          if(restored>=2. && abs(carX)<1.36 && pos.z>24.07 && pos.z<26.48){
            float base=pos.x<0.?(pos.x< -15.?cabinHeights.x:cabinHeights.y)
                               :(pos.x<15.?cabinHeights.z:cabinHeights.w);
            float carY=pos.y-base;
            if(carY>=-.01 && carY<2.79){
              y=carY;
              float glow=fall(vec3(carX*.54,(carY-2.68)*.48,(pos.z-25.33)*.57));
              lit=(vec3(.13,.17,.18)+vec3(.58,.72,.62)*glow)*angle;
            }
          }
          tex*=1.-.61*field.b*(1.-smoothstep(.03,.49,y));
          if(mode==2. && norm.y>.8){
            float sheen=pow(1.-clamp(dot(norm,normalize(cameraPosition-worldPos)),0.,1.),3.);
            reflection=sources*(.014+.22*sheen)*tex.r;
          }
          hall=0.;
        }
        // Only ambient fixture light dips. Torch still reveals the real scene.
        lit *= 1.-.64*haunted;
        float cone = length(eye.xy/ max(-eye.z,.01));
        vec3 lampVector=cameraPosition-worldPos;
        float lampDist=d;
        if(playerView>.5){
          // The third-person camera is not a flashlight. Start at the
          // player's eyes and aim along the same authoritative direction.
          vec3 ray=worldPos-playerEye;
          float axial=dot(ray,playerLook);
          cone=axial>0.?length(ray-playerLook*axial)/axial:99.;
          lampVector=-ray;lampDist=length(ray);
        }
        float beamShape=.14*(1.-smoothstep(.38,.79,cone))+.83*(1.-smoothstep(.275,.43,cone));
        // A weak, wider near-field spill helps read the floor in darkness
        // without restoring long-range vision when the battery is empty.
        float emergencyShape=.25+.65*(1.-smoothstep(.35,1.15,cone));
        float torch=lamp*(1.-smoothstep(lampRange*.82,lampRange,lampDist))*mix(beamShape,emergencyShape,step(lampRange,3.1));
        lit += vec3(1.,.96,.83)*torch*(.48+.52*max(0.,dot(norm,normalize(lampVector))))/(1.+.026*lampDist*lampDist);
        // Title-screen key and cool rim make the real Warden model readable
        // in the corridor, but never affect gameplay, CCTV or cutscenes.
        if(menuKey.w>0.){
          vec3 rel=menuKey.xyz-pos;
          float key=fall(rel*vec3(.92,1.1,.92))*(.18+.82*max(0.,dot(normalize(rel),norm)));
          vec3 rim=vec3(-.8,1.8,-2.3)-pos;
          float edge=fall(rim*vec3(1.1,1.15,1.05))*(.15+.85*max(0.,dot(normalize(rim),norm)));
          lit+=menuKey.w*(vec3(.77,.83,.84)*key*.88+vec3(.30,.64,.72)*edge*.76);
        }
        vec3 result = tex * lit;
        if(mode == 2.) {
          float rough = (tex.r-.37)*.38;
          float smear = fall(vec3((bulb.x+rough)*3.1,0.,dz*.53));
          float shine = fall(vec3((localX-1.38+rough)*3.2,0.,(dz-2.18)*.64));
          if(hospital>.5)result+=reflection*(1.-.64*haunted);
          else result = result*mix(.70,.87,dorm.x) + reflection*(1.-.64*haunted) + (tint*.55*smear*energized+vec3(.28,.024,.012)*shine*min(red*6.,1.)) * hall * (tex.r*1.44)*(1.-.64*haunted);
        }
        if(mode == 6.) result+=reflection;
        if(mode == 7.) result=mix(result*.34,tex*.93,energized);
        if(mode == 4.) result = tex*glowGain*(1.-.88*haunted);
        if(mode == 5.) {
          vec2 p = vUv;
          // Distant roofs / trees obscure the low horizon, with rain running
          // diagonally down the exterior side of the glass.
          float seed = floor(pos.z/7.)+wing*5.+lower*9.;
          float horizon = .15+.05*sin(p.x*18.+seed)+.035*sin(p.x*37.+seed);
          vec3 sky = mix(vec3(.012,.019,.025),vec3(.035,.060,.077),smoothstep(horizon,.9,p.y));
          float cloud=.83+.17*sin(p.x*11.+p.y*6.+seed);
          sky*=cloud;
          vec2 r=vec2(p.x+p.y*.12,p.y);
          float xcell=floor(r.x*54.+seed*7.);
          float hash=fract(sin(xcell*127.1+seed*51.7)*43758.5453);
          float column=abs(fract(r.x*54.+seed*7.)-.5);
          float fallpos=fract(r.y*(5.+hash*4.)+time*(1.9+hash*2.1)+hash*13.);
          float streak=(1.-smoothstep(.035,.15,column))*smoothstep(.10,.22,fallpos)*(1.-smoothstep(.48,.80,fallpos));
          // A finer second layer, with different speed and density.
          float fine=1.-smoothstep(.025,.10,abs(fract((p.x+p.y*.075)*83.+seed*2.)-.5));
          float tail=fract(p.y*11.+time*3.2+hash*4.);
          fine*=smoothstep(.20,.30,tail)*(1.-smoothstep(.43,.63,tail));
          result=sky+vec3(.15,.22,.29)*(streak*.37+fine*.14);
          // A narrow, crooked fork only during the brief strike, with dark
          // glass and bars physically in front. Not a screen-wide flash.
          float level=floor(p.y*13.);
          float a=fract(sin((level+seed*9.)*17.17)*4375.6)-.5;
          float b=fract(sin((level+1.+seed*9.)*17.17)*4375.6)-.5;
          float boltX=.42+.10*sin(seed*2.7)+.17*mix(a,b,fract(p.y*13.));
          float bolt=(1.-smoothstep(.002,.008,abs(p.x-boltX)))*smoothstep(.25,.44,p.y);
          float fork= (1.-smoothstep(.001,.006,abs(p.x-boltX-(p.y-.55)*.51)))*smoothstep(.42,.54,p.y)*(1.-smoothstep(.79,.91,p.y));
          result+=storm*(vec3(.16,.21,.29)+vec3(.72,.81,.95)*(bolt+fork*.60));
        }
        #ifdef BLACKOUT_CLOTH
          float rim=pow(1.-clamp(dot(norm,viewDir),0.,1.),3.);
          result+=tex*(.08+.49*rim)*(.48+.52*clamp(lit.g,0.,1.));
          result+=vec3(1.55,.29,.023)*heat+vec3(.35,.48,.14)*heat*heat*heat;
        #endif
        float mist = 1. - exp(-mix(.0028,.0019,dorm.x)*d*d);
        vec3 fog=mix(vec3(.066,.142,.156),vec3(.035,.068,.085),dorm.x)*power;
        if(hospital>.5)fog=vec3(.036,.065,.081)*power;
        result = mix(result,fog,mist*.88);
        // A passing shadow across nearby surfaces, never a second actor.
        if (shadowPass >= 0. && mode != 4.) {
          vec2 projected = eye.xy / max(0.1,-eye.z);
          float offset = projected.x - mix(-1.8,1.8,shadowPass);
          float head = length(vec2(offset, projected.y-.07));
          float shape = min(head, max(abs(offset)*.62, projected.y+.19));
          result *= .44+.56*smoothstep(.09,.24,shape);
        }
        if(blind > .5) {
          float delta = pulse.z - distance(pos.xz, pulse.xy);
          float echo = pulse.w * smoothstep(-.45,.5, delta);
          float shade = dot(result,vec3(.29,.57,.14));
          float near = 1.-smoothstep(2.6,5.5,actorDist);
          float band = pulse.w * (exp(-abs(delta)*1.8) + .62*exp(-abs(delta-2.1)*3.)
                       + .29*exp(-abs(delta-4.3)*4.));
          float voiceEcho=0., voiceBand=0.;
          for(int i=0;i<4;i++){
            vec4 v=voicePulses[i];
            float voiceLevel=hospital>.5?hospital+9.:dorm.x>.5?clamp(floor((worldPos.y+.15)/3.8)+3.,1.,4.):lower;
            if(v.w<=0. || abs(voiceLevel-voiceFloors[i])>.5)continue;
            float dist=distance(pos.xz,v.xy);
            float mask=v.w*(1.-smoothstep(v.z*.55,v.z,dist));
            voiceEcho=max(voiceEcho,mask);
            voiceBand=max(voiceBand,mask*pow(.5+.5*cos(dist*5.-time*10.),5.));
          }
          shade = mix(.052,shade*1.22+.061,max(max(near,echo),voiceEcho));
          result = vec3(shade + echo*.14 + band*.65 + voiceEcho*.14 + voiceBand*.16);
        }
        if(ghostSight>.5&&actorVision<.5){
          // Same scene lighting, surface color and atmosphere as a human;
          // only fade at the outer edge of the 50m player-hunter view.
          float limit=smoothstep(${(HUNTER_VISUAL_RANGE-1).toFixed(1)},${HUNTER_VISUAL_RANGE.toFixed(1)},actorDist);
          result=mix(result,fog,limit);
        }
        // A contact shadow is painted onto real opaque floor fragments,
        // not a glowing marker or a floating plane. Walls and objects
        // retain their ordinary depth and lighting. Stair tread tops are
        // included; the height tolerance covers the discrete step height.
        // Include concrete/plaster B1 and rooftop slabs, not just tile.
        if((cloakShadow.w>0.||cloakShadow2.w>0.) && norm.y>.85 && (mode==2.||mode==0.||mode==3.)){
          for(int mark=0;mark<2;mark++){
            vec4 shadow=mark==0?cloakShadow:cloakShadow2;
            if(shadow.w>0. && abs(worldPos.y-shadow.z)<.13){
              vec2 delta=(worldPos.xz-shadow.xy)/vec2(.53,.48);
              float edge=length(delta)+.065*sin(delta.x*7.+delta.y*4.);
              float contact=1.-smoothstep(.10,1.,edge);
              result*=1.-shadow.w*contact*contact;
            }
          }
        }
        #ifdef BLACKOUT_BODY
          if(veil.w>0.){
            // An uneven burning edge climbs from the torn hem to the
            // eyes. Reverse the same field to reform the hood first.
            vec3 q=worldPos-veil.xyz;
            vec2 at=vec2(q.x+.59*q.z,q.y);
            float billow=texture2D(sootMap,at*1.57).b;
            float speck=texture2D(sootMap,at*3.55).a;
            float d=q.y+.75*(billow-.5)+.23*(speck-.5)+.32-veil.w*3.25;
            if(d<0.)discard;
            float line=1.-smoothstep(0.,.115,d);
            result+=vec3(1.44,.31,.034)*line*line*(.32+speck);
          }
        #endif
        #ifdef DORM_WET
          float grazing=pow(1.-clamp(dot(norm,normalize(cameraPosition-worldPos)),0.,1.),2.);
          float ripple=.5+.5*sin(uv.y*69.+sin(uv.x*44.));
          result+=lit*(.07+.42*grazing)*(.53+.47*ripple);
          gl_FragColor=vec4(result*exposure,texture2D(image,uv).a);
        #else
          #ifdef BLACKOUT_BODY
            // Whole-body spectral fade. Every surface follows the same
            // time envelope, with a very faint cool edge at grazing angles.
            float amount=smoothstep(0.,1.,wholeVeil);
            float veilRim=pow(1.-abs(dot(normalize(norm),normalize(cameraPosition-worldPos))),2.8);
            float alpha=mix(1.,.035+.11*veilRim,amount);
            vec3 spectral=vec3(.22,.29,.32)*(.3+.7*veilRim);
            gl_FragColor=vec4(mix(result*exposure,spectral,amount),alpha);
          #else
            gl_FragColor = vec4(result*exposure,1.);
          #endif
        #endif
      }`,
  });
}
