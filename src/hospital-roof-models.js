// RF prototypes use metres. u is across the fascia, v increases from its
// public face to the wall. The fixture manager batches by prototype and cell.
import * as T from "three";
import {basementModel} from "./hospital-b1-models.js";
const PI=Math.PI,sides=[-1,1],coal=0x1d2d34,iron=0x44585e,steel=0x91a8ac,
  nickel=0xcbd2c6,paint=0xddd5b8,ochre=0xda9e43,rust=0xa05c37,red=0xb74234,
  blue=0x367ba1,teal=0x36796d,green=0x75e3ac;
export function roofModel(b,p){
  if(p.model==="locker")return basementModel(b,p);
  const {x,z,model:m,wallSide:s,dir}=p;
  const side=p.kind==="unit"&&p.roomName;
  const yaw=side?s*PI/2:0,W=side?p.d:p.w,D=side?p.w:p.d,F=-D/2;
  const pos=(u,y,v)=>side?[x+s*v,y,z-s*u]:[x+u,y,z+dir*v];
  const box=(u,y,v,w,h,d,c,rz=0,mat="plain")=>b.box(...pos(u,y,v),w,h,d,mat,c,yaw,rz);
  const pipe=(u,y,v,r,h,c,axis="y",n=10)=>b.part(new T.CylinderGeometry(r,r,h,n),...pos(u,y,v),"plain",c,yaw,axis==="x"?PI/2:0,axis==="z"?PI/2:0);
  const line=(points,r,c)=>b.wire(points.map(t=>pos(...t)),r,c);
  const skid=(h=.16)=>box(0,h/2,0,W,h,D,0x8b948d,0,"plaster");
  const slots=(u,y,v,w,n=6,step=.075)=>{
    box(u,y,v,w,n*step,.046,coal);
    for(let i=0;i<n;i++)box(u,y+(i-(n-1)/2)*step,v-.031,w-.035,.017,.042,steel);
  };
  const dial=(u,y,v,r=.14)=>{
    pipe(u,y,v,r,.084,iron,"z",14);
    pipe(u,y,v-.045,.83*r,.014,paint,"z",14);
    box(u+.15*r,y+.21*r,v-.058,.02,.92*r,.014,red,-.64);
  };
  const fan=(u,y,v,r)=>{
    pipe(u,y,v,r,.09,coal,"z",16);
    for(let j=0;j<4;j++)box(u,y,v-.053,r*1.72,r*.21,.027,steel,j*PI/4);
    pipe(u,y,v-.09,r*.20,.055,iron,"z");
    for(let j=-3;j<=3;j++)box(u,y+j*r*.23,v-.114,2*r*Math.sqrt(1-(j*.23)**2),.021,.021,nickel);
  };
  const rack=(u,w,h,c)=>{
    box(u,h/2+.12,.04,w,h,D-.08,c);
    for(const k of sides)box(u+k*(w/2-.05),h/2+.12,F,.055,h,.045,steel);
  };
  switch(m){
    case "truss":{
      skid(.48);
      for(const k of sides){
        box(0,.33,k*(D/2-.01),W,.17,.021,ochre);
        for(let i=-3;i<=3;i++)box(i*.23,.33,k*(D/2+.003),.095,.19,.015,coal,-.49);
        for(const j of sides){
          box(.64*k,.525,.64*j,.36,.09,.36,rust);
          box(.64*k,3.58,.64*j,.11,6.1,.11,steel);
          for(let i=0;i<5;i++){
            const tilt=(i%2?1:-1)*.808;
            if(j===1)box(0,1.16+i*1.2,.64*k,.067,1.745,.067,nickel,tilt);
            else b.box(x+.64*k,1.16+i*1.2,z,.067,1.745,.067,"plain",steel,PI/2,tilt);
          }
        }
      }
      for(let i=0;i<=5;i++)box(0,.58+i*1.2,0,1.4,.064,1.4,i%2?rust:iron);
      pipe(0,9.29,0,.096,5.42,steel);
      for(let i=0;i<5;i++){
        box(0,7.14+i,0,2.68-.39*i,.064,.072,nickel);
        box(0,7.14+i,0,.072,.064,2.1-.3*i,steel);
      }
      box(0,12.07,0,.24,.27,.24,red);
      break;
    }
    case "cistern":
      skid(.31);pipe(0,1.93,0,1.87,3.25,steel,"y",24);
      for(let n=0;n<6;n++)pipe(0,.51+n*.58,0,1.93,.105,n===0?rust:nickel,"y",24);
      pipe(0,3.59,0,1.79,.12,iron,"y",24);pipe(0,3.72,0,.53,.2,nickel);
      for(const k of sides)box(k*.29,1.96,1.93,.045,3.77,.054,rust);
      for(let i=0;i<11;i++)box(0,.38+i*.31,1.93,.59,.045,.06,steel);
      break;
    case "condenser":
      skid(.28);box(0,1.04,0,W-.09,1.52,D-.1,steel);
      for(const k of sides){
        pipe(0,1.81,k*.94,.82,.085,coal,"y",16);
        for(let i=0;i<4;i++)b.box(x,1.86,z+k*.94,1.52,.033,.16,"plain",iron,i*PI/4);
        for(let i=0;i<10;i++)box(0,.53+i*.115,k*1.966,2.64,.059,.063,iron);
      }
      break;
    case "patch":case "recorderBank":case "transmitter":case "scope":{
      skid();const n=m==="recorderBank"?2:3,a=W/n;
      for(let j=0;j<n;j++){
        const u=a*(j-(n-1)/2),h=m==="scope"?1.57:m==="recorderBank"?1.68:2.23;
        rack(u,a-.038,h,j===1?iron:coal);
        slots(u,.57,F-.012,a*.77,6);
        if(m==="transmitter"){
          for(const k of sides)dial(u+k*.23,1.82,F,.159);
          slots(u,1.27,F,a*.8,4);
          box(u,2.16,F,a*.56,.064,.058,ochre);
        }else if(m==="patch"){
          for(let i=0;i<5;i++)box(u,1.09+i*.235,F,a*.77,.108,.049,i%2?teal:steel);
          for(const k of sides)line([[u+.28*k,2,F],[u+.25*k,1.33,F-.05],[u-.16*k,.95,F-.04],[u-.15*k,1.08,F]],.019,k>0?ochre:red);
        }else{
          box(u,1.32,F,.71,.47,.045,0x1d434e);
          for(let i=0;i<9;i++)box(u+(i-4)*.062,1.31,F-.032,.024,.04+.21*Math.abs(Math.cos(i*1.14+j)),.018,green,0,"neon");
        }
      }
      break;
    }
    case "manifold":case "returnBank":{
      skid();const n=m==="manifold"?4:2;
      for(const k of sides)pipe(0,1.51+1.18*k,0,.157,W-.13,k>0?blue:teal,"x");
      for(let i=0;i<n;i++){
        const u=W/n*(i-(n-1)/2);
        pipe(u,1.48,0,.11,2.4,nickel);
        for(const h of [.57,1.3,2.38])pipe(u,h,0,.169,.133,iron);
        pipe(u,1.3,F/2,.086,-F,steel,"z");dial(u,1.83,-.134,.174);
        b.part(new T.TorusGeometry(.216,.033,5,14),...pos(u,1.3,F),"plain",red,yaw);
        for(let j=0;j<3;j++)box(u,1.3,F,.42,.036,.043,red,j*PI/3);
      }
      break;
    }
    case "pumpPair":
      skid(.28);
      for(const k of sides){
        const u=k*1.12;
        box(u,.49,0,1.61,.42,1.97,iron);
        pipe(u,.98,.28,.44,1.61,blue,"z",14);
        for(let i=0;i<6;i++)pipe(u,.98,.09+i*.135,.49,.057,teal,"z");
        pipe(u,.98,-.73,.552,.67,teal,"z",14);
        pipe(u,.98,-1.09,.31,.18,nickel,"z");pipe(u,1.88,-.72,.155,1.76,blue);
        for(const h of [1.68,2.27])pipe(u,h,-.72,.24,.134,iron);
        dial(u,1.91,-.89);
      }
      pipe(0,2.78,-.72,.16,4.58,blue,"x");break;
    case "diesel":
      skid(.25);box(0,.48,0,4.73,.46,2.57,coal);
      pipe(-1.34,1.24,0,.73,1.92,iron,"x",16);
      box(.73,1.22,0,2.45,1.23,1.98,teal);
      for(let i=0;i<5;i++){
        const u=-.16+i*.46;
        box(u,1.53,-.78,.36,1.09,.68,0x548070,-.12);
        pipe(u,1.86,-.78,.152,.55,nickel);
        pipe(u,1.3,-1.18,.069,.55,rust);
      }
      pipe(.79,2.19,-.76,.138,2.48,steel,"x");
      box(2.15,1.38,0,.47,1.9,2.52,iron);slots(2.14,1.29,-1.27,.39,10,.119);
      pipe(-.29,2.63,-.76,.168,.92,rust);pipe(-.29,2.89,-.76,.24,.33,steel);
      break;
    case "breakers":case "liftRelays":{
      skid();const w=W/4;
      for(let j=0;j<4;j++){
        const u=(j-1.5)*w;
        rack(u,w-.03,2.21,j%2?steel:nickel);slots(u,.47,F,w*.72,4);
        box(u,1.93,F,w*.71,.12,.055,m==="breakers"?ochre:red);
        for(let i=0;i<3;i++){
          box(u,1.02+.29*i,F,w*.68,.18,.05,iron);
          for(let a=-1;a<=1;a++)box(u+a*.16,1.03+.29*i,F-.04,.065,.113,.066,i===a?red:paint);
        }
        if(m==="liftRelays")box(u,2.67,0,.25,.9,.12,coal);
      }
      break;
    }
    case "winch":
      skid(.33);
      for(const k of sides){
        const u=k*1.12;
        box(u,.62,0,1.92,.6,2.46,iron);
        pipe(u,1.43,0,.73,1.71,ochre,"z",16);
        for(let i=0;i<6;i++)pipe(u,1.43,-.58+i*.16,.766,.082,coal,"z",16);
        pipe(u,1.43,-.91,.83,.17,rust,"z",16);pipe(u,1.43,-1.04,.34,.17,iron,"z");
        for(let j=0;j<4;j++)box(u,1.43,-1.01,1.5,.066,.058,ochre,j*PI/4);
        for(let a=0;a<3;a++)pipe(u+k*.742,2.45,-.58+.16*a,.048,1.94,iron);
      }
      break;
    case "airHandler":
      skid(.32);
      for(let i=-1;i<=1;i++){
        const u=i*2.84;
        box(u,1.44,0,2.79,2.27,D-.28,i===0?teal:steel);
        for(const k of sides)box(u+k*1.32,1.47,F+.105,.085,2.24,.135,iron);
        if(i===0)fan(0,1.44,F+.13,.87);
        else slots(u,1.48,F+.117,2.19,11,.129);
        box(u,2.81,.34,2.23,.69,2.1,nickel);
      }
      break;
    case "filterBank":
      skid();
      for(let j=-2;j<=2;j++){
        rack(j*1.315,1.27,2.14,j%2?teal:iron);
        slots(j*1.315,1.28,F,1.09,14,.115);
      }
      break;
    case "blower":
      skid();pipe(0,1.1,.09,.966,D-.29,steel,"z",16);
      box(.88,.99,0,.86,1.73,D-.2,teal);fan(0,1.1,F+.109,.807);break;
    case "chiller":
      skid(.26);
      for(const k of sides){
        const v=k*.96;
        for(const u of [-2.65,2.65])box(u,.6,v,.32,.81,1.85,iron);
        pipe(0,1.18,v,.838,7.53,blue,"x",18);
        for(const u of [-3.66,-2.15,2.15,3.66])pipe(u,1.18,v,.886,.146,nickel,"x",18);
        pipe(3.8*k,1.18,v,.42,.345,teal,"x");
        box(k*1.63,2.17,v,1.88,.45,1.16,teal);
        pipe(k*1.63,2.4,v,.36,1.45,steel,"x");
        pipe(k*2.59,1.92,v,.123,1.29,blue);
      }
      pipe(0,2.47,-1.63,.14,7.46,teal,"x");dial(2.47,2.47,-1.81,.17);break;
    case "vests":
      skid();pipe(0,2.12,0,.048,W,steel,"x");
      for(const k of sides)box(k*(W/2-.052),1.14,0,.087,2.09,.92,iron);
      for(let j=-1;j<=1;j++){
        const u=j*.87;
        pipe(u,2,0,.026,.24,nickel);
        for(const k of sides){
          box(u+.18*k,1.84,0,.44,.052,.063,nickel,-k*.42);
          box(u+.184*k,1.339,0,.32,1.04,.29,j?0xd56732:ochre);
          box(u+.172*k,1.56,-.151,.073,.55,.025,paint,k*.23);
        }
        for(const h of [1.04,1.22])box(u,h,-.153,.702,.079,.026,paint);
        box(u,.344,0,.77,.39,.9,red);
      }
      break;
    case "traumaKit":
      box(0,.26,0,W,.52,D,iron);
      for(const k of sides){
        box(k*.322,.794,0,.59,.533,.787,red);
        box(k*.322,1.09,0,.27,.094,.084,coal);
        for(let i=0;i<2;i++)box(k*.322,.794,-.4,.336,.089,.025,paint,i*PI/2);
      }
      break;
    case "spools":
      skid();for(const k of sides)box(k*1.36,1.07,0,.067,2.05,D,steel);
      for(const y of [.63,1.58]){
        pipe(0,y,0,.052,W,iron,"x");
        for(let j=-1;j<=1;j++){
          pipe(j*.857,y,0,.355,.71,j?coal:rust,"x",16);
          for(const k of sides)pipe(j*.857+k*.347,y,0,.465,.075,ochre,"x",16);
        }
      }
      break;
    case "toolCart":
      for(const k of sides)for(const j of sides)pipe(k*.48,.116,j*.47,.114,.137,coal,"z");
      box(0,.6,0,W,.797,D,red);slots(0,.66,F,1.09,4,.137);
      box(0,1,0,W,.094,D,iron);
      for(let j=-1;j<=1;j++){
        box(j*.33,1.14,.13,.293,.18,.57,ochre);
        pipe(j*.33,1.33,.13,.099,.57,paint,"z");
      }
      box(0,1.087,-.38,.63,.052,.077,steel,.04);break;
    default:
      if(p.kind!=="station")throw new Error("Unknown RF equipment "+m);
      // Lower console and instrument hood. Interactive pieces are placed
      // separately in world space at the same contacts as the hand rig.
      if(m==="dispatch"||m==="lampTest"){
        for(const k of sides)box(k*(W/2-.09),.48,0,.127,.96,D,iron);
        box(0,.926,0,W,.119,D,m==="dispatch"?teal:ochre);
        box(0,1.404,.315,W-.04,.91,.21,coal);
        if(m==="lampTest")for(let i=-2;i<=2;i++){
          box(i*.273,1.669,.17,.217,.213,.082,iron);
          pipe(i*.273,1.67,.106,.082,.063,i%2?ochre:paint,"z");
        }
      }else if(m==="pressureBank"||m==="airValve"){
        skid();for(const k of sides){
          pipe(.85*k,1.46,.04,.096,2.72,steel);
          dial(.85*k,1.969,-.11);
        }
        for(const h of [.67,1.35,2.69])pipe(0,h,.04,.121,1.82,m==="airValve"?teal:blue,"x");
      }else if(m==="flareBox"){
        box(0,.48,0,W,.94,D,iron);
        box(0,1.18,0,W,.537,D-.036,red);
        for(const k of sides)for(let j=0;j<3;j++)pipe(k*(.36+.19*j),1.53,0,.073,.584,j%2?ochre:paint,"z");
      }else{
        skid();box(0,.96,.046,W,1.66,D-.092,m==="dieselPanel"?ochre:m==="tuner"?iron:m==="anemometer"?blue:rust);
        for(const k of sides){
          slots(k*.629,.542,F+.084,.603,4);
          if(m!=="liftPanel")dial(k*.75,1.454,F+.072,.165);
        }
        if(m==="tuner")for(let j=0;j<13;j++)box((j-6)*.114,1.67,F+.08,.023,j%3?.068:.114,.057,nickel);
      }
  }
}
