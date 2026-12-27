import * as T from "three";
import { bedroomFixture } from "./dorm-lighting.js";
export {sanitary} from "./dorm-washroom.js";
import {dormAllowed} from "./dorm-scope.js";
import { floorSounds, curtains, cart, rooms, sites } from "./dorm-plan.js";
import { texture, surface } from "./materials.js";
import { drawSignText } from "./sign-text.js";

const rust=0x794638,dark=0x1b2424,iron=0x677975,brass=0xceac6a,paper=0xe2ddc2,red=0x963c2d,wood=0x936846;
const half=Math.PI/2;

// Printed enamel uses the same diffuse light as the wall. No emissive
// lettering, glow sprite or minimum brightness in a blackout.
export function signAtlas(uniforms){
  const cols=8,rows=8,w=256,h=96,ids=new Map();
  let ctx;
  const map=texture(w*cols,h*rows,c=>{ctx=c;});
  const material=surface(map,0,uniforms);
  return (art,text,x,y,z,width,angle,green)=>{
    const key=String(green)+text;
    if(!ids.has(key)){
      const i=ids.size;
      ids.set(key,i);
      ctx.save();ctx.translate(i%cols*w,Math.floor(i/cols)*h);
      ctx.fillStyle=green?"#314741":"#373e39";
      ctx.fillRect(0,0,w,h);
      if(/^\d{3}$/.test(text)){
        ctx.fillStyle=Number(text)>300?"#462f29":"#243936";
        ctx.fillRect(0,0,w,h);
        ctx.strokeStyle="#a79a74";ctx.lineWidth=3;
        ctx.strokeRect(7,7,w-14,h-14);
      }
      ctx.fillStyle="#696d60";
      for(const u of [11,w-11]){
        ctx.beginPath();ctx.arc(u,h/2,3.5,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle=green?"#a7b5a4":/^\d{3}$/.test(text)?"#ddd2b0":"#bcb7a1";
      drawSignText(ctx,text,w,h);
      ctx.restore();
    }
    const index=ids.get(key),geo=new T.PlaneGeometry(width,Math.min(.4,width*.375));
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=(index%cols+.01+uv.getX(i)*.98)/cols;
      const v=1-(Math.floor(index/cols)+.99-uv.getY(i)*.98)/rows;
      uv.setXY(i,u,v);
    }
    art.part(geo,x,y,z,material,0xffffff,angle);
  };
}

// Only public destinations that need an identifier get a small plaque.
// Story titles, quest instructions and obvious furniture stay off the walls.
const publicNames=new Map([
  ["ห้องน้ำ","ห้องน้ำ"],["น้ำรวม","ห้องน้ำรวม"],["พยาบาล","ห้องพยาบาล"],
  ["สำนักงาน","สำนักงาน"],["ไฟฟ้า","ห้องไฟฟ้า"],["CCTV","CCTV"],["รปภ.","รปภ."],["ห้องช่าง","ห้องช่าง"],
  ["ซักรีด","ซักรีด"],["แม่บ้าน","แม่บ้าน"],["ห้องเครื่อง","ห้องเครื่อง"]
]);
export function doorPlaque(r,door,b,plate){
  const text=door?String(r.id):publicNames.get(r.id);
  if(!text)return;
  const q=door??r.portal,alongX=q.axis==="x",side=Math.sign(alongX?q.z:q.x);
  const width=door ? .43 : .68,angle=alongX?(side>0?Math.PI:0):-side*half;
  // Beside the jamb, above the bell. Both screws land on the solid wall.
  const offset=-((door?q.d:q.width)/2+width/2+(door?.215:.15));
  const x=q.x+(alongX?offset:-side*.094),z=q.z+(alongX?-side*.094:offset);
  b.box(x,1.63,z,width+.022,width*.375+.022,.028,"plain",0x53554b,angle);
  plate(text,x+(alongX?0:-side*.017),1.63,z+(alongX?-side*.017:0),width,angle);
}

// Local u is screen-right. The mounting foot, display and keyboard
// rotate together to face the station's actual use position.
export function desktopMonitor(p,{box}){
  const {x,z,dx,dz,id}=p,angle=Math.atan2(dx,dz);
  const put=(u,y,v,w,h,d,tint,mat="plain")=>box(x+dz*u+dx*v,y,z-dx*u+dz*v,w,h,d,mat,tint,angle);
  put(0,.934,-.13,.405,.038,.238,iron);
  put(0,1.084,-.17,.091,.283,.078,dark);
  put(0,1.429,-.107,.947,.605,.141,dark);
  put(0,1.445,-.032,.881,.51,.028,0x4e7672,"screen");
  put(0,1.65,-.014,.85,.064,.012,0x273f3e);
  for(let j=0;j<5;j++){
    put(-.334,1.556-j*.071,-.012,.117,.042,.013,0x2c4946);
    put(-.022,1.556-j*.071,-.012,.435,.017,.013,0x315653);
    put(.31,1.556-j*.071,-.012,.09,.026,.013,j===2?0xb99863:0x789383);
  }
  put(.389,1.158,-.034,.039,.018,.012,0x76957d,"screen");
  if(id===201)return; // textbooks occupy the front edge
  put(-.016,.943,.193,.649,.055,.213,iron);
  for(let j=0;j<4;j++)put(-.032,.978,.121+.047*j,j===3?.404:.556,.02,.032,dark);
  put(.39,.945,.205,.092,.06,.162,dark);
}

// Items sitting on the desks must leave the aisle and the handles clear.
export function deskDetails(p,b,art,plate){
  const {x,z,id}=p;
  const put=(dx,y,dz,w,h,d,color,angle=0)=>b.box(x+dx,y,z+dz,w,h,d,"plain",color,angle);
  const book=(dx,y,dz,a=0)=>{
    put(dx,y,dz,.31,.05,.43,red,a);
    put(dx,y+.03,dz,.29,.02,.4,paper,a);
    for(let i=0;i<6;i++)put(dx,y+.042,dz+(i-2)*.04,.18,.002,.009,iron,a);
  };
  const keys=()=>{
    for(let i=-2;i<=2;i++){
      const dz=i*.19;
      art.part(new T.TorusGeometry(.045,.012,5,12),x+.19*Math.sign(x),1.57,dz+z,"plain",brass,half);
      put(.19*Math.sign(x),1.46,dz,.03,.17,.048,brass);
      put(.19*Math.sign(x),1.4,dz+.04,.03,.035,.096,brass);
    }
  };
  if(id==="รปภ."||id===212){
    put(.25*Math.sign(x),1.5,0,.07,.82,1.18,wood);
    keys();
    if(id===212){
      put(-.09,1.03,.17,.42,.23,.77,dark);
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)put(-.31,.98+i*.05,.07+j*.06,.023,.03,.04,brass);
    }
  }
  if(id==="สำนักงาน"||id==="อ่านหนังสือ"||id==="เก็บหลักฐาน"||id===201||id===311){
    book(id===201?.18:0,.94,-.24,.08);
    for(let i=0;i<4;i++)put(id===201?.16:.04,.94+i*.05,.28,id===201?.293:.44,.05,.38,[iron,red,paper,dark][i],i*.09);
  }
  if(id==="CCTV"){
    for(const k of [-1,1]){
      put(k*.727,1.495,.164,.055,1.16,.071,iron);
      for(const y of [1.25,1.84])put(k*.892,y,.136,.435,.072,.06,dark);
    }
    for(const a of [-1,1])for(const y of [1.25,1.84]){
      const cx=.92*a,index=Number(a>0)+2*Number(y>1.5);
      put(cx,y,0,.75,.56,.26,dark);
      put(cx,y,-.145,.66,.47,.035,0x405d58);
      put(cx,y,-.169,.58,.39,.012,0x6d847b);
      // Readable hallway geometry instead of blank luminous green bars.
      for(const k of [-1,1]){
        put(cx+k*.24,y+.013,-.179,.089,.34,.009,0x354e49);
        put(cx+k*.169,y+.04,-.182,.023,.28,.01,0x9da79b,0);
        put(cx+k*.10,y+.12,-.181,.044,.14,.008,0x42534f);
        put(cx+k*.07,y-.07,-.181,.033,.16,.008,0x54665c);
      }
      put(cx,y+.147,-.182,.16,.035,.01,0xa3ad9c);
      put(cx,y-.10,-.181,.37,.026,.009,0x3c514a);
      if(index===3){put(cx+.045,y-.03,-.185,.052,.18,.009,0x292f2e);put(cx+.045,y+.083,-.185,.046,.05,.009,0x343c39);}
      if(index===2)put(cx,y+.06,-.186,.13,.20,.008,0x2b403d);
      for(let j=-2;j<=2;j++)put(cx,y+.07*j,-.19,.55,.007,.006,0x637870);
      put(cx-.24,y+.211,-.162,.037,.023,.015,0xbc6e53);
      put(cx+.24,y-.219,-.153,.022,.018,.018,0x95bda0);
      for(let j=0;j<4;j++)put(cx+.04+j*.058,y-.22,-.153,.044,.015,.014,iron);
    }
  }
  if(id==="ห้องช่าง"){
    put(-.18,1.54,0,.1,1.05,1.21,iron);
    for(let i=0;i<5;i++){
      put(-.09,1.59,.215*i-.41,.07,.58-i*.04,.048,brass);
      put(-.09,1.38,.215*i-.41,.09,.26,.105,i%2?dark:red);
      put(-.09,1.86,.215*i-.41,.08,.075,.14,dark);
    }
    put(.05,1.01,.12,.48,.18,.88,red);
    for(let i=-2;i<=2;i++)put(.05,1.13,.12+i*.14,.34,.07,.08,i%2?paper:brass);
  }
  if(id==="แม่บ้าน"||id==="ซักรีด"||id==="ครัว"){
    for(let i=-1;i<=1;i++){
      put(i*.32,1.11,.06,.21,.37,.19,i?0xa4b392:paper);
      put(i*.32,1.32,.06,.09,.08,.11,red);
    }
  }
  if(id==="พยาบาล"){
    put(.02,1.3,.21,1.03,.77,.25,paper);
    put(0,1.3,.065,.12,.49,.045,red);put(0,1.3,.065,.49,.12,.045,red);
  }
  if(id==="CCTV"){
    put(0,.98,.32,.65,.12,.42,0x344342);
    for(let i=0;i<4;i++)for(let j=0;j<5;j++)put(-.24+i*.15,1.06,.19+j*.063,.092,.024,.041,j===4&&i===3?red:iron);
    art.wire([[x-.18,1.01,z+.45],[x+.2,.93,z+.43],[x+.21,.45,z+.51],[x+.22,.12,z+.4]],.013,dark);
  }
  if(id==="ครัว"||id==="โรงอาหาร"){
    for(const j of [-1,0,1]){
      art.part(new T.CylinderGeometry(.15,.12,.08,14),x+j*.22,.98,z+.08,"plain",paper);
      art.part(new T.CylinderGeometry(.12,.10,.025,14),x+j*.22,1.035,z+.08,"plain",iron);
    }
    put(.02,1.04,-.24,.35,.13,.27,wood);
  }
  if(id==="พยาบาล"){
    for(let i=0;i<4;i++)put(-.4+i*.22,1.025,-.32,.13,.14,.13,i%2?0x9db4a4:paper);
    put(.09,.985,.43,.42,.07,.28,0xafbfb3);
    art.wire([[x+.08,1.03,z+.4],[x+.24,1.16,z+.42],[x+.24,1.24,z+.28]],.014,iron);
  }
  if(id==="ไฟฟ้า"||id==="ห้องเครื่อง"||id==="ปั๊มน้ำ"){
    for(let i=0;i<4;i++)put(-.41+i*.27,1.04,.02,.21,.15,.24,i%2?red:dark);
    art.wire([[x+.2,1.19,z],[x+.43,1.35,z+.18],[x+.42,1.94,z+.25]],.018,brass);
  }
  if(typeof id==="number"){
    const side=Math.sign(x),[tint,accent]=roomPalette(id);
    // A few low-volume occupant-specific objects, all attached to the desk.
    if(id===204){for(let j=0;j<4;j++)put(0,.97+j*.047,-.23,.36,.04,.40,[tint,accent,paper,red][j]);}
    if(id===206){put(.14*side,.95,-.31,.28,.04,.29,paper);put(.14*side,.99,-.31,.018,.017,.25,iron,.25);}
    if(id===208){art.part(new T.CylinderGeometry(.10,.076,.25,12),x+.06*side,1.07,z+.27,"plain",0x6895a1);put(.06*side,1.214,.27,.078,.032,.082,iron);}
    if(id===209){put(.08*side,.98,-.24,.29,.06,.31,accent);put(.08*side,1.045,-.24,.27,.06,.29,tint);put(.12*side,.975,.26,.21,.045,.27,paper);}
    if(id===304){for(let j=0;j<4;j++)put(.1*side,.97,-.30+j*.16,.23,.06,.19,j%2?wood:iron,.15*j);}
    if(id===306){put(.07*side,1.02,.16,.39,.13,.4,iron);for(let j=0;j<3;j++)put(.19*side,1.09,.04+j*.11,.08,.04,.05,brass);}
    if(id===307){put(.09*side,1.01,.28,.34,.12,.39,paper);for(let j=0;j<4;j++)put(.09*side,1.083,.13+j*.08,.29,.012,.021,accent);}
    if(id===308){put(.08*side,.97,-.29,.28,.045,.3,paper);for(let j=0;j<4;j++)put(.09*side,1.0,-.4+j*.06,.16,.013,.025,iron);}
    if(id===301||id===309){for(let j=0;j<6;j++)put(Math.sin(j*1.47)*.16,.955,.36*Math.cos(j*2.4),.1,.025,.13,j%2?dark:rust,j*.31);}
  }
  if(id===202)for(let i=0;i<5;i++){
    put(.06,1.03,-.46+.135*i,.081,.22,.08,i%2?0xb06a70:paper);
    put(.06,1.16,-.46+.135*i,.068,.073,.07,brass);
  }
  if(id===203){
    put(0,1.11,0,.49,.38,.92,0x583828);
    for(const side of [-1,1])put(0,1.11,side*.29,.51,.4,.069,brass);
    put(0,1.33,0,.055,.082,.29,dark);
  }
  if(id===205){
    put(.08,1.2,.43,.41,.55,.36,iron);
    art.part(new T.CylinderGeometry(.13,.13,.06,14),x+.3,1.23,z+.43,"plain",dark,0,half);
    for(let i=-2;i<=2;i++)put(.13,1.77,i*.018,.01,1.18,.006,brass);
  }
  if(id===207||id===305||id===311){
    const side=Math.sign(x);
    art.wire([[x+side*.25,2.31,z-1.28],[x+side*.25,2.15,z],[x+side*.25,2.31,z+1.28]],.012,dark);
    for(let i=-2;i<=2;i++){
      if(id===207&&i===2)continue; // event-capable clipped photo is built separately
      const y=1.99+.037*i*i;
      put(side*.24,y,i*.44,.03,.39,.34,paper);
      put(side*.21,y+.02,i*.44,.03,.28,.28,i%2?0x71685a:0x434c4b);
      put(side*.21,y+.21,i*.44,.05,.092,.04,wood);
    }
  }
  if(id===211||id==="พิธีกรรม"){
    for(let i=-2;i<=2;i++){
      const dx=i*.14,dy=.09+.037*(i+2);
      put(dx,.91+dy,0,.077,dy*2,.075,paper);
      put(dx,.97+dy*2,0,.025,.097,.025,0xffab42);
    }
  }
  if(id===312){
    // A dated paper calendar, coiled cord, reels and May's star.
    const side=Math.sign(x);
    put(.358*side,1.69,.316,.145,.412,.071,iron);
    // Clip the calendar to the boards, beside May's framed photograph.
    put(.277*side,1.693,-.358,.038,.822,.574,wood);
    put(.247*side,1.691,-.358,.027,.769,.534,paper);
    put(.222*side,1.97,-.358,.032,.205,.535,red);
    for(let i=-2;i<=2;i++)for(let j=0;j<4;j++)put(.225*side,1.745-j*.112,-.358+i*.087,.024,.058,.049,i===1&&j===2?red:iron);
    plate("12 ธ.ค.",x+.201*side,1.97,z-.358,.49,-half*side);
    plate("★ เมย์",x+.182,1.434,z+.316,.349,-half,true);
    for(const k of [-1,1]){
      const reelZ=z-.28+k*.12;
      art.part(new T.TorusGeometry(.087,.016,5,18),x,1.16,reelZ,"plain",brass,0,0,half);
      for(let j=0;j<3;j++)put(0,1.165,-.28+k*.12,.018,.015,.14,dark,j*1.047);
    }
    for(let j=0;j<6;j++)put(-.239,.963,-.47+.08*j,.086,.052,.047,j===0?red:paper);
  }
}
// Keep notice boards, papers, pipes and appliances attached to their
// intended supports. The only walkable additions here are flush floor mats.
export function reception(b,art,plate){
  const {box}=b;
  box(0,.007,14.23,3.22,.012,1.34,"rubber",0x8a6251);
  for(const k of [-1,1])box(0,.016,14.23+k*.567,2.98,.004,.035,"plain",0xb09d72);
  for(const z of [11.34,12.56])box(4.968,1.7,z,.064,1.6,.079,"plain",iron);
  box(4.91,1.937,11.95,.117,1.085,1.532,"wood",0xa27b52);
  box(4.838,1.937,11.95,.041,.996,1.447,"painted",0x41615a);
  plate("ประกาศ",4.81,2.261,11.95,.49,-half);
  for(let i=0;i<4;i++){
    const z=11.435+i*.338,y=1.796+.056*Math.sin(i*4);
    box(4.802,y,z,.015,.424,.283,"plain",i===1?0xb78e72:paper,0,0,i%2?.04:-.05);
    box(4.79,y+.182,z,.021,.03,.03,"plain",red);
    for(let j=0;j<5;j++)box(4.79,y+.107-.049*j,z,.007,.012,.203-.041*(j%2),"plain",iron);
  }
  for(const k of [-1,1]){
    box(4.462,1.175,12+k*.133,.391,.034,.253,"plain",paper);
    for(let j=0;j<7;j++)box(4.331+j*.04,1.194,12+k*.133,.008,.003,.202,"plain",iron);
  }
  art.part(new T.CylinderGeometry(.114,.128,.03,14),4.332,1.176,14.552,"plain",dark);
  art.ball(4.332,1.204,14.552,.097,.069,.097,"plain",brass);
  box(4.332,1.289,14.552,.041,.045,.041,"plain",iron);
  box(4.332,1.315,14.552,.064,.017,.064,"plain",brass);
  for(let i=0;i<3;i++)box(4.54,1.214+i*.109,15.246,.52,.104,.35,"fabric",[0x7a5140,0x4a7668,0x9d8768][i],i*.052);
}

