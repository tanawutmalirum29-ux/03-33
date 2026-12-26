import * as T from "three";
import { B,F1,F2,ROOF,hospitalPlans,outlines,levelCode } from "./hospital-plan.js";
import { currentTasks } from "./hospital.js";

const PI=Math.PI,sides=[-1,1],dark=0x18262a,steel=0x8caaa9,ivory=0xd7d8be,red=0xa23427,teal=0x236058;
const arc=(r,t,n=24)=>new T.TorusGeometry(r,t,5,n);
function furnishings(b,floor,{kind,x,z,w,d,dir}){
  const {box,part,ball,wire}=b;
  const block=(u,y,v,a,h,c,color,mat="plain",angle=0)=>box(x+u,y,z+v*dir,a,h,c,mat,color,angle);
  const wheel=(u,v,r)=>part(new T.CylinderGeometry(r,r,.13,12),x+u,r,z+v,"plain",0x161b1e,0,PI/2);
  const lamp=(u,y,v,a,h,c,color)=>block(u,y,v,a,h,c,color,"neon");
  switch(kind){
    case "bed":
      for(const s of sides){
        for(const k of sides){
          wheel(.46*s,.96*k,.095);
          block(.46*s,.43,.96*k,.045,.64,.045,steel);
        }
        block(.51*s,.87,0,.04,.045,1.9,steel);
        block(0,.65,s*1.09,1,.53,.065,teal);
      }
      block(0,.51,0,1.1,.1,2.14,steel);
      block(0,.646,0,1,.18,2.1,ivory,"plaster");
      block(0,.75,-.34,1.025,.078,1.3,floor===F2?0x849992:0x537e85,"plaster");
      for(const v of [-.84,-.67,.23])block(0,.791,v,1.03,.015,.04,0x4b6d6b);
      ball(x,.77,z+.72*dir,.41,.093,.26,"plain",ivory);
      block(.54,1.34,.88,.024,1.7,.024,steel);
      block(.4,2.17,.88,.32,.023,.024,steel);
      block(.28,1.98,.88,.15,.31,.068,ivory);
      block(.28,1.91,.88,.153,.13,.07,0x934032);
      wire([[x+.28,1.86,z+.88*dir],[x+.28,1.38,z+.75*dir],[x+.44,.82,z+.25*dir]],.009,0xc8ae87);
      break;
    case "curtain":
      block(0,2.97,0,1.96,.04,.04,steel);
      for(let i=0;i<14;i++){
        const u=-.78+i*.12;
        block(u,2.82,0,.014,.28,.014,steel);
        block(u,1.47,0,.155,2.4-.055*Math.sin(i),.05,i%2?0x9cb7ac:0x5d867c,"wall",i%2?.61:-.61);
      }
      break;
    case "bench":
      for(const s of sides)block(s*w*.38,.22,0,.065,.44,d*.7,steel);
      for(let i=0;i<Math.round(w);i++){
        const u=-w/2+(i+.5)*w/Math.round(w);
        block(u,.46,0,.81,.095,.56,teal);
        block(u,.79,.27,.81,.61,.085,teal);
        block(u+.4,.63,.1,.04,.042,.49,steel);
      }
      break;
    case "cart":
    case "station":
      block(0,.49,0,w-.08,.92,d-.08,kind==="station"?0x608b89:ivory,"plaster");
      block(0,.99,0,w,.075,d,ivory);
      for(const s of sides)for(const y of [.25,.53,.81]){
        block(s*.44,y,-.37,.81,.23,.025,steel);
        block(s*.44,y+.04,-.398,.23,.028,.025,dark);
      }
      if(kind==="cart"){
        for(let i=0;i<6;i++){
          block(.5-i*.2,1.14,0,.11,.22,.1,i%2?ivory:0x69422b);
          block(.5-i*.2,1.265,0,.09,.04,.085,red);
        }
      }else{
        block(.43,1.12,.14,.1,.21,.12,steel);
        block(.43,1.39,.14,.79,.49,.15,dark);
        block(.43,1.39,.056,.7,.39,.018,0x102123);
        for(let i=0;i<23;i++){
          const pulse=[0,0,.055,-.09,.14,-.03,0,0,0,0,0,0][i%12];
          lamp(.12+i*.028,1.39+pulse,.044,.03,.018+Math.abs(pulse),.012,0x65d7ae);
        }
        block(.4,1.05,-.18,.76,.04,.22,dark);
        block(-.48,1.04,-.03,.57,.026,.39,0xa56a40,"plain",.18);
        block(-.5,1.06,-.04,.48,.016,.34,ivory,"plain",.12);
        for(let i=0;i<4;i++)block(-.51,1.07,.065-i*.053,.32,.005,.011,dark);
      }
      break;
    case "shelf":
      block(0,1.13,0,w,2.26,d,dark,"plaster");
      for(const s of sides){
        for(let j=0;j<5;j++){
          block(s*(w/2+.025),.31+j*.43,0,.11,.045,d,steel);
          for(let i=0;i<6;i++){
            const c=[0x6c8d88,ivory,0x925d42,0xb4aa7f][(i*7+j)%4];
            block(s*w/2,.49+j*.43,-.89+i*.31,.09,.29,.25,c);
            block(s*(w/2+.05),.55+j*.43,-.89+i*.31,.02,.043,.22,0x3a4849);
          }
        }
      }
      break;
    case "car":
    case "ambulance":{
      const van=kind==="ambulance",paint=van?ivory:x<0?0x426273:0x815648;
      block(0,.69,0,2.24,.78,4.87,paint,"plaster");
      block(0,1.28,.12,2.04,.74,3.1,0x182126);
      block(0,1.65,.12,2.09,.12,3.13,paint);
      for(const s of sides){
        block(s*1.04,1.3,.06,.06,.79,.12,paint);
        block(s*.76,.8,-2.44,.52,.17,.05,ivory);
        lamp(s*.8,.8,2.44,.42,.14,.05,0x992212);
        for(const k of sides){
          wheel(1.1*s,1.53*k,.39);
          part(new T.CylinderGeometry(.21,.21,.14,10),x+1.105*s,.39,z+1.53*k,"plain",steel,0,PI/2);
          block(1.53*s,.009,.5*k,.085,.016,4.78,0xd4bd83);
        }
      }
      block(0,.39,-2.45,2.28,.16,.12,dark);
      if(van){
        block(0,1.53,.87,2.25,1.77,3.09,ivory);
        block(0,1.13,.87,2.27,.24,3.1,red);
        for(const s of sides){
          lamp(s*.52,2.45,-.42,.86,.14,.28,s>0?0xd33224:0x227acc);
          block(1.14*s,1.8,.6,.04,.72,.23,red);
          block(1.14*s,1.8,.6,.04,.23,.72,red);
        }
      }
      break;
    }
    case "gate":
      block(0,1.55,0,w,3.1,d,dark);
      for(let j=0;j<26;j++)block(.38,.08+j*.117,0,.05,.08,d,steel);
      for(const s of sides)block(.5,.9,2.8*s,.24,1.8,.24,0xffb43b);
      break;
    case "pillar":
      block(0,1.68,0,w,3.36,d,0x827d6a,"plaster");
      for(let i=0;i<4;i++)block(0,.52+i*.22,0,1.02,.17,1.02,i%2?dark:0xdca939);
      break;
    case "lift":
      block(0,1.67,0,w,3.35,d,dark);
      for(const s of sides){
        block(s*.597,1.29,.66,1.17,2.58,.07,steel,"plaster");
        block(s*1.26,1.3,.67,.12,2.6,.11,teal);
        block(s*.62,1.12,.71,1.1,.04,.03,ivory);
      }
      block(1.5,1.31,.68,.19,.52,.07,steel);
      for(const s of sides)lamp(1.5,1.31+.11*s,.72,.07,.07,.03,0xff9c48);
      break;
    case "tank":
      part(new T.CylinderGeometry(1.19,1.22,2.9,16),x,1.48,z,"plain",steel);
      for(const y of [.1,.39,1.2,2.1,2.88])part(arc(1.21,.039),x,y,z,"plain",dark,0,0,PI/2);
      break;
    case "unit":
      block(0,.82,0,w,1.64,d,steel,"plaster");
      for(const s of sides){
        for(let i=0;i<11;i++)block(0,.25+i*.113,s*d/2,w*.88,.055,.048,dark);
        block(.45*s*w,1.66,0,.08,.06,d,dark);
      }
      part(arc(w*.35,.05),x,1.65,z,"plain",dark,0,0,PI/2);
      for(let j=0;j<3;j++)block(0,1.653,0,w*.69,.03,.11,dark,"plain",j*PI/3);
      break;
  }
}

