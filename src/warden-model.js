import * as T from "three";

// A stylized, carved 3D character based on the game's 03:33 cover art.
// Every mesh is attached to the existing articulated rig; no new physics,
// logic, texture downloads, or image billboards. Units are metres, front +Z.
const PI=Math.PI, sides=[-1,1];
const fabric=0x62343e, lining=0x3a222b, seam=0x70454e;
const skin=0x9c9f98, skinDark=0x686b65, hair=0x25272a, hairLit=0x3d4144;
const iron=0x3b3835, brass=0xb29b61, keyEdge=0x77633c;

// Hand-sculpted cross sections with optional local deformation. Duplicate
// vertices per face to build real angular cloth/cheek planes, and give each
// face restrained baked color variation. Sequential indices allow batching
// with existing indexed meshes and all shared Three.js materials.
export function form(p,rings,color,{
  segments=24,fold=0,seed=1,facets=true,deform=null,shade=null,mat="plain",arc=null
}={}){
  const points=[],uv=[],indices=[];
  for(let i=0;i<rings.length;i++){
    const [y,w,d,z=0]=rings[i];
    for(let j=0;j<=segments;j++){
      const [start,end]=arc?arc(y):[0,2*PI];
      const a=start+j*(end-start)/segments,lower=1-i/(rings.length-1);
      const r=1+fold*(.8*Math.cos(7*a+.22*i)+.45*Math.sin(11*a-.18*i))*(.25+.75*lower);
      let v=[Math.sin(a)*w*r,y,z+Math.cos(a)*d*r];
      if(deform)v=deform(v,a,i,j,lower);
      points.push(...v);uv.push(j/segments,i/(rings.length-1));
      if(i&&j){const k=i*(segments+1)+j;indices.push(k-segments-2,k-segments-1,k,k-segments-2,k,k-1);}
    }
  }
  let geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  geo.computeVertexNormals();
  if(facets){const raw=geo.toNonIndexed();geo.dispose();geo=raw;geo.computeVertexNormals();geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));}
  const base=new T.Color(color).convertLinearToSRGB(), pos=geo.attributes.position;
  const tint=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
    const j=facets?Math.floor(i/3):i;
    const random=Math.sin((j+seed)*78.233)*43758.5453;
    const s=shade?shade(pos.getX(i),pos.getY(i),pos.getZ(i),j):1;
    const factor=s*(facets?.94+.12*(random-Math.floor(random)):.985+.03*(random-Math.floor(random)));
    tint[i*3]=Math.min(1,base.r*factor);
    tint[i*3+1]=Math.min(1,base.g*factor);
    tint[i*3+2]=Math.min(1,base.b*factor);
  }
  geo.setAttribute("tint",new T.BufferAttribute(tint,3));
  p.part(geo,0,0,0,color,mat);
}

export function panel(p,points,color){
  // Flat tailored collar, draped placket or sculpted nose plane. Winding
  // faces the front of the model (+Z) for both left and right panels.
  const pos=[],uv=[];
  for(let i=1;i<points.length-1;i++){
    let a=points[0],b=points[i],c=points[i+1];
    if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0)[b,c]=[c,b];
    pos.push(...a,...b,...c);uv.push(0,0,1,0,.5,1);
  }
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(Array.from({length:pos.length/3},(_,i)=>i));
  geo.computeVertexNormals();p.part(geo,0,0,0,color);
}