function kitchenRange(b,art,p){
  const {x,z,w,d}=p;
  const put=(u,y,v,a,h,c,tint,mat="plain")=>b.box(x+u,y,z+v,a,h,c,mat,tint);
  put(0,.491,0,w,.976,d,0x83908a,"enamel");
  put(0,.977,0,w,.065,d,0xb6bbb2,"enamel");
  put(0,.809,-.486,1.94,.196,.047,dark);
  for(const k of [-1,1]){
    put(.483*k,.381,-.504,.907,.557,.027,0x59716d,"painted");
    put(.483*k,.594,-.538,.456,.037,.067,iron);
    for(const v of [-1,1])art.part(new T.CylinderGeometry(.054,.054,.064,12),x+k*.48+v*.146,.81,z-.529,"plain",v===1?brass:iron,0,0,half);
    art.part(new T.CylinderGeometry(.319,.339,.043,18),x+.476*k,1.025,z,"plain",dark);
    art.part(new T.TorusGeometry(.162,.021,5,15),x+.476*k,1.067,z,"plain",iron,0,0,half);
    for(let i=-1;i<=1;i++)put(.476*k+i*.172,1.081,0,.031,.038,.512,iron);
  }
  art.part(new T.CylinderGeometry(.254,.198,.264,18),x+.476,1.235,z,"plain",0xa0aaa6);
  art.part(new T.CylinderGeometry(.216,.261,.038,18),x+.476,1.383,z,"plain",iron);
  put(.476,1.433,0,.14,.062,.054,dark);
  for(const k of [-1,1])put(.476+k*.278,1.298,0,.118,.061,.055,dark);
  put(0,2.938,0,.632,1.158,.417,iron,"enamel");
  put(0,2.344,0,1.907,.271,.822,0x899995,"enamel");
  for(let i=-4;i<=4;i++)put(0,2.204,i*.074,1.696,.021,.032,dark);
}

