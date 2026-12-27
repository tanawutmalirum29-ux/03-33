// Floor at Y=0, facing +Z. The doll's own left is +X.
import * as T from "three";
import {profile,bead,wire,glaze,jointTone,thread,iron,linen} from "./cursed-doll-surface.js";
import {dollHead,dollHair} from "./cursed-doll-head.js";
export {poseCursedDoll} from "./cursed-doll-motion.js";

const {sin,cos,PI}=Math,sides=[-1,1];
const leather=0x533628,brass=0xb18b52;
function bodice(b){
  const rows=[[-.027,.104,.065],[-.003,.103,.062],[.024,.096,.061],[.061,.1,.065],
    [.114,.116,.074],[.149,.123,.066],[.176,.117,.057],[.19,.09,.05],[.201,.047,.041],[.201,.015,.013]];
  profile(b,rows,linen,"linen",26,(pt,a)=>{pt[2]+=.0018*sin(11*a)*cos(a);});
  // Sample the curved panels themselves for the raised seams.
  function at(x,y,side=1,lift=.002){
    const i=rows.findIndex(q=>q[0]>=y);
    const [ya,w,d]=rows[i-1],[yb,W,D]=rows[i],t=(y-ya)/(yb-ya);
    const a=Math.asin(x/(w+t*(W-w)));
    return [x,y,side*((d+t*(D-d))*cos(a)+lift)];
  }
  for(const side of [-1,0,1]){
    const seam=(u,offset=0)=>at(side*(.063+.02*u+.005*sin(PI*u))+offset,.018+.158*u,side?1:-1,.003);
    wire(b,Array.from({length:10},(_,i)=>seam(i/9)),.0027,iron);
    for(let i=0;i<11;i++){
      const u=(i+.3)/11;
      wire(b,[seam(u,-.006),seam(u+.012,.006)],.0019,thread,1);
    }
  }
  for(let i=0;i<3;i++){
    const [x,y,z]=at(0,.151-.047*i);
    bead(b,x,y,z,.011,.011,.006,iron);bead(b,x,y,z+.005,.006,.006,.002,brass,8,4);
  }
  profile(b,[[.196,.055,.044],[.2,.055,.044],[.209,.05,.043]],leather,"leather");
  profile(b,[[.201,.044,.041],[.208,.042,.04],[.246,.041,.04],[.271,.045,.041]],glaze);
  wire(b,[[.012,.206,.041],[.017,.224,.037],[.012,.236,.039],[.022,.253,.036]],.0012,iron,5,.00045);
  b.finish();
}
function dress(b){
  // A flared, box-pleated cloth shell. The first two rows trace the same
  // torn silhouette so the dark return on the hem follows every notch.
  const rows=[[0,.182,.129],[.009,.181,.128],[.049,.174,.12],[.104,.159,.107],
    [.155,.149,.099],[.202,.135,.089],[.249,.119,.077],[.285,.11,.07],[.315,.102,.066]];
  profile(b,rows,linen,"linen",92,(p,a,v,i,j)=>{
    const n=j%92;
    const tear=.007*(1+sin(n*47.8))+.011*Math.max(0,cos(5*n))+.030*Math.max(0,cos(13*a+.6))**14;
    const fold=sin(14*a+.14*sin(7*a+3*v))+.36*cos(28*a);
    const depth=.0075*(1-.51*v)*fold;
    p[0]+=sin(a)*depth;p[2]+=cos(a)*depth;
    p[1]+=-.315+tear*(i<2?1:i===2?.28:0);
    p[3]=(.89+.12*fold)*(i===0?.45:i===1?.76:1);
  });
  for(let i=0;i<24;i++){
    const a=PI*i/12+.025,f=.0075*(sin(14*a)+.36*cos(28*a));
    const p=[(.182+f)*sin(a),-.271,(.129+f)*cos(a)];
    wire(b,[p,[p[0]+.005*sin(i*3),-.318-.016*sin(i*5),p[2]+.005]],.0014,0x5b3a22,2,.00035);
  }
  b.finish();
}