// A continuous facial surface with actual sculpted anatomy. The front
// profile is sampled by the face, eyelids, eye sockets and lips so nothing
// floats over the cheeks or clips through the nose when turning the head.
const faceRings=[
  [-.165,.015,.024,.041],[-.160,.029,.041,.035],[-.150,.042,.054,.024],
  [-.140,.052,.064,.016],[-.120,.062,.075,.007],[-.101,.066,.084,.002],
  [-.079,.072,.091,-.002],[-.055,.078,.098,-.003],[-.033,.087,.107,-.006],
  [-.012,.092,.113,-.007],[.009,.093,.111,-.009],[.027,.090,.105,-.010],
  [.045,.088,.106,-.011],[.064,.088,.110,-.013],[.086,.090,.113,-.015],
  [.109,.091,.111,-.019],[.134,.087,.105,-.022],[.156,.075,.093,-.027],
  [.178,.056,.073,-.031],[.192,.031,.043,-.035],[.198,.002,.003,-.038],
];
const faceTone=0x777368;
const g2=(x,y,cx,cy,wx,wy)=>Math.exp(-(((x-cx)/wx)**2)-((y-cy)/wy)**2);
function facialRelief(x,y){
  const ax=Math.abs(x);
  // Deep eyes, pronounced cheekbone arch, hollow lower cheeks, strong
  // nose bridge and tip, philtrum, narrow mouth and sharp chin.
  return -.026*g2(ax,y,.047,.027,.027,.023)
    +.019*g2(ax,y,.068,-.011,.023,.025)
    -.024*g2(ax,y,.058,-.066,.025,.034)
    -.009*g2(ax,y,.083,.072,.019,.036)
    +.025*g2(x,y,0,.019,.012,.052)
    +.038*g2(x,y,0,-.029,.016,.023)
    +.013*g2(ax,y,.014,-.043,.010,.013)
    -.008*g2(ax,y,.010,-.053,.007,.007)
    +.007*g2(x,y,0,-.069,.023,.018)
    +.009*g2(x,y,0,-.112,.030,.016)
    +.007*g2(x,y,0,-.151,.027,.014);
}
function faceDepth(x,y){
  let i=1;while(i<faceRings.length-1&&y>faceRings[i][0])i++;
  const a=faceRings[i-1],b=faceRings[i],t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
  const w=T.MathUtils.lerp(a[1],b[1],t),d=T.MathUtils.lerp(a[2],b[2],t),z=T.MathUtils.lerp(a[3],b[3],t);
  const front=Math.sqrt(Math.max(0,1-(x/w)**2));
  return z+d*front+facialRelief(x,y)*front**.35;
}
function face(h){
  form(h,faceRings,faceTone,{
    segments:56,facets:false,seed:37,
    deform:([x,y,z],a)=>[x,y,z+facialRelief(x,y)*Math.max(0,Math.cos(a))**.35],
    shade:(x,y,z)=>{
      if(z<.015)return .92;
      const ax=Math.abs(x);
      // Baked discoloration gives the bone structure readability even
      // in the game's small flashlight pool. Fine irregular mottling is
      // vertex-local, not a new texture or extra material.
      const mottle=.027*Math.sin(x*173+y*97)+.032*Math.sin(x*76-y*137)*Math.sin(y*144+z*58);
      return 1-.48*g2(ax,y,.047,.027,.032,.032)
        -.34*g2(ax,y,.060,-.061,.029,.044)
        -.20*g2(ax,y,.085,.074,.023,.054)
        +.12*g2(ax,y,.062,-.010,.025,.019)
        -.15*g2(x,y,0,-.080,.022,.017)
        -.11*g2(ax,y,.058,.105,.027,.057)
        -.13*g2(ax,y,.024,-.052,.012,.010)+mottle;
    }
  });
  for(const side of sides){
    const s=side;
    // Ear has a narrow outer helix and a recessed concha rather than a
    // prominent sphere. The swept hair covers the upper pinna.
    h.ball(s*.091,-.015,-.028,.014,.032,.020,faceTone,"plain",0,0,-s*.12);
    h.ball(s*.102,-.013,-.019,.006,.020,.009,0x615f57);
    h.tube([[s*.102,.004,-.021],[s*.108,-.015,-.014],[s*.102,-.034,-.020]],.003,.002,0x80796e,"plain",6);
    // Almond-shaped cloudy eyes with shaped lids following the sculpt.
    const ex=s*.045,ey=.026,half=.021;
    const positions=[],uv=[],indices=[],colors=[];
    const put=(x,y,z,col)=>{positions.push(x,y,z);uv.push(.5+x*3,.5+y*3);colors.push(...new T.Color(col).convertLinearToSRGB().toArray());};
    put(ex,ey,faceDepth(ex,ey)+.011,0x8f9086);
    const count=24;
    for(let ring=1;ring<=2;ring++){
      const r=ring/2;
      for(let j=0;j<=count;j++){
        const a=2*PI*j/count,dx=half*Math.cos(a)*r;
        const y=ey+(Math.sin(a)>0?.0075:.0065)*Math.sin(a)*r-s*dx*.13;
        const x=ex+dx;
        put(x,y,faceDepth(x,y)+.002+.009*(1-r*r),ring===1?0x8d8e85:0x3d403a);
        if(j){
          const k=1+(ring-1)*(count+1)+j;
          if(ring===1)indices.push(0,k-1,k);
          else indices.push(k-count-2,k-1,k,k-count-2,k,k-count-1);
        }
      }
    }
    const eye=new T.BufferGeometry();
    eye.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    eye.setAttribute("uv",new T.Float32BufferAttribute(uv,2));eye.setIndex(indices);
    eye.setAttribute("tint",new T.Float32BufferAttribute(colors,3));eye.computeVertexNormals();h.part(eye,0,0,0,0xffffff);
    // Thin pale lifeless iris, no cartoon pupil or bright glowing disk.
    const ix=ex+s*.001,iy=ey+.001,iz=faceDepth(ix,iy)+.0115;
    h.ball(ix,iy,iz,.0076,.0054,.0024,0x999f94);
    h.ball(ix-s*.002,iy+.002,iz+.003,.0014,.0014,.001,0x393e37,"neon");
    const lid=(upper)=>Array.from({length:7},(_,i)=>{
      const dx=(i/6*2-1)*half;
      const x=ex+dx,y=ey+(upper?.0075:-.0065)*Math.sqrt(Math.max(0,1-(dx/half)**2))-s*dx*.13;
      return [x,y,faceDepth(x,y)+.004];
    });
    h.tube(lid(true),.0036,.0021,0x35352f,"plain",8);
    h.tube(lid(false),.002,.0014,0x646159,"plain",8);
    const row=(points,offset=.002)=>points.map(([x,y])=>[s*x,y,faceDepth(s*x,y)+offset]);
    h.tube(row([[.018,.039],[.037,.047],[.060,.050],[.078,.044]],.002),.0044,.0016,0x35312d,"plain",8);
    h.tube(row([[.027,.009],[.048,.004],[.070,.011]]),.0026,.0012,0x69675d,"plain",7);
    h.tube(row([[.024,-.054],[.040,-.080],[.046,-.103]],.001),.0015,.0008,0x6c6258,"plain",7);
    h.ball(s*.011,-.052,faceDepth(s*.011,-.052)+.001,.0040,.0021,.0014,0x33332d);
    // Fine rounded wire rims fitted close to the sockets. Glasses are
    // smaller and set into the face, like the reference portrait.
    h.part(new T.TorusGeometry(.031,.0021,5,28).scale(1,.98,1),s*.046,.026,.109,0x302e29,"plain",-.08,s*.27,-s*.045);
    h.tube([[s*.077,.028,.102],[s*.096,.039,.056],[s*.105,.010,-.025]],.0024,.0018,0x37332d,"plain",8);
  }
  h.tube([[-.015,.029,.116],[0,.035,.132],[.015,.029,.116]],.0022,.002,0x34312b,"plain",7);
  // Tight, unsmiling lips with downturned corners. Actual contour follows
  // the sculpted mouth instead of a wide drawn-on curved line.
  const lip=(y,dy)=>[-.026,-.018,-.009,0,.009,.018,.026].map((x,i)=>{
    const yy=y+dy*Math.cos(x/.026*PI/2)+(i===0||i===6?-.004:0);
    return [x,yy,faceDepth(x,yy)+.0035];
  });
  h.tube(lip(-.098,.0028),.0025,.001,0x3e342d,"plain",8);
  h.tube(lip(-.105,.0015),.0029,.0012,0x6a5c55,"plain",8);
  h.tube([[0,-.123,faceDepth(0,-.123)+.001],[-.011,-.122,faceDepth(-.011,-.122)+.001]],.0016,.001,0x6e6258,"plain",4);
}