export function diningTable(b,art,p){
  const {x,z,w,d}=p;
  const put=(u,y,v,a,h,c,tint,mat="plain")=>b.box(x+u,y,z+v,a,h,c,mat,tint);
  put(0,.78,0,w,.094,d,0xcd996b,"wood");
  for(const s of [-1,1]){
    put(s*.728,.385,0,.097,.712,.211,iron);
    put(s*.728,.047,0,.114,.094,d*.84,iron);
    for(const k of [-1,1]){
      put(s*.441,.422,k*.342,.417,.075,.304,0x8f724d,"wood");
      put(s*.441,.218,k*.342,.057,.411,.06,iron);
      put(s*.441,.057,k*.342,.393,.082,.189,iron);
    }
    art.part(new T.CylinderGeometry(.172,.131,.023,16),x+s*.433,.841,z-s*.184,"plain",paper);
    art.part(new T.CylinderGeometry(.059,.048,.147,10),x+s*.727,.903,z-s*.192,"plain",0x648d82);
  }
  put(0,.908,0,.238,.151,.153,0x884637,"painted");
  put(0,1.012,0,.109,.06,.026,paper);
}

export function equipment(p,b,art){
  const {x,z,w,d,kind}=p;
  const put=(dx,y,dz,a,h,c,color,ry=0)=>b.box(x+dx,y,z+dz,a,h,c,"plain",color,ry);
  switch(kind){
    case "mail":
      put(0,1.4,0,w,2.8,d,iron);
      for(let j=-2;j<=2;j++)for(let i=0;i<5;i++){
        const y=.64+.42*i;
        put(-.37,y,j*.59,.04,.39,.565,0x34443e);
        put(-.396,y+.08,j*.59,.025,.049,.41,dark);
        put(-.4,y-.055,j*.59,.017,.089,.18,(i+j)%3?paper:brass);
      }
      break;
    case "counter":
      b.box(x,.54,z,w,1.06,d,"wood",0x855d40);
      b.box(x,1.1,z,w+.1,.105,d,"wood",0xc59464);
      for(let i=-2;i<=2;i++)put(-w/2,.52,i*.29,.061,.78,.084,brass);break;
    case "pipe":
      art.part(new T.CylinderGeometry(.17,.17,p.floor===4?1:3.8,12),x,p.floor===4?.5:1.9,z,"plain",0x526564);
      for(const y of [.23,.8,2.05,3.27])if(y<1||p.floor!==4)put(0,y,0,w,.1,d,iron);break;
    case "shrine":
      put(0,.52,0,w,1.04,d,0x5e2d22);
      for(const s of [-1,1]){
        put(0,1.27,s*.46,.09,.56,.09,red);
        put(0,1.57,s*.46,.055,.06,.065,0xf6c87c);
      }
      for(let j=0;j<4;j++)put(0,1.1+j*.11,0,.65-.105*j,.12,.66-.105*j,brass);
      art.ball(x,1.69,z,.18,.21,.18,"plain",iron);break;
    case "cot":
      for(const a of [-1,1])for(const c of [-1,1])put(a*.54,.55,c*1.32,.085,1.1,.08,iron);
      for(const c of [-1,1])put(0,1.02,c*1.32,w,.06,.07,iron);
      put(0,.67,0,w,.22,d,0xb8caba);put(0,.84,.88,.85,.17,.5,paper);break;
    case "fridge":
      b.box(x,1.16,z,w,2.32,d,"enamel",0xcbc8bb);put(0,1.53,0,w+.025,.04,d+.03,dark);
      put(.155,1.891,.492,.324,.36,.018,paper,.04);
      put(.155,2.052,.509,.052,.049,.021,red);
      put(-.28,1.22,.52,.067,.52,.074,iron);break;
    case "stove":
      kitchenRange(b,art,p);break;
    case "vending":
      put(0,1.21,0,w,2.42,d,red);put(0,1.52,-.52,1.21,1.14,.054,dark);
      for(let i=-2;i<=2;i++)for(let j=0;j<3;j++)put(i*.205,1.18+j*.35,-.566,.14,.25,.045,(i+j)%2?0xe0dbc4:0x9e5028);
      put(0,.54,-.527,.86,.33,.058,dark);
      break;
    case "lamp":
      put(0,2.15,0,.13,4.3,.13,iron);put(0,4.19,-.42,.12,.11,1,iron);
      b.box(x,4.11,z-.94,.46,.14,.78,"neon",0xf4cd90);break;
    case "pot":
      art.part(new T.CylinderGeometry(.42,.28,.58,12),x,.29,z,"plain",0x86553d);
      for(let j=0;j<12;j++)b.box(x+.19*Math.sin(j),.91,z+.19*Math.cos(j),.12,.86,.062,"plain",0x466046,j,.36+j*.04);
      break;
    case "ruins":
      for(let i=1;i<10;i++)b.box(x+.19*Math.cos(i),.095*i,z+.17*Math.sin(i),w*.7,.19,d*.69,"wood",i%2?dark:iron,i*.5,.2*Math.cos(i));
      break;
    default:return false;
  }
  return true;
}