export function hospitalLevel(floor,build,sign,glow){
  const group=new T.Group(),b=build(group),{box,part,wire}=b,plan=hospitalPlans[floor];
  const roof=floor===ROOF,parking=floor===B;
  const accent=[0xe7a948,0x79d1be,0x99badd,0xef8051][floor-B];
  const plate=(text,x,y,z,w,h,angle=0,bg="#123e3a",ink="#e5ffed")=>{
    part(new T.PlaneGeometry(w,h),x,y,z,sign(text,bg,ink),0xffffff,angle);
  };
  const shape=new T.Shape(outlines[floor].map(([x,z])=>new T.Vector2(x,-z)));
  part(new T.ShapeGeometry(shape),0,0,0,parking||roof?"plaster":"tile",parking?0x85847c:roof?0x708594:0xdaece5,0,0,-PI/2);
  if(!roof)part(new T.ShapeGeometry(new T.Shape(outlines[floor].map(([x,z])=>new T.Vector2(x,z)))),0,3.35,0,"plaster",0xb8c9c3,0,0,PI/2);
  for(const w of plan.walls){
    const h=w.edge&&roof?1.03:3.35;
    box(w.x,h/2,w.z,w.w,h,w.d,parking||roof?"plaster":"wall",floor===F2?0xc3cee4:0xffffff,w.angle);
    box(w.x,h===1.03?1.04:.89,w.z,w.w+.03,.093,w.d+.065,"plain",h===1.03?dark:accent,w.angle);
    if(!w.edge){
      box(w.x,.115,w.z,w.w+.02,.16,w.d+.03,"plain",dark);
      if(roof)box(w.x,3.35,w.z,w.w+.3,.16,w.d+.23,"plain",steel);
    }
  }
  for(const q of plan.props)furnishings(b,floor,q);
  for(const r of plan.rooms){
    const {x,z,dir,name}=r;
    if(Math.abs(x)>24||z>17)continue;
    if(roof)box(x,3.35,z,8.35,.14,10.35,"plaster");
    for(const s of sides)box(x+s,1.22,dir*3.5,.1,2.44,.31,"plain",teal);
    box(x,2.91,dir*3.5,2.1,.91,.24,"plain",dark);
    plate(name,x,2.81,dir*3.357,2,.59,dir>0?PI:0);
    box(x,2.46,dir*3.37,1.88,.037,.04,"neon",accent);
    box(x,3.22,z,1.76,.11,.3,"plain",dark);
    box(x,3.15,z,1.68,.03,.23,"neon",r.id%3?0x81b5a7:0xc29e69);
    // Aging patient charts, water marks and interrupted lifelines.
    for(let i=0;i<6;i++)box(x+Math.sin(i*1.71)*1.65,.008+i*.001,z+Math.cos(i*3.1)*1.19,.29,.006,.38,"plain",i%2?ivory:0x7f7962,i*1.26);
    if(r.id%2===1)wire([[x-1,3.36,z],[x-.5,2.55,z-.55],[x+.44,2.43,z],[x+1.1,3.34,z+.11]],.024,dark);
    if(floor===F2&&z>0&&r.id!==7){
      plate("BED  "+(197+r.id),x,1.94,dir*12.95,1.6,.49,PI,"#56261d");
      box(x,1.96,13.06,1.71,.62,.13,"plain",dark);
    }
  }
  plate("LIFT  /  "+levelCode(floor),0,2.91,-16.66,2.07,.51);
  for(const port of plan.ports){
    const {x,z,dir:s,kind}=port;
    if(kind==="vent"){
      box(x+s*.58,.56,z,.08,1.09,1.46,"plain",steel);
      box(x+s*.53,.56,z,.038,.93,1.3,"plain",dark);
      for(let i=0;i<7;i++)box(x+s*.499,.16+i*.13,z,.06,.038,1.23,"plain",steel);
      box(x+s*.48,1.08,z,.034,.046,.85,"neon",0x5ff5cd);
      plate("VENT",x+s*.49,1.33,z,.87,.29,-s*PI/2);
    }else if(kind==="stairs"){
      const face=-s*PI/2;
      box(s*23.75,1.45,z,.24,2.9,2.38,"plain",dark);
      box(s*23.6,1.18,z,.12,2.36,2.14,"plain",teal);
      box(s*23.5,1.04,z,.1,.1,1.78,"plain",steel);
      plate((port.to>floor?"▲ ":"▼ ")+levelCode(port.to),s*23.49,1.77,z,1.32,.6,face);
      box(s*23.51,2.58,z,.12,.097,1.77,"neon",0x8fe6b8);
      glow(group,s*23.37,2.58,z,2,1,0x79ffbb,.4);
    }
  }
  if(!roof){
    for(let x=-20;x<=20;x+=5){
      box(x,3.21,0,.46,.16,2.4,"plain",dark);
      for(const s of sides)box(x+s*.102,3.12,0,.094,.039,2.26,"neon",x%3?0xb4d7c9:0xce573d);
      glow(group,x,3,0,2.4,1.15,x%3?0x81ffea:0xff5231,.21);
    }
    for(const s of sides){
      box(0,.008,2.68*s,45,.009,.102,"plain",accent);
      for(let j=0;j<3;j++)box(0,3.21-j*.105,2.94*s,46,.087,.087,"plain",j?steel:red);
      for(let i=0;i<19;i++)box(-22+i*2.45,3.13,2.94*s,.033,.35,.13,"plain",dark);
      const x=8.4*s;
      box(x,2.72,0,.12,.59,3.88,"plain",dark);
      for(const k of sides)plate("←  STAIRS   "+levelCode(floor)+"   STAIRS  →",x+.073*k,2.72,0,3.8,.53,k*PI/2);
    }
    if(parking){
      plate("B1   /   EXIT",-30.99,2.45,-7.5,3.4,.78,PI/2,"#582815");
      for(let i=0;i<7;i++)box(-30+i,.018,-7.5,.27,.024,6,"plain",0xdbb258);
    }else{
      for(const s of sides){
        box(1.38*s,.015,-8.6,.08,.01,16,"plain",accent);
        box(s*.87,2.89,-2.7,.017,.85,.017,"plain",steel);
      }
      for(const s of sides)plate("↑  LIFT  ·  ลิฟต์",0,2.6,-2.7+.05*s,2.25,.55,s>0?0:PI,"#204b4a");
      box(0,2.6,-2.7,2.29,.6,.08,"plain",dark);
    }
  }
  if(floor===F1){
    for(const s of sides){
      box(3.4*s,1.39,24.79,3.5,2.78,.23,"window");
      box(3.4*s,1.28,24.57,3.5,.065,.1,"plain",steel);
      box(3.4*s,1.34,24.56,.084,2.68,.1,"plain",steel);
      box(2.7*s,3.23,20,2,.15,.39,"neon",0xa5d5c8);
    }
    box(0,2.18,24.78,3.24,2.25,.21,"plain",teal);
    for(const [w,h] of [[.82,.24],[.24,.82]])box(0,2.76,24.633,w,h,.06,"neon",0xf55443);
    plate("ห้องฉุกเฉิน",0,2.05,24.64,2.61,.58,PI);
    for(let i=0;i<16;i++){
      const x=2.6+Math.sin(i*1.65)*.13,z=22-i*.5;
      box(x,.012,z,.128,.01,.25,"plain",0x71372e,i%2?.35:-.2);
    }
    wire([[-1.9,3.37,22],[-1.6,2.12,22],[-2,1.87,21.7],[-2.1,1.2,21.9]],.023,dark);
  }
  if(roof){
    part(arc(5.5,.12,64),0,.026,17,"plain",0xf2bd62,0,0,PI/2);
    for(const s of sides)box(1.54*s,.02,17,.69,.03,5,"plain",ivory);
    box(0,.021,17,3,.03,.63,"plain",ivory);
    for(let i=0;i<12;i++){
      const x=5.6*Math.sin(i*PI/6),z=17+5.6*Math.cos(i*PI/6);
      box(x,.125,z,.16,.22,.16,"neon",0xff532e);glow(group,x,.23,z,1.6,1.6,0xff4523,.68);
    }
    for(const s of sides){
      box(17*s,7,-10,.17,9,.17,"plain",steel);
      for(let i=0;i<5;i++)box(17*s,7+i,-10,3-.42*i,.064,.065,"plain",steel);
      box(17*s,11.55,-10,.25,.3,.25,"neon",0xe34337);
      glow(group,17*s,11.6,-10,2.5,2.5,0xff4b2a,.9);
    }
    // Distant city silhouettes, navigation lights and rooftop silhouettes.
    for(let i=0;i<36;i++){
      const a=i*PI/18,x=Math.sin(a)*33,z=3+Math.cos(a)*33,h=4+Math.sin(i*2.73)*4;
      box(x,h/2-1,z,6,h+2,5,"plain",0x142333);
      for(let j=0;j<6;j++)box(x*.908+Math.sin(j*4),h-j*.75,z*.91,.46,.31,.37,"neon",j%3?0x436671:0xbb7945);
    }
  }
  b.finish();
  const points=plan.rooms.map(r=>r.station);
  if(roof)points.push({x:0,z:17});
  const lights=points.map(q=>{
    const mark=new T.Group(),m=build(mark);
    m.part(new T.OctahedronGeometry(.116),0,0,0,"neon",0xffd571);
    glow(mark,0,0,0,1.2,1.2,0xffbd38,.78);m.finish();
    group.add(mark);mark.position.set(q.x,1.5,q.z);return mark;
  });
  const powered=glow(group,0,2.91,-16.58,2.8,1.7,0x69ffdc,.52);
  return {group,update(game,t,viewer){
    powered.visible=game.installed>=2;
    const tasks=viewer?.job?currentTasks(game,viewer):[];
    for(const mark of lights){
      mark.visible=tasks.some(q=>q.floor===floor&&q.x===mark.position.x&&q.z===mark.position.z);
      mark.position.y=1.46+.09*Math.sin(t*3);mark.rotation.y=t*2;
    }
  }};
}

