import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// 03:33 ghost rigs are rooted at floor level, facing +Z just like the scene.
// Batch rigid surfaces by articulated link + material, never by whole character.
// No per-frame vertices, materials, geometries, particles or timers are created.
const PI = Math.PI, sides = [-1, 1];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

function joint(parent, name, x=0, y=0, z=0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

function painter(group, mats) {
  const batches = new Map();
  function part(geo,x,y,z,color,mat="plain",rx=0,ry=0,rz=0) {
    geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x,y,z);
    const c = new T.Color(color).convertLinearToSRGB();
    const tint = new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<tint.length;i+=3) c.toArray(tint,i);
    geo.setAttribute("tint", new T.BufferAttribute(tint,3));
    if(!batches.has(mat)) batches.set(mat,[]);
    batches.get(mat).push(geo);
  }
  const ball = (x,y,z,a,b,c,color,mat,rx,ry,rz) =>
    part(new T.SphereGeometry(1,14,10).scale(a,b,c),x,y,z,color,mat,rx,ry,rz);
  const box = (x,y,z,w,h,d,color,mat,rx,ry,rz) =>
    part(new T.BoxGeometry(w,h,d),x,y,z,color,mat,rx,ry,rz);
  const cone = (x,y,z,top,bottom,h,color,depth=1,mat,rx,ry,rz) =>
    part(new T.CylinderGeometry(top,bottom,h,18,2).scale(1,1,depth),x,y,z,color,mat,rx,ry,rz);
  const ring = (x,y,z,r,w,color,mat,rx,ry,rz) =>
    part(new T.TorusGeometry(r,w,6,18),x,y,z,color,mat,rx,ry,rz);
  function tube(points,r0,r1,color,mat="plain",steps=9) {
    const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const radial = 7;
    const geo = new T.TubeGeometry(path,steps,1,radial,false);
    const pos=geo.attributes.position, c=new T.Vector3();
    for(let i=0;i<=steps;i++) {
      path.getPointAt(i/steps,c);
      const radius=r0+(r1-r0)*i/steps;
      for(let j=0;j<=radial;j++){
        const k=i*(radial+1)+j;
        pos.setXYZ(k,c.x+(pos.getX(k)-c.x)*radius,c.y+(pos.getY(k)-c.y)*radius,c.z+(pos.getZ(k)-c.z)*radius);
      }
    }
    geo.computeVertexNormals();
    part(geo,0,0,0,color,mat);
  }
  // Closed curved profile with elliptical cross sections: fewer visible seams
  // than stacked primitives, asymmetrical folds are built into the cloth.
  // rings = [y, halfWidth, halfDepth, centerZ] from bottom to top.
  function loft(rings,color,fold=.025,tear=0,seed=5,radial=32) {
    const random=rng(seed);
    const jag=Array.from({length:radial},()=>random()*tear);
    const vertices=[], uv=[], index=[];
    for(let i=0;i<rings.length;i++){
      const [y,w,d,z=0]=rings[i];
      for(let j=0;j<=radial;j++){
        const a=j*2*PI/radial, ripple=1+fold*(Math.sin(9*a+.4*i)+.4*Math.cos(5*a-.8*i));
        vertices.push(Math.sin(a)*w*ripple,y+(i===0?jag[j%radial]:0),z+Math.cos(a)*d*ripple);
        uv.push(j/radial,i/(rings.length-1));
        if(i && j){const k=i*(radial+1)+j; index.push(k-radial-2,k-radial-1,k,k-radial-2,k,k-1);}
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geo.setIndex(index); geo.computeVertexNormals();
    part(geo,0,0,0,color);
  }
  function finish() {
    for(const [mat,geos] of batches){
      const mesh = new T.Mesh(mergeGeometries(geos),mats[mat]);
      mesh.name=group.name+":"+mat;
      group.add(mesh);
      geos.forEach(g=>g.dispose());
    }
    batches.clear();
  }
  return {part,ball,box,cone,ring,tube,loft,finish};
}

function cracks(b, paths, color=0x2a2020){
  for(const path of paths) b.tube(path,.0025,.0012,color);
}
function sleeve(b,length,upper,lower,color) {
  b.loft([[-length,lower,lower*.91],[-length*.74,lower*1.08,lower],
    [-length*.35,upper*.91,upper*.9],[-.02,upper,upper*.98],[.055,upper*.72,upper*.72]],color,.035,0,12,20);
}

// Arms have separate shoulder, elbow, wrist, plus flexing finger links.
// The narrow tapered joints overlap only at their intended sockets.
function arm(parent,mats,side,anchor,upperLen,foreLen,colors,kind) {
  const shoulder=joint(parent,side<0?"shoulder.L":"shoulder.R",...anchor);
  const upper=painter(shoulder,mats), porcelain=kind==="doll";
  const [fabric,skin,dark]=colors;
  const width=kind==="blackout"?.063:porcelain?.045:.053;
  sleeve(upper,upperLen-.015,width,width*.65,fabric);
  upper.ball(0,-.025,0,width*1.1,width*1.02,width, fabric);
  if(kind==="blackout") upper.tube([[side*.022,-.075,.05],[side*.041,-upperLen*.55,.042],[side*.025,-upperLen*.88,.024]],.009,.004,0xff5c1f,"neon");
  upper.finish();
  const elbow=joint(shoulder,side<0?"elbow.L":"elbow.R",0,-upperLen,0);
  const lower=painter(elbow,mats);
  lower.ball(0,0,0,width*.76,width*.69,width*.76,porcelain?dark:skin);
  sleeve(lower,foreLen-.01,width*.61,width*.40,skin);
  if(kind==="warden") lower.ring(0,-.018,0,width*.78,.01,0xaca28d,"plain",PI/2);
  if(porcelain) cracks(lower,[[[.009,-.08,.029],[.02,-.14,.032],[.003,-.2,.023]]],dark);
  if(kind==="blackout") lower.tube([[0,-.035,width*.53],[side*.024,-foreLen*.5,.034],[side*.007,-foreLen*.9,.02]],.007,.002,0xff8830,"neon");
  lower.finish();

  const wrist=joint(elbow,side<0?"wrist.L":"wrist.R",0,-foreLen,0);
  const hand=painter(wrist,mats);
  const scale=kind==="blackout"?1.25:porcelain?.80:1;
  hand.ball(0,-.044*scale,.007,.038*scale,.057*scale,.025*scale,skin);
  hand.ball(0,-.013,0,.027*scale,.027*scale,.025*scale,porcelain?dark:skin);
  hand.tube([[side*.027,-.035,.012],[side*.052,-.071,.024],[side*.04,-.095,.038]],.013*scale,.005*scale,skin);
  hand.finish();

  const fingers=joint(wrist,side<0?"fingers.L":"fingers.R",0,-.085*scale,.013);
  const f=painter(fingers,mats);
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*.019*scale;
    const length=(kind==="warden"?.19:kind==="blackout"?.235:.087)*(1-.10*Math.abs(i-1.5));
    f.tube([[x,0,0],[x*1.12,-length*.39,.006],[x*1.23,-length*.78,.031],[x*1.18,-length,.059]],
      .010*scale,.0025,skin);
    f.tube([[x*1.18,-length*.93,.049],[x*1.18,-length*1.1,.071]],.006*scale,.0012,dark);
  }
  f.finish();
  return {side,shoulder,elbow,wrist,fingers};
}

