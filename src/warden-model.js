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
  segments=24,fold=0,seed=1,facets=true,deform=null,shade=null,mat="plain"
}={}){
  const points=[],uv=[],indices=[];
  for(let i=0;i<rings.length;i++){
    const [y,w,d,z=0]=rings[i];
    for(let j=0;j<=segments;j++){
      const a=j*2*PI/segments,lower=1-i/(rings.length-1);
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
    const factor=s*(.94+.12*(random-Math.floor(random)));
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

function face(h){
  // Long angular jaw, sunken temples, high cheekbones and forehead. Actual
  // volume rather than spheres stuck on the surface.
  form(h,[[-.155,.028,.036,.038],[-.132,.055,.061,.027],[-.097,.087,.083,.012],
    [-.055,.100,.100,.008],[-.004,.116,.112,.001],[.039,.112,.108,-.002],
    [.081,.110,.113,-.009],[.128,.109,.105,-.014],[.176,.086,.081,-.024],
    [.196,.038,.039,-.031],[.197,.002,.002,-.03]],skin,{
      segments:24,seed:37,
      deform:([x,y,z],a,i)=>{
        const front=Math.max(0,Math.cos(a));
        if(i===4)x*=1+.045*front;
        if(i===5&&Math.abs(x)>.035&&Math.abs(x)<.095)z-=.011*front;
        return [x,y,z];
      },
      shade:(x,y,z)=>{
        const cheek=Math.abs(x)>.05&&y<-.012&&y>-.085&&z>.045;
        const temple=Math.abs(x)>.097&&y>.045;
        return cheek?.80:temple?.85:1;
      }
    });
  for(const s of sides){
    // Sculpted ear with inner folds, framed by swept-back hair.
    h.ball(s*.112,-.017,-.003,.023,.038,.025,skin,"plain",0,0,-s*.18);
    h.ball(s*.130,-.016,.011,.009,.023,.010,skinDark);
    h.tube([[s*.125,.012,.013],[s*.140,-.012,.015],[s*.126,-.034,.013]],.004,.003,0x8e8b80);
    // Hollow eyes with heavy drooping lids. Tiny pale reflection, not
    // flashlight-like glowing circles; thin dark round glasses.
    h.ball(s*.055,.030,.100,.035,.021,.017,0x4a4b46,"plain",0,s*.08,-s*.18);
    h.ball(s*.055,.029,.115,.028,.010,.009,0x292a29,"plain",0,s*.10,-s*.12);
    h.ball(s*.054,.030,.122,.010,.0057,.004,0x81877f,"plain",0,0,-s*.18);
    h.ball(s*.054,.030,.126,.005,.0055,.003,0x1c201d);
    h.ball(s*.052,.033,.129,.0019,.002,.0015,0xa1aca0,"neon");
    h.tube([[s*.020,.034,.116],[s*.047,.044,.126],[s*.078,.041,.114],[s*.089,.033,.104]],.005,.0025,0x393a35);
    h.tube([[s*.023,.024,.115],[s*.052,.019,.123],[s*.083,.026,.108]],.003,.002,0x6c6a61);
    h.tube([[s*.015,.053,.122],[s*.048,.070,.124],[s*.092,.068,.094]],.007,.0035,0x3c3a38);
    h.tube([[s*.038,.003,.115],[s*.071,-.010,.111],[s*.106,-.038,.069]],.0027,.0012,0x77776d);
    // Oval metal rims conform to the face, no opaque lens that hides eyes.
    h.part(new T.TorusGeometry(.040,.0032,5,24).scale(1,.86,1),s*.056,.031,.137,iron,"plain",0,s*.17,-s*.045);
    h.tube([[s*.101,.037,.131],[s*.126,.035,.083],[s*.139,.012,.015]],.0035,.0026,iron);
    h.ball(s*.103,.038,.132,.0045,.0045,.0035,0x9b968a);
  }
  h.tube([[-.016,.034,.141],[0,.039,.146],[.016,.034,.141]],.0035,.0035,iron);
  // Angular nose with separate bridge and side planes, well inside the
  // face at the root; visible from profile instead of a floating knob.
  form(h,[[-.031,.018,.010,.127],[-.020,.019,.024,.134],[.001,.010,.025,.129],
    [.039,.009,.008,.112],[.071,.006,.004,.104]],0x98988c,{segments:12,seed:4});
  for(const s of sides)h.ball(s*.012,-.027,.139,.005,.003,.003,0x4b4c46);
  h.tube([[-.037,-.079,.104],[-.019,-.069,.114],[0,-.068,.119],[.019,-.071,.113],[.037,-.080,.103]],.004,.0017,0x51443e);
  h.tube([[-.026,-.081,.110],[0,-.083,.116],[.025,-.080,.110]],.0045,.002,0x84736b);
  for(const s of sides)h.tube([[s*.05,-.070,.099],[s*.062,-.094,.080],[s*.053,-.117,.069]],.0023,.0011,0x777066);
}

function coiffure(h){
  // One swept-back shell, lower at the nape and temples and high over the
  // forehead. Real ridges represent hair masses and their direction.
  form(h,[[-.075,.113,.092,-.021],[.005,.135,.129,-.020],[.100,.141,.139,-.025],
    [.170,.119,.121,-.031],[.205,.088,.082,-.045],[.213,.014,.026,-.049]],hair,{
      segments:24,fold:.055,seed:10,
      deform:([x,y,z],a,i)=>{
        const front=Math.max(0,Math.cos(a));
        if(i===0){y+=.178*Math.pow(front,1.6);z-=.01*front;}
        if(i===1)y+=.098*Math.pow(front,1.3)+.018*Math.sin(a);
        if(i===2)y+=.025*front;
        return [x,y,z];
      },
      shade:(x,y,z)=>z>0?1.04:.90
    });
  // High angular twisted bun, darker at the base, like the share artwork.
  form(h,[[.174,.056,.057,-.086],[.193,.093,.084,-.086],[.239,.107,.087,-.089],
    [.284,.079,.072,-.096],[.306,.041,.041,-.098],[.310,.006,.006,-.10]],0x212426,{
      segments:12,fold:.09,seed:18
    });
  h.part(new T.TorusGeometry(.081,.007,5,18).scale(1,1,.83),0,.19,-.087,0x1d1d1c,"plain",PI/2);
  for(const s of sides)for(let i=0;i<3;i++){
    h.tube([[s*(.024+.024*i),.203,-.043],[s*(.073+.018*i),.158,.059],
      [s*(.118+.006*i),.092,.077],[s*(.138-.006*i),.035,.034]],
      .004,.0017,i%2?0x333334:hairLit,"plain",7);
  }
}

function wardenArm(parent,mats,joint,painter,side,anchor){
  const sideName=side<0?"L":"R";
  const shoulder=joint(parent,"shoulder."+sideName,...anchor),upperLen=.405,foreLen=.382;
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
    h.tube([[side*.021,-.026,.007],[side*.034,-.055,.026],[side*.023,-.084,.041],[side*.006,-.101,.036]],.011,.005,skin,"plain",8);
    h.tube([[side*.011,-.094,.039],[side*.003,-.103,.034]],.0045,.0025,0x555650,"plain",4);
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
        [x,-down*.81,.046],[x*.88,-down*.40,.046]],.010,.0045,skin,"plain",9);
      f.ball(x,-down*.56,.003,.009,.011,.008,0x939186);
      f.tube([[x,-down*.51,.047],[x*.88,-down*.35,.046]],.0048,.0023,0x454542,"plain",4);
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
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.10,0);
  const skirt=joint(pelvis,"skirt"),p=painter(skirt,mats);
  // Fitted waist, a weighted flared skirt with sculpted long pleats, uneven
  // cloth hem, and dark lining to conceal the animated legs.
  form(p,[[-1.07,.332,.240],[-.99,.338,.247],[-.83,.305,.213],[-.60,.258,.182],
    [-.41,.212,.146],[-.22,.168,.118],[-.06,.137,.095],[.045,.136,.101]],fabric,{
      segments:32,fold:.145,seed:33,
      deform:([x,y,z],a,i)=>[x,y+(i===0?.015+.036*(.5+.5*Math.sin(a*9+.3)):0),z],
      shade:(x,y,z)=>.88+.16*(.5+.5*Math.cos(Math.atan2(x,z)*7))+.045*Math.abs(z)
    });
  form(p,[[-1.057,.306,.211],[-1.01,.306,.210],[-.89,.265,.185]],lining,{segments:24,fold:.065});
  for(const s of sides){
    p.tube([[s*.105,-.045,.081],[s*.153,-.35,.126],[s*.235,-.73,.171],[s*.290,-1.036,.126]],.0045,.0028,seam,"plain",10);
    p.tube([[s*.060,-.045,-.094],[s*.115,-.42,-.125],[s*.196,-.82,-.171]],.0035,.0021,lining,"plain",8);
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

  const neck=joint(spine,"neck",0,.562,0),n=painter(neck,mats);
  form(n,[[0,.061,.050],[.06,.049,.043],[.14,.047,.043],[.18,.054,.048]],skin,{segments:16,seed:5});
  n.tube([[.027,.02,.045],[.016,.08,.046],[.021,.16,.04]],.0038,.002,0x87877c);
  n.finish();
  const head=joint(neck,"head",0,.205,.017),h=painter(head,mats);
  face(h);coiffure(h);h.finish();
  const wisps=joint(head,"hair.wisps"),w=painter(wisps,mats);
  w.tube([[-.115,.134,.070],[-.132,.071,.118],[-.127,-.006,.129],[-.107,-.086,.122],[-.120,-.145,.116]],.005,.0012,hair,"plain",11);
  w.tube([[.123,.097,.08],[.138,.022,.075],[.132,-.067,.073],[.145,-.137,.069]],.0055,.0012,hair,"plain",10);
  w.finish();

  const arms=sides.map(s=>wardenArm(spine,mats,joint,painter,s,[s*.186,.432,-.004]));
  const legs=sides.map(s=>leg(pelvis,mats,s,s*.081,.53,.57,[0x332a2b,0x68635b,0x252324],"warden"));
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