// A cut to a physical duct, lift car or service stair. Host time drives
// the whole shot, including the camera and hands. There is no steerable
// tunnel and the first and last frames return to the two fixed ports.
export function travelShot(build,sign){
  const scene=new T.Scene(),tunnel=new T.Group(),cab=new T.Group(),stairs=new T.Group();
  scene.background=new T.Color(0x020606);
  scene.add(tunnel,cab,stairs);
  const duct=build(tunnel),lift=build(cab),flight=build(stairs);
  const hands=[],doors=[];
  for(const s of sides){
    duct.box(s*.62,.56,-4,.06,1.15,11,"plaster",steel);
    duct.box(0,.55+s*.56,-4,1.28,.06,11,"plaster",steel);
    for(let i=0;i<13;i++){
      const z=1-i*.81;
      duct.box(.576*s,.54,z,.034,1.08,.065,"plain",dark);
      duct.box(0,.55+s*.506,z,1.17,.04,.065,"plain",dark);
      for(const y of [.18,.89])duct.box(.547*s,y,z,.03,.032,.03,"plain",ivory);
    }
    const hand=new T.Group(),arm=build(hand);
    arm.part(new T.CylinderGeometry(.065,.09,.47,8),0,0,.24,"plain",teal,0,0,PI/2);
    arm.ball(0,0,-.043,.065,.039,.091,"plain",0xcda079);
    for(let j=0;j<4;j++)arm.ball(s*(j-1.5)*.027,-.012,-.136,.014,.019,.064-j*.004,"plain",0xd1a37f);
    arm.ball(-s*.061,-.007,-.063,.021,.028,.048,"plain",0xc89672);
    arm.finish();tunnel.add(hand);hands.push(hand);

    lift.box(s*1.34,1.6,0,.08,3.2,4,"plaster",steel);
    lift.box(s*1.27,1,0,.05,.08,4,"plain",ivory);
    const door=new T.Group(),leaf=build(door);
    leaf.box(0,1.45,0,1.33,2.9,.08,"plaster",steel);
    leaf.box(-s*.65,1.45,.052,.035,2.9,.04,"plain",dark);
    leaf.box(0,.83,.052,1.29,.047,.04,"plain",teal);
    leaf.finish();cab.add(door);doors.push(door);
    flight.box(s*1.36,3,-2.5,.12,11,11,"wall");
    flight.box(s*1.21,2.93,-2.5,.065,.063,6.35,"plain",ivory,0,0,.65);
  }
  duct.box(0,.54,-9,1.22,1.1,.06,"neon",0x8bc4a9);
  for(let i=0;i<8;i++)duct.box(0,.08+i*.135,-8.89,1.2,.085,.06,"plain",dark);
  lift.box(0,0,0,3,.08,5,"tile");lift.box(0,3,0,3,.08,5,"plain",dark);
  lift.box(0,1.56,-2.2,2.7,3.12,.12,"neon",0x6f9c97);
  lift.box(0,2.6,-1.5,2.62,.72,.12,"plain",dark);
  const indicators=[];
  for(let i=0;i<4;i++){
    const m=new T.Mesh(new T.BoxGeometry(.27,.053,.013),new T.MeshBasicMaterial({color:0xff843c}));
    m.position.set(-.81+i*.54,2.38,-1.41);cab.add(m);indicators.push(m);
    lift.part(new T.PlaneGeometry(.46,.32),-.81+i*.54,2.61,-1.42,sign(levelCode(i+B),"#1a2220","#eeffea"));
  }
  for(let i=0;i<20;i++){
    flight.box(0,i*.19-.1,-i*.25,2.76,.2,.26,"plaster");
    flight.box(0,i*.19,-i*.25+.11,2.76,.02,.04,"plain",0xf5bb61);
  }
  for(const s of sides)flight.box(0,3.4,-2+s*4,2.7,12,.2,"wall");
  duct.finish();lift.finish();flight.finish();
  return {scene,pose(camera,p,u){
    const a=p.transit,v=1-a.remaining/a.duration,phase=v*PI*6;
    tunnel.visible=a.kind==="vent";cab.visible=a.kind==="lift";stairs.visible=a.kind==="stairs";
    u.lamp.value=.86;u.power.value=.25;u.blind.value=u.ghostSight.value=0;
    u.exposure.value=Math.min(1,v*10,(1-v)*10);
    if(tunnel.visible){
      const z=.7-8.44*v;
      camera.position.set(.033*Math.sin(phase),.425+.037*Math.cos(phase*2),z);
      camera.rotation.set(-.24-.084*Math.sin(phase),0,.026*Math.sin(phase),"YXZ");
      hands.forEach((hand,i)=>{
        const t=phase+i*PI;
        hand.position.set((i?1:-1)*.238,.124+.06*Math.sin(t),z-.47-.161*Math.cos(t));
        hand.rotation.x=.35+.13*Math.sin(t);
      });
    }else if(cab.visible){
      const opening=1-Math.min(1,v*5,(1-v)*5);
      doors.forEach((door,i)=>door.position.set((i?1:-1)*(.668+opening),0,-1.65));
      indicators.forEach((m,i)=>m.visible=i+B===Math.round(p.floor+v*(a.end.floor-p.floor)));
      camera.position.set(0,1.57+.046*Math.sin(v*PI*2),.64);camera.rotation.set(.1,0,0);
    }else{
      const up=a.end.floor>p.floor,t=up?v:1-v;
      camera.position.set(0,1.52+t*3.8+.053*Math.sin(phase*4),-4.8*t);
      camera.rotation.set(up?.27:-.79,up?0:PI,0,"YXZ");
    }
  }};
}