function armShell(upper,lower,side){
  // Puffed cap sleeves, scalloped cuffs, turned porcelain and metal sockets.
  profile(upper,[[-.078,.037,.04],[-.067,.039,.041],[-.058,.047,.05],[-.031,.053,.055],
    [.005,.05,.05],[.028,.041,.041],[.042,.026,.025],[.046,.001,.001]],linen,"linen",20,(p,a,v)=>{
    const f=1+.068*sin(9*a+v)+.024*sin(6*a-3*v);p[0]*=f;p[2]*=f;p[3]=.91+.09*cos(9*a);
  });
  profile(upper,[[-.083,.041,.042],[-.078,.042,.043],[-.065,.041,.041]],0xad8057,"linen",18,(p,a,v)=>p[1]+=.002*cos(9*a)*(1-v));
  profile(upper,[[-.167,.027,.027,0,.6],[-.162,.032,.031],[-.142,.033,.032],[-.072,.036,.036]],glaze);
  upper.finish();
  bead(lower,0,0,0,.029,.029,.029,jointTone,12,8);
  profile(lower,[[-.163,.018,.018,0,.66],[-.153,.024,.023],[-.087,.027,.027],[-.031,.033,.031],[-.019,.027,.026,0,.7]],glaze);
  wire(lower,[[-.009,-.029,.030],[.004,-.052,.03],[-.002,-.058,.028],[.011,-.071,.026],[.009,-.095,.025]],.0014,iron,6,.0004);
  if(side>0){
    // The handle disappears under the bindings, above the broken wrist.
    lower.box(0,-.119,.03,.024,.136,.009,0x817260,"plain");
    profile(lower,[[-.174,.005,.006],[-.17,.021,.019],[-.152,.021,.019]],0x67402a,"leather",12,(p,a,v)=>p[1]+=.004*cos(7*a)*(1-v));
    for(let i=0;i<7;i++){
      const y=-.152+i*.018,w=.029+.00165*i;
      profile(lower,[[y-.014,w,w+.006,.004,.78],[y-.01,w+.002,w+.008,.004],[y+.013,w,w+.005,.003]],
        i%3?0xf3dabc:0xd1b598,"linen",14,(p,a)=>{p[1]+=.008*sin(3*i)*cos(a)+.006*sin(i+a);});
    }
    for(let i=0;i<6;i++)wire(lower,[[-.03,-.059-i*.008,.024],[.026,-.105+i*.01,.034],[.034,-.092+i*.008,.014],
      [.038,-.129+i*.011,.018]],.0013,thread,6,.0003);
  }
  lower.finish();
}
function rightHand(b,f){
  bead(b,0,0,0,.019,.019,.019,jointTone);
  profile(b,[[-.059,.026,.012],[-.043,.031,.018],[-.017,.025,.014],[-.008,.016,.013]],glaze,"china",12);
  wire(b,[[.018,-.026,0],[.033,-.042,.008],[.035,-.06,.015]],.010,glaze,5,.006);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.014,d=.036+.006*sin(i*1.9)+.003*i;
    bead(f,x,0,0,.0069,.0069,.007,jointTone,6,4);
    wire(f,[[x,-.002,0],[x*1.03,-d*.53,.003]],.0066,glaze,2,.006);
    bead(f,x*1.03,-d*.53,.004,.0058,.0058,.0058,jointTone,6,4);
    wire(f,[[x*1.03,-d*.54,.004],[x*1.02,-d*.82,.009],[x,-d,.015]],.0061,glaze,3,.004);
  }
  b.finish();f.finish();
}

function fork(b,stains){
  // Forged spine, flared shoulders and four curved, individually tapered
  // tines. Stains follow the blade and are clipped away during a wipe.
  const steel=0xb6b1a2;
  profile(b,[[-.129,.043,.005,.009],[-.115,.044,.006,.012],[-.098,.036,.007,.018],
    [-.078,.014,.006,.022],[-.059,.009,.006,.025],[.026,.013,.006,.03]],steel,"leather",14);
  wire(b,[[0,.003,.036],[0,-.067,.032],[0,-.105,.022]],.0023,0xffecd1,5);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.022,len=i===1?.224:i===3?.208:.217;
    const shape=[[-len,.0005,.0007,.023],[-len+.014,.004,.003,.016],[-.164,.006,.004,.007],[-.125,.009,.005,.009]];
    profile(b,shape,steel,"leather",8,(p,a,v)=>p[0]+=x*(1+.07*(1-v)));
    profile(stains,shape.map(([y,w,d,z],j)=>[j===3?-.136-i*.006:y,w+.00075,d+.00075,z]),i%2?0x941418:0x790e12,"white",8,
      (p,a,v)=>{p[0]+=x*(1+.07*(1-v));p[1]+=.008*v*v*sin(3*a+i);});
  }
  b.finish();stains.finish();
}
function legShell(b,k,shoe,side){
  profile(b,[[-.284,.031,.031,0,.65],[-.279,.034,.034],[-.234,.037,.038],[-.148,.042,.046],[-.066,.046,.047]],glaze);
  b.finish();
  bead(k,0,0,0,.035,.035,.035,0xcfae88,12,8);
  profile(k,[[-.213,.025,.024,0,.72],[-.2,.026,.026],[-.1,.036,.034],[-.036,.035,.034],[-.023,.03,.03,0,.66]],glaze);
  wire(k,[[.012,.031,.012],[.005,.013,.032],[.01,.006,.033],[.004,-.009,.034],[-.004,-.013,.033],[-.006,-.025,.024]],.0014,iron,7,.0004);
  wire(k,[[.01,-.032,.031],[.018,-.067,.03],[.012,-.083,.033],[.017,-.11,.03],[.015,-.124,.03]],.0012,iron,5,.0005);
  k.finish();
  bead(shoe,0,.001,.011,.03,.028,.041,glaze);
  profile(shoe,[[-.066,.041,.071,.032],[-.064,.048,.081,.034],[-.047,.049,.081,.034],[-.044,.048,.08,.034]],iron,"leather",20);
  profile(shoe,[[-.049,.048,.08,.034],[-.044,.05,.081,.034],[-.039,.049,.079,.034]],0x9b7146,"leather",20);
  profile(shoe,[[-.042,.048,.08,.034],[-.028,.048,.08,.034],[-.013,.045,.076,.034],[0,.04,.065,.027],
    [.008,.036,.049,.008],[.012,.029,.032,.001]],leather,"leather",20);
  profile(shoe,[[.003,.04,.053,.012],[.013,.041,.054,.012],[.024,.04,.051,.009]],0x694732,"leather");
  for(let j=0;j<8;j++){
    const x=(j-3.5)*.008,z=.066-.022*(x/.033)**2;
    wire(shoe,[[x-.002,.015,z],[x+.002,.015,z-.002*x/.03]],.0009,thread,1);
  }
  shoe.ring(.041*side,.012,.012,.014,.0033,brass,"plain",0,PI/2);
  shoe.box(side*.044,.012,.012,.004,.006,.025,brass);
  for(let i=0;i<6;i++)bead(shoe,.028*sin(i*19),-.025+.01*sin(i*5),.111-.009*sin(i*19)**2,.006,.002,.002,0xa17850,6,3);
  shoe.finish();
}