function coiffure(h){
  // Deep swept side part, broad back volume, hairline above one temple.
  // A lower flattened chignon replaces the tall cylindrical topknot.
  form(h,[[-.091,.087,.104,-.044],[-.044,.114,.137,-.046],[.015,.128,.145,-.040],
    [.075,.132,.145,-.037],[.132,.128,.128,-.035],[.183,.103,.103,-.040],
    [.215,.067,.067,-.050],[.229,.008,.012,-.057]],0x202123,{
      segments:32,fold:.024,seed:10,facets:false,
      deform:([x,y,z],a,i)=>{
        const front=Math.max(0,Math.cos(a)),sidepart=.043*Math.sin(a-.25)*Math.max(.3,front);
        if(i===0)y+=.194*Math.pow(front,1.55)+sidepart;
        if(i===1)y+=.144*Math.pow(front,1.35)+sidepart;
        if(i===2)y+=.113*Math.pow(front,1.25)+sidepart;
        if(i===3)y+=.084*front+sidepart;
        return [x,y,z];
      },shade:(x,y,z)=>.86+.16*Math.max(0,z+.13)+.07*Math.cos(Math.atan2(x,z+.038)*8+y*25)
    });
  form(h,[[.167,.055,.062,-.102],[.193,.095,.086,-.104],[.231,.105,.087,-.107],
    [.272,.082,.078,-.107],[.291,.038,.041,-.111],[.297,.005,.006,-.111]],0x1b1c1d,{
      segments:18,fold:.055,seed:18,facets:false
    });
  for(const s of sides)for(let i=0;i<4;i++){
    h.tube([[s*(.010+i*.020),.217,-.047],[s*(.062+i*.015),.172,.054],
      [s*(.104+i*.006),.098,.067],[s*(.122-i*.006),.029,.027],[s*.099,-.025,-.034]],
      .0017,.0008,i%2?0x252526:0x292829,"plain",8);
  }
}