export function interactiveDetails(f,b,art,detail,build,updates,mats,dorm){
  for(const q of floorSounds.filter(q=>q.floor===f&&dormAllowed(dorm,q))){
    if(q.kind==="water"){
      // One transparent decal preserves the grout and the sound cue location.
      art.part(new T.PlaneGeometry(2.06,1.49),q.x,.015,q.z,mats.wet,0xffffff,q.id*.34,0,-half);
    }else if(q.kind==="paper"){
      for(let i=1;i<=6;i++)b.box(q.x+.47*Math.sin(i),.009+i*.002,q.z+.44*Math.cos(i),.26,.003,.39,"plain",paper,i*3.2);
    }else{
      art.part(new T.CylinderGeometry(.09,.09,.41,10),q.x,.098,q.z,"plain",0x285646,0,half);
      b.box(q.x,.1,q.z,.15,.201,.162,"plain",paper);
      b.box(q.x+.24,.1,q.z,.18,.077,.072,"plain",0x326150);
    }
  }
  for(const c of curtains.filter(q=>q.floor===f&&dormAllowed(dorm,q))){
    b.box(c.x,2.57,c.z,.056,.06,c.d+.33,"plain",iron);
    for(const k of [-1,1]){
      b.box(c.x,3.043,c.z+k*(c.d/2+.09),.025,.934,.025,"plain",iron);
      b.box(c.x,3.484,c.z+k*(c.d/2+.09),.108,.052,.108,"plain",iron);
    }
    const cloth=new T.Group(),a=build(cloth);
    cloth.position.set(c.x,0,c.z-c.d/2);
    for(let i=0;i<12;i++){
      const len=c.d/12;
      a.box(.035*(i%2),1.37,len*(i+.5),.045,2.29,len+.04,"plain",i%2?0x868477:0xc4bdad);
      a.box(.018,2.5,len*(i+.5),.034,.14,.035,"plain",brass);
    }
    a.finish();detail.add(cloth);
    updates.push((d,t)=>{cloth.scale.z=d.curtains?.includes(c.id)?1:.17;cloth.rotation.y=.034*Math.sin(t+c.x);});
  }
  if(f===1){
    const trolley=new T.Group(),a=build(trolley);
    for(const i of [-1,1])for(const k of [-1,1]){
      a.box(i*.6,.54,k*.33,.045,.82,.04,"plain",iron);
      a.ball(i*.6,.12,k*.34,.09,.105,.104,"plain",dark);
    }
    for(const y of [.27,.85])a.box(0,y,0,cart.w,.087,cart.d,"plain",iron);
    a.box(.19,1,0,.8,.27,.43,"plain",red);a.finish();detail.add(trolley);
    updates.push(d=>trolley.position.set(cart.x,0,d.cartZ));
  }
  // Environmental-only effects use the same sparse host incident; they
  // do not create sound, movement collision, an item, or a new event.
  const motion=(site,paint,pose,always=false)=>{
    const at=sites[site];if(at.floor!==f)return;
    const root=new T.Group(),a=build(root);paint(a,at);a.finish();
    root.position.set(at.x,0,at.z);root.visible=always;detail.add(root);
    updates.push((d,t,event)=>{
      const live=event?.site===site;
      root.visible=always||live;
      pose(root,at,live?event.age:0,live);
    });
  };
  // The existing receiver is part of the desk; only its handset rocks.
  motion(303,a=>a.box(0,0,0,.12,.09,.47,"plain",0x191a18),
    (g,at,age,live)=>{g.position.set(at.x,1.15+(live?.014*Math.sin(age*18):0),at.z+.38);g.rotation.y=live?.14*Math.sin(age*15):0;},true);
  motion(202,(a,at)=>{
    // An anonymous head-and-shoulder shadow, not a second actor model.
    // The low-contrast profile is confined to the vanity glass.
    const s=new T.Shape();
    s.moveTo(-.15,-.19);s.quadraticCurveTo(-.14,-.10,-.07,-.079);
    s.lineTo(-.032,-.045);s.quadraticCurveTo(-.085,.009,-.074,.069);
    s.quadraticCurveTo(-.068,.148,.006,.158);s.quadraticCurveTo(.082,.148,.082,.071);
    s.quadraticCurveTo(.095,.026,.038,-.047);s.lineTo(.072,-.084);
    s.quadraticCurveTo(.14,-.1,.146,-.19);s.closePath();
    a.part(new T.ShapeGeometry(s),0,0,0,"plain",0x43514c,-Math.sign(at.x)*half);
  },(g,at,age,live)=>{g.position.set(at.x+Math.sign(at.x)*.065,1.49,at.z+.025);g.scale.setScalar(live?Math.min(1,.35+age*3):0);});
  motion(208,a=>a.ball(0,0,0,.023,.045,.023,"plain",0x99b3b1),
    (g,at,age)=>{g.position.set(at.x-at.dx*.18,2.45-(age*1.25%2.25),at.z+.24);});
  motion(205,(a,at)=>a.box(0,0,0,.025,.045,.055,"plain",brass),
    (g,at,age)=>{g.position.set(at.x+.322,1.28,at.z+.43);g.scale.setScalar(.76+.24*Math.sin(age*10));});
  // A brief monitor scan failure, visibly separate from the neutral work cue.
  motion("CCTV",a=>{
    for(const k of [-1,1])a.box(k*.92,0,0,.47,.018,.015,"plain",0xd8c29b);
  },(g,at,age)=>{g.position.set(at.x,1.84+.11*Math.sin(age*12),at.z-.205);});
  // An existing clipped photo lifts and settles, not an extra collectable.
  motion(207,(a,at)=>{
    a.box(0,0,0,.03,.39,.34,"plain",paper);
    a.box(-Math.sign(at.x)*.029,.02,0,.022,.28,.28,"plain",0x434c4b);
    a.box(-Math.sign(at.x)*.029,.21,0,.045,.092,.04,"plain",wood);
  },(g,at,age,live)=>{
    g.position.set(at.x+Math.sign(at.x)*.24,1.99+.037*4-(live?.14*Math.sin(age*Math.PI/2.6):0),at.z+.88);
    g.rotation.z=live?.22*Math.sin(age*5):0;
  },true);
}