export function buildCursedDoll(root,mats,{joint,painter}){
  const material={plain:mats.cursedDoll||mats.plain};
  const paint=node=>painter(node,material,g=>{
    if(g.userData.enamel)return;
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,.86,.029);
  });
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,.59,0);
  const spine=joint(pelvis,"spine",0,.055,0),neck=joint(spine,"neck",0,.23,0);
  const head=joint(neck,"head",0,.174,.004),hair=joint(head,"sparse-hair");
  const skirt=joint(pelvis,"dress-skirt",0,.064,0);
  bodice(paint(spine));dress(paint(skirt));dollHead(paint(head));dollHair(paint(hair));
  const belt=paint(pelvis);
  profile(belt,[[.051,.111,.073],[.056,.113,.074],[.069,.111,.073],[.072,.108,.069]],leather,"leather",24);
  belt.finish();
  const arms=[],legs=[];
  let stains,weapon;
  for(const side of sides){
    const n=side<0?"R":"L",clavicle=joint(spine,"clavicle."+n,side*.103,.155,0);
    const shoulder=joint(clavicle,"upper-arm."+n,side*.031,0,0);
    const elbow=joint(shoulder,"elbow."+n,0,-.186,0);
    armShell(paint(shoulder),paint(elbow),side);
    if(side>0){
      weapon=joint(elbow,"fork.L",0,-.162,0);
      stains=joint(weapon,"fork-blood");
      fork(paint(weapon),paint(stains));stains.visible=false;
      arms.push({side,clavicle,shoulder,elbow,weapon});
    }else{
      const wrist=joint(elbow,"wrist.R",0,-.164,0),fingers=joint(wrist,"fingers",0,-.059,0);
      rightHand(paint(wrist),paint(fingers));
      arms.push({side,clavicle,shoulder,elbow,wrist,fingers});
    }
    const hip=joint(pelvis,"hip."+n,side*.066,0,0),knee=joint(hip,"knee."+n,0,-.3,0);
    const foot=joint(knee,"foot."+n,0,-.224,0);
    legShell(paint(hip),paint(knee),paint(foot),side);
    legs.push({side,hip,knee,foot,upperLen:.30,lowerLen:.224});
  }
  // Tangled red sewing thread winds around each end of a swap. One
  // batched mesh, with no point light or through-wall overlay.
  const binding=joint(motion,"binding"),filaments=painter(binding,mats);
  for(const side of sides){
    const strand=Array.from({length:35},(_,i)=>{
      const h=i/34,a=h*PI*4+side*1.5,r=.22+.06*cos(h*PI*3);
      return [sin(a)*r,.035+1.24*h,cos(a)*r];
    });
    filaments.tube(strand,.003,.001,0xfa4551,"neon",42,4);
    for(let j=0;j<5;j++){
      const [x,y,z]=strand[3+6*j];
      filaments.part(new T.SphereGeometry(.008,4,2).scale(1,2.5,1),x,y,z,0xff9759,"neon");
    }
  }
  filaments.finish();binding.visible=false;
  const drops=joint(motion,"impact-drops",0,.72,0),red=paint(drops);
  for(let i=0;i<10;i++)bead(red,.095*sin(13*i),.08*cos(i*7),.058*sin(i*4),.004,.006+i*.0006,.004,0x9e1818,5,4,i*.65);
  red.finish();drops.visible=false;
  // Attach dynamic geometry to the rig once. Gestures deform only the
  // locks below the ear and the skirt below the waist.
  function bind(node){
    const g=node.children[0].geometry,pos=g.attributes.position;
    pos.setUsage(T.DynamicDrawUsage);g.computeBoundingSphere();g.boundingSphere.radius+=.19;
    return {g,pos,rest:pos.array.slice()};
  }
  return {motion,pelvis,spine,neck,head,skirt,hair,arms,legs,weapon,stains,binding,drops,locks:bind(hair),hem:bind(skirt)};
}