function leg(parent,mats,side,x,upperLen,lowerLen,colors,kind){
  const hip=joint(parent,side<0?"hip.L":"hip.R",x,0,0);
  const a=painter(hip,mats), [cloth,skin,shoe]=colors;
  const r=kind==="doll"?.057:.045;
  sleeve(a,upperLen-.02,r,r*.67,cloth);
  a.finish();
  const knee=joint(hip,side<0?"knee.L":"knee.R",0,-upperLen,0);
  const b=painter(knee,mats);
  b.ball(0,0,0,r*.76,r*.76,r*.75,kind==="doll"?0x473b36:cloth);
  sleeve(b,lowerLen-.01,r*.70,r*.48,skin);
  if(kind==="doll") cracks(b,[[[0,-.075,.038],[.021,-.125,.031],[.014,-.19,.029]]]);
  b.finish();
  const foot=joint(knee,side<0?"ankle.L":"ankle.R",0,-lowerLen,0);
  const c=painter(foot,mats);
  c.ball(0,.048,.039,.059,.048,.108,shoe);
  c.box(0,.012,.035,.105,.024,.188,0x221c1b);
  if(kind==="doll") {
    c.tube([[-.049,.071,.035],[0,.085,.048],[.049,.071,.035]],.009,.009,0x50352f);
    c.ball(.043,.073,.045,.011,.012,.008,0x998778);
  }
  c.finish();
  return {hip,knee,foot,upperLen,lowerLen,x};
}

