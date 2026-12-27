// Worn, physically shaped 03:33 inventory props, locally modeled in metres.
// Every item is painted into the same builder used by furniture and drops.
// No item body emits light; the discovery halo is handled by loot.js.
import * as T from "three";
const PI=Math.PI;
const planeY=PI/2;

const index=g=>{
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
  return g;
};
function silhouette(points){
  const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;
}
function roundRect(w,h,r){
  const x=-w/2,y=-h/2,s=new T.Shape();
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
  s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);
  s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);s.closePath();
  return s;
}
function solid(b,shape,d,bevel,x,y,z,c,rz=0){
  const geo=new T.ExtrudeGeometry(shape,{depth:d,steps:1,curveSegments:5,
    bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
  geo.translate(0,0,-d/2);
  b.part(index(geo),x,y,z,"plain",c,0,rz,0);
}
function rounded(b,x,y,z,w,h,d,c,r=.012,bevel=.004){
  solid(b,roundRect(w,h,r),d,bevel,x,y,z,c);
}
function cyl(b,x,y,z,top,bottom,h,c,n=24,rx=0,ry=0){
  b.part(new T.CylinderGeometry(top,bottom,h,n,1),x,y,z,"plain",c,ry,0,rx);
}
function ring(b,x,y,z,r,w,c,rx=0,ry=0,n=28){
  b.part(new T.TorusGeometry(r,w,6,n),x,y,z,"plain",c,ry,0,rx);
}
function ball(b,x,y,z,rx,ry,rz,c,n=12){
  b.part(new T.SphereGeometry(1,n,8).scale(rx,ry,rz),x,y,z,"plain",c);
}
function rod(b,pts,r,c){
  const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
  b.part(new T.TubeGeometry(curve,Math.max(4,pts.length*3),r,6,false),0,0,0,"plain",c);
}
function line(b,x1,y1,x2,y2,z,w,c){
  b.box((x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),w,.0024,"plain",c,0,Math.atan2(y2-y1,x2-x1));
}
function scuff(b,x,y,z,w,c,rz=0){
  b.box(x,y,z,w,.0018,.0016,"plain",c,0,rz);
}
function screw(b,x,y,z,r=.008,c=0x8d897b,side=1){
  cyl(b,x,y,z,r,r,.004,c,14,planeY);
  b.box(x,y,z+side*.0024,r*1.18,.002,.0016,"plain",0x383b3a,0,.25);
}
function label(b,sign,text,bg,fg,w,h,x,y,z,back=false){
  if(!sign)return;
  b.part(new T.PlaneGeometry(w,h),x,y,z,sign(text,bg,fg,true),0xffffff,back?PI:0);
}

function flashlight(b){
  // Heavy alloy pocket flashlight with ribbed black grip, lanyard and
  // slightly dented metal head. Lens and switch are non-emissive.
  const black=0x333b3e,edge=0x757c78,steel=0x606b68,rubber=0x222b2f;
  cyl(b,0,-.070,0,.061,.068,.304,black,28);
  cyl(b,0,-.227,0,.066,.066,.026,steel,24);
  ring(b,0,-.242,0,.058,.005,edge,planeY);
  cyl(b,0,.090,0,.071,.062,.045,steel,24);
  cyl(b,0,.157,0,.093,.071,.102,steel,24);
  cyl(b,0,.213,0,.099,.099,.028,black,28);
  cyl(b,0,.229,0,.092,.092,.013,edge,28);
  // Dark lens recess + glass reflected highlight and concentric polished
  // reflector -- geometry, not a flat bright block.
  cyl(b,0,.238,0,.083,.083,.008,0x3e4a4c,32);
  cyl(b,0,.241,0,.069,.069,.002,0x8eaaa3,32);
  ring(b,0,.242,0,.069,.004,0x586967,planeY,0,32);
  ring(b,0,.244,0,.049,.0033,0xb5b9a6,planeY,0,24);
  ball(b,0,.245,0,.012,.003,.012,0xd2cdad);
  // Metal bezel teeth and rubber knurl ribs cast real geometry shadows.
  for(let i=0;i<18;i++){
    const a=i*PI*2/18,s=Math.sin(a),q=Math.cos(a);
    b.box(s*.098,.205,q*.098,.011,.015,.006,"plain",i%3===0?edge:steel,a);
  }
  for(let i=0;i<16;i++){
    const a=i*PI*2/16,s=Math.sin(a),q=Math.cos(a);
    b.box(s*.066,-.076,q*.066,.008,.214,.005,"plain",i%4===0?0x424b4b:rubber,a);
  }
  for(const y of [-.190,-.163,.013,.043])ring(b,0,y,0,.066,.0046,steel,planeY);
  rounded(b,0,.063,.062,.049,.064,.013,0x262d2f,.008,.003);
  rounded(b,0,.065,.074,.030,.039,.006,0x944f2c,.006,.002);
  b.box(0,.077,.079,.021,.005,.002,"plain",0xcb8750);
  b.box(0,.055,.079,.015,.004,.002,"plain",0x503721);
  // Brass identification plate and chipped paint at the body edges.
  rounded(b,0,-.142,.070,.044,.038,.003,0x69716b,.004,.001);
  for(let i=0;i<3;i++)scuff(b,0,-.132-i*.009,.073,.030-i*.004,0x272e2d);
  for(const [x,y,z,a] of [[-.043,-.222,.045,-.3],[.038,.176,.072,.5],[.051,.137,.056,-.6]])
    scuff(b,x,y,z,.018,0xadb1a6,a);
  ring(b,.040,-.253,0,.018,.004,0x6a6e62,0,0,14);
  rod(b,[[.050,-.252,0],[.079,-.258,.004],[.078,-.276,.007],[.060,-.273,.003],[.048,-.257,0]],.004,0x64543a);
}

function key(b){
  // An old door key made of aged brass with a ring-shaped bow and a
  // genuinely toothed bit (silhouette remains legible at game distance).
  const brass=0xa78b51,dark=0x725d35,polished=0xc0a46b;
  ring(b,0,.119,0,.067,.021,brass,0,0,32);
  ring(b,0,.119,.007,.068,.004,polished,0,0,32);
  ring(b,0,.119,-.007,.067,.004,dark,0,0,24);
  cyl(b,0,-.077,0,.020,.019,.267,brass,20);
  for(const y of [.035,.011,-.145,-.195]){
    cyl(b,0,y,0,.027,.027,.020,dark,20);
    ring(b,0,y+.006,0,.026,.0034,polished,planeY,0,20);
  }
  const bit=silhouette([[-.018,-.218],[.068,-.218],[.068,-.198],[.052,-.198],[.052,-.180],[.085,-.180],[.085,-.146],[.055,-.146],[.055,-.157],[-.018,-.157]]);
  solid(b,bit,.030,.003,0,0,0,brass);
  for(const y of [-.208,-.168])line(b,.013,y,.054,y,.019,.0025,dark);
  scuff(b,0,-.083,.021,.028,polished,.08);
  scuff(b,0,-.039,.020,.021,0x77663e,.33);
  b.box(0,.056,.020,.017,.012,.003,"plain",0x8b7146);
  for(const a of [1.1,2.7,4.2,5.6]){
    const x=.071*Math.cos(a),y=.119+.071*Math.sin(a);
    scuff(b,x,y,.022,.009,dark,a);
  }
}

function fuse(b,sign){
  const ceramic=0xd2c6a1,metal=0x9a7e4d,silver=0xb2a78c,oxide=0x5b503d;
  // Old ceramic cartridge fuse, metal ferrules at both ends with contact
  // ridges and insulating seams. Its warm discovery glow stays external.
  cyl(b,0,0,0,.068,.071,.274,ceramic,24);
  ring(b,0,.117,0,.069,.004,0x9b906f,planeY);
  ring(b,0,-.117,0,.071,.004,0x9b906f,planeY);
  for(const side of [-1,1]){
    const y=side*.166;
    cyl(b,0,y,0,.084,.084,.080,metal,24);
    cyl(b,0,side*.207,0,.078,.078,.009,silver,26);
    ring(b,0,side*.192,0,.084,.0048,silver,planeY);
    ring(b,0,side*.143,0,.081,.0038,oxide,planeY);
    cyl(b,0,side*.215,0,.049,.049,.008,0x746e5b,22);
    for(let i=0;i<10;i++){
      const a=i*PI/5;
      b.box(.083*Math.sin(a),y,.083*Math.cos(a),.006,.041,.003,"plain",i%3===0?silver:0x817149,a);
    }
  }
  rounded(b,0,.003,.069,.074,.105,.003,0xbda77a,.006,.001);
  label(b,sign,"F 30A","#bda77a","#3d3429",.072,.048,0,.022,.073);
  // Old handwritten inspection line and discoloured ceramic seams.
  for(const y of [-.019,-.034])scuff(b,0,y,.073,.046,0x554e3d);
  b.box(.023,-.061,.062,.025,.006,.003,"plain",0xa47746,0,.15);
  rod(b,[[.041,-.115,.054],[.044,-.082,.051],[.039,-.060,.055],[.042,-.050,.054]],.0018,0x716451);
  scuff(b,-.035,.102,.060,.022,0x8c7f60,.4);
}

// Warped fabric/paper mesh (front and back are separately surfaced).
// Physical corners and folded, worn creases, not a floating neon panel.
function ward(b){
  const pts=[[-.098,-.216],[-.053,-.219],[-.005,-.211],[.048,-.219],[.098,-.204],
    [.103,-.111],[.098,-.021],[.107,.091],[.094,.196],[.075,.218],[.021,.215],
    [-.025,.222],[-.095,.212],[-.104,.121],[-.099,.031],[-.108,-.093]];
  const shape=silhouette(pts);
  solid(b,shape,.008,.001,0,0,0,0x914337);
  solid(b,roundRect(.180,.404,.007),.002,.0007,0,0,.006,0x9f493d);
  solid(b,roundRect(.176,.400,.007),.002,.0007,0,0,-.006,0x856050);
  // A small folded corner reveals the faded backing.
  const fold=silhouette([[.059,.212],[.076,.212],[.098,.193],[.059,.181]]);
  solid(b,fold,.003,.0008,0,0,.009,0xd4b28a);
  const ink=0xd6ae77,faded=0xb08057;
  function glyph(side){
    const z=side*.010;
    for(const x of [-.078,.078])line(b,x,-.187,x,.185,z,.0024,faded);
    for(const y of [-.187,.185])line(b,-.078,y,.078,y,z,.0024,faded);
    const diamond=(y,r,w,c)=>{
      line(b,0,y+r,r,y,z,w,c);line(b,r,y,0,y-r,z,w,c);
      line(b,0,y-r,-r,y,z,w,c);line(b,-r,y,0,y+r,z,w,c);
    };
    // Original geometric ward pattern: stacked nested diamonds, dots,
    // radial lines and faded calligraphic marks (no borrowed symbols).
    diamond(.071,.041,.0030,ink);diamond(.071,.024,.0020,faded);
    diamond(-.057,.032,.0027,ink);diamond(-.057,.017,.0018,faded);
    line(b,0,.160,0,-.153,z,.0018,ink);
    line(b,-.065,.071,.065,.071,z,.0016,faded);
    line(b,-.055,-.057,.055,-.057,z,.0016,faded);
    for(const y of [.143,-.130])for(const x of [-.041,.041]){
      line(b,x-.010,y-.006,x,y+.006,z,.0021,ink);
      line(b,x,y+.006,x+.010,y-.006,z,.0021,ink);
      line(b,x-.008,y-.010,x+.008,y-.010,z,.0017,faded);
    }
    for(const x of [-.053,-.028,.028,.053]){
      b.part(new T.CircleGeometry(.0035,8),x,-.166,z+.0005*side,"plain",ink,side<0?PI:0);
    }
    for(const y of [-.109,.016,.116])for(const x of [-.062,.062])
      b.part(new T.CircleGeometry(.0030,8),x,y,z+.0005*side,"plain",ink,side<0?PI:0);
  }
  glyph(1);glyph(-1);
  for(const [x,y,w,a] of [[-.055,.203,.036,-.08],[.038,-.201,.040,.2],[-.090,-.07,.012,.8],[.069,.008,.028,.9],[-.043,-.018,.041,.1]])
    scuff(b,x,y,.011,w,0xc1926d,a);
  // Worn fold marks run through the print; softly dark and matte.
  line(b,-.089,-.096,.093,-.093,.011,.0014,0x75433b);
  line(b,-.089,.110,.090,.109,.011,.0011,0x74443a);
}

function tape(b,sign){
  const shell=0x292c2d,edge=0x575a56,ink=0x42413a,paper=0xc6b18e,dark=0x171a1a;
  // Compact cassette with bevelled polymer shell, physical capstan
  // opening, recessed hubs and aged two-sided paper label.
  rounded(b,0,0,0,.510,.238,.038,shell,.014,.005);
  for(const side of [-1,1]){
    const z=side*.026;
    rounded(b,0,.024,z,.472,.133,.004,paper,.010,.0014);
    rounded(b,0,.016,z+side*.004,.289,.085,.003,dark,.016,.0015);
    for(const x of [-.122,.122]){
      cyl(b,x,.016,z+side*.006,.044,.044,.004,0x5b4540,30,planeY);
      ring(b,x,.016,z+side*.010,.040,.0037,0x8c7760,0,0,26);
      cyl(b,x,.016,z+side*.013,.021,.021,.006,0xbab8a6,20,planeY);
      ring(b,x,.016,z+side*.017,.017,.0025,0x595b53,0,0,18);
      cyl(b,x,.016,z+side*.019,.008,.008,.003,dark,12,planeY);
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        b.box(x+.026*Math.cos(a),.016+.026*Math.sin(a),z+side*.012,.015,.004,.003,"plain",0xc1bdab,0,a);
      }
    }
    // Ink stripe and tiny side marker, paper is worn not glowing.
    b.box(0,.077,z+side*.002,.381,.010,.0023,"plain",0x8a4736);
    label(b,sign,side===1?"SIDE A":"SIDE B","#c6b18e","#4b453b",.130,.031,0,.049,z+side*.004,side<0);
    const transport=silhouette([[-.171,-.111],[-.148,-.057],[.148,-.057],[.171,-.111]]);
    solid(b,transport,.004,.002,0,0,z,0x434642);
    b.box(0,-.093,z+side*.004,.122,.014,.003,"plain",0x171918);
    for(const x of [-.114,.114])cyl(b,x,-.091,z+side*.005,.012,.012,.004,0x171918,14,planeY);
    for(const x of [-.223,.223])for(const y of [-.093,.097])screw(b,x,y,z+side*.004,.006,0x8f8e7f,side);
    for(const x of [-.213,.213])line(b,x,-.047,x,.040,z+side*.003,.0018,ink);
    for(const [x,y,w,ang] of [[-.186,.085,.032,.22],[.183,-.052,.024,-.2],[.205,.062,.014,.45]])
      scuff(b,x,y,z+side*.007,w,0x9a8c72,ang);
  }
  // Moulded lower edge with tape path and two spindles.
  b.box(0,-.122,0,.266,.005,.026,"plain",0x131615);
  for(const x of [-.105,.105])b.box(x,-.123,0,.032,.003,.038,"plain",edge);
}

function log(b,sign){
  const green=0x526f5d,binding=0x35473f,page=0xc6bb9e,labelColor=0xccb995,dust=0x8b9479;
  // A soft-cover duty ledger, offset layered pages, thick stitched spine
  // and a creased label. Green cover matches the original quest item.
  rounded(b,0,0,0,.374,.438,.054,page,.009,.003);
  for(const side of [-1,1]){
    rounded(b,0,0,side*.032,.395,.459,.008,green,.013,.003);
    // Slightly bent cover corners wear to light cardboard beneath.
    for(const [x,y,rz] of [[-.180,.208,.26],[.181,-.210,.17],[.174,.215,-.39]])
      scuff(b,x,y,side*.038,.022,dust,rz);
    for(const x of [-.186,.186])line(b,x,-.207,x,.207,side*.038,.0027,0x7a8972);
  }
  rounded(b,-.168,0,0,.057,.456,.079,binding,.009,.004);
  for(const side of [-1,1]){
    line(b,-.139,-.211,-.139,.211,side*.043,.003,0x738471);
    for(let i=0;i<9;i++){
      const y=-.181+i*.045;
      line(b,-.177,y,-.154,y+.004,side*.044,.0022,0x9e9a7d);
    }
  }
  // Irregular paper edge lines, all matte inside the bound stack.
  for(let i=0;i<8;i++){
    const z=-.022+i*.0063;
    b.box(.186,-.006,z,.003,.421,.0011,"plain",i%3===0?0x9f947d:0xb7ad93);
    b.box(.010,.220,z,.324,.0024,.0011,"plain",i%2===0?0xa49b81:0xc2b698);
  }
  rounded(b,.025,.062,.041,.280,.151,.004,labelColor,.006,.0017);
  label(b,sign,"เวรดึก","#ccbb97","#423a30",.248,.085,.025,.077,.045);
  for(const y of [.017,-.003])line(b,-.081,y,.131,y,.045,.0022,0x87795f);
  line(b,.097,.012,.090,.003,.045,.0018,0x63523e);
  line(b,-.092,.113,-.096,.070,.046,.0016,0x96866e);
  rounded(b,.098,-.155,.041,.098,.047,.002,0x6e836b,.004,.001);
  label(b,sign,"312","#6e836b","#d5c8a6",.083,.035,.098,-.155,.044);
  // Frayed bookmark protrudes from the lower page stack.
  const ribbon=silhouette([[.057,-.215],[.096,-.215],[.093,-.259],[.076,-.244],[.057,-.260]]);
  solid(b,ribbon,.003,.0008,0,0,.012,0x843f36);
  scuff(b,.059,-.250,.015,.014,0xbf8672,.3);
}

// A curved film strip is made of actual perforated bands. Each frame and
// sprocket opening follows the same cylindrical curve on both faces.
function filmRibbon(b){
  const base=0x69443b,frame=0x89634d,edge=0x50372e;
  const at=t=>{
    const a=-.50+t*1.24;
    return [.110+t*.173,.070+.070*Math.sin(a)-.044*t*t];
  };
  function patch(u0,u1,y0,y1,c,zoff=0){
    const pos=[],uv=[],idx=[],segments=3;
    for(const side of [-1,1]) {
      const start=pos.length/3;
      for(let i=0;i<=segments;i++){
        const t=T.MathUtils.lerp(u0,u1,i/segments),[x,z]=at(t);
        pos.push(x,y0,z+side*.0015+zoff,x,y1,z+side*.0015+zoff);
        uv.push(i/segments,0,i/segments,1);
        if(i){const k=start+i*2;if(side===1)idx.push(k-2,k,k-1,k,k+1,k-1);else idx.push(k-2,k-1,k,k,k-1,k+1);}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    b.part(g,0,0,0,"plain",c);
  }
  patch(0,1,-.079,.079,base);
  for(const y of [-.112,.101])patch(0,1,y,y+.011,edge);
  for(let i=0;i<6;i++){
    const u=i/6,v=(i+1)/6;
    for(const y of [-.102,.079]){
      patch(u,u+.034,y,y+.023,edge);
      patch(v-.032,v,y,y+.023,edge);
    }
    patch(u+.018,v-.018,-.061,.061,frame,.0018);
    // Dim exposed rectangle, with an uneven light/dark scene impression.
    patch(u+.034,v-.036,-.046,.046,i%2===0?0x5d4c41:0x735b49,.0035);
  }
}
function film(b,sign){
  const black=0x292931,steel=0x76726b;
  cyl(b,0,0,0,.122,.122,.310,black,30);
  // The label winds around the metal canister and has an inset edge seam.
  cyl(b,0,.012,0,.125,.125,.180,0xb29666,30);
  for(const y of [-.081,.105])ring(b,0,y,0,.126,.0034,0x6b5637,planeY,0,28);
  for(const y of [-.173,.173]){
    cyl(b,0,y,0,.142,.142,.041,steel,30);
    ring(b,0,y+Math.sign(y)*.016,0,.133,.005,0xa29a88,planeY,0,30);
    ring(b,0,y-Math.sign(y)*.014,0,.137,.004,0x323338,planeY,0,28);
  }
  cyl(b,0,.198,0,.065,.065,.015,black,24);
  cyl(b,0,.210,0,.042,.042,.012,steel,20);
  cyl(b,0,.216,0,.017,.017,.010,0x37363b,20);
  for(let i=0;i<3;i++){
    const a=i*PI*2/3;
    b.box(.027*Math.sin(a),.219,.027*Math.cos(a),.012,.005,.008,"plain",0x37363b,a);
  }
  rounded(b,0,.025,.126,.113,.079,.003,0xc7b388,.004,.001);
  label(b,sign,"35 mm","#c7b388","#4c3927",.102,.042,0,.042,.130);
  line(b,-.043,-.001,.043,-.001,.131,.002,0x685438);
  line(b,-.034,-.015,.033,-.015,.131,.0018,0x75613d);
  rod(b,[[.107,-.123,.066],[.114,-.061,.050],[.112,.052,.055],[.109,.131,.063]],.006,0x2e2a2b);
  filmRibbon(b);
  for(const [x,y,z,a] of [[.053,.145,.110,.25],[-.049,-.152,.113,-.2],[.035,.062,.122,.5]])scuff(b,x,y,z,.017,0x918269,a);
}

function medkit(b){
  const shell=0xd9d9cb, edge=0x777e74, dark=0x343d3a, red=0xb23132;
  rounded(b,0,-.015,0,.38,.245,.205,shell,.026,.008);
  rounded(b,0,.105,0,.385,.045,.21,0xaeb9ad,.017,.007);
  b.box(0,.084,0,.393,.012,.218,"plain",edge);
  for(const side of [-1,1]){
    b.box(side*.117,.075,.111,.036,.054,.012,"plain",dark);
    b.box(side*.117,.078,.121,.025,.022,.009,"plain",0x9d9b83);
    b.box(side*.095,.103,-.109,.045,.034,.012,"plain",dark);
    b.box(side*.064,.135,0,.021,.037,.022,"plain",dark);
  }
  rounded(b,0,.158,0,.148,.027,.026,dark,.009,.003);
  rounded(b,0,-.027,.112,.123,.123,.009,0xe7e3d5,.013,.003);
  b.box(0,-.027,.121,.025,.093,.009,"plain",red);
  b.box(0,-.027,.122,.093,.025,.009,"plain",red);
  for(const side of [-1,1])b.box(side*.164,-.117,0,.045,.02,.16,"plain",dark);
  for(let i=0;i<5;i++)scuff(b,-.147+i*.055,-.088,.112,.025,0xb4b4a5,.2);
}
export const itemModels=Object.freeze({light:flashlight,ward,fuse,key,tape,log,film,medkit});
export function paintItemModel(type,b,sign){
  if(!Object.hasOwn(itemModels,type))return false;
  itemModels[type](b,sign);
  return true;
}
