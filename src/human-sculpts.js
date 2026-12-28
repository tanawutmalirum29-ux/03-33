// Original hand-sculpted human faces, hair and anatomy for 03:33. Geometry
// uses the same shared material / skin tint format as the existing rig.
// Face relief, eyelids, ear ridges and mouth contours use a single analytic
// surface, so small features are anchored on the skull and never float.
import * as T from "three";
const PI=Math.PI,SIDES=[-1,1];
const gauss=(x,y,cx,cy,wx,wy)=>Math.exp(-(((x-cx)/wx)**2)-((y-cy)/wy)**2);
const mix=(a,b,t)=>a+(b-a)*t;
const rgb=c=>new T.Color(c).convertLinearToSRGB();
const tintColor=(c,scale)=>new T.Color(c).multiplyScalar(scale).getHex();
const styles={
  kairos:{w:.95,d:1.04,jaw:.94,chin:1.10,cheek:1.16,nose:1.12,brow:.96,mouth:.91,age:.32,iris:0x767d76},
  roman:{w:1.02,d:1.02,jaw:1.13,chin:1.01,cheek:1.09,nose:1.08,brow:1.08,mouth:1.0,age:.42,iris:0x594331},
  engineer:{w:.90,d:.96,jaw:.96,chin:.91,cheek:1.04,nose:.89,brow:1.02,mouth:.96,age:.18,iris:0x5d4b39},
  magician:{w:.90,d:.96,jaw:1.08,chin:.86,cheek:.88,nose:1.03,brow:1.04,mouth:.96,age:.12,iris:0x71584a},
  psychologist:{w:.91,d:.95,jaw:1.02,chin:.92,cheek:.83,nose:.80,brow:.89,mouth:1.02,age:.05,iris:0x605649},
  journalist:{w:.94,d:.94,jaw:1.02,chin:.82,cheek:.89,nose:.83,brow:.96,mouth:1.08,age:.07,iris:0x5c4d3b},
  electrician:{w:.96,d:.98,jaw:1.04,chin:.95,cheek:1.02,nose:1.01,brow:.98,mouth:.98,age:.13,iris:0x59615d},
  novice:{w:.96,d:.99,jaw:1.01,chin:.75,cheek:.87,nose:.76,brow:.59,mouth:.95,age:0,iris:0x38271d},
  runner:{w:.91,d:.97,jaw:.90,chin:.91,cheek:1.04,nose:1.0,brow:.88,mouth:.96,age:0,iris:0x493525},
  medic:{w:.88,d:.94,jaw:.83,chin:.89,cheek:.96,nose:.89,brow:.76,mouth:.92,age:.03,iris:0x49352b},
  blind:{w:.96,d:1.02,jaw:.90,chin:1.0,cheek:1.17,nose:1.15,brow:1.2,mouth:.94,age:.95,iris:0x4e4237},
  guard:{w:1.045,d:1.04,jaw:1.15,chin:1.03,cheek:1.05,nose:1.16,brow:1.13,mouth:1.07,age:.35,iris:0x39291f},
};
const headProfile=[
  [-.010,.013,.026,.020],[.001,.034,.052,.016],[.018,.055,.064,.009],
  [.035,.069,.074,.004],[.053,.076,.082,.004],[.071,.081,.088,.001],
  [.090,.088,.092,0],[.110,.095,.100,-.004],[.126,.098,.102,-.007],
  [.144,.095,.098,-.006],[.159,.093,.099,-.009],[.177,.095,.100,-.010],
  [.194,.092,.101,-.012],[.211,.086,.094,-.014],[.227,.070,.079,-.018],
  [.241,.048,.058,-.022],[.250,.021,.027,-.024],[.252,.001,.001,-.024],
];
function shape(job){
  const s=styles[job],rings=headProfile.map(([y,w,d,z])=>{
    const jaw=y<.075?mix(s.jaw,1,Math.max(0,y/.075)):1;
    const py=y<.09?y+(1-s.chin)*(.09-y)*.37:y;
    return [py,w*s.w*jaw,d*s.d,z];
  });
  const portrait=job==="novice"||job==="journalist"||job==="psychologist"||job==="magician"||job==="engineer"||job==="roman"||job==="kairos";
  // Extra contour lines around the eyelids, alae, lips and chin. The same
  // interpolant samples the surface for the lip and brow curves below.
  if(portrait){
    for(const h of [.010,.027,.046,.060,.065,.080,.087,.096,.102,.116,.135,.151,.166]){
      const i=rings.findIndex(([y])=>y>h),a=rings[i-1],b=rings[i];
      rings.splice(i,0,a.map((v,j)=>mix(v,b[j],(h-a[0])/(b[0]-a[0]))));
    }
  }
  const eyeY=.145,ex=.040*s.w;
  const relief=(x,y)=>{
    const ax=Math.abs(x);
    return (portrait?-.010:-.016)*gauss(ax,y,ex,eyeY,.022,.016)
      +.009*s.brow*gauss(ax,y,ex,.166,.025,.012)
      +(portrait?.007:.012)*s.cheek*gauss(ax,y,.062*s.w,.109,.023,.020)
      -(portrait?.004:.010)*(.68+s.age*.55)*gauss(ax,y,.053*s.w,.072,.025,.027)
      -.004*gauss(ax,y,.087*s.w,.180,.021,.035)
      +s.nose*(.016*gauss(x,y,0,.137,.009,.033)+.027*gauss(x,y,0,.102,.013,.016)
        +.010*gauss(ax,y,.012,.092,.008,.009)-.004*gauss(ax,y,.009,.088,.006,.004))
      +.005*gauss(x,y,0,.078,.015,.012)+.007*gauss(x,y,0,.061,.024,.009)
      +(portrait?.003:.006)*gauss(x,y,0,.029,.029,.014);
  };
  const zAt=(x,y)=>{
    let i=1;while(i<rings.length-1&&y>rings[i][0])i++;
    const A=rings[i-1],B=rings[i],t=T.MathUtils.clamp((y-A[0])/(B[0]-A[0]),0,1);
    const w=mix(A[1],B[1],t),d=mix(A[2],B[2],t),z=mix(A[3],B[3],t);
    const k=Math.sqrt(Math.max(0,1-(x/w)**2));
    return z+d*k+relief(x,y)*k**.45;
  };
  return {s,rings,eyeY,ex,relief,zAt,portrait};
}