function wardenArm(parent,mats,joint,painter,side,anchor){
  const sideName=side<0?"L":"R";
  const shoulder=joint(parent,"shoulder."+sideName,...anchor),upperLen=.419,foreLen=.398;
  const a=painter(shoulder,mats);
  // Short, tailored, angular sleeves with a real flared cuff, followed by
  // a thin bare upper arm; unlike the old cylindrical sleeve-to-elbow.
  form(a,[[-.252,.075,.062],[-.218,.074,.064],[-.145,.069,.061],
    [-.060,.070,.066],[-.012,.066,.061],[.035,.045,.043]],fabric,{segments:16,fold:.055,seed:27});
  form(a,[[-.263,.073,.061],[-.252,.076,.063],[-.240,.075,.062]],lining,{segments:16,fold:.03});
  form(a,[[-upperLen,.027,.029],[-.355,.034,.032],[-.284,.039,.033],[-.220,.041,.035]],skin,{segments:16,seed:40});
  a.finish();

  const elbow=joint(shoulder,"elbow."+sideName,0,-upperLen,0),b=painter(elbow,mats);
  b.ball(0,0,0,.030,.034,.029,0x929187);
  form(b,[[-foreLen,.019,.018],[-.338,.022,.019],[-.251,.028,.024],[-.116,.036,.029],
    [-.035,.032,.027],[.021,.027,.026]],skin,{segments:14,seed:42});
  for(const s of sides)b.tube([[s*.013,-.07,.026],[s*.018,-.20,.027],[s*.010,-.345,.015]],.0034,.0015,0x88877c,"plain",7);
  b.finish();

  const wrist=joint(elbow,"wrist."+sideName,0,-foreLen,0),h=painter(wrist,mats);
  form(h,[[-.097,.032,.020,.009],[-.078,.036,.023,.007],[-.040,.031,.022,.004],
    [-.012,.022,.018],[.017,.019,.018]],skin,{segments:14,seed:9});
  // The right hand hooks a single metal ring with curled fingers and a
  // thumb tucked against the index finger, not an open hand with a chain.
  const grip=side<0;
  if(grip){
    h.tube([[side*.021,-.026,.007],[side*.034,-.055,.026],[side*.031,-.079,.043],[side*.020,-.097,.041]],.011,.006,skin,"plain",9);
    h.tube([[side*.026,-.088,.045],[side*.020,-.097,.043]],.0045,.0025,0x555650,"plain",4);
  }else{
    h.tube([[side*.022,-.025,.004],[side*.042,-.058,.012],[side*.040,-.091,.026]],.012,.006,skin);
    h.tube([[side*.040,-.086,.026],[side*.031,-.100,.031]],.006,.003,keyEdge);
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.019;
    h.tube([[x*.56,-.021,-.016],[x*.84,-.051,-.020],[x,-.086,-.016]],.0027,.0012,0x797b73,"plain",5);
  }
  h.finish();
  const fingers=joint(wrist,"fingers."+sideName,0,-.087,.003),f=painter(fingers,mats);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.019,len=[.093,.121,.134,.101][i];
    if(grip){
      // Long index/middle fingers actually wrap over the top wire.
      const down=.048+Math.abs(i-1.5)*.008;
      f.tube([[x,0,0],[x,-down*.56,.004],[x,-down,.022],
        [x,-down*.81,.046],[x*.92,-down*.40,.046],[x*.88,-down*.16,.029]],.010,.0045,skin,"plain",10);
      f.ball(x,-down*.56,.003,.009,.011,.008,0x939186);
      f.tube([[x*.92,-down*.40,.050],[x*.88,-down*.16,.034]],.0048,.0023,0x454542,"plain",4);
    }else{
      const z=.027+i*.004;
      f.tube([[x,0,0],[x*1.13,-len*.4,.009],[x*1.15,-len*.76,z*.66],[x*1.16,-len,z]],.010,.004,skin,"plain",7);
      f.ball(x*1.13,-len*.43,.004,.009,.011,.008,0x939186);
      f.tube([[x*1.16,-len*.88,z-.004],[x*1.16,-len*1.035,z+.002]],.0048,.0023,0x454542,"plain",4);
    }
  }
  f.finish();
  return {side,shoulder,elbow,wrist,fingers};
}