// A recessed sliding window in each bay. The security grille keeps the
// outside wall impassable even where a pane is missing after the fire.
export function facade({x,z,w,d,floor}, {box}){
  const alongX=w>d, length=Math.max(w,d), side=Math.sign(alongX?z:x);
  const put=(u,y,out,a,h,c,color,mat="plain")=>{
    const off=side*out;
    if(alongX)box(x+u,y,z+off,a,h,c,mat,color);
    else box(x+off,y,z+u,c,h,a,mat,color);
  };
  const paint=floor===3?0x9d8378:0xd9d6c0;
  put(0,.51,0,length,1.02,.16,paint,"wall");
  put(0,3.05,0,length,.98,.16,paint,"wall");
  put(0,3.34,.06,length,.26,.3,0x555f57);
  put(0,.18,.06,length,.26,.27,0x475250);
  if(length<3){
    put(0,1.79,0,length,1.54,.16,paint,"wall");
    return;
  }
  const count=Math.round(length/4.6), span=length/count;
  for(let i=0;i<count;i++){
    const u=(i+.5)*span-length/2, frame=span*.53;
    const jamb=(span-frame)/2;
    for(const k of [-1,1]){
      put(u+k*(frame+jamb)/2,1.79,0,jamb,1.54,.16,paint,"wall");
      put(u+k*frame/2,1.79,0,.08,1.6,.22,dark);
    }
    put(u,1.03,.06,frame+.3,.12,.41,iron);
    put(u,2.59,.2,frame+.39,.13,.64,iron);
    put(u,2.34,.01,frame,.42,.075,dark);
    for(let j=0;j<3;j++)put(u,2.2+.13*j,.075,frame,.042,.1,iron);
    const halfOpen=floor===3&&(i+side)%3===0;
    put(u-(halfOpen?frame/4:0),1.61,0,halfOpen?frame/2:frame,1.08,.022,0x77928d,"dryGlass");
    for(let j=-3;j<=3;j++)put(u+j*frame/8,1.61,.073,j?.04:.085,1.08,.068,iron);
    put(u,1.49,.08,frame,.044,.073,iron);
    if(i===0||i===count-1){
      const drain=u+(i===0?-1:1)*(span*.5-.24);
      put(drain,1.8,.21,.13,4,.13,iron);
      for(const y of [.43,2.81])put(drain,y,.17,.21,.09,.28,0x6a4437);
    }
    if((i+floor)%3===0&&floor>1){
      put(u,.61,.32,1.17,.67,.43,0xa4a697);
      for(let j=0;j<5;j++)put(u-.14,.4+.1*j,.55,.72,.047,.04,dark);
      for(const k of [-1,1])put(u+k*.47,.24,.32,.09,.09,.6,dark);
    }
  }
}

export function grounds(b,art,plate){
  const {box}=b;
  // Entrance awning suspended from the facade, clear of the walking route.
  box(0,3.26,17.22,5.7,.19,2.65,"plaster",iron);
  box(0,3.1,18.5,5.74,.49,.13,"plain",dark);
  box(0,2.82,18.53,2.24,.53,.18,"wood",wood);
  plate("หอพัก ๓๓",0,2.82,18.63,2.12,0);
  box(0,3.13,17.67,2.8,.1,.19,"neon",0xffd996);
  for(const k of [-1,1]){
    box(k*2.58,2.73,16.78,.11,.11,1.79,"plain",iron,0,0,-.54);
    box(k*2.18,1.53,16.09,.27,3.05,.35,"plaster",paper);
    for(let i=0;i<6;i++)box(k*(.37+i*.446),3.38,17.2,.066,.076,2.53,"plain",iron);
    art.wire([[k*2.6,3.46,16.1],[k*5,3.1,16.55],[k*8.8,4.6,21.95]],.022,dark);
    art.wire([[k*6,6.76,-8],[0,5.43,-4],[k*-6,6.76,0]],.018,dark);
  }
  // Distant apartment blocks beyond the perimeter, visible across the
  // roof and through the damaged shutters upstairs.
  for(const k of [-1,1])for(let i=0;i<6;i++){
    const u=(i-2.5)*13, v=k*(i%2?34:39), h=11+(i*5+2*k+9)%13;
    const put=(a,y,c,w,height,d,mat,color)=>{
      if(i%2)box(a,y,c,w,height,d,mat,color);
      else box(c,y,a,d,height,w,mat,color);
    };
    put(u,h/2,v,12,h,6,"plain",0x172121);
    put(u,h,v,12.4,.36,6.4,"plain",0x36403e);
    put(u-2,h+.84,v,4,1.5,3,"plain",0x25282a);
    for(let j=3;j<h-1;j+=3)for(let l=-2;l<=2;l++){
      const open=(l*13+j+i*3)%7===0;
      put(u+2*l,j,v-3*k,1.08,1.46,.07,open?"neon":"plain",open?0x887653:0x071718);
    }
  }
}