function headFace(b,kind) {
  const doll=kind==="doll", skin=doll?0xdad8ce:0x9ba68c;
  // Broad cheekbones, narrowed jaw and distinct cheek planes.
  b.loft([[-.117,.055,.068,.025],[-.097,.084,.091,.018],[-.045,.117,.105,.012],
    [.026,.132,.121,.008],[.082,.126,.112,0],[.142,.098,.088,-.009],[.163,.035,.046,-.016]],
    skin,.004,0,31,36);
  for(const s of sides) {
    b.ball(s*.133,-.008,.003,.020,.035,.025,skin);
    b.ball(s*.140,-.006,.012,.008,.023,.012,doll?0x8a7b71:0x566356);
    b.ball(s*.062,.028,.111,.042,.034,.016,doll?0x645751:0x263129);
    b.ball(s*.061,.029,.121,.033,.027,.012,0x0b090a);
    if(doll) {
      b.ball(s*.061,.027,.132,.022,.019,.009,0x9a9d97);
      b.ball(s*.061,.029,.141,.011,.012,.006,0x171010);
      b.ball(s*.061-.005,.037,.146,.0045,.0045,.004,s<0?0xff5236:0xf8f1da,"neon");
      for(let i=0;i<4;i++) b.tube([[s*.061+(i-1.5)*.012,.054,.132],[s*.061+(i-1.5)*.018,.075,.140]],.0027,.0009,0x291a16);
      b.ball(s*.092,-.034,.104,.031,.014,.005,0xa77270);
    } else {
      b.ball(s*.059,.030,.136,.008,.01,.006,0xd8f7bb,"neon");
      b.tube([[s*.018,.062,.121],[s*.066,.072,.133],[s*.102,.064,.09]],.009,.004,0x383d33);
      b.tube([[s*.025,.004,.126],[s*.069,-.005,.126],[s*.12,-.033,.07]],.004,.0018,0x69725d);
      b.ring(s*.060,.028,.145,.045,.004,0x968b72);
    }
  }
  const nose=doll?0xc8bfb1:0x7b8c72;
  b.loft([[-.034,.018,.011,.133],[-.023,.022,.018,.136],[.001,.012,.013,.135],[.040,.011,.006,.124]],nose,.002,0,1,16);
  for(const s of sides) b.ball(s*.012,-.031,.146,.004,.003,.003,0x3c3730);
  b.ball(0,-.066,.105,.038,.012,.011,doll?0x9d4540:0x49312b);
  b.tube([[-.038,-.062,.111],[0,-.066,.119],[.038,-.059,.111]],.0035,.002,0x251516);
  if(doll) {
    cracks(b,[[[.029,.145,.078],[.063,.105,.107],[.045,.08,.118],[.070,.064,.128]],
      [[.080,-.014,.110],[.105,-.057,.075],[.081,-.091,.075]],
      [[-.035,-.056,.115],[-.056,-.089,.092],[-.044,-.102,.085]]]);
  } else {
    b.tube([[-.016,.029,.151],[.016,.029,.151]],.005,.005,0x968b72);
    cracks(b,[[[.035,.062,.151],[.069,.042,.151],[.056,.017,.151],[.084,-.003,.151]]],0xe2e8cf);
    for(let i=-2;i<=2;i++) b.tube([[i*.012,-.074,.114],[i*.012+.003,-.057,.119]],.0018,.0015,0x2c231c);
  }
}