// Elliptic skin/hair meshes with vertex shading, smooth normals and
// deliberate sculptural asymmetry. Part merger owns all final geometry.
function sculpt(b,rings,color,{steps=40,deform,shade,focus=0}={}){
  const pts=[],uv=[],idx=[],tints=[],base=rgb(color);
  for(let i=0;i<rings.length;i++){
    const [y,w,d,z=0]=rings[i];
    // Share the centreline vertices so normals meet across the nose.
    for(let j=0;j<steps;j++){
      const angle=j/steps*2*PI,a=angle-focus*Math.sin(angle),v=[w*Math.sin(a),y,z+d*Math.cos(a)];
      const point=deform?deform(v,a,i):v;
      pts.push(...point);uv.push(j/steps,i/(rings.length-1));
      const f=(shade?shade(...point,a,i):1)*(.986+.020*Math.sin((i*steps+j)*14.17));
      tints.push(Math.min(1,base.r*f),Math.min(1,base.g*f),Math.min(1,base.b*f));
      if(i){
        const k=i*steps+j,prev=j?k-1:k+steps-1;
        idx.push(prev-steps,k-steps,k,prev-steps,k,prev);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pts,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setAttribute("tint",new T.Float32BufferAttribute(tints,3));
  geo.setIndex(idx);geo.computeVertexNormals();b.part(geo,0,0,0,color);
}
function almond(b,zAt,ex,ey,w,h,iris,side,skin){
  const vertices=[],uv=[],idx=[],tints=[];
  const shade0=rgb(0xd0c8bc),shade1=rgb(0xb7ada1),shade2=rgb(0x78645c);
  const put=(x,y,z,col)=>{vertices.push(x,y,z);uv.push(.5+x*4,.5+y*4);tints.push(...col.toArray());};
  put(ex,ey,zAt(ex,ey)+.0084,shade0);
  const N=20;
  for(let r=1;r<=2;r++)for(let j=0;j<=N;j++){
    const t=r/2,a=j*PI*2/N,dx=w*Math.cos(a)*t;
    const y=ey+h*Math.sin(a)*t*(Math.sin(a)>0?1:.81)+side*dx*.10;
    const x=ex+dx;put(x,y,zAt(x,y)+.002+.0064*(1-t*t),r===1?shade1:shade2);
    if(j){const k=1+(r-1)*(N+1)+j;if(r===1)idx.push(0,k-1,k);else idx.push(k-N-2,k-1,k,k-N-2,k,k-N-1);}
  }
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setAttribute("tint",new T.Float32BufferAttribute(tints,3));g.setIndex(idx);g.computeVertexNormals();
  b.part(g,0,0,0,0xffffff);
  // The iris is convex, well inside the visible almond and dark around
  // its rim; the catchlight is tiny and not emissive.
  const x=ex-side*.0008,y=ey+.0003,z=zAt(x,y)+.0085;
  const R=h*.91;
  b.part(new T.SphereGeometry(1,12,8).scale(R,R,.0022),x,y,z,iris);
  b.part(new T.SphereGeometry(1,10,6).scale(R*.50,R*.55,.0017),x,y,z+.0016,0x1a1516);
  b.part(new T.SphereGeometry(1,8,5).scale(.00135,.00135,.001),x-.0013,y+.0018,z+.0029,0xc3beb8);
  const lid=(upper)=>Array.from({length:7},(_,i)=>{
    const dx=w*(i/3-1),dy=(upper?h:-h*.81)*Math.sqrt(Math.max(0,1-(dx/w)**2))+side*dx*.10;
    return [ex+dx,ey+dy,zAt(ex+dx,ey+dy)+.0034];
  });
  b.tube(lid(true),.0026,.0014,tintColor(skin,.55));
  b.tube(lid(false),.0018,.0011,tintColor(skin,.82));
}
function facialFeatures(b,p,job){
  const skin=p.skin,hair=p.hair,{s,rings,relief,zAt,ex,eyeY,portrait}=shape(job);
  sculpt(b,rings,skin,{steps:portrait?48:44,focus:portrait?.48:0,
    deform:([x,y,z],a)=>[x,y,z+relief(x,y)*Math.max(0,Math.cos(a))**.45],
    shade:(x,y,z,a)=>{
      if(job==="novice"){
        const line=.151+.051*Math.cos(a)-.014*Math.cos(a*2);
        if(y>line)return .91-.105*T.MathUtils.smoothstep(y,line,.245)+.012*Math.sin(x*330+y*139);
      }
      if(z<.012)return .92+.035*Math.sin(y*41+x*30);
      const ax=Math.abs(x),m=.022*Math.sin(151*x+111*y)*Math.cos(z*43)+.011*Math.sin(237*y+x*81);
      const beard=job==="roman" ? .48*(1-T.MathUtils.smoothstep(y,.020,.049+.052*(ax/.08)**2)):0;
      return 1-beard-.20*gauss(ax,y,ex,eyeY,.029,.025)-(portrait?.053:.13)*gauss(ax,y,.062*s.w,.077,.028,.037)
        -.08*gauss(ax,y,.086*s.w,.180,.023,.045)+.032*gauss(ax,y,.056*s.w,.109,.024,.016)
        -.06*gauss(x,y,0,.083,.024,.014)-.09*s.age*gauss(ax,y,.063*s.w,.10,.035,.028)+m;
    }
  });
  for(const side of SIDES){
    // Sculpted pinna with ear groove, concha and a little tragus.
    const x=side*.092*s.w;
    b.part(new T.SphereGeometry(1,14,10).scale(.016,.031,.019),x,.116,-.017,skin,0,-side*.28);
    b.part(new T.SphereGeometry(1,12,8).scale(.005,.019,.009),x+side*.009,.116,-.009,tintColor(skin,.71));
    b.tube([[x+side*.006,.140,-.015],[x+side*.016,.129,-.006],[x+side*.017,.112,-.006],[x+side*.007,.095,-.008]],.0038,.0021,skin);
    b.part(new T.SphereGeometry(1,8,6).scale(.005,.007,.005),x-side*.005,.112,.001,skin);
    const eyeW=(portrait?.020:job==="medic"?.0195:.0185)*s.w,eyeH=portrait?.0083:job==="blind"?.0058:job==="medic"?.0075:.0072;
    if(job!=="blind")almond(b,zAt,side*ex,eyeY,eyeW,eyeH,s.iris,side,skin);
    const row=(points,off=.002)=>points.map(([x,y])=>[side*x,y,zAt(side*x,y)+off]);
    const y=job==="guard"?.166:job==="runner"?.169:.171;
    const bw=.0048*s.brow;
    if(job!=="blind"){
      const arch=job==="novice"?.002:job==="journalist"?.007:.005;
      b.tube(row([[.016,y],[.030,y+arch*.62],[.046,y+arch],[.069*s.w,y-.002]]),bw*.86,bw*.3,tintColor(hair,1.12));
      b.tube(row([[.023,.155],[.044,.158],[.058,.152]],.0015),.00125,.0009,tintColor(skin,.72));
    }
    b.part(new T.SphereGeometry(1,9,6).scale(.0044*s.nose,.0024,.0017),side*.011*s.nose,.089,zAt(side*.011*s.nose,.089)+.0017,tintColor(skin,.42));
    if(s.age>.2){
      b.tube(row([[.022,.081],[.031,.071],[.036,.061]],.0015),.00145,.0008,tintColor(skin,.67));
      b.tube(row([[.067*s.w,.137],[.076*s.w,.133],[.078*s.w,.129]]),.0015,.0009,tintColor(skin,.67));
      if(job==="blind")b.tube(row([[.023,.188],[.045,.187],[.070,.184]],.0014),.0016,.0008,tintColor(skin,.75));
    }
  }
  // Restrained lip colour, true upper and lower curves and a very small
  // labiomental fold. Neither the nose nor the chin is a separate ball.
  const mw=.024*s.mouth;
  if(portrait){
    // Taper the lips into the cheek and curve them around the muzzle.
    for(const [offset,tone,radius] of [[.002,0x985249,.0035],[-.003,0xb36c5d,.004],[0,0x652f2a,.00115]]){
      for(const side of SIDES){
        const path=Array.from({length:7},(_,i)=>{
          const u=i/6,x=side*mw*u,y=.063+.002*u*u+offset*(1-u*u)*(1+.25*Math.sin(5*u));
          return [x,y,zAt(x,y)+.0027+(offset===0?.0028:0)];
        });
        b.tube(path,radius,.0005,job==="novice"?tintColor(tone,.73):tone);
      }
    }
    return {s,zAt};
  }
  const lip=(center,arch)=>[-1,-.66,-.33,0,.33,.66,1].map((v,i)=>{
    const x=v*mw,y=center+arch*(1-Math.abs(v))+(i===0||i===6?.0015:0);
    return [x,y,zAt(x,y)+.0034];
  });
  const lipTone=job==="medic"?0xb77e72:job==="runner"?0xa46d60:job==="blind"?0x9b6b5d:0x976453;
  b.tube(lip(.065,.0016),.0029,.0015,tintColor(lipTone,.83));
  b.tube(lip(.060,-.0018),.0038,.0015,lipTone);
  b.tube(lip(.063,.0004),.0014,.0008,tintColor(skin,.48));
  if(job==="blind"||job==="guard"){
    // Character-specific close cropped moustache; not a floating block.
    const tone=job==="blind"?0xa39e94:0x271f1c;
    for(const side of SIDES){
      const path=[[0,.081],[.011,.078],[.022,.076],[.029,.069]].map(([x,y])=>[side*x,y,zAt(side*x,y)+.003]);
      b.tube(path,job==="blind"?.0053:.0045,.0015,tone);
      if(job==="blind"){
        const stubble=[[.037,.049],[.031,.036],[.019,.026]].map(([x,y])=>[side*x,y,zAt(side*x,y)+.002]);
        b.tube(stubble,.0027,.0011,0x9b968d);
      }
    }
  }
  return {s,zAt};
}

function reporterHair(b,hair){
  // A continuous bob under the turned-up brim, with a shorter fringe
  // at the temples. A separate hair cap would poke through the knit.
  sculpt(b,[[.005,.084,.079,-.040],[.034,.105,.104,-.034],[.115,.113,.111,-.021],
    [.165,.108,.113,-.017],[.215,.102,.110,-.015]],hair,{
    steps:40,deform:([x,y,z],a,i)=>{
      const open=T.MathUtils.smoothstep(Math.cos(a),.38,.75);
      return [x+.003*Math.sin(12*a+i*.6),mix(y+.008*Math.cos(a*4),.187+i*.006,open),z];
    },shade:(x,y,z,a)=>.93+.14*Math.cos(14*a+y*9)
  });
  for(const s of SIDES){
    b.tube([[s*.069,.194,.057],[s*.086,.127,.065],[s*.091,.067,.054],[s*.068,.014,.052]],.016,.004,hair);
    b.tube([[s*.078,.182,.078],[s*.091,.11,.076],[s*.09,.053,.064],[s*.069,.017,.055]],.003,.0009,0x69463c);
  }
  // Slouch the crown off-axis and sink the brim at the nape.
  const tilt=(x,a)=>x*.067+.018*Math.cos(a);
  sculpt(b,[[.181,.118,.126,-.015],[.207,.118,.126,-.015],[.251,.113,.121,-.022],
    [.279,.097,.103,-.029],[.293,.067,.074,-.039],[.294,.032,.042,-.051],[.289,0,0,-.054]],0x536f68,{
    steps:40,deform:([x,y,z],a,i)=>[x-i*i*.00087,y+tilt(x,a)+.005*Math.sin(a*5+i),z],
    shade:(x,y,z,a)=>.95+.065*Math.cos(a*10+y*32)
  });
  sculpt(b,[[.171,.114,.124,-.011],[.175,.121,.130,-.011],[.21,.122,.13,-.012],[.215,.116,.125,-.012]],0x425e57,{
    steps:72,deform:([x,y,z],a)=>[x,y+tilt(x,a),z],shade:(x,y,z,a)=>.92+.086*Math.cos(a*36)
  });
  b.box(.067,.19,.100,.039,.033,.007,0xb17a47,.57,.05);
  b.box(.067,.19,.105,.022,.006,.003,0xf0d4a1,.57,.05);
}

function hairSculpt(b,p,job,s,zAt){
  const w=s.w, hair=p.hair;
  if(job==="journalist")return reporterHair(b,hair);
  const long=job==="medic", thin=job==="blind",short=job==="guard"||job==="engineer";
  const height=long?.014:short?.004:.008;
  // A closed, sculpted cap rising above the scalp, with a swept uneven
  // hairline and real nape; different cut for all four roles.
  const rings=[
    [long?.032:thin?.096:short?.119:.085,.081*w,.083,-.027],
    [.111,.102*w,.105,-.013],[.158,.106*w,.113,-.016],
    [.201,.103*w,.111,-.016],[.237+height,.082*w,.091,-.020],
    [.254+height,.048*w,.052,-.024],[.262+height,.004,.006,-.025]
  ];
  sculpt(b,rings,hair,{steps:32,
    deform:([x,y,z],a,i)=>{
      const front=Math.max(0,Math.cos(a));
      const part=long?.018*Math.sin(a+.25):job==="runner"?.013*Math.sin(a-.4):.004*Math.sin(a);
      if(i===0)y+=(long?.152:thin?.100:.108)*front**1.58+part*front;
      if(i===1)y+=.081*front**1.38+part;
      if(i===2)y+=.050*front+part*.56;
      if(i===3)y+=.019*front;
      const ripple=.0025*Math.sin(a*(long?10:13)+i*.58);
      return [x*(1+ripple*8),y,z+ripple*(1-front*.5)];
    },
    shade:(x,y,z,a)=>.88+.10*Math.sin(a*7+y*20)+.07*Math.sin(a*14-y*27)
  });
  if(job==="runner"){
    // Narrow sport headband: dark elastic with a colored seam and lamp
    // mount. Forehead remains visible below it.
    const band=[ [.189,.107*w,.115,-.014],[.197,.111*w,.121,-.015],[.214,.111*w,.122,-.016],[.219,.109*w,.121,-.016] ];
    sculpt(b,band,0x342e35,{steps:28,
      deform:([x,y,z],a)=>[x,y-.007*Math.max(0,Math.cos(a)),z],shade:(x,y,z)=>.93+.10*Math.sin(x*41+y*17)});
    b.box(0,.207,.109,.061,.026,.011,tintColor(p.color,.73));
  } else if(job==="psychologist"){
    // Shoulder-length, softly parted dark hair. The eye and mouth area
    // remains open; overlapping locks taper toward the collar rather
    // than hanging as a helmet or a single opaque block.
    sculpt(b,[[ -.085,.075,.067,-.053],[-.055,.092,.085,-.056],[-.015,.103,.092,-.047],
      [.045,.105,.105,-.023],[.108,.109,.110,-.018],[.172,.106,.113,-.017],[.216,.098,.101,-.022]],hair,{
      steps:32,deform:([x,y,z],a,i)=>{
        const front=Math.max(0,Math.cos(a)),side=Math.abs(Math.sin(a));
        if(i<6){const faceOpening=T.MathUtils.smoothstep(front,.42,.86);y+=(Math.max(.207,y)-y)*faceOpening;}
        return [x*(1+.022*Math.sin(a*16+i*.53)),y,z+.003*Math.cos(a*13+i)];
      },shade:(x,y,z,a)=>.86+.13*Math.cos(a*9+y*20)
    });
    for(const side of SIDES){
      const asym=side>.0?.012:-.006;
      b.tube([[side*.065,.227,.055],[side*.093,.191,.062],[side*.106,.129,.051],
        [side*.104,.056,.039],[side*.111,-.014,.018],[side*.084,-.076+asym,.028]],.023,.006,hair);
      b.tube([[side*.085,.206,.031],[side*.112,.151,.001],[side*.108,.078,-.017],
        [side*.118,.007,-.024],[side*.093,-.084+asym,-.016]],.025,.007,hair);
      b.tube([[side*.078,.217,.066],[side*.102,.167,.073],[side*.108,.090,.058],
        [side*.113,.014,.035],[side*.086,-.065+asym,.038]],.0038,.0018,0x4b3b31);
    }
    // Sweep the part back into the crown and taper towards the temples.
    for(const side of SIDES){
      const at=(x,y,z)=>[side*x,y,z];
      b.tube([[.012,.251,-.01],[.013,.249,.041],at(.038,.227,.079),at(.067,.198,.080),at(.086,.136,.046)],.025,.005,hair);
      b.tube([[.012,.258,.025],at(.038,.245,.076),at(.066,.213,.091),at(.085,.174,.071)],.0035,.0011,0x584031);
      const frame=0x5a392b;
      b.part(new T.TorusGeometry(.031,.00215,5,24).scale(1.05,.86,1),side*.043,.144,.104,frame,side*.24);
      b.tube([at(.072,.152,.097),at(.088,.152,.067),at(.095,.146,-.005)],.0027,.0019,0xb58c56);
      b.ball(...at(.075,.151,.098),.0035,.0035,.003,0xdbb16b);
    }
    b.tube([[-.012,.149,.112],[0,.154,.114],[.012,.149,.112]],.0022,.0022,0x876346);
  } else if(job==="roman"){
    // Cropped temples and a moustache following the lip surface.
    for(const side of SIDES){
      b.tube([[side*.092,.183,.036],[side*.096,.141,.009],[side*.087,.088,.008]],.014,.005,hair);
      const line=[[0,.079],[.010,.078],[.022,.075],[.031,.067]];
      b.tube(line.map(([x,y])=>[side*x,y,zAt(side*x,y)+.003]),.005,.0016,hair);
    }
  } else if(job==="kairos"){
    // A sharp side part, longer swept silver forelock and cropped temple.
    // The shape follows the skull rather than looking like an accessory.
    const shades=[p.hair,0x525762,0xa6a7ac];
    const sweep=[
      [[-.075,.207,.049],[-.049,.246,.075],[-.001,.270,.051],[.042,.261,.016],[.066,.229,-.025]],
      [[-.072,.194,.063],[-.047,.236,.092],[-.014,.262,.075],[.026,.260,.038],[.052,.238,.009]],
      [[-.059,.196,.078],[-.039,.234,.103],[-.012,.253,.094],[.015,.251,.065],[.038,.236,.031]]
    ];
    for(let i=0;i<sweep.length;i++)b.tube(sweep[i],.015-i*.003,.003,shades[i]);
    for(const side of SIDES){
      b.tube([[side*.077,.211,.024],[side*.090,.177,.019],[side*.091,.136,.007]],.013,.003,p.hair);
      b.tube([[side*.084,.174,-.040],[side*.093,.152,-.048],[side*.082,.133,-.071]],.0029,.0012,0x686a70);
    }
    // Subtle old scar beneath the left eyebrow, flush with the face.
    const scar=[[.050,.172],[.047,.164],[.043,.158]].map(([x,y])=>[x,y,zAt(x,y)+.002]);
    b.tube(scar,.0012,.0007,0xbd987f);
  } else if(job==="magician"){
    for(const side of SIDES){
      b.tube([[side*.064,.198,.067],[side*.087,.153,.033],[side*.086,.106,.018]],.013,.003,hair);
      b.tube([[side*.081,.172,-.062],[side*.080,.097,-.070],[side*.065,.055,-.060],[side*.070,.048,-.049]],.017,.002,hair);
    }
    b.tube([[-.064,.203,.064],[-.044,.181,.084],[-.029,.178,.097],[-.013,.192,.096]],.012,.001,hair);
  } else if(job==="engineer"){
    // Slim graphite frames stay on the head through the wrist-reader pose.
    for(const side of SIDES){
      const rim=[[.010,.156],[.033,.159],[.064,.153],[.061,.132],[.038,.127],[.016,.130],[.010,.156]];
      b.tube(rim.map(([x,y])=>[side*x,y,.102-.19*x]),.0027,.0027,0x273738);
      b.tube([[side*.063,.151,.090],[side*.089,.149,.042],[side*.093,.145,-.012]],.0026,.002,0x273738);
    }
    b.tube([[-.011,.15,.1],[0,.154,.103],[.011,.15,.1]],.0025,.0025,0x273738);
    // Short, securely tied nape under the hard hat. No peaked service cap.
    b.ball(0,.112,-.098,.048,.041,.034,hair);
    for(const side of SIDES)b.tube([[side*.053,.180,.054],[side*.079,.137,.018],[side*.077,.103,-.041]],.010,.002,hair);
  } else if(job==="electrician"){
    // Dark safety goggles with orange seals sit on the brow, never
    // obstructing the actual eyes. The elastic strap follows the scalp.
    for(const side of SIDES){
      const x=side*.044;
      b.ball(x,.225,.105,.045,.027,.013,0xe15b25,side*.12,side*.13);
      b.ball(x,.226,.116,.038,.021,.009,0x202b36,side*.13,side*.13);
      b.tube([[x-.021,.235,.123],[x-.006,.241,.123],[x+.008,.239,.124]],.002,.001,0x82919a);
      b.tube([[side*.080,.225,.101],[side*.108,.223,.045],[side*.094,.221,-.054],[side*.05,.218,-.115]],.0058,.0038,0x24272b);
    }
    b.tube([[-.014,.216,.118],[0,.224,.121],[.014,.216,.118]],.005,.004,0x9c462c);
  } else if(long){
    // Neat low tucked bun with side-swept fringe + nurse cap profile.
    b.part(new T.SphereGeometry(1,14,10).scale(.052,.048,.044),0,.120,-.122,hair,0,0,-.1);
    if(!p.archiveMother){
    sculpt(b,[[.243,.071,.049,-.010],[.255,.078,.048,-.008],[.283,.069,.045,-.012],[.294,.048,.030,-.014]],0xe9e6db,{steps:18,
      deform:([x,y,z],a)=>[x,y+.007*Math.cos(a)+.004*Math.sin(a),z],
      shade:()=>.98});
    // White folded cap flap with dimensional red cross, set into fabric.
    b.box(0,.272,.063,.123,.040,.022,0xece7dd,0,0,-.14);
    b.box(0,.274,.077,.040,.010,.004,0xb32e32);
    b.box(0,.274,.078,.010,.031,.004,0xb32e32);
    }
  } else if(!p.archiveOwner){
    // Low-crowned cap (blind) or structured peaked service cap (guard).
    const color=thin?0x514939:0x222c43;
    if(thin){
      sculpt(b,[[.205,.102*w,.104,-.009],[.222,.107*w,.116,-.013],[.251,.104*w,.109,-.014],[.275,.084*w,.087,-.019],[.287,.021,.028,-.022]],color,{steps:26,
        deform:([x,y,z],a,i)=>[x,y+.007*Math.sin(a*3+i),z],shade:()=>.94});
      b.part(new T.SphereGeometry(1,18,8).scale(.079,.012,.063),0,.221,.102,0x39352c,0,0,.10);
      for(const side of SIDES) b.tube([[side*.089,.190,-.015],[side*.101,.169,-.034],[side*.094,.146,-.041]],.006,.0018,0xb9b3a5);
    }else{
      sculpt(b,[[.206,.105,.104,-.005],[.224,.113,.111,-.008],[.247,.127,.122,-.010],
        [.273,.133,.119,-.011],[.282,.105,.097,-.017],[.287,.007,.009,-.020]],color,{steps:28,shade:(x,y,z)=>.88+.13*Math.cos(5*Math.atan2(x,z+.02)+y*9)});
      sculpt(b,[[.207,.105,.103,-.002],[.221,.114,.111,-.004],[.226,.115,.112,-.004]],0x171c27,{steps:28});
      b.part(new T.SphereGeometry(1,20,8).scale(.094,.010,.072),0,.210,.105,0x15171c,0,0,.10);
      b.part(new T.SphereGeometry(1,12,8).scale(.020,.025,.006),0,.245,.113,0xba9b52);
      b.part(new T.SphereGeometry(1,10,7).scale(.013,.016,.004),0,.245,.119,0xd9bd73);
    }
  }
  if(job==="blind"){
    // Dark inset lenses, fine metal bridge and arm pieces. Lens centers
    // are just in front of the eye sockets, not oversized round goggles.
    for(const side of SIDES){
      const x=side*.042*w,z=zAt(x,.145)+.018;
      b.part(new T.SphereGeometry(1,20,12).scale(.032,.020,.008),x,.145,z,0x15171b,side*.20);
      b.part(new T.TorusGeometry(.029,.0023,5,24).scale(1.12,.72,1),x,.145,z+.005,0x6d675e,side*.20);
      b.tube([[side*.076,.146,z+.002],[side*.100,.151,.045],[side*.107,.137,-.018]],.0031,.0027,0x494541);
    }
    b.tube([[-.016,.147,.119],[0,.151,.125],[.016,.147,.119]],.0027,.0024,0x6d675e);
  }
}

export function sculptFace(head,mats,p,job,c,helpers){
  const {modelPart,pivot}=helpers,b=modelPart(head,mats);
  const {s,zAt}=facialFeatures(b,p,job);
  if(job!=="novice")hairSculpt(b,p,job,s,zAt);
  b.finish();
  const hairTail=pivot(head,"hair",0,.196,-.119);
  if(job==="runner"){
    const h=modelPart(hairTail,mats);
    // Hair follows head and sway exactly as before, but has a shaped
    // taper and dark individual flowing ridges instead of a round tail.
    const path=[[0,0,0],[-.006,-.033,-.040],[.004,-.122,-.055],[.026,-.202,-.033],[.035,-.248,.006]];
    h.tube(path,.038,.004,p.hair);
    for(const side of SIDES)h.tube([[side*.025,-.006,-.004],[side*.024,-.070,-.058],[side*.010+.013,-.153,-.069],[.028,-.219,-.026]],.0048,.0012,tintColor(p.hair,1.30));
    h.ring(0,-.009,-.009,.033,.005,c,0,0,PI/2);h.finish();
  }
  return hairTail;
}

export function sculptHand(wrist,mats,skin,s,scale,job,helpers){
  const {modelPart,pivot}=helpers,b=modelPart(wrist,mats);
  // Local +Z is the palm, local exterior X edge has thumb; animation
  // rotates palms inward and thumbs toward the front of the body.
  const w=scale,crease=tintColor(skin,.64),nail=tintColor(skin,1.22);
  sculpt(b,[
    [-.074*w,.030*w,.019*w,.007*w],[-.059*w,.036*w,.022*w,.004*w],
    [-.040*w,.033*w,.022*w,.003*w],[-.016*w,.023*w,.019*w],
    [.012*w,.022*w,.018*w],[.024*w,.020*w,.018*w]
  ],skin,{steps:20,shade:(x,y,z)=>.92+.095*Math.cos(18*x+y*40)+.025*Math.sin(93*x-y*82)});
  // Palm pads and a slender tendon line near the wrist, with a hint of
  // skin creases (much less bulky than detached spherical joints).
  b.part(new T.SphereGeometry(1,12,8).scale(.014*w,.025*w,.009*w),s*.019*w,-.029*w,.019*w,skin);
  b.tube([[s*.020*w,-.030*w,.028*w],[s*.008*w,-.045*w,.027*w],[-s*.006*w,-.058*w,.026*w]],.0012*w,.0008*w,crease);
  if(job==="blind"||job==="guard")b.tube([[-s*.009*w,-.004*w,-.016*w],[-s*.016*w,-.027*w,-.018*w],[-s*.021*w,-.054*w,-.019*w]],.0017*w,.0010*w,tintColor(skin,.87));
  b.finish();
  const fingers=pivot(wrist,"fingers",0,-.063*w,.005*w),f=modelPart(fingers,mats);
  for(let k=0;k<4;k++){
    const x=(k-1.5)*.0165*w,inner= s<0?k:3-k;
    const len=[.055,.061,.056,.044][inner]*w;
    const a=.0087*w,r=a*(inner===3?.85:1);
    // Curved distal phalanges already close slightly toward palm. Three
    // individual joint planes make finger lengths visible in close views.
    const pts=[[x,0,0],[x*1.035,-len*.39,.0018*w],[x*1.01,-len*.74,.0068*w],[x*.97,-len,.011*w]];
    f.tube(pts,r,r*.60,skin);
    f.part(new T.SphereGeometry(1,7,5).scale(r*.91,r*.95,r*.86),...pts[1],skin);
    f.part(new T.SphereGeometry(1,7,5).scale(.0044*w,.0090*w,.0019*w),x*.97,-len*.88,.0041*w,nail,0,0,-.13);
  }
  f.finish();
  const thumb=pivot(wrist,"thumb",s*.027*w,-.025*w,.010*w),t=modelPart(thumb,mats);
  t.tube([[0,0,0],[s*.013*w,-.016*w,.008*w],[s*.010*w,-.034*w,.017*w]],.012*w,.0072*w,skin);
  t.part(new T.SphereGeometry(1,7,5).scale(.0054*w,.009*w,.0018*w),s*.009*w,-.029*w,.012*w,nail,0,s*.16,-s*.27);
  t.finish();
  return {fingers,thumb};
}