// Dorm-only material swatches. Repeated procedural details use a small shared
// texture per material (not per object), so the geometry remains batched.
export function dormMaterials(base,uniforms){
  function swatch(seed,background,paint){
    let n=seed>>>0;
    const r=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
    return surface(texture(128,128,(ctx,w,h)=>{
      ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
      paint(ctx,r);
      const px=ctx.getImageData(0,0,w,h);
      for(let i=0;i<px.data.length;i+=4){
        const v=(r()-.5)*24;
        for(let j=0;j<3;j++)px.data[i+j]+=v;
      }
      ctx.putImageData(px,0,0);
    }),0,uniforms);
  }
  function architectural(seed,mode,paint){
    let n=seed>>>0;
    const r=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
    return surface(texture(256,256,c=>paint(c,r)),mode,uniforms);
  }
  // True faded decal: an alpha texture prevents a soot blotch becoming a
  // hard-edged floating poster (the mesh stays flush against the wall).
  const sootDecal=surface(texture(128,128,c=>{
    let n=49;const r=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
    for(let i=0;i<32;i++){
      const x=32+r()*64,y=26+r()*76,rad=8+r()*24,g=c.createRadialGradient(x,y,0,x,y,rad);
      g.addColorStop(0,i%3?"rgba(47,36,27,.42)":"rgba(80,57,39,.31)");
      g.addColorStop(1,"rgba(47,36,27,0)");
      c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
    // Fade the outer 8 pixels so overlapping patches have no straight edge.
    c.globalCompositeOperation="destination-in";
    const edge=c.createRadialGradient(64,64,22,64,64,64);
    edge.addColorStop(0,"#fff");edge.addColorStop(1,"#fff0");c.fillStyle=edge;c.fillRect(0,0,128,128);
    c.globalCompositeOperation="source-over";
  }),0,uniforms);
  sootDecal.transparent=true;sootDecal.depthWrite=false;
  sootDecal.fragmentShader=sootDecal.fragmentShader.replace("vec4(result*exposure,1.)","vec4(result*exposure,texture2D(image,uv).a)");
  const wet=surface(texture(256,256,c=>{
    c.fillStyle="#445f63ae";c.beginPath();
    for(let i=0;i<120;i++){
      const a=i*Math.PI/60,r=96+12*Math.cos(5*a)+6*Math.sin(8*a)+5*Math.sin(13*a)+3*Math.cos(23*a);
      c.lineTo(129+r*Math.cos(a),128+r*Math.sin(a));
    }
    c.closePath();c.fill();c.strokeStyle="#afced49c";c.lineWidth=1.4;c.stroke();
    for(let i=0;i<16;i++){
      const a=i*2.4;c.beginPath();c.arc(128+117*Math.cos(a),128+115*Math.sin(a),1+i%5,0,Math.PI*2);c.fill();
    }
  }),0,uniforms);
  wet.transparent=true;wet.depthWrite=false;wet.defines={DORM_WET:1};
  // Thin clear panes show the actual scene through the real facade openings.
  // Batch across each floor; no reflection/render targets, synthetic sky or weather.
  const dryGlass=surface(texture(8,8,c=>{c.fillStyle="#a5b8b4";c.fillRect(0,0,8,8);}),0,uniforms);
  dryGlass.transparent=true;dryGlass.depthWrite=false;
  dryGlass.fragmentShader=dryGlass.fragmentShader.replace("vec4(result*exposure,1.)","vec4(result*exposure,.12)");
  return {...base,sootDecal,dryGlass,wet,screen:surface(base.plain.uniforms.image.value,7,uniforms),
    wall:architectural(307,1,(c,r)=>{
      c.fillStyle="#b6b4a0";c.fillRect(0,0,256,256);
      c.fillStyle="#66877d";c.fillRect(0,132,256,124);
      c.fillStyle="#6c8a7c";c.fillRect(0,132,256,4);
      c.fillStyle="#475d55";c.fillRect(0,246,256,10);
      for(let i=0;i<37;i++){
        const x=r()*256,y=r()*256,rad=4+r()*34,g=c.createRadialGradient(x,y,0,x,y,rad);
        g.addColorStop(0,i%3?"#463e2c39":"#eff1de2d");g.addColorStop(1,"#242c2500");
        c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);
      }
      // Worn painted dado, thin pinstripe and chips along the paint edge.
      c.fillStyle="#274b47";c.fillRect(0,128,256,3);c.fillRect(0,134,256,1);
      c.fillStyle="#e8dbbc";c.fillRect(0,131,256,2);
      for(let i=0;i<530;i++){
        const x=r()*256,y=i%3?r()*256:132+(r()-.5)*9;
        c.fillStyle=i%4?"#493e3028":"#f6eed24a";c.fillRect(x,y,.3+r()*1.2,.7+r()**4*10);
      }
      for(let i=0;i<18;i++){
        let x=r()*256,y=r()*256;c.strokeStyle="#615b4a55";c.beginPath();c.moveTo(x,y);
        for(let j=0;j<5;j++){x+=r()*8-4;y+=r()*5+1;c.lineTo(x,y);}c.stroke();
      }
    }),
    tile:architectural(251,2,(c,r)=>{
      c.fillStyle="#59615d";c.fillRect(0,0,256,256);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const shade=131+Math.floor(r()*23);c.fillStyle=`rgb(${shade-4},${shade+3},${shade})`;
        c.fillRect(i*64+1,j*64+1,62,62);
        c.strokeStyle="#c8cbb64d";c.strokeRect(i*64+2,j*64+2,60,60);
      }
      for(let i=0;i<1750;i++){
        const x=r()*256,y=r()*256;
        c.fillStyle=i%3?"#49433735":"#eee5c941";c.fillRect(x,y,.3+r()*2,.3+r()*1.6);
      }
      for(let i=0;i<23;i++){
        c.strokeStyle="#e2ead539";c.lineWidth=.62;c.beginPath();const x=r()*256,y=r()*256;
        c.moveTo(x,y);c.lineTo(x+r()*19,y+r()*10);c.stroke();
      }
      for(let i=0;i<8;i++){let x=r()*256,y=r()*256;c.strokeStyle="#54544b60";c.beginPath();c.moveTo(x,y);for(let j=0;j<5;j++){x+=r()*7-3.5;y+=r()*7-3.5;c.lineTo(x,y);}c.stroke();}
    }),
    vehicleGlass:swatch(100,"#25383b",(c,r)=>{
      const g=c.createLinearGradient(0,0,128,128);g.addColorStop(0,"#718683");g.addColorStop(.45,"#3c5354");g.addColorStop(1,"#203335");c.fillStyle=g;c.fillRect(0,0,128,128);
      for(let i=0;i<18;i++){c.fillStyle="#a3b6b51d";c.fillRect(r()*128,r()*128,1+r()*3,1+r()*5);}
    }),
    mirror:swatch(212,"#9ba7a5",(c,r)=>{
      const grad=c.createLinearGradient(0,0,128,128);grad.addColorStop(0,"#bcc8c3");grad.addColorStop(.48,"#849696");grad.addColorStop(1,"#627b7a");
      c.fillStyle=grad;c.fillRect(0,0,128,128);
      for(let i=0;i<30;i++){c.fillStyle="#a5ada740";c.fillRect(r()*128,r()*128,1+r()*3,1+r()*5);}
      for(const i of [25,36,78]){
        c.strokeStyle="#ebffff38";c.lineWidth=i===25?8:3;c.beginPath();c.moveTo(i+42,0);c.lineTo(i-32,128);c.stroke();
      }
      for(let i=0;i<79;i++){
        const x=r()*128;c.fillStyle="#45332470";c.fillRect(x,124-r()**3*14,1+r()*2,2+r()*4);
      }
      c.strokeStyle="#34414365";c.lineWidth=3;c.strokeRect(2,2,124,124);
    }),
    fabric:swatch(13,"#b2b0a2",(c,r)=>{
      for(let i=0;i<128;i+=2){c.fillStyle=i%4?"#ffffff18":"#25252120";c.fillRect(i,0,1,128);c.fillRect(0,i,128,1);}
      for(let i=0;i<24;i++){c.fillStyle="#554c4130";c.fillRect(r()*128,r()*128,1+r()*6,1+r()*9);}
    }),
    // Metre-based ceramic projection keeps grout pitch constant on a whole
    // floor, a narrow return wall and either side of the en-suite.
    ceramic:architectural(22,6,(c,r)=>{
      c.fillStyle="#646f69";c.fillRect(0,0,256,256);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const x=i*64,y=j*64,t=180+Math.floor(r()*35);
        c.fillStyle=`rgb(${t-6},${t+6},${t+1})`;c.fillRect(x+1,y+1,62,62);
        const glaze=c.createLinearGradient(x,y,x+44,y+64);
        glaze.addColorStop(0,"#ffffff40");glaze.addColorStop(.45,"#effff81c");glaze.addColorStop(1,"#253a3927");
        c.fillStyle=glaze;c.fillRect(x+1,y+1,62,62);
        c.fillStyle="#eaf4df94";c.fillRect(x+1,y+1,62,1);c.fillRect(x+1,y+1,1,62);
        if(r()<.24){
          c.strokeStyle="#30383173";c.lineWidth=.8;c.beginPath();c.moveTo(x+1,y+11);
          for(let n=1;n<=6;n++)c.lineTo(x+n*5,y+8+r()*7+n*4);c.stroke();
        }
        for(let n=0;n<55;n++){
          c.fillStyle=n%3?"#405b5024":"#382c2048";
          c.fillRect(x+r()*64,y+r()**3*15,.5+2*r(),.5+2*r());
        }
      }
    }),
    painted:swatch(593,"#ddd9cc",(c,r)=>{
      for(let i=0;i<42;i++){
        const x=r()*128;c.fillStyle=i%4?"#453a2822":"#fff7d627";c.fillRect(x,0,.3+r()*1.2,128);
      }
      for(let i=0;i<160;i++){
        const x=r()*128,y=(i%2?128:0)+(i%2?-1:1)*r()**4*104;
        c.fillStyle=i%4?"#51423257":"#774b32ab";c.fillRect(x,y,1+r()*2,1+r()*3);
      }
      c.strokeStyle="#44392766";c.lineWidth=2;c.strokeRect(0,0,128,128);
    }),
    wood:architectural(387,0,(c,r)=>{
      c.fillStyle="#dcc09e";c.fillRect(0,0,256,256);
      for(let i=0;i<215;i++){
        const x=r()*256,bow=r()*4-.9;
        c.beginPath();c.moveTo(x,0);
        for(let y=0;y<=256;y+=8)c.lineTo(x+bow*Math.sin(y*.043+x*.036)+Math.sin(y*.012)*6+r(),y);
        c.strokeStyle=i%3?"#56341631":"#fff7d82b";c.lineWidth=.44+r()*2;c.stroke();
      }
      for(const x of [0,85,171,255]){
        c.fillStyle="#3a2c2366";c.fillRect(x,0,1.4,256);
        c.fillStyle="#e9d7ab76";c.fillRect(x+1.4,0,1,256);
      }
      for(let i=0;i<7;i++){
        const x=r()*256,y=r()*256;
        for(let j=0;j<4;j++){
          c.beginPath();c.ellipse(x,y,1+j*1.51,2+j*3.3,.03,0,Math.PI*2);
          c.strokeStyle="#60361943";c.stroke();
        }
      }
    }),
    // Local UVs keep the riser faces textured even on vertical edges.
    // Darken the return beneath each lip and the outer stringer joints.
    tread:architectural(95,0,(c,r)=>{
      c.fillStyle="#d5d4cd";c.fillRect(0,0,256,256);
      for(let i=0;i<3700;i++){
        c.fillStyle=i%3?"#54514731":"#ffffec7d";
        c.fillRect(r()*256,r()*256,.3+r()*.7,1+r()*6);
      }
      for(const vertical of [false,true]){
        const g=c.createLinearGradient(0,0,vertical?0:256,vertical?256:0);
        g.addColorStop(0,"#24241c88");g.addColorStop(vertical?.24:.09,"#25231e00");
        g.addColorStop(vertical?.78:.91,"#25231e00");g.addColorStop(1,"#24241c8a");
        c.fillStyle=g;c.fillRect(0,0,256,256);
      }
    }),
    plaster:architectural(419,3,(c,r)=>{
      c.fillStyle="#aaa99d";c.fillRect(0,0,256,256);
      for(let i=0;i<75;i++){
        const x=r()*256,y=r()*256,rad=4+r()*23,g=c.createRadialGradient(x,y,0,x,y,rad);
        g.addColorStop(0,i%3?"#51493843":"#e2e0c93e");g.addColorStop(1,"#66594800");
        c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);
      }
      c.strokeStyle="#3c39313e";c.strokeRect(0,0,256,256);c.strokeRect(0,0,128,256);
      for(let i=0;i<530;i++){c.fillStyle="#393d344a";c.fillRect(r()*256,r()*256,r()*2,r()*2);}
    }),
    soot:swatch(119,"#736052",(c,r)=>{
      for(let i=0;i<84;i++){const x=r()*128,y=r()*128,v=5+r()*30,g=c.createRadialGradient(x,y,0,x,y,v);g.addColorStop(0,"#171b1bcc");g.addColorStop(1,"#242b2300");c.fillStyle=g;c.fillRect(x-v,y-v,2*v,2*v);}
      for(let i=0;i<190;i++){c.fillStyle="#cbaa8740";c.fillRect(r()*128,r()*128,1+r()*3,1+r()*2);}
    }),
    enamel:swatch(24,"#cdd2cf",(c,r)=>{
      for(let i=0;i<80;i++){c.fillStyle=i%5?"#38382718":"#6b483b8c";c.fillRect(r()*128,r()*128,1+r()*7,1+r()*4);}
    }),
    rubber:swatch(27,"#62605a",(c,r)=>{
      for(let i=0;i<128;i+=6){c.fillStyle="#1e2228a0";c.fillRect(i,0,2,128);}
      for(let i=0;i<36;i++){c.fillStyle="#8d8a7e44";c.fillRect(r()*128,r()*128,2+r()*3,2+r()*3);}
    })
  };
}

