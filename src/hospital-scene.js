import * as T from "three";
import { B,F1,F2,ROOF,hospitalPlans,outlines,levelCode,cores,grounds,pad,devicePose,elevation,ceiling,hospitalFeeds } from "./hospital-plan.js";
import { currentTasks,escapeTasks } from "./hospital.js";

const PI=Math.PI,sides=[-1,1],dark=0x18262a,steel=0x8caaa9,ivory=0xd7d8be,red=0xa23427,teal=0x236058;
const arc=(r,t,n=24)=>new T.TorusGeometry(r,t,5,n);
function furnishings(b,floor,{kind,x,z,w,d,dir,variant}){
  const {box,part,ball,wire}=b;
  const block=(u,y,v,a,h,c,color,mat="plain",angle=0)=>box(x+u,y,z+v*dir,a,h,c,mat,color,angle);
  const wheel=(u,v,r)=>part(new T.CylinderGeometry(r,r,.13,12),x+u,r,z+v,"plain",0x161b1e,0,PI/2);
  const lamp=(u,y,v,a,h,c,color)=>block(u,y,v,a,h,c,color,"neon");
  switch(kind){
    case "tree":
      block(0,2,0,.49,4,.46,0x433929);
      for(const s of sides)ball(s*.64,4.16+s*.5,.07,1.83,2.13,1.81,"plaster",0x244234);
      break;
    case "booth":
      block(0,1.52,0,w,3.04,d,teal,"plaster");
      block(0,1.84,0,w+.1,1.13,d+.09,0x192531);
      block(0,3.1,0,w+.43,.21,d+.42,steel);
      break;
    case "scanner":
      part(arc(.78,.26,32),x,1.11,z,"plain",ivory);
      block(0,.58,0,1,.71,2.36,steel);
      block(0,.96,0,.92,.12,2.37,ivory);
      break;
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
      const van=kind==="ambulance",paint=van?ivory:[0x426273,0x815648,0x939f9b][variant||0];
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
      if(variant===1){block(0,1.47,.81,2.12,.86,2.65,paint);block(0,1.94,.08,2.14,.11,3.57,paint);}
      if(variant===2)block(0,1.51,1.37,2.15,.74,1.31,0x20252b);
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
      block(0,ceiling(floor)/2,0,w,ceiling(floor),d,0x827d6a,"plaster");
      for(let i=0;i<4;i++)block(0,.52+i*.22,0,w+.02,.17,d+.02,i%2?dark:0xdca939);
      break;
    case "tank":
      part(new T.CylinderGeometry(1.96,2,2.9,16),x,1.48,z,"plain",steel);
      for(const y of [.1,.39,1.2,2.1,2.88])part(arc(2.0,.039),x,y,z,"plain",dark,0,0,PI/2);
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

// Shared meshes are batched by 20 m zones. Build one full model per type
// and instance its material batches. Distant furniture falls back to silhouettes.
function fixtures(group,plan,floor,build){
  const assets=new Map(),cells=new Map();
  for(const p of plan.props){
    if(["stairwell","lift","ramp"].includes(p.kind))continue;
    const key=[p.kind,p.w,p.d,p.dir,p.variant].join("/");
    const zone=[Math.floor(p.x/20),Math.floor(p.z/20)].join("/");
    if(!cells.has(zone))cells.set(zone,{x:Math.floor(p.x/20)*20+10,z:Math.floor(p.z/20)*20+10,items:new Map()});
    const items=cells.get(zone).items;if(!items.has(key))items.set(key,[]);
    items.get(key).push(p);
  }
  const matrix=new T.Matrix4();
  for(const cell of cells.values()){
    const detail=new T.Group(),simple=new T.Group(),lod=build(simple);
    group.add(detail,simple);Object.assign(cell,{detail,simple});
    for(const [key,items] of cell.items){
      if(!assets.has(key)){
        const model=new T.Group(),b=build(model);
        furnishings(b,floor,{...items[0],x:0,z:0});b.finish();assets.set(key,model);
      }
      for(const mesh of assets.get(key).children){
        const copies=new T.InstancedMesh(mesh.geometry,mesh.material,items.length);
        items.forEach((p,i)=>copies.setMatrixAt(i,matrix.makeTranslation(p.x,0,p.z)));
        detail.add(copies);
      }
      for(const p of items){
        const h=({car:1.6,ambulance:2.4,bed:.85,shelf:2.2,tank:3,tree:5,pillar:ceiling(floor),unit:1.65})[p.kind]||1;
        lod.box(p.x,h/2,p.z,p.w,h,p.d,"plain",p.kind==="bed"?ivory:steel);
      }
    }
    lod.finish();
  }
  return (p,range)=>{
    for(const c of cells.values()){
      const d=Math.hypot(c.x-p.x,c.z-p.z);
      c.detail.visible=d<range;c.simple.visible=!c.detail.visible&&d<55;
    }
  };
}
function slab(outline,holes,ceilingFace){
  const s=ceilingFace?1:-1;
  const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,s*z)));
  for(const {x,z,w,d} of holes)shape.holes.push(new T.Path([[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>new T.Vector2(x+i*w/2,(z+j*d/2)*s))));
  return new T.ShapeGeometry(shape);
}
export function hospitalLevel(floor,build,sign,glow){
  const group=new T.Group(),b=build(group),{box,part,wire}=b,plan=hospitalPlans[floor];
  group.position.y=elevation(floor);
  const roof=floor===ROOF,parking=floor===B,h=ceiling(floor);
  const accent=[0xe7a948,0x79d1be,0x99badd,0xef8051][floor-B];
  const plate=(text,x,y,z,w,h,angle=0,bg="#123e3a",ink="#e5ffed")=>{
    part(new T.PlaneGeometry(w,h),x,y,z,sign(text,bg,ink),0xffffff,angle);
  };
  const shafts=plan.props.filter(p=>p.kind==="stairwell"||p.kind==="lift");
  const ramps=plan.props.filter(p=>p.kind==="ramp");
  const ground=floor===F1?grounds:outlines[floor];
  part(slab(ground,parking?[]:floor===F1?[...shafts,...ramps]:shafts,false),0,0,0,parking||roof?"plaster":"tile",parking?0x787672:roof?0x879baa:0xdaece5,0,0,-PI/2);
  if(!roof)part(slab(outlines[floor],parking?[...shafts,...ramps]:shafts,true),0,h-.025,0,"plaster",0xb8c9c3,0,0,PI/2);
  for(const w of plan.walls){
    const H=w.fence?3:w.cover?2.15:w.edge&&roof?1.1:h;
    if(w.window){
      box(w.x,.5,w.z,w.w,1,w.d,"wall");
      box(w.x,4.1,w.z,w.w,1.4,w.d,"wall");
      continue;
    }
    box(w.x,H/2,w.z,w.w,H,w.d,parking||roof?"plaster":"wall",floor===F2?0xc3cee4:0xffffff,w.angle);
    box(w.x,H===1.1?1.12:.89,w.z,w.w+.03,.093,w.d+.065,"plain",H===1.1?dark:accent,w.angle);
    if(!w.edge)box(w.x,.115,w.z,w.w+.02,.16,w.d+.03,"plain",dark);
  }
  const setDetail=fixtures(group,plan,floor,build);
  const theatreLights=[],doors=[],signs=[];
  for(const r of plan.rooms){
    if(r.style==="lobby")continue;
    const {x,z,dir,name,front}=r;
    if(roof)box(x,h,z,r.w+.23,.16,r.d+.24,"plaster");
    const width=name==="ฉุกเฉิน"?2.4:r.style==="bed"?1.55:1.52;
    for(const s of sides)box(x+s*width/2,1.18,front,.089,2.36,.24,"plain",teal);
    box(x,(h+2.34)/2,front,width+.04,h-2.34,.2,"wall");
    box(x,2.76,front,2.47,.7,.24,"plain",dark);
    plate(name,x,2.76,front-dir*.13,2.42,.67,dir>0?PI:0);
    box(x,2.39,front-dir*.14,2.37,.036,.06,"neon",accent);
    box(x,h-.19,z,1.84,.14,.32,"plain",dark);
    box(x,h-.27,z,1.76,.03,.25,"neon",r.id%3?0x81b5a7:0xc29e69);
    for(let i=0;i<5;i++)box(x+Math.sin(i*1.71)*1.35,.008+i*.001,z+Math.cos(i*3.1)*1.19,.29,.006,.38,"plain",i%2?ivory:0x7f7962,i*1.26);
    if(r.id%4===1)wire([[x-1,h,z],[x-.5,h-1.05,z-.55],[x+.44,h-1.43,z],[x+1.1,h+.1,z+.11]],.024,dark);
    if(r.style==="surgery"){
      const x0=x-r.w/2+1.24;
      box(x0,(h+2.7)/2,z,.055,h-2.7,.055,"plain",steel);
      part(new T.CylinderGeometry(.42,.56,.22,12),x0,2.68,z,"plain",ivory);
      for(let i=0;i<6;i++)box(x0+.28*Math.cos(i*PI/3),2.55,z+.28*Math.sin(i*PI/3),.14,.05,.14,"neon",ivory);
      theatreLights.push([r.id,glow(group,x0,2.53,z,3,3,0xc4ffe6,.68)]);
      box(x+1.43,1.31,front-dir*.14,.24,.35,.14,"plain",steel);
      box(x+1.43,1.34,front-dir*.22,.11,.15,.04,"neon",0x78c1ae);
    }
    if(r.style==="morgue"){
      for(const s of sides)for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        const u=x+s*(2.32+1.29*i);
        box(u,.52+j*.83,z-4.4,1.24,.78,.96,"plaster",steel);
        box(u,.54+j*.83,z-3.9,.43,.056,.05,"plain",dark);
      }
    }
  }
  // Each pair of flights is built once in world coordinates. The upper
  // and lower slabs have matching holes at exactly the same four cores.
  for(const {x,z,dir,id} of cores){
    for(const s of sides)box(x+s*2.8,h/2,z+dir*3.5,.17,h,7,"wall");
    box(x,h/2,z+dir*7,5.7,h,.18,"wall");
    box(x,h-.47,z,5.7,.94,.16,"plain",dark);
    plate("STAIRS  "+id+"  ·  "+levelCode(floor),x,h-.44,z-dir*.094,4,.76,dir>0?PI:0);
    box(x,1.1,z+dir*2,.13,2.2,4,"plain",teal);
    if(!parking)box(x+1.35,-.06,z+dir*.34,2.7,.12,.69,"tile");
    if(!roof){
      const n=Math.round(h/.34),rise=h/(2*n),run=4/n;
      for(let j=0;j<n;j++)for(const s of sides){
        const y=(s<0?j+1:2*n-j-1)*rise,at=z+dir*(j+.5)*run;
        box(x+s*1.36,y-rise/2,at,2.66,rise,run+.01,"plaster",steel);
        box(x+s*1.36,y+.008,at-dir*run*.4,2.66,.015,.053,"plain",0xffc074);
      }
      box(x,h/2-.09,z+dir*5.5,5.6,.18,3,"plaster");
      box(x,h/2+1.9,z+dir*6.85,2,.06,.08,"neon",accent);
      for(const s of sides)wire([[x+s*2.55,(s<0?0:h)+.93,z],[x+s*2.55,h/2+.93,z+dir*4],[x+s*2.55,h/2+.93,z+dir*6]],.044,ivory);
    }
    if(roof||parking){
      const offset=roof?-1.37:1.37;
      box(x+offset,1.4,z+dir*.1,2.69,2.8,.19,"wall");
      box(x,h,z+3.45*dir,5.8,.12,7.4,"plaster");
    }
  }
  for(const q of plan.ports){
    const {x,z,dir:s,kind}=q;
    if(kind==="vent"){
      box(x+s*.54,.56,z,.08,1.09,1.46,"plain",steel);
      box(x+s*.48,.56,z,.038,.93,1.3,"plain",dark);
      for(let i=0;i<7;i++)box(x+s*.45,.16+i*.13,z,.06,.038,1.23,"plain",steel);
      box(x+s*.43,1.08,z,.034,.046,.85,"neon",0x5ff5cd);
      plate("VENT",x+s*.42,1.33,z,.87,.29,-s*PI/2);
    }else if(kind==="stairs"){
      plate((q.to>floor?"▲ ":"▼ ")+levelCode(q.to),x,2.64,q.core.z-s*.12,1.37,.54,s>0?PI:0);
      box(x,2.63,q.core.z-s*.08,1.45,.6,.03,"plain",dark);
    }else if(kind==="lift"){
      box(x,h/2,26.63,3.6,h,.15,"plaster",steel);
      for(const side of sides){
        box(x+side*1.76,h/2,25.3,.13,h,2.7,"plaster",steel);
        box(x+side*1.56,1.26,24,.43,2.52,.18,"plain",teal);
        const leaf=new T.Group(),half=build(leaf);
        half.box(0,1.26,0,1.33,2.52,.11,"plaster",steel);
        half.box(0,1.05,0,1.33,.06,.16,"plain",ivory);
        half.finish();group.add(leaf);
        doors.push({q,side,leaf});
      }
      box(x,(h+2.52)/2,24,3.6,h-2.52,.2,"plain",dark);
      plate(q.name+" · "+levelCode(floor),x,2.95,23.88,2.74,.59,PI);
      for(let i=0;i<4;i++){
        const pos=x-.87+i*.58;
        plate(levelCode(B+i),pos,2.41,23.82,.48,.27,PI,"#111515");
        const led=glow(group,pos,2.29,23.74,.43,.27,0xff7630,1);signs.push({id:q.id,floor:B+i,led});
      }
      box(x,2.42,23.88,2.4,.28,.07,"plain",dark);
      if(roof)box(x,h,25.3,3.72,.16,2.86,"plaster");
    }
  }
  if(!roof)for(const z of [0,21.6,-22]){
    for(let x=-45;x<=45;x+=5){
      box(x,h-.19,z,.48,.17,2.16,"plain",dark);
      for(const s of sides)box(x+s*.11,h-.29,z,.093,.03,2.1,"neon",x%3?0xb4d7c9:0xce573d);
    }
    for(const s of sides)box(0,.011,z+1.63*s,79,.013,.077,"plain",accent);
    for(let j=0;j<3;j++)box(0,h-.22-j*.105,z-1.85,88,.087,.087,"plain",j?steel:red);
    for(let i=0;i<36;i++)box(-43+i*2.45,h-.26,z-1.85,.033,.53,.13,"plain",dark);
    for(const s of sides){
      const x=10*s;
      box(x,2.97,z,.12,.62,3.89,"plain",dark);
      for(const k of sides)plate("STAIRS  ·  "+levelCode(floor)+"  ·  LIFT",x+.073*k,2.97,z,3.8,.56,k*PI/2);
    }
  }
  const ripple=[];
  if(parking){
    for(const bay of plan.bays)for(const s of sides)box(bay.x+s*1.3,.009,bay.z,.075,.014,5.2,"plain",ivory);
    for(const q of plan.pools){
      part(new T.CircleGeometry(1.95,32),q.x,.017,q.z,"plain",0x293f47,0,0,-PI/2);
      const g=new T.Group(),c=build(g);c.part(arc(.83,.018),0,.028,0,"plain",ivory,0,0,PI/2);c.finish();
      g.position.set(q.x,0,q.z);group.add(g);ripple.push(g);
    }
    box(0,1.55,39.78,5,3.1,.22,"plaster",steel);
    for(let i=0;i<18;i++)box(0,.18+i*.16,39.63,5,.04,.07,"plain",dark);
    plate("P  ·  EXIT",0,3.45,39.58,3,.57,PI);
    for(const {x} of ramps){
      box(x,2,0,7,.14,28.28,"plaster",steel,0,0,-Math.atan2(4,28));
      for(const s of sides)box(x+s*3.5,2.7,0,.21,1.4,28.28,"plaster",ivory,0,0,-Math.atan2(4,28));
    }
  }
  const entrance=new T.Group();group.add(entrance);
  if(floor===F1){
    const glass=build(entrance);
    glass.box(0,1.39,40,6,2.78,.23,"window");
    glass.box(0,1.28,39.84,6,.08,.09,"plain",steel);glass.finish();
    box(0,3.8,40,6,2,.27,"plain",dark);
    plate("HOSPITAL   ·   03:33",0,3.74,40.16,5,.87);
    plate("ทางออก  ·  EXIT",0,3.42,39.84,4,.77,PI);
    for(const s of sides){
      box(3*s,1.67,40,.25,3.34,.31,"plain",steel);
      box(1.47*s,3.82,5.2,.04,1.96,.04,"plain",steel);
      box(0,2.94,5.2,3.6,.71,.16,"plain",dark);
      plate("ประชาสัมพันธ์",0,2.94,5.2+s*.105,3.45,.68,s>0?0:PI);
      for(const z of [-40,40])for(let j=1;j<7;j++){
        const x=s*(7+5.4*j);
        box(x,2.1,z+Math.sign(z)*.16,4,2.35,.07,"window",0x597377);
        for(const k of sides)box(x+k*.84,2.1,z+Math.sign(z)*.21,.065,2.35,.07,"plain",steel);
      }
      for(const x of [-60,60])box(x,.012,0,6,.02,100,"plaster",0x596461);
      box(0,.012,s*47,124,.02,7,"plaster",0x606864);
      for(let i=-4;i<=4;i++){
        const x=i*13;
        box(x,2.7,s*52,.14,5.4,.14,"plain",dark);
        box(x,5.42,s*52,1.3,.1,.46,"neon",0xd1bd77);
      }
    }
    for(const [w,H] of [[1.08,.29],[.29,1.08]])box(0,2,5.05,w,H,.11,"neon",0xe04d34);
    for(let i=0;i<13;i++)box(2.74+Math.sin(i*1.65)*.13,.014,5-i*.5,.128,.01,.25,"plain",0x71372e,i%2?.35:-.2);
    wire([[-1.9,4.76,5],[-1.6,3.12,5],[-2,2.87,4.7],[-2.1,1.2,4.9]],.023,dark);
    for(const [x,z,a,name] of [[0,59.7,PI,"ประตูหลัก"],[-69.7,-10,PI/2,"ฉุกเฉิน"]]){
      box(x,1.5,z,7.5,3,.23,"plaster",steel,a);
      plate(name,x+Math.sin(a)*.2,2.35,z+Math.cos(a)*.2,3.4,.74,a);
    }
  }
  if(roof){
    part(arc(13.7,.16,72),pad.x,.026,pad.z,"plain",0xf2bd62,0,0,PI/2);
    for(const s of sides)box(pad.x+3.67*s,.02,pad.z,1.68,.03,11,"plain",ivory);
    box(pad.x,.021,pad.z,7,.03,1.66,"plain",ivory);
    for(let i=0;i<20;i++){
      const x=pad.x+14*Math.sin(i*PI/10),z=pad.z+14*Math.cos(i*PI/10);
      box(x,.13,z,.24,.24,.24,"neon",0xff532e);glow(group,x,.23,z,1.8,1.8,0xff4523,.72);
    }
    for(const s of sides){
      box(36*s,6,-12,.18,12,.18,"plain",steel);
      for(let i=0;i<6;i++)box(36*s,7+i,-12,3-.42*i,.064,.065,"plain",steel);
      box(36*s,12.4,-12,.25,.3,.25,"neon",0xe34337);
      glow(group,36*s,12.4,-12,2.5,2.5,0xff4b2a,.9);
    }
  }
  if(roof||floor===F1)for(let i=0;i<52;i++){
    const a=i*PI/26,x=Math.sin(a)*83,z=Math.cos(a)*74,H=9+Math.sin(i*2.73)*6;
    box(x,H/2-1,z,7,H+2,6,"plain",0x142333);
    for(let j=0;j<7;j++)box(x*.953+Math.sin(j*4),H-j*.75,z*.948,.46,.31,.37,"neon",j%3?0x436671:0xbb7945);
  }
  const rain=new T.Group();group.add(rain);
  if(roof||floor===F1){
    const points=[];
    for(let i=0;i<640;i++){
      const x=Math.sin(i*31.71)*14,z=Math.cos(i*3.89)*14,y=-3+13*((i*.618)%1);
      points.push(x,y,z,x+.035,y+.172,z);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
    rain.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xbcdbef,transparent:true,opacity:.28,depthWrite:false})));
  }
  const devices=plan.devices.map(q=>{
    const obj=new T.Group(),part=build(obj);
    if(q.kind==="glass"){
      obj.add(new T.Mesh(new T.BoxGeometry(4,2.42,.12),new T.MeshBasicMaterial({transparent:true,opacity:.29,color:0x75bcc2,depthWrite:false})));
      obj.children[0].position.y=2.18;
      for(const s of sides)box(q.x+s*.97,2.2,q.z,.043,2.4,.16,"plain",steel);
    }else if(q.kind==="push"){
      furnishings(part,floor,{...q,kind:"cart",x:0,z:0});
      for(const s of sides)part.box(.68*s,.19,0,.28,.38,.6,"plain",dark);
    }else furnishings(part,floor,{...q,x:0,z:0});
    part.finish();group.add(obj);return {obj,q};
  });
  const supplies=[];
  for(const q of plan.spots){
    if(q.kind==="supply"||q.kind==="heal"){
      const obj=new T.Group(),m=build(obj);m.box(0,.16,0,.43,.32,.29,"plain",q.kind==="heal"?red:teal);
      m.box(0,.33,0,.35,.04,.06,"neon",ivory);m.box(0,.33,0,.064,.044,.23,"neon",ivory);
      m.finish();group.add(obj);obj.position.set(q.x,0,q.z);supplies.push({obj,q});
    }
  }
  for(const q of hospitalFeeds.filter(q=>q.floor===floor)){
    box(q.x,3.19,q.z,.053,.82,.053,"plain",steel);
    box(q.x,2.83,q.z,.31,.23,.47,"plain",dark,q.yaw);
    box(q.x,2.68,q.z,.08,.055,.08,"neon",red);
  }
  b.finish();
  const lights=Array.from({length:10},()=>{
    const mark=new T.Group(),m=build(mark);
    m.part(new T.OctahedronGeometry(.147),0,0,0,"neon",0xffc65a);
    glow(mark,0,0,0,1.2,1.2,0xffbd38,.78);m.finish();group.add(mark);return mark;
  });
  return {group,update(game,t,viewer,range){
    setDetail(viewer,range);
    rain.visible=viewer.floor===floor&&(roof||floor===F1&&(Math.abs(viewer.x)>51||Math.abs(viewer.z)>41));
    if(rain.visible)rain.position.set(viewer.x,1.8-(t*8)%4,viewer.z);
    const state=game.hospital;
    for(const {obj,q} of devices){
      const pose=devicePose(q,state);
      obj.visible=!state.used.includes(q.id);
      if(q.kind==="curtain")obj.scale.x=pose.w/q.w;
      const at=obj.position.x||pose.x;
      obj.position.set(at+(pose.x-at)*.18,0,pose.z);
    }
    entrance.visible=!!state.closed.front;
    for(const [id,lamp] of theatreLights)lamp.visible=!!state.lights[id];
    for(const obj of ripple)obj.scale.setScalar(.37+(t*.7)%1.55);
    for(const {obj,q} of supplies)obj.visible=!state.used.includes(q.id);
    const riders=[game.ghost,game.partner,...Object.values(game.players)].map(p=>p?.transit).filter(a=>a?.kind==="lift");
    for(const {q,side,leaf} of doors){
      const ride=riders.find(a=>a.car===q.id&&Math.abs(a.y-elevation(floor))<.1);
      leaf.position.set(q.x+side*(.67+(ride?.open||0)*1.25),1e-3,24);
    }
    for(const {id,floor,led} of signs)led.visible=game.installed>=2&&state.cars[id]===floor;
    const tasks=viewer?.job?[...currentTasks(game,viewer),...escapeTasks(state)].filter(q=>q.floor===floor):[];
    for(const [i,mark] of lights.entries()){
      const q=tasks[i];mark.visible=!!q;
      if(q){mark.position.set(q.x,1.46+.09*Math.sin(t*3),q.z);mark.rotation.y=t*2;}
    }
  }};
}
// Only the duct is a cutaway. The lift car moves inside the hospital scene.
export function travelShot(build,sign){
  const scene=new T.Scene(),tunnel=new T.Group(),cab=new T.Group();
  scene.background=new T.Color(0x020606);
  scene.add(tunnel);
  const duct=build(tunnel),lift=build(cab);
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

    lift.box(s*1.34,1.6,-.43,.08,3.2,2.43,"plaster",steel);
    lift.box(s*1.27,1,-.43,.05,.08,2.43,"plain",ivory);
    const door=new T.Group(),leaf=build(door);
    leaf.box(0,1.45,0,1.33,2.9,.08,"plaster",steel);
    leaf.box(-s*.65,1.45,.052,.035,2.9,.04,"plain",dark);
    leaf.box(0,.83,.052,1.29,.047,.04,"plain",teal);
    leaf.finish();cab.add(door);doors.push(door);
  }
  duct.box(0,.54,-9,1.22,1.1,.06,"neon",0x8bc4a9);
  for(let i=0;i<8;i++)duct.box(0,.08+i*.135,-8.89,1.2,.085,.06,"plain",dark);
  lift.box(0,0,-.43,3,.08,2.43,"tile");lift.box(0,3,-.43,3,.08,2.43,"plain",dark);
  lift.box(0,1.56,.77,2.7,3.12,.12,"plaster",steel);
  lift.box(0,2.6,-1.5,2.62,.72,.12,"plain",dark);
  const indicators=[];
  for(let i=0;i<4;i++){
    const m=new T.Mesh(new T.BoxGeometry(.27,.053,.013),new T.MeshBasicMaterial({color:0xff843c}));
    m.position.set(-.81+i*.54,2.38,-1.41);cab.add(m);indicators.push(m);
    lift.part(new T.PlaneGeometry(.46,.32),-.81+i*.54,2.61,-1.42,sign(levelCode(i+B),"#1a2220","#eeffea"));
  }
  duct.finish();lift.finish();
  return {scene,cab,pose(camera,p,u){
    const a=p.transit,v=1-a.remaining/a.duration,phase=v*PI*6;
    if(a.kind==="lift"){
      cab.visible=a.remaining>=.6&&a.duration-a.remaining>=a.wait+.6;
      cab.position.set(a.end.x,a.y??elevation(p.floor),25.76);
      doors.forEach((door,i)=>door.position.set((i?1:-1)*(.668+1.35*(a.open||0)),0,-1.65));
      indicators.forEach((m,i)=>m.visible=i+B===Math.round(p.floor+v*(a.end.floor-p.floor)));
      return;
    }
    u.lamp.value=1.25;u.power.value=.35;u.blind.value=u.ghostSight.value=0;
    u.exposure.value=1.65*Math.min(1,v*10,(1-v)*10);
    const z=.7-8.44*v;
    camera.position.set(.033*Math.sin(phase),.425+.037*Math.cos(phase*2),z);
    camera.rotation.set(-.24-.084*Math.sin(phase),0,.026*Math.sin(phase),"YXZ");
    hands.forEach((hand,i)=>{
      const t=phase+i*PI;
      hand.position.set((i?1:-1)*.238,.124+.06*Math.sin(t),z-.47-.161*Math.cos(t));
      hand.rotation.x=.35+.13*Math.sin(t);
    });
  }};
}