function warden(root,mats) {
  const motion=joint(root,"motion"), pelvis=joint(motion,"pelvis",0,1.1,0);
  const skirt=joint(pelvis,"skirt");
  const p=painter(skirt,mats);
  const dress=0x4a2731, cloth=0x623b40, flesh=0x94a087;
  p.loft([[-1.07,.32,.226],[-.94,.33,.24],[-.79,.32,.215],[-.60,.29,.186],
    [-.4,.23,.155],[-.15,.16,.106],[.065,.145,.102]],dress,.075,.10,33);
  // Hem and uneven dangling seams; not detached cylinders.
  for(const s of sides) {
    p.tube([[s*.13,-.06,.101],[s*.19,-.42,.143],[s*.26,-.77,.173],[s*.24,-1.025,.188]],.008,.004,cloth);
    p.tube([[s*.025,-.14,-.108],[s*.08,-.49,-.151],[s*.21,-.83,-.211]],.007,.003,cloth);
  }
  p.finish();

  const spine=joint(pelvis,"spine",0,.05,0);
  const torso=painter(spine,mats);
  torso.loft([[-.08,.141,.105],[.12,.134,.091],[.30,.173,.112],[.45,.222,.122],[.51,.18,.105],[.55,.095,.075]],dress,.025);
  torso.loft([[-.075,.155,.114],[-.025,.158,.116],[.02,.143,.101]],0x241c1c,.015);
  torso.loft([[.485,.095,.075],[.57,.071,.063],[.615,.069,.062]],0x989580,.02);
  for(let i=0;i<7;i++) torso.ball(0,.49-i*.072,.124-i*.003,.012,.013,.008,0xb09f87);
  for(const s of sides){
    torso.loft([[.34,.020,.014,s*.03],[.46,.032,.018,s*.025],[.53,.021,.015,s*.009]],0x777060,.03);
    torso.tube([[s*.12,.50,.079],[s*.05,.40,.119],[s*.032,.29,.114]],.012,.005,0xa89a85);
  }
  torso.finish();

  const neck=joint(spine,"neck",0,.61,0);
  const n=painter(neck,mats);n.loft([[0,.060,.049],[.07,.056,.046],[.14,.055,.046]],flesh);n.finish();
  const head=joint(neck,"head",0,.18,.025), h=painter(head,mats);
  headFace(h,"warden");
  h.ball(0,.093,-.025,.143,.115,.129,0x302d2b);
  h.ball(0,.016,-.068,.130,.127,.091,0x383330);
  h.ball(0,.19,-.055,.083,.077,.078,0x45403b);
  h.ring(0,.16,-.056,.071,.009,0x211c1a,"plain",PI/2);
  h.tube([[-.116,.17,-.071],[.12,.245,-.047]],.007,.004,0xa29575);
  for(const s of sides) for(let i=0;i<4;i++)
    h.tube([[s*(.025+.022*i),.185,-.02],[s*(.067+.017*i),.118,.083],[s*(.097+i*.008),.030,.068]],.005,.0019,0x696158);
  h.finish();
  const wisps=joint(head,"hair.wisps",0,0,0), hair=painter(wisps,mats);
  for(const s of sides)for(let i=0;i<5;i++)
    hair.tube([[s*.12,.11,.035],[s*(.143+i*.009),.013,.052-i*.012],[s*(.145+i*.01),-.16,.07],[s*(.145+i*.013),-.27+i*.013,.05]],.008,.001,0x34302d);
  hair.finish();
  const arms=sides.map(s=>arm(spine,mats,s,[s*.212,.435,0],.4,.38,[dress,flesh,0x323a2c],"warden"));
  const legs=sides.map(s=>leg(pelvis,mats,s,s*.09,.53,.57,[0x362c2a,0x514d3d,0x272420],"warden"));

  const chain=joint(pelvis,"chain",0,-.035,.123);
  const c=painter(chain,mats);
  for(let i=0;i<16;i++){
    const t=i/15;
    c.ring(-.185+.37*t,-.19*Math.sin(PI*t),.05+.055*Math.sin(PI*t),.016,.004,0x8d8271,"plain",0,i%2?1.15:0);
  }
  c.finish();
  const keys=joint(chain,"keyring",.148,-.125,.071), k=painter(keys,mats);
  k.ring(.01,-.04,0,.048,.0075,0xaa9a75,"plain",0,.32);
  for(let i=0;i<5;i++){
    const x=(i-2)*.019, y=-.065-Math.abs(i-2)*.012;
    k.ring(x,y,.025*(i%2),.013,.004,0x9b896c);
    k.tube([[x,y-.01,0],[x*1.5,y-.095,.008]],.005,.005,0xb3a37b);
    k.box(x*1.5+.009,y-.084,.009,.023,.019,.009,0xa69878);
  }
  k.finish();
  return {motion,pelvis,spine,neck,head,arms,legs,skirt,hair:wisps,chain,keys};
}

