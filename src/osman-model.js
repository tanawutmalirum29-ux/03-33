// Osman: original, articulated deceased portrait photographer. Local +Z is
// forward; floor is Y=0. Every rigid surface is batched by joint/material by
// the same painter used for the other hunters. No animation-time mesh churn.
import * as T from "three";
import {form,panel,strip} from "./ghost-geometry.js";

const PI=Math.PI,sides=[-1,1];
const coat=0x305054,coatShade=0x192e35,leather=0x472d24,brass=0xd3a55b,
  skin=0xe0c6b2,skinShadow=0x9d7567,shirt=0xead9b5,ink=0x1b2025,hair=0x655f58,
  wine=0x712d32,braid=0xa17b48,glass=0x68caca;
const smooth={facets:false,wrap:true};
const ease=T.MathUtils.smoothstep;
const dyed=(x,y,z)=>.89+.09*Math.cos(25*y+15*z)+.06*Math.sin(62*x+39*y);

function hand(parent,mats,tools,side){
  const {joint,painter}=tools;
  const wrist=joint(parent,"wrist."+side,0,-.315,0),h=painter(wrist,mats);
  // Worn dark glove, exposed knuckle stitching and separated thumb.
  form(h,[[-.105,.041,.025,.006],[-.084,.057,.032],[-.031,.049,.029],[.015,.037,.033],[.016,0,0]],leather,{
    ...smooth,segments:16,shade:dyed
  });
  h.tube([[side*.028,-.024,.001],[side*.052,-.043,.031],[side*.047,-.076,.045]],.019,.010,leather);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.023;
    h.tube([[x,-.013,-.027],[x*1.17,-.048,-.030],[x*1.23,-.079,-.024]],.0024,.0013,0x736052,"plain",4,5);
  }
  h.finish();
  const fingers=joint(wrist,"fingers."+side,0,-.087,.006),f=painter(fingers,mats);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.024,len=[.077,.106,.114,.092][i];
    f.tube([[x,0,.001],[x*1.12,-len*.42,.006],[x*1.14,-len*.82,.020],[x*1.09,-len,.034]],.0119,.0065,leather,"plain",9,7);
    f.ball(x*1.12,-len*.43,.006,.014,.017,.013,0x4c3930);
  }
  f.finish();
  return {wrist,fingers};
}
function arm(spine,mats,tools,side){
  const {joint,painter}=tools,clavicle=joint(spine,"clavicle."+side,side*.135,.342,0);
  const shoulder=joint(clavicle,"shoulder."+side,side*.088,0,0),s=painter(shoulder,mats);
  form(s,[[-.404,.004,.004],[-.385,.048,.048],[-.357,.07,.069],[-.331,.077,.064],[-.275,.075,.065],[-.21,.083,.074],
    [-.13,.080,.077],[-.047,.091,.085],[.018,.091,.079],[.068,.058,.055],[.084,0,0]],coat,{
    ...smooth,segments:26,fold:.04,shade:dyed
  });
  s.tube([[side*.06,-.31,.049],[side*.073,-.19,.043],[side*.084,-.11,.036],[side*.074,.016,.038]],.0029,.0028,0x7b6957);
  s.finish();
  const elbow=joint(shoulder,"elbow."+side,0,-.329,0),e=painter(elbow,mats);
  form(e,[[-.324,.045,.048],[-.307,.064,.063],[-.286,.068,.065],[-.247,.061,.062],
    [-.18,.073,.065],[-.08,.073,.074],[-.013,.078,.075],[.024,.069,.068],[.059,.039,.034],[.071,.002,.002]],coat,{
    ...smooth,segments:24,fold:.065,shade:dyed
  });
  form(e,[[-.327,.046,.049],[-.319,.064,.061],[-.296,.062,.060],[-.28,.062,.058]],coatShade,{...smooth,segments:18,shade:dyed});
  for(let j=0;j<2;j++)e.ball(side*.045,-.263+j*.026,.038,.009,.009,.006,brass);
  for(const y of [-.31,-.276])form(e,[[y,.067,.066],[y+.008,.068,.067]],braid,{...smooth,segments:18});
  e.finish();
  return {side,clavicle,shoulder,elbow,...hand(elbow,mats,tools,side)};
}
function leg(pelvis,mats,tools,side){
  const {joint,painter}=tools,hip=joint(pelvis,"hip."+side,side*.108,0,0);
  const upperLen=.49,lowerLen=.452,sole=.083,thigh=painter(hip,mats);
  // Close both ends around the knee so a deep bend still has a curved
  // outline. The boot rotates at ankle height, clear of its toe and heel.
  form(thigh,[[-.557,0,0],[-.542,.048,.049],[-.514,.067,.067],[-.489,.073,.077],[-.455,.075,.075],
    [-.428,.08,.073],[-.413,.074,.07],[-.387,.079,.076],[-.29,.089,.081],
    [-.185,.103,.104],[-.098,.112,.108],[.013,.111,.108],[.066,.077,.086],[.079,0,0]],0x323039,{
    ...smooth,segments:22,fold:.032,shade:dyed
  });
  thigh.tube([[side*.069,-.45,.017],[side*.089,-.26,.021],[side*.107,-.084,.024]],.002,.003,0x766655);
  thigh.finish();
  const knee=joint(hip,"knee."+side,0,-upperLen,0),k=painter(knee,mats);
  form(k,[[-.215,.065,.064],[-.14,.072,.074],[-.119,.081,.082],[-.092,.073,.07],
    [-.078,.079,.078],[-.05,.07,.069],[.005,.073,.075],[.038,.061,.062],[.064,.028,.032],[.07,0,0]],0x323039,{
    ...smooth,segments:20,fold:.05,shade:dyed
  });
  form(k,[[-.49,.043,.043],[-.456,.057,.06],[-.423,.063,.067],[-.402,.067,.061],
    [-.371,.061,.059],[-.322,.065,.062,-.006],[-.238,.077,.077,-.01],
    [-.168,.079,.075,-.007],[-.134,.075,.074]],leather,{...smooth,segments:20,shade:dyed});
  form(k,[[-.191,.083,.081,-.006],[-.183,.086,.086,-.006],[-.143,.086,.084,-.006],
    [-.127,.092,.091,-.006],[-.122,.076,.076]],0x291c1c,{...smooth,segments:22});
  for(const y of [-.183,-.136])form(k,[[y,.088,.088,-.006],[y+.006,.089,.089,-.006]],braid,{...smooth,segments:22});
  k.box(side*.072,-.158,.046,.034,.029,.017,brass,undefined,side*.96);
  k.box(side*.078,-.158,.051,.019,.017,.017,ink,undefined,side*.96);
  for(let j=0;j<6;j++){
    const y=-.209-j*.031;
    for(const s of sides)k.tube([[s*.021,y,.066],[-s*.021,y-.022,.066]],.003,.002,0x987554,"plain",3,5);
  }
  k.finish();
  const foot=joint(knee,"ankle."+side,0,-lowerLen,0),b=painter(foot,mats);
  form(b,[[0,0,0,.055],[.002,.072,.14,.055],[.019,.076,.144,.055],[.028,.072,.139,.054]],0x1e1919,{...smooth,segments:24});
  form(b,[[.022,.071,.14,.055],[.052,.071,.133,.053],[.074,.068,.115,.04],[.102,.064,.08,.016],
    [.138,.056,.06,0],[.156,.046,.049,0],[.17,0,0]],leather,{...smooth,segments:24,shade:dyed});
  b.tube([[-.063,.05,.108],[-.041,.076,.134],[0,.083,.142],[.041,.076,.134],[.063,.05,.108]],.003,.003,braid);
  b.finish();
  for(const mesh of foot.children)mesh.geometry.translate(0,-sole,0);
  return {hip,knee,foot,side,upperLen,lowerLen,sole};
}
// Two separately swinging skirts. Sweep the cutaway front edge behind
// the thigh, with a real contrasting lining and piping on the outer hem.
function tail(parent,mats,tools,side){
  const g=tools.joint(parent,"coat-tail."+side,side*.009,.025,0),p=tools.painter(g,mats);
  const columns=30,rows=14,points=[],uv=[],index=[],edge=[],hem=[];
  for(let i=0;i<=rows;i++){
    const u=i/rows;
    for(let j=0;j<=columns;j++){
      const v=j/columns,open=.14+1.01*ease(u,0,.76);
      const angle=open+(PI-open-.019-.058*u)*v;
      const fold=1+u*(.078*Math.sin(18*v+side*.4+u*2)+.04*Math.cos(32*v-u*3));
      const scallop=.033*Math.sin(v*28+side)+.018*Math.cos(v*41-side);
      const x=side*Math.sin(angle)*(.175+.118*u)*fold;
      const y=-u*(.56+.32*Math.sin(v*1.84))+.12*u**3*(1-v)**3+scallop*u**7;
      const z=Math.cos(angle)*(.129+.097*u)*fold-.093*u;
      points.push(x,y,z);uv.push(v,u);
      if(!j)edge.push([x,y,z]);
      if(i===rows)hem.push([x,y,z]);
      if(i&&j){
        const k=i*(columns+1)+j,a=k-columns-2;
        if(side===1)index.push(a,k-1,k,a,k,a+1);
        else index.push(a,k,k-1,a,a+1,k);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  const inside=geo.clone();inside.setIndex(index.reverse());
  inside.scale(.984,1,.984);inside.computeVertexNormals();
  p.part(geo,0,0,0,coat);
  p.part(inside,0,0,0,wine);
  p.tube(edge,.009,.004,braid,"plain",rows,5);
  p.tube(hem,.005,.004,braid,"plain",columns,5);
  p.finish();return g;
}

// Short storm cape over the shoulders. The front stands away from the
// shirt and opens into notched lapels, the back drapes across the strap.
function mantle(b){
  const rim=[];
  form(b,[[.297,.293,.158],[.32,.289,.15],[.386,.235,.121],[.422,.138,.096],[.434,.092,.074]],coatShade,{
    ...smooth,segments:44,fold:.028,shade:dyed,
    deform:([x,y,z],a,i)=>{
      const point=[x,y+Math.cos(a)*(.079-i*.017)-.013*Math.cos(4*a),z-.018];
      if(!i)rim.push(point);
      return point;
    }
  });
  b.tube([...rim,rim[0]],.005,.005,braid,"plain",48,6);
  // High linen collar, edge of the scarf and the back of the harness.
  form(b,[[.406,.084,.077],[.455,.077,.07],[.485,.07,.064]],shirt,{...smooth,segments:24});
  form(b,[[.388,.104,.097],[.413,.092,.095],[.437,.082,.088]],wine,{
    ...smooth,segments:32,fold:.045,deform:([x,y,z])=>[x,y-.02*Math.cos(x*22),z+.026]
  });
  strip(b,[[[-.168,.342,-.128],[-.131,.356,-.134]],[[-.092,.265,-.161],[-.058,.288,-.164]],
    [[-.006,.18,-.137],[.031,.201,-.14]],[[.115,.031,-.106],[.154,.048,-.079]]],leather);
  b.box(-.044,.256,-.164,.057,.041,.017,brass,undefined,0,0,-.74);
  b.box(-.044,.256,-.174,.04,.021,.01,ink,undefined,0,0,-.74);
  form(b,[[.39,.108,.089],[.422,.111,.094],[.477,.113,.093],[.497,.119,.098]],coatShade,{
    ...smooth,segments:32,deform:([x,y,z])=>[x,y-.72*Math.max(0,z),z-.018]
  });
  // Silk cravat, clasp and two draped chains.
  for(const s of sides){
    panel(b,[[0,.343,.162],[s*.068,.366,.137],[s*.053,.294,.16],[0,.316,.171]],wine);
    panel(b,[[s*.008,.328,.162],[s*.037,.319,.16],[s*.049,.226,.154],[0,.261,.159]],0x833838);
    b.tube([[s*.103,.43,.069],[s*.176,.368,.114],[s*.117,.312,.159]],.006,.004,braid);
    b.tube([[s*.047,.016,-.114],[s*.072,.164,-.126],[s*.155,.296,-.121]],.003,.005,braid);
  }
  b.ball(0,.326,.174,.022,.029,.011,brass);
  b.ball(0,.326,.183,.013,.019,.006,glass);
  for(const offset of [0,.023]){
    b.tube([[-.024,.169,.162],[.024,.074+offset,.154],[.091,.058+offset,.134],[.145,.098,.086]],.003,.0025,brass,"plain",19,5);
  }
  b.ring(.1,.056,.14,.027,.004,brass);
  b.ball(.1,.056,.141,.025,.025,.004,ink);
  b.tube([[.088,.064,.147],[.10,.056,.147],[.1,.078,.147]],.002,.002,shirt,"plain",4,4);
}

// A tapered, fluted lock with a swept spine. Flatten the section along the
// surface normal so the hair forms overlapping ribbons around the skull.
function lock(p,points,width,color,normal){
  const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  const out=new T.Vector3(...normal),across=new T.Vector3(),depth=new T.Vector3();
  const pos=[],uv=[],index=[],tint=[],base=new T.Color(color).convertLinearToSRGB();
  const rows=11,columns=8;
  for(let i=0;i<=rows;i++){
    const t=i/rows,c=curve.getPoint(t),dir=curve.getTangent(t);
    across.crossVectors(out,dir).normalize();
    depth.crossVectors(dir,across);
    const radius=width*(.67+.43*Math.sin(t*PI))*(1-.99*t**2);
    for(let j=0;j<columns;j++){
      const a=j*2*PI/columns,u=radius*Math.cos(a),v=.52*radius*Math.sin(a);
      const q=c.clone().addScaledVector(across,u).addScaledVector(depth,v);
      const light=(j===2?1.14:j===1?.96:.81)*(.97+.14*t);
      pos.push(...q.toArray());uv.push(t,j/columns);tint.push(base.r*light,base.g*light,base.b*light);
      if(i){
        const k=i*columns+j,next=i*columns+(j+1)%columns;
        index.push(k-columns,next-columns,next,k-columns,next,k);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,array,n] of [["position",pos,3],["tint",tint,3],["uv",uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,n));
  g.setIndex(index);g.computeVertexNormals();p.part(g,0,0,0,color);
}

function hairStyle(f){
  const silver=0xddd6c8,ash=0xbab2a8,shadow=0x8b8788;
  // Continuous dark underlayer behind the ears, then a fan of wavy locks.
  form(f,[[-.101,.04,.03,-.066],[-.059,.076,.046,-.062],[.016,.099,.064,-.048],
    [.084,.108,.095,-.018],[.129,.095,.091,-.018],[.16,.071,.07,-.014],[.18,0,0]],shadow,
    {...smooth,segments:24,fold:.058});
  for(let j=-6;j<=6;j++){
    const a=j*.255,x=Math.sin(a),z=-Math.cos(a),drop=.059+.069*Math.cos(a)+.017*Math.sin(j*2);
    lock(f,[[.099*x,.132,.09*z-.012],[.107*x,.072,.108*z-.014],[.105*x,.003,.108*z-.027],
      [.098*x,-drop*.75,.099*z-.044],[.139*x,-drop,.126*z-.054]],.022,j%3?ash:silver,[x,0,z]);
  }
  for(const s of sides){
    lock(f,[[s*.072,.134,.055],[s*.097,.09,.055],[s*.104,.03,.029],[s*.093,-.029,.016],
      [s*.124,-.077,-.023],[s*.137,-.054,-.048]],.023,ash,[s,0,.18]);
    lock(f,[[s*.087,.13,.061],[s*.096,.072,.05],[s*.084,.029,.065],
      [s*.091,-.03,.043]],.012,silver,[s,0,.5]);
  }
  // Side-parted fringe. Keep the uncovered eye clear of the lowest curl.
  lock(f,[[.028,.151,.077],[-.008,.119,.103],[-.06,.109,.099],[-.092,.076,.077],
    [-.085,.035,.069]],.026,silver,[0,0,1]);
  lock(f,[[.049,.139,.075],[.017,.114,.102],[-.027,.098,.109],
    [-.061,.078,.083]],.016,ash,[0,0,1]);
  lock(f,[[.04,.146,.084],[.064,.112,.082],[.085,.087,.069],
    [.084,.049,.066],[.072,.032,.067]],.018,silver,[0,0,1]);
  lock(f,[[.021,.136,.083],[.032,.099,.103],[.024,.077,.091]],.009,silver,[0,0,1]);
  // Low ribbon holding the nape curls together, visible from behind.
  for(const s of sides){
    f.ball(s*.032,-.055,-.136,.031,.022,.012,wine,undefined,0,s*.25,s*.13);
    lock(f,[[0,-.061,-.14],[s*.044,-.094,-.155],[s*.065,-.172,-.145]],.013,wine,[0,0,-1]);
  }
  f.ball(0,-.06,-.144,.017,.018,.009,brass);
}

function sculptHead(neck,mats,tools){
  const {joint,painter}=tools,head=joint(neck,"head",0,.143,.015),f=painter(head,mats);
  const bell=(v,w)=>Math.exp(-((v/w)**2));
  // Sculpt the sockets, orbital ridge, nose bridge, lips and cheek planes
  // on one continuous surface. Tighter sections define the lower face.
  form(f,[[-.092,.009,.01,.061],[-.086,.032,.035,.046],[-.075,.046,.053,.033],
    [-.061,.055,.062,.022],[-.053,.061,.068,.014],[-.044,.067,.073,.013],
    [-.037,.071,.076,.014],[-.029,.074,.078,.013],[-.021,.077,.079,.01],
    [-.012,.079,.081,.008],[-.004,.081,.084,.006],[.005,.084,.086,.005],
    [.014,.086,.089,.003],[.029,.092,.09,.001],[.041,.095,.092,0],[.052,.096,.093,-.001],
    [.062,.096,.094,-.001],[.074,.095,.096,-.002],[.084,.095,.096,-.003],
    [.102,.096,.093,-.005],[.131,.093,.084,-.009],[.156,.066,.064,-.013],[.177,0,0,-.011]],skin,{
    ...smooth,segments:64,
    deform:([x,y,z],a)=>{
      const d=Math.abs(x),front=Math.max(0,Math.cos(a));
      const nose=(.011*bell(y-.035,.049)+.027*bell(y-.004,.016))*bell(d,.013+.004*bell(y,.016));
      const socket=bell(d-.043,.029)*bell(y-.052,.019);
      const cheek=bell(d-.057,.03)*(.01*bell(y-.023,.02)-.005*bell(y+.017,.018));
      return [x,y,z+front*(nose+cheek-.013*socket+.008*bell(d-.044,.04)*bell(y-.075,.012))];
    },
    shade:(x,y,z)=>.99-.26*bell(Math.abs(x)-.044,.031)*bell(y-.052,.023)
      -.14*bell(y+.015,.032)*bell(Math.abs(x)-.062,.023)-.25*ease(y,.065,.118)-.12*ease(-z,.01,.088)
      -.24*bell(y+.007,.006)*bell(x,.02)-.1*bell(Math.abs(x)-.016,.008)*bell(y-.015,.03)
      -.18*ease(-y,.068,.092)
  });
  for(const s of sides){
    f.ball(s*.093,.025,.001,.014,.031,.014,skin,undefined,-.16,0,.11*s);
    f.ball(s*.101,.026,.009,.006,.019,.006,skinShadow);
    f.ball(s*.011,.001,.098,.009,.006,.006,skin);
    f.ball(s*.009,-.004,.106,.0028,.0012,.0017,0x63463f);
    f.tube([[0,-.031,.094],[s*.012,-.029,.092],[s*.032,-.031,.081]],.0038,.0009,0x995c57,"plain",5,5);
  }
  f.tube([[-.033,-.031,.081],[-.017,-.034,.09],[0,-.034,.093],[.016,-.034,.09],[.034,-.029,.081]],.0016,.0009,0x452c2e,"plain",12,5);
  f.tube([[-.018,-.037,.089],[0,-.039,.092],[.021,-.035,.087]],.0021,.0012,0xc58e80,"plain",8,5);
  // Almond-shaped eye, silver iris, dark lashes and one fine tear stain.
  f.ball(.043,.052,.074,.023,.009,.009,0xf6e7d4,undefined,0,.35,.09);
  f.ball(.042,.052,.083,.0088,.009,.003,0x456a6e);
  f.ball(.042,.052,.085,.0054,.007,.002,0x15252a);
  f.ball(.039,.056,.087,.0025,.0024,.001,0xfff5d9);
  f.tube([[.018,.048,.084],[.035,.058,.089],[.052,.06,.082],[.065,.057,.067],[.073,.061,.062]],.0028,.0014,ink);
  f.tube([[.021,.047,.083],[.037,.044,.086],[.051,.045,.08],[.067,.056,.066]],.0017,.0012,0x755453);
  f.tube([[.017,.068,.097],[.036,.075,.094],[.058,.081,.078],[.077,.077,.058]],.0054,.0015,hair);
  f.tube([[.058,.046,.078],[.057,.026,.081],[.048,.014,.084],[.053,.001,.074]],.0024,.0006,0x796055,"plain",7,5);
  hairStyle(f);
  f.tube([[-.075,.061,.085],[-.101,.067,.020],[-.101,.060,-.033]],.0042,.0024,leather);
  f.ring(-.046,.060,.090,.030,.0042,brass);
  f.ring(-.046,.060,.099,.035,.006,brass);
  f.ball(-.046,.060,.099,.029,.029,.009,0x234745);
  f.ring(-.046,.060,.107,.019,.0025,glass);
  f.ball(-.046,.060,.108,.009,.009,.003,0xd1fff4);
  for(let j=0;j<12;j++){
    const a=j*PI/6;
    f.box(-.046+.036*Math.sin(a),.060+.036*Math.cos(a),.103,.006,.011,.007,braid,undefined,0,0,-a);
  }
  f.tube([[-.074,.04,.099],[-.102,-.018,.094],[-.125,-.026,.052],[-.116,.028,.011]],.002,.002,brass,"plain",16,5);
  f.finish();
  head.scale.setScalar(1.045);
  const hat=joint(head,"photographer-hat",0,.123,-.015),h=painter(hat,mats);
  hat.rotation.set(-.055,-.09,-.084);
  // Rolled felt brim, asymmetric pinched crown and a portrait tucked in
  // the ribbon. The lifted brim keeps the eyes readable in a low hallway.
  const welt=[];
  form(h,[[-.018,0,0],[-.015,.180,.152],[-.011,.192,.161],[0,.19,.158],[.009,.122,.118]],coatShade,{
    ...smooth,segments:44,shade:dyed,deform:([x,y,z],a,i)=>{
      const point=[x,y+.029*(x/.19)**2+.009*Math.sin(3*a)+.011*(z/.16),z];
      if(i===2)welt.push(point);
      return point;
    }
  });
  h.tube([...welt,welt[0]],.004,.004,braid,"plain",44,5);
  form(h,[[-.015,.122,.115],[.002,.128,.115],[.048,.114,.107],[.11,.118,.11],[.156,.128,.119],
    [.178,.126,.118],[.189,.111,.103],[.17,.072,.071],[.161,0,0]],ink,{
    ...smooth,segments:38,fold:.023,shade:dyed,deform:([x,y,z])=>[x+y*.064,y-.011*Math.cos(28*x)*y*5,z]
  });
  form(h,[[.021,.132,.121],[.028,.13,.121],[.066,.129,.12],[.071,.129,.119]],wine,{...smooth,segments:36,shade:dyed});
  h.box(.077,.099,.095,.063,.097,.005,shirt,undefined,-.07,.55,-.32);
  h.box(.08,.103,.099,.054,.075,.005,0x574c40,undefined,-.07,.55,-.32);
  h.ball(.084,.112,.103,.013,.017,.005,0x9d937c,undefined,0,.56,-.3);
  h.ball(.072,.088,.109,.021,.011,.005,0x807260,undefined,0,.56,-.3);
  h.ring(.066,.056,.112,.024,.005,brass,undefined,0,.54);
  h.finish();
  return {head,hat};
}

export function buildOsman(root,mats,tools){
  const {joint,painter}=tools,motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.01,0);
  const hips=painter(pelvis,mats);
  form(hips,[[-.065,.117,.095],[.02,.152,.103],[.147,.165,.113],[.195,.166,.12],[.215,.153,.119]],coatShade,{...smooth,segments:24,shade:dyed});
  form(hips,[[.127,.172,.13],[.144,.17,.128],[.191,.17,.13]],leather,{...smooth,segments:30});
  hips.box(0,.157,.129,.089,.052,.012,brass);
  hips.box(0,.157,.137,.07,.035,.007,leather);
  for(const x of [-.113,.113])hips.box(x,.159,.099,.023,.077,.023,braid,undefined,x*6);
  hips.finish();
  const waist=joint(pelvis,"waist",0,.16,0);
  const coattails=sides.map(s=>tail(waist,mats,tools,s));
  const spine=joint(waist,"spine",0,.059,0),b=painter(spine,mats);
  form(b,[[-.070,.147,.111],[-.030,.151,.118],[.07,.159,.124],[.16,.171,.125],[.28,.208,.131,-.003],
    [.355,.246,.113,-.006],[.397,.207,.102,-.008],[.433,.093,.076,-.003],[.448,.065,.060]],coat,{
    ...smooth,segments:30,fold:.038,shade:dyed
  });
  // Sculpted waistcoat between two asymmetrical, folded coat lapels.
  strip(b,[[[-.060,.022,.128],[.061,.022,.128]],
    [[-.078,.12,.129],[.078,.12,.129]], [[-.080,.205,.134],[.080,.205,.134]],
    [[-.082,.280,.139],[.082,.280,.139]], [[-.085,.350,.117],[.085,.350,.117]], [[-.055,.398,.106],[.055,.398,.106]]],0x79533a);
  strip(b,[[[-.048,.259,.146],[.048,.259,.146]],
    [[-.063,.321,.133],[.063,.321,.133]], [[-.071,.371,.115],[.071,.371,.115]], [[-.045,.411,.105],[.045,.411,.105]]],shirt);
  panel(b,[[-.059,.381,.128],[-.026,.408,.116],[-.004,.371,.137],[-.028,.335,.145]],0x9c967e);
  panel(b,[[.059,.381,.128],[.026,.408,.116],[.004,.371,.137],[.028,.335,.145]],0x9c967e);
  panel(b,[[-.021,.365,.120],[.019,.371,.120],[.031,.330,.140],[.010,.214,.145],[-.012,.214,.146],[-.024,.329,.141]],0x41352e);
  for(const side of sides){
    panel(b,[[side*.056,.408,.096],[side*.166,.364,.117],[side*.110,.316,.156],[side*.151,.282,.145],[side*.031,.144,.142],[side*.054,.285,.151]],coatShade);
    b.tube([[side*.060,.413,.096],[side*.130,.354,.133],[side*.102,.311,.157],[side*.145,.282,.146],[side*.036,.142,.145]],.003,.0025,braid);
    for(let i=0;i<4;i++){
      const y=.024+i*.058;
      b.ball(side*(.101+.004*i),y,.104,.012,.012,.006,brass);
      b.ring(side*(.101+.004*i),y,.109,.008,.0016,0x493b27);
    }
    panel(b,[[side*.080,.092,.118],[side*.139,.103,.077],[side*.142,.067,.083],[side*.085,.052,.120]],coatShade);
    b.tube([[side*.085,.09,.120],[side*.137,.102,.083]],.0034,.003,0x7e6b57,"plain",3,4);
  }
  // Rear centre seam, broad shoulder gusset, distinct leather shoulder strap.
  b.tube([[0,-.05,-.114],[0,.10,-.126],[0,.25,-.135],[0,.395,-.108]],.003,.003,0x887766);
  strip(b,[[[-.15,.390,.077],[-.112,.409,.092]],[[-.123,.310,.141],[-.087,.331,.153]],
    [[-.071,.224,.142],[-.032,.240,.146]],[[.035,.123,.130],[.069,.143,.129]],[[.115,.021,.094],[.142,.038,.089]]],leather);
  b.box(-.029,.228,.150,.051,.036,.017,brass,undefined,0,.18,-.66);
  b.box(-.029,.228,.161,.028,.018,.004,leather,undefined,0,.18,-.66);
  mantle(b);
  b.finish();
  const bag=joint(pelvis,"plate-satchel",.19,.025,-.047),bp=painter(bag,mats);
  bp.box(.054,0,0,.163,.227,.112,leather);
  bp.box(.054,.074,.063,.171,.086,.033,0x65533d);
  bp.box(.054,.018,.083,.034,.057,.014,brass);
  for(const x of [-.013,.12])bp.tube([[x,.082,.078],[x,-.105,.057]],.003,.0025,0x8c7050,"plain",4,4);
  for(const x of [-.012,.118]){
    bp.box(x,0,-.059,.021,.231,.008,0x77513a);
    bp.box(x,.039,-.065,.029,.022,.012,brass);
    bp.box(x,.039,-.073,.018,.012,.006,leather);
  }
  bp.box(.052,.107,0,.171,.02,.126,0x7c5737);
  bp.finish();
  const neck=joint(spine,"neck",0,.425,-.003),np=painter(neck,mats);
  form(np,[[-.012,.060,.060],[.020,.053,.050],[.085,.047,.044,.010],[.13,.053,.051,.007],[.154,.061,.055,.004]],skin,{
    ...smooth,segments:21,shade:dyed
  });
  np.finish();
  const {head,hat}=sculptHead(neck,mats,tools),arms=sides.map(s=>arm(spine,mats,tools,s)),legs=sides.map(s=>leg(pelvis,mats,tools,s));
  // The brass dark-slide holder belongs to the character, not a reused
  // hunter weapon: fingers stay rigidly attached during all combat poses.
  const slide=joint(arms[0].wrist,"plate-holder",-.030,-.09,.046),sp=painter(slide,mats);
  sp.box(0,-.12,.005,.12,.283,.018,leather);
  for(const x of [-.063,.063])sp.box(x,-.12,.005,.014,.291,.028,brass);
  for(const y of [.024,-.266])sp.box(0,y,.005,.128,.013,.026,brass);
  sp.box(0,-.117,.017,.103,.228,.012,ink);
  sp.box(0,.035,.003,.062,.037,.036,brass);
  // Polished edge, dark glass, aperture and engraved registration marks.
  panel(sp,[[-.062,-.26,.005],[.063,-.26,.005],[.057,-.33,.005],[-.051,-.281,.005]],0x93b9b7);
  for(const face of [-1,1]){
    const z=.005+face*.021;
    sp.ring(0,-.122,z,.043,.003,brass);
    sp.ring(0,-.122,z,.027,.003,braid);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      sp.box(.033*Math.sin(a),-.122+.033*Math.cos(a),z,.003,.022,.005,brass,undefined,0,0,.49-a);
    }
    for(const x of [-.044,.044])for(const y of [-.022,-.213])sp.box(x,y,z,.008,.022,.004,braid);
  }
  // Portrait on the reverse of the playing card, revealed by the flip.
  sp.box(0,-.12,-.018,.103,.218,.01,shirt);
  sp.box(0,-.12,-.025,.083,.161,.005,0x4f4241);
  sp.ball(0,-.092,-.029,.025,.034,.003,0xad9980);
  sp.ball(0,-.162,-.029,.038,.034,.003,0x937c66);
  for(const side of sides)sp.box(.04*side,-.12+side*.093,-.025,.009,.009,.004,wine,undefined,0,0,PI/4);
  sp.finish();
  const stain=joint(slide,"plate-stain",0,-.095,.026),blood=painter(stain,mats);
  blood.ball(0,0,0,.033,.041,.0025,0x66312b);
  blood.ball(-.027,-.041,.0001,.012,.026,.0025,0x7c3029);
  blood.ball(.020,.033,0,.011,.018,.0023,0x71372c);
  blood.tube([[.012,-.033,0],[.016,-.077,0],[.010,-.118,0]],.004,.0016,0x68332a,"plain",6,5);
  blood.finish();stain.visible=false;
  const stowedSlide=joint(bag,"stowed-plate",.034,.109,.008),stowed=painter(stowedSlide,mats);
  stowed.box(0,.042,.003,.111,.134,.024,leather);
  for(const x of [-.057,.057])stowed.box(x,.042,.004,.011,.143,.030,brass);
  stowed.box(0,.114,.005,.12,.012,.031,brass);stowed.finish();stowedSlide.visible=false;
  // Scratch values for the two-link contact solver, allocated once.
  const wipeIK={origin:new T.Vector3(),target:new T.Vector3(),tip:new T.Vector3(),dir:new T.Vector3(),
    axis:new T.Vector3(),bend:new T.Vector3(),elbow:new T.Vector3(),upper:new T.Vector3(),lower:new T.Vector3(),
    plateQ:new T.Quaternion(),parentQ:new T.Quaternion(),desiredQ:new T.Quaternion(),handQ:new T.Quaternion(),
    down:new T.Vector3(0,-1,0)};
  const gait={weight:0,heading:0,crouch:0,stunAge:0,release:0,
    inv:new T.Quaternion(),q:new T.Quaternion(),footQ:new T.Quaternion(),mat:new T.Matrix4(),
    target:new T.Vector3(),direction:new T.Vector3(),bend:new T.Vector3(),knee:new T.Vector3(),
    x:new T.Vector3(),y:new T.Vector3(),z:new T.Vector3(),foot:new T.Vector3()};
  const rig={motion,pelvis,waist,spine,neck,head,hat,arms,legs,bag,slide,stowedSlide,stain,coattails,gait,wipeIK};
  return rig;
}

export {poseOsman} from "./osman-pose.js";