export function buildWarden(root,mats,{joint,painter,leg}){
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.15,0);
  const skirt=joint(pelvis,"skirt"),p=painter(skirt,mats);
  skirt.scale.y=1.047;
  // Long fitted dress with worn front/back vents, like a real split
  // skirt. At the waist both panels meet; from mid-thigh the vents open
  // progressively to permit full strides without inflating the cloth.
  const skirtRings=[[-.90,.282,.210],[-.83,.280,.209],[-.69,.261,.198],[-.53,.237,.186],
    [-.40,.209,.157],[-.28,.182,.132],[-.14,.151,.111],[-.06,.137,.095],[.045,.136,.101]];
  for(const side of sides){
    const arc=y=>{const t=Math.max(0,Math.min(1,(-y-.19)/.71)),v=.70*t*t+.24*t;const q=side>0?0:PI;return [q+v,q+PI-v];};
    form(p,skirtRings,fabric,{arc,segments:22,fold:.063,seed:33,
      deform:([x,y,z],a,i)=>[x,y+(i===0?.012+.018*(.5+.5*Math.sin(a*9+.3)):0),z],
      shade:(x,y,z)=>.90+.13*(.5+.5*Math.cos(Math.atan2(x,z)*7))+.04*Math.abs(z)});
    form(p,[[-.89,.264,.193],[-.83,.264,.193],[-.71,.245,.181]],lining,{arc,segments:18,fold:.032});
  }
  for(const s of sides){
    p.tube([[s*.105,-.045,.081],[s*.153,-.35,.126],[s*.216,-.60,.162],[s*.242,-.79,.116]],.0035,.0023,seam,"plain",10);
  }
  p.finish();

  const spine=joint(pelvis,"spine",0,.05,0),b=painter(spine,mats);
  // Tailored bodice, angular shoulder seams and pointed collar panels.
  form(b,[[-.085,.139,.098],[-.010,.130,.092],[.125,.127,.091,.002],
    [.255,.151,.112,.006],[.368,.183,.117,.004],[.458,.200,.111,-.011],
    [.505,.160,.092,-.011],[.546,.081,.063,.002]],fabric,{segments:24,fold:.027,seed:25});
  form(b,[[-.09,.143,.106],[-.045,.145,.108],[-.015,.139,.100]],0x433039,{segments:24,fold:.015});
  form(b,[[.490,.086,.070],[.553,.076,.063],[.568,.072,.060]],lining,{segments:18,fold:.01});
  for(const s of sides){
    panel(b,[[s*.010,.51,.078],[s*.077,.551,.067],[s*.137,.458,.101],[s*.059,.390,.124]],0x4e2932);
    b.tube([[s*.076,.549,.070],[s*.138,.455,.104],[s*.059,.390,.126]],.0033,.0024,seam);
    b.tube([[s*.159,.405,.074],[s*.132,.25,.093],[s*.102,.025,.071]],.0038,.0023,lining,"plain",7);
  }
  b.tube([[0,.495,.083],[0,.352,.125],[0,.15,.098],[0,-.035,.108]],.009,.006,lining,"plain",8);
  for(let i=0;i<5;i++)b.ball(0,.33-i*.071,.124-i*.004,.009,.010,.005,0x8d6b65);
  b.finish();

  const neck=joint(spine,"neck",0,.550,0),n=painter(neck,mats);
  form(n,[[-.018,.059,.047,-.005],[.035,.048,.044,.005],[.090,.040,.037,.019],
    [.145,.037,.037,.032],[.205,.041,.039,.044],[.242,.051,.043,.052]],
    faceTone,{segments:22,facets:false,seed:5,
      shade:(x,y,z)=>.79+.10*Math.cos(x*21)+.08*Math.sin(y*24)});
  n.tube([[.027,.006,.040],[.018,.075,.055],[.018,.145,.071],[.027,.218,.080]],.0041,.0017,0x78756a,"plain",9);
  n.tube([[-.029,.015,.035],[-.018,.091,.051],[-.026,.184,.069]],.0036,.0016,0x77736a,"plain",8);
  n.finish();
  const head=joint(neck,"head",0,.258,.056),h=painter(head,mats);
  face(h);coiffure(h);h.finish();
  const wisps=joint(head,"hair.wisps"),w=painter(wisps,mats);
  w.tube([[-.098,.143,.071],[-.112,.058,.096],[-.106,-.014,.101],[-.086,-.086,.094],[-.100,-.150,.085]],.004,.0009,hair,"plain",11);
  w.tube([[.102,.114,.068],[.111,.025,.086],[.108,-.069,.081],[.118,-.150,.073]],.0042,.0010,hair,"plain",10);
  w.finish();

  const arms=sides.map(s=>wardenArm(spine,mats,joint,painter,s,[s*.186,.432,-.004]));
  const legs=sides.map(s=>leg(pelvis,mats,s,s*.081,.555,.595,[0x332a2b,0x68635b,0x252324],"warden"));
  // A single wide antique keyring, held directly in the curled right hand.
  // The top of the ring is precisely within the finger curl. No extra
  // floating chain or link between hand and ring. The keys hang below.
  const chain=joint(arms[0].fingers,"chain",0,-.046,.030),c=painter(chain,mats);
  c.ring(0,-.050,0,.050,.0045,brass,"plain");
  c.finish();
  const keys=joint(chain,"keyring",0,-.099,0),k=painter(keys,mats);
  for(let i=0;i<4;i++){
    const angle=(i-1.5)*.15, x=(i-1.5)*.019, y=0,z=(i%2)*.012-.006;
    const length=[.122,.157,.135,.112][i];
    const endX=x+Math.sin(angle)*length,endY=y-length;
    k.ring(x,y,z,.016,.0036,brass);
    k.tube([[x,y-.014,z],[endX,endY,z]],.005,.004,keyEdge,"plain",5);
    k.box(endX+.009,endY+.010,z,.024,.020,.009,brass,"plain",0,0,angle);
    k.box(endX+.014,endY+.024,z,.015,.010,.008,brass,"plain",0,0,angle);
  }
  k.finish();
  return {motion,pelvis,spine,neck,head,arms,legs,skirt,hair:wisps,chain,keys};
}