function doll(root,mats){
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,.86,0);
  const spine=joint(pelvis,"spine",0,.15,0);
  const cloth=0xc9c3ad,skin=0xe2ddd2, jointColor=0x4b3a35, red=0x883833;
  const skirt=joint(pelvis,"skirt",0,.025,0),p=painter(skirt,mats);
  p.loft([[-.18,.274,.205],[-.12,.26,.19],[-.02,.225,.159],[.10,.175,.12],[.18,.135,.092]],cloth,.075,.034,210);
  for(const s of sides)p.tube([[s*.102,.12,.097],[s*.148,.002,.147],[s*.17,-.155,.178]],.008,.004,0xa7a28f);
  p.finish();
  const b=painter(spine,mats);
  b.loft([[-.055,.131,.097],[.06,.126,.092],[.18,.16,.113],[.29,.195,.113],[.34,.135,.089],[.37,.067,.06]],cloth,.045);
  b.loft([[-.015,.145,.104],[.025,.145,.104],[.045,.136,.099]],red,.015);
  for(const s of sides)b.loft([[.26,.024,.01,s*.035],[.31,.04,.022,s*.025],[.365,.025,.014,s*.009]],0xe3dfce);
  b.box(0,.20,.115,.096,.026,.009,red);
  b.box(0,.20,.116,.028,.083,.009,red);
  for(const [x,y,z,w,h] of [[-.08,.13,.109,.022,.035],[.10,.072,.092,.018,.025]])b.ball(x,y,z,w,h,.006,0x76524b);
  b.finish();
  const neck=joint(spine,"neck",0,.365,0), n=painter(neck,mats);
  n.ball(0,.022,0,.037,.037,.038,jointColor);
  n.cone(0,.057,0,.032,.034,.065,skin);
  n.finish();
  const head=joint(neck,"head",.013,.176,.013),h=painter(head,mats);headFace(h,"doll");
  const hair=0x876c45;
  h.ball(0,.088,-.023,.146,.105,.136,hair);
  h.ball(0,.012,-.070,.138,.123,.084,hair);
  for(const s of sides)for(let i=0;i<4;i++){
    h.ball(s*(.122+(i%2)*.009),.071-i*.043,-.008,.042,.044,.057,hair,"plain",0,0,s*.09);
    h.tube([[s*.08,.134,.04],[s*.132,.09,.065],[s*.138,.04,.04]],.009,.0025,0x5e4b34);
  }
  h.loft([[.158,.097,.073],[.18,.107,.079],[.229,.093,.073],[.243,.082,.061]],0xe0ddca,.013);
  h.box(0,.200,.077,.053,.016,.007,red);h.box(0,.200,.078,.017,.058,.007,red);
  h.finish();
  const arms=sides.map(s=>arm(spine,mats,s,[s*.194,.265,0],.245,.225,[cloth,skin,jointColor],"doll"));
  const legs=sides.map(s=>leg(pelvis,mats,s,s*.096,.392,.468,[skin,skin,0x47322c],"doll"));
  const syringe=joint(arms[0].wrist,"syringe",-.018,-.052,.066), sy=painter(syringe,mats);
  // Held in the grasp; a fictional oversized porcelain-nurse prop.
  sy.cone(0,.06,0,.048,.048,.29,0xa9beb7,.97);
  sy.cone(0,.028,.004,.041,.041,.155,0x83c672,.91,"neon");
  for(const y of [-.086,.205]) sy.cone(0,y,0,.058,.058,.021,0x969e9d);
  for(const y of [-.03,.005,.045,.085,.125]) sy.box(.041,y,.028,.011,.004,.018,0x434440);
  sy.tube([[0,.205,0],[0,.29,0]],.012,.012,0xa3a4a0);
  sy.cone(0,.30,0,.041,.041,.021,0xaaa8a2);
  sy.tube([[0,-.093,0],[0,-.28,0]],.009,.0012,0xb7c5c5);
  sy.finish();
  return {motion,pelvis,spine,neck,head,arms,legs,skirt,syringe};
}

