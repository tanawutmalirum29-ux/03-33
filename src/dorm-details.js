import * as T from "three";
import { floorSounds, curtains, cart } from "./dorm-plan.js";
import { texture, surface } from "./materials.js";
import { drawSignText } from "./sign-text.js";

const dark=0x1b2424,iron=0x677975,brass=0xceac6a,paper=0xe2ddc2,red=0x963c2d,wood=0x936846;
const half=Math.PI/2;

// One material for all the Thai lettering. The builder can merge the plates
// for a floor into one draw call, including the room numbers and exit signs.
export function signAtlas(uniforms){
  const cols=8,rows=16,w=256,h=96,ids=new Map();
  let ctx;
  const map=texture(w*cols,h*rows,c=>{ctx=c;});
  const material=surface(map,0,uniforms);
  return (art,text,x,y,z,width,angle,green)=>{
    const key=String(green)+text;
    if(!ids.has(key)){
      const i=ids.size;
      ids.set(key,i);
      ctx.save();ctx.translate(i%cols*w,Math.floor(i/cols)*h);
      ctx.fillStyle=green?"#0a3c37":"#191f1c";
      ctx.fillRect(0,0,w,h);
      ctx.strokeStyle=ctx.fillStyle=green?"#97ffda":"#ffdf9e";
      ctx.lineWidth=2;ctx.strokeRect(6,6,w-12,h-12);
      drawSignText(ctx,text,w,h);
      ctx.restore();
    }
    const index=ids.get(key),geo=new T.PlaneGeometry(width,Math.min(.62,width*.4));
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=(index%cols+.01+uv.getX(i)*.98)/cols;
      const v=1-(Math.floor(index/cols)+.99-uv.getY(i)*.98)/rows;
      uv.setXY(i,u,v);
    }
    art.part(geo,x,y,z,material,0xffffff,angle);
  };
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
    book(id===201?.19:0,.95,-.24,.08);
    for(let i=0;i<4;i++)put(.04,.94+i*.055,.28,.44,.05,.38,[iron,red,paper,dark][i],i*.12);
  }
  if(id==="CCTV"){
    for(const a of [-1,1])for(const y of [1.25,1.84]){
      put(.92*a,y,0,.75,.56,.26,dark);
      put(.92*a,y,-.14,.64,.45,.04,0x5b8a79);
      for(let j=-1;j<=1;j++)put(.92*a,y+.11*j,-.17,.61,.026,.01,0x3a554c);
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
      const y=1.99+.037*i*i;
      put(side*.24,y,i*.44,.03,.39,.34,paper);
      put(side*.21,y+.02,i*.44,.03,.28,.28,i%2?0x71685a:0x434c4b);
      put(side*.21,y+.21,i*.44,.05,.092,.04,wood);
    }
    if(id===305)plate("คนหาย",x+.09,1.14,z-.41,.51,half);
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
    const sideZ=z-1.396;
    put(-.81,1.92,-1.396,.72,.94,.045,paper);
    put(-.81,2.29,-1.361,.72,.19,.024,red);
    for(let i=-2;i<=2;i++)for(let j=0;j<4;j++)put(-.81+i*.111,2.05-j*.128,-1.353,.065,.064,.018,i===1&&j===2?red:iron);
    plate("12 ธ.ค.",x-.81,2.29,sideZ+.065,.53,0);
    plate("★ เมย์",x+.051,1.06,z,.32,-half,true);
    for(const k of [-1,1]){
      const reelZ=z-.28+k*.12;
      art.part(new T.TorusGeometry(.087,.016,5,18),x,1.16,reelZ,"plain",brass,0,0,half);
      for(let j=0;j<3;j++)put(0,1.165,-.28+k*.12,.018,.015,.14,dark,j*1.047);
    }
    for(let j=0;j<6;j++)put(-.239,1.03,-.47+.08*j,.086,.052,.047,j===0?red:paper);
  }
}
export function equipment(p,b,art,plate){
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
      plate("ตู้จดหมาย",x-.403,2.57,z,1.5,-half);break;
    case "counter":
      put(0,.54,0,w,1.06,d,0x624332);
      put(0,1.1,0,w+.1,.105,d,wood);
      for(let i=-2;i<=2;i++)put(-w/2,.52,i*.29,.061,.78,.084,brass);break;
    case "pipe":
      art.part(new T.CylinderGeometry(.17,.17,p.floor===4?1:3.8,12),x,p.floor===4?.5:1.9,z,"plain",0x526564);
      for(const y of [.23,.8,2.05,3.27])if(y<1||p.floor!==4)put(0,y,0,w,.1,d,iron);break;
    case "toilet":
      put(0,.51,-.53,.76,1,.27,paper);art.ball(x,.35,z,.4,.31,.55,"plain",paper);
      art.ball(x,.591,z,.32,.077,.395,"plain",dark);
      put(.47,1,0,.052,2,d,0x647771);break;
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
      put(0,1.16,0,w,2.32,d,0xcbc8bb);put(0,1.53,0,w+.025,.04,d+.03,dark);
      put(-.28,1.22,.52,.067,.52,.074,iron);break;
    case "stove":
      put(0,.51,0,w,1,d,iron);
      for(const s of [-1,1]){
        art.part(new T.CylinderGeometry(.33,.35,.067,16),x+.48*s,1.03,z,"plain",dark);
        put(.46*s,.88,-.5,.23,.1,.073,dark);
      }
      break;
    case "vending":
      put(0,1.21,0,w,2.42,d,red);put(0,1.52,-.52,1.21,1.14,.054,dark);
      for(let i=-2;i<=2;i++)for(let j=0;j<3;j++)put(i*.205,1.18+j*.35,-.566,.14,.25,.045,(i+j)%2?0xe0dbc4:0x9e5028);
      put(0,.54,-.527,.86,.33,.058,dark);
      plate("น้ำดื่ม",x,2.23,z-.564,.86,Math.PI,true);break;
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

export function interactiveDetails(f,b,art,detail,build,updates){
  for(const q of floorSounds.filter(q=>q.floor===f)){
    if(q.kind==="water"){
      for(let i=0;i<5;i++)art.ball(q.x+.42*Math.sin(i),.01,q.z+.23*Math.cos(i),.61,.012,.35,"plain",0x365960);
    }else if(q.kind==="paper"){
      for(let i=1;i<=6;i++)b.box(q.x+.47*Math.sin(i),.009+i*.002,q.z+.44*Math.cos(i),.26,.003,.39,"plain",paper,i*3.2);
    }else{
      art.part(new T.CylinderGeometry(.09,.09,.41,10),q.x,.098,q.z,"plain",0x285646,0,half);
      b.box(q.x,.1,q.z,.15,.201,.162,"plain",paper);
      b.box(q.x+.24,.1,q.z,.18,.077,.072,"plain",0x326150);
    }
  }
  for(const c of curtains.filter(q=>q.floor===f)){
    b.box(c.x,2.57,c.z,.056,.06,c.d+.33,"plain",iron);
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
  if(f===2){
    const shadow=new T.Group(),a=build(shadow);
    a.ball(-16.23,1.53,-4.5,.04,.185,.13,"plain",dark);
    a.ball(-16.23,1.17,-4.5,.04,.23,.22,"plain",dark);
    a.finish();detail.add(shadow);
    updates.push((d,t,scare)=>{shadow.visible=scare===202;});
  }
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
    put(u-(halfOpen?frame/4:0),1.61,0,halfOpen?frame/2:frame,1.08,.04,paper,"window");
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
  box(0,2.77,18.53,3.84,.8,.18,"wood",wood);
  plate("หอพัก ๓๓",0,2.77,18.64,3.7,0);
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