const dormIdentity=[
  [0x527c86,0x839b91],[0xc47d85,0x9a6164],[0x936a47,0xa28e6b],[0x78958e,0x58776f],
  [0x9b7854,0x806958],[0xd1c8af,0x999b97],[0x506a6f,0x768588],[0x41676c,0x637e89],
  [0x9d534a,0x7a4f45],[0x4d7270,0x697b71],[0x816143,0x957548],[0x8e8c76,0x777c6e],
  [0x514a43,0x51433b],[0x816f65,0x66554a],[0x6c655e,0x815956],[0x9b846e,0x726456],
  [0x9a8a76,0x7e8c86],[0x6c7f77,0x79746c],[0x9a9991,0x726d65],[0x8d775f,0x5f6c67],
  [0x62463b,0x43352e],[0x74837e,0x4e6b6f],[0x8b8071,0x74685a],[0x8a615b,0x7b5f65]
];
export function roomPalette(id){return dormIdentity[(Math.floor(id/100)-2)*12+id%100-1]??[0x898e80,0x797e75];}

// Room identity reads through the props themselves, even without signage.
// Thin decorations are surface-mounted; no object grows into the walking aisle.
export function roomDetails(r,b,art,plate,mats=null){
  if(typeof r.id!=="number")return;
  const {id,x,z,w,d}=r;
  const side=Math.sign(x),[color,secondary]=roomPalette(id),back=x+side*(w/2-.103);
  const end=z-d/2+.105;
  const at=(u,y,v,W,H,D,material,tint,ry=0,rz=0,rx=0)=>b.box(u,y,v,W,H,D,material,tint,ry,rz,rx);
  // Dry-zone furniture paneling stops at the bathroom boundary. The wet
  // zone instead has ceramic splash protection on its original room walls.
  // Keep all trim on the intact side of the 304–305 breach.
  const dryW=id===305?.83:w-(r.bathroom?.w??0);
  const dryX=id===305?-12.86:x+side*(r.bathroom?.w??0)/2;
  at(dryX,.55,end,dryW-.24,.77,.018,"wood",secondary);
  for(let i=0;i<5;i++)at(dryX+(i/4-.5)*(dryW-.5),.56,end+.012,.025,.75,.016,"plain",0x464643);
  if(r.bathroom){
    const q=r.bathroom,inner=x-side*(w/2-.095);
    at(q.x,.85,end+.02,q.w-.16,1.68,.018,"ceramic",0x9eb5ac);
    at(inner+side*.014,.85,q.z,.018,1.68,q.d-.16,"ceramic",0xa0b3a3);
    at(q.x,1.705,end+.025,q.w-.16,.04,.026,"plain",0x606e65);
    at(inner+side*.023,1.705,q.z,.026,.04,q.d-.16,"plain",0x606e65);
  }
  // Electrical fan, ceiling junction, light conduit and AC on room wall.
  const {x:cx,z:cz}=bedroomFixture(r);
  art.part(new T.CylinderGeometry(.055,.055,.35,9),cx,3.34,cz,"plain",iron);
  art.part(new T.CylinderGeometry(.23,.19,.12,12),cx,3.15,cz,"plain",0xabb2a4);
  art.part(new T.CylinderGeometry(.16,.15,.085,12),cx,3.08,cz,"plain",0xbac2af);
  for(let i=0;i<3;i++){
    const a=id*.09+i*2*Math.PI/3;
    at(cx+Math.cos(a)*.53,3.12,cz-Math.sin(a)*.53,.8,.043,.19,"plain",secondary,a,.025);
  }
  at(back-side*.115,2.86,z+.19,.25,.36,Math.min(1.18,d*.38),"enamel",0xbcc0b1);
  for(let i=0;i<5;i++)at(back-side*.255,2.755+i*.04,z+.19,.022,.013,Math.min(1.03,d*.34),"plain",0x46504e);
  art.wire([[back-side*.06,2.77,z+.72],[back-side*.05,2.83,z+.92],[back-side*.05,3.32,z+.96],[cx,3.32,z+.96],[cx,3.32,cz]],.011,0x565653);
  // Keep electrical sockets on the dry desk wall. The real light switch is at the door.
  at(back-side*.025,.42,z-.43,.04,.108,.156,"enamel",paper);
  for(const j of [-1,1])at(back-side*.052,.42,z-.43+j*.032,.014,.048,.022,"plain",dark);
  // Small faded floor mat, with colour determined by the occupant.
  // Not padded geometry: thickness only 3 mm.
  at(x-side*.66,.006,z+.53,Math.min(1.28,w*.27),.009,Math.min(.92,d*.27),"fabric",color);
  for(const j of [-1,1])at(x-side*.66,.011,z+.53+j*.35,Math.min(1.1,w*.25),.002,.044,"plain",secondary);
  // Decorative wall collage is unique in shape and color for all 24 rooms.
  const u=id===305?dryX:x+side*Math.min(w*.12,.58);
  if([201,203,206,210,212,303,306,307,310,311].includes(id)){
    for(let i=0;i<3;i++){
      at(u+side*(i-1)*.29,1.86+i%2*.22,end+.035,.26,.43,.055,"wood",0x75634e);
      at(u+side*(i-1)*.29,1.86+i%2*.22,end+.068,.21,.37,.015,"plain",[color,0xb2ad9a,secondary][i]);
      for(let k=0;k<3;k++)at(u+side*(i-1)*.29,1.76+i%2*.22+k*.092,end+.08,.15,.025,.009,"plain",0x4b514d);
    }
  }else if([202,204,208,209,305,312].includes(id)){
    at(u,1.83,end+.039,.58,.76,.06,"wood",secondary);
    at(u,1.83,end+.078,.48,.66,.018,id===202?"mirror":"fabric",color);
    if(id===312){
      for(let i=0;i<5;i++)at(u+.19*Math.sin(i*2.513),1.83+.19*Math.cos(i*2.513),end+.09,.12,.12,.013,"plain",brass,0,i*.4);
    }else for(let k=-1;k<=1;k++)at(u,1.83+k*.17,end+.09,.43,.034,.014,"plain",0xc4b9a4);
  }else{
    for(let j=0;j<2;j++){
      at(u+side*(j-.5)*.43,1.56+j*.35,end+.03,.34,.15,.045,"wood",wood);
      at(u+side*(j-.5)*.43,1.71+j*.35,end+.06,.23,.22,.033,"plain",color);
    }
  }
  if(r.floor===3){
    const severe=[301,309,312].includes(id);
    const spots=id===305?0:severe?10:3;
    for(let i=0;i<spots;i++){
      // Soft-edged soot decal follows the wall surface; a small overlap
      // blends naturally instead of leaving a crisp star-shaped burn.
      const u=dryX+Math.sin(i*2.23+id)*(dryW*.24);
      const y=severe?2.55+.47*Math.cos(i*.72):.35+i*.31;
      const W=.43+(i%3)*.18,H=.57+(i%4)*.19;
      art.part(new T.PlaneGeometry(W,H),u,y,end+.029+i*.001,mats?.sootDecal??"plain",severe?0x8b7967:0xa39b86,0,.08*Math.sin(i*3.1));
    }
    if(severe){
      // Soot belongs to the burned dry living zone. A shallow alpha
      // stain instead of six rotated black blocks keeps wet tiles intact.
      for(let i=0;i<4;i++)art.part(new T.PlaneGeometry(.42,.29),
        x+side*(.83+i*.27),.014,z-.89+i*.11,mats?.sootDecal??"plain",0x877c6c,i*.21,0,-half);
      for(let i=0;i<5;i++)art.wire([[back-side*.08,3.24,z-.85+i*.08],[back-side*.17,3.03,z-.74+i*.1],[back-side*.16,2.8,z-.51+i*.06]],.014,0x383933);
    }
  }
  if(r.bathroom){
    const q=r.bathroom;
    // The shared plan opening and sole doorway/tiled threshold are now
    // rendered in dorm-scene. A hinge-derived second frame would put
    // floating jambs into the living area when the parked leaf moves.
    // Ceiling exhaust and moisture discoloration above the shower.
    at(q.x,3.446,q.z,.47,.12,.47,"enamel",0x9caaa4);
    for(let i=-2;i<=2;i++)at(q.x+i*.071,3.382,q.z,.026,.02,.36,"plain",iron);
  }
}