function blackout(root,mats){
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.08,0);
  const spine=joint(pelvis,"spine",0,.05,0), random=rng(312);
  const ash=0x29262c, char=0x1a171c, ember=0xff5d22;
  const b=painter(spine,mats);
  b.loft([[-.09,.100,.079], [.07,.126,.096,-.035],[.18,.132,.107,-.062],
    [.30,.20,.105,-.07],[.43,.237,.141,-.048],[.54,.17,.101,-.017],[.60,.074,.065,.04]],char,.10,0,22);
  for(const s of sides)for(let i=0;i<4;i++) {
    const y=.43-i*.074;
    b.tube([[s*.025,y-.04,.09],[s*.126,y,.079],[s*(.20-i*.021),y+.03,-.009]],.018,.005,ash);
  }
  b.finish();
  const fissures=joint(spine,"fissures"), f=painter(fissures,mats);
  f.tube([[0,.45,.105],[.021,.33,.114],[-.011,.24,.10],[.014,.12,.091],[-.013,-.025,.093]],.008,.0016,0xffb336,"neon");
  f.ball(0,.28,.107,.034,.075,.015,ember,"neon");
  for(const s of sides) {
    f.tube([[.005,.33,.105],[s*.063,.295,.117],[s*.114,.20,.088]],.006,.0012,ember,"neon");
    f.tube([[s*.167,.43,.074],[s*.12,.36,.09],[s*.134,.33,.076]],.0045,.0018,ember,"neon");
  }
  f.finish();
  const neck=joint(spine,"neck",0,.58,.06),n=painter(neck,mats);
  n.loft([[0,.067,.055],[.10,.055,.049],[.16,.052,.050]],char,.04);n.finish();
  const head=joint(neck,"head",0,.16,.05),h=painter(head,mats);
  h.loft([[-.12,.049,.057,.014],[-.08,.074,.092,.018],[.02,.116,.106],[.09,.107,.107,-.006],
    [.14,.077,.078,-.012],[.16,.04,.045,-.017]],char,.055,0,18,30);
  for(const s of sides){
    h.ball(s*.051,.045,.099,.039,.021,.011,0x08070a,"plain",0,0,s*.31);
    h.tube([[s*.020,.040,.111],[s*.047,.049,.117],[s*.077,.065,.102]],.010,.003,0xffbe54,"neon");
    // Bent burnt cable/horns and branching wire ends.
    for(let i=0;i<2;i++){
      h.tube([[s*(.065+.030*i),.11,-.028],[s*(.13+.040*i),.20,-.032],
        [s*(.117+.085*i),.25+.04*i,-.013],[s*(.20+.05*i),.33-.04*i,-.045]],.021-.006*i,.0025,ash);
      h.ball(s*(.20+.05*i),.33-.04*i,-.045,.009,.009,.009,0xff9e3f,"neon");
    }
    h.tube([[s*.094,.082,.079],[s*.082,.013,.089],[s*.062,-.037,.094]],.005,.0015,ember,"neon");
  }
  h.tube([[-.06,-.035,.093],[-.032,-.065,.111],[-.017,-.044,.119],[0,-.078,.109],
    [.026,-.05,.111],[.062,-.039,.085]],.006,.002,0xff641f,"neon");
  h.finish();

  const arms=sides.map(s=>arm(spine,mats,s,[s*.213,.431,-.045],.37,.39,[char,char,ash],"blackout"));
  // Lower smoke is a set of textured organic tendrils in 4 separately animated
  // groups (not CPU particles, not intersecting quads). Free tips remain above floor.
  const smoke=Array.from({length:4},(_,j)=>{
    const pivot=joint(pelvis,"smoke."+j,0,-.045,0);const s=painter(pivot,mats);
    for(let i=0;i<4;i++){
      const a=(j*4+i)/16*PI*2, x=Math.sin(a),z=Math.cos(a)*.72,r=.15+random()*.14;
      s.tube([[x*.057,0,z*.061],[x*.12,-.32,z*.09],[x*r,-.65,z*r],
        [x*(r+.07),-.89+random()*.09,z*(r+.06)]],.071+random()*.025,.0025,i%3?char:ash,"plain",13);
    }
    s.finish();return pivot;
  });
  const sparks=Array.from({length:3},(_,j)=>{
    const g=joint(motion,"sparks."+j,0,.85,0), p=painter(g,mats);
    for(let i=0;i<8;i++){
      const a=random()*2*PI,r=.21+.22*random(),size=.004+random()*.005;
      p.ball(Math.sin(a)*r,random()*1.1-.48,Math.cos(a)*r*.8,size,size*1.65,size,i%3?ember:0xffc15b,"neon");
    }
    p.finish();return g;
  });
  return {motion,pelvis,spine,neck,head,arms,legs:[],smoke,sparks,fissures};
}

const builders={warden,doll,blackout};
export function makeGhostModel(mats,type="warden"){
  const actual=Object.hasOwn(builders,type)?type:"warden";
  const root=new T.Group();root.name=actual;
  const rig=builders[actual](root,mats);
  // Runtime references are intentionally private to the object (not serialized in snapshots).
  root.userData.rig=rig;
  // Share the same program/textures and every world uniform; only the single
  // per-instance fissure intensity differs from the regular neon material.
  if(rig.fissures&&mats.neon.isShaderMaterial&&mats.neon.uniforms.glowGain){
    const pulse=mats.neon.clone();
    pulse.uniforms={...mats.neon.uniforms,glowGain:{value:1}};
    rig.fissures.traverse(o=>{if(o.isMesh&&o.material===mats.neon)o.material=pulse;});
    rig.glowGain=pulse.uniforms.glowGain;
    root.userData.ownedMaterials=[pulse];
  }
  rig.type=actual;
  rig.phase=0;rig.speed=0;rig.attack=0;rig.slump=0;
  poseGhost(root,{active:true},0,0);
  return root;
}

// State-driven local pose only: the host still owns physical position, yaw,
// visibility, stun, gaze, powers and attacks. Frozen pose holds in place.
// t is render time in seconds and dt is the bounded delta in seconds.
export function poseGhost(group,state={},dt=0,t=0){
  const r=group?.userData?.rig;
  if(!r)return;
  if(state.frozen)return;
  dt=clamp(Number.isFinite(dt)?dt:0,0,.12);
  const movement=typeof state.moving==="number"? Math.max(0,state.moving) : state.moving ? 1.35 : 0;
  const targetSpeed=state.stun||state.delay||state.active===false?0:clamp(movement/1.9,0,1.6);
  const blend=dt?1-Math.exp(-9*dt):1;
  r.speed+=(targetSpeed-r.speed)*blend;
  const attack=state.active!==false&&!state.stun?clamp((state.windup||0)/.65,0,1):0;
  r.attack+=(attack-r.attack)*blend;
  r.slump+=((state.stun?1:0)-r.slump)*blend;
  const isDoll=r.type==="doll", isSmoke=r.type==="blackout";
  r.phase+=dt*(isDoll?2.8:isSmoke?1.3:1.0)*(0.35+2.1*r.speed);
  const cycle=isDoll?Math.floor(r.phase*5)/5:r.phase;
  const stride=Math.sin(cycle), pulse=Math.sin(r.phase*.73), active=state.active!==false?1:.35;
  const s=r.speed, reach=r.attack, stun=r.slump;
  const targetYaw=clamp(state.lookYaw||0,-.78,.78);
  const targetPitch=clamp(state.lookPitch??-(state.pitch||0),-.35,.32);
  const jerk=isDoll?Math.sin(Math.floor(r.phase*2.2)*2.7):0;

  r.motion.position.y=isSmoke ? .09+.047*pulse+.045*Number(!!state.power) :
    (isDoll?.006:.012)+Math.abs(stride)*s*.012;
  r.pelvis.rotation.set(0,stride*s*(isDoll?.058:.08),stride*s*.025);
  r.spine.rotation.set((isSmoke?.23:isDoll?.05:.03)+stun*.27-reach*.12,
    -stride*s*.10,isDoll?jerk*.025:Math.sin(r.phase*.7)*.027);
  r.neck.rotation.set(targetPitch*.33, targetYaw*.33, isDoll?-.08:0);
  r.head.rotation.set(targetPitch*.67+stun*.12+reach*.08,
    targetYaw*.67+(isDoll?.15*jerk:.075*Math.sin(r.phase*.62))*active,
    isDoll?-.24+.12*jerk:.05*Math.sin(r.phase*.78)-.10*stun);
  if(r.skirt)r.skirt.rotation.set(-.025*stride*s, .045*stride*s, .025*stride*s);
  if(r.hair)r.hair.rotation.set(.10*stride*s,-.055*Math.sin(r.phase*.9),.04*pulse);
  if(r.chain)r.chain.rotation.set(.10*stride*s+.08*pulse, .12*stride*s,.065*stride);
  if(r.keys)r.keys.rotation.set(.15*stride+.18*reach,.14*pulse,.26*stride*s);
  if(r.fissures){
    const throb=.94+.08*Math.sin(r.phase*2.9)+.08*Number(!!state.power);
    r.fissures.scale.set(throb,1,throb);
    if(r.glowGain)r.glowGain.value=.63+.40*(.5+.5*Math.sin(r.phase*2.9))+.22*Number(!!state.power);
    r.fissures.visible=true;
  }

  for(let i=0;i<r.arms.length;i++){
    const a=r.arms[i], side=a.side;
    const phase=cycle+i*PI, wave=Math.sin(phase);
    if(isSmoke){
      a.shoulder.rotation.set(-.14-.18*wave-.91*reach,.065*side,side*(.34+.09*pulse+.11*reach));
      a.elbow.rotation.set(-.25-.23*reach-.12*wave,side*.04,0);
      a.wrist.rotation.set(.12+.19*pulse+.29*reach,side*.09,side*.065);
      a.fingers.rotation.x=clamp(-.10+.27*Math.sin(phase*.9)+.45*reach,-.12,.76);
    }else if(isDoll){
      // Horribly abrupt, segmented puppet gait; the nurse raises its syringe.
      const needle=i===0;
      a.shoulder.rotation.set((needle?-.52:.10)+.16*wave*s-.66*reach,.05*side,side*(.20+.06*jerk));
      a.elbow.rotation.set(needle?-.85-.37*reach:-.27-.16*wave-.4*reach,0,0);
      a.wrist.rotation.set(needle?.18:jerk*.16,side*.06,side*.08);
      a.fingers.rotation.x=needle?.58:clamp(.10+.34*reach+.17*jerk,0,.68);
    }else{
      a.shoulder.rotation.set(.12*wave*s-.70*reach+stun*.13,side*.04,side*(.12+.08*reach));
      a.elbow.rotation.set(-.13-.21*reach-.05*wave,0,0);
      a.wrist.rotation.set(-.08+.21*pulse+.20*reach,side*.06,side*.05);
      a.fingers.rotation.x=clamp(.20+.26*Math.sin(phase*.61)+.42*reach,0,.88);
    }
  }
  for(let i=0;i<r.legs.length;i++){
    const l=r.legs[i], wave=Math.sin(cycle+i*PI), strideAmp=isDoll?.33:.10;
    // Knees flex only in the backward direction and hands preserve rigid lengths.
    const hipX=wave*s*strideAmp;
    const kneeX=Math.max(0,-wave*s*(isDoll?.48:.16));
    l.hip.rotation.set(hipX,0,0);
    l.knee.rotation.x=kneeX;
    l.foot.rotation.x=clamp(-hipX-kneeX,-.35,.25);
  }
  if(r.legs.length){
    // Keep at least one sole at the floor as the knees bend. This corrects
    // the visual rig only; the authoritative physics position is unchanged.
    let floor=Infinity;
    for(const l of r.legs){
      const hip=l.hip.rotation.x,knee=l.knee.rotation.x;
      const y=r.pelvis.position.y + l.x*Math.sin(r.pelvis.rotation.z) -
        l.upperLen*Math.cos(hip) - l.lowerLen*Math.cos(hip+knee);
      floor=Math.min(floor,y);
    }
    r.motion.position.y=clamp(-floor,-.075,.035);
  }
  if(r.smoke) for(let j=0;j<r.smoke.length;j++){
    const g=r.smoke[j], a=r.phase+j*1.57;
    g.rotation.set(.065*Math.sin(a),.15*Math.sin(a*.61),.06*Math.cos(a));
    g.scale.set(1+.085*Math.sin(a),.94+.05*Math.cos(a),1+.07*Math.cos(a));
  }
  if(r.sparks) for(let j=0;j<r.sparks.length;j++){
    const g=r.sparks[j], a=r.phase*(.62+j*.18)+j*2.1;
    g.rotation.y=a;
    g.position.y=.83+.11*Math.sin(a);
    g.scale.setScalar(.84+.14*Math.cos(a*2.2)+.08*Number(!!state.power));
  }
}
