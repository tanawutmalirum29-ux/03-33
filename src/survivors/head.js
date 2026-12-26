import { uv } from "./layout.js";
import * as T from "three";
import { modelPart, pivot, loft, patch } from "./geometry.js";

const bell=(x,y,rx,ry)=>Math.exp(-((x/rx)**2+(y/ry)**2));
const clamp=T.MathUtils.clamp;

// In addition to the outline, shape the orbits, cheekbones, nasal bridge,
// philtrum, lips and jaw in depth. The same metric space locates the hats,
// ear rims, swept hair, lamp and spectacles.
export function survivorHead(head,mats,p){
  const b=modelPart(head,mats),{job,temple:w,eye,nose,lip,chin,unit:k}=p;
  const runner=job==="runner",medic=job==="medic",blind=job==="blind",guard=job==="guard";
  const atlas=p.atlas;
  const rows=[
    [eye-w*1.34,.05,.08,-.21],[eye-w*1.27,.44,.61,-.18],[eye-w*1.1,.78,.91,-.17],
    [eye-w*.83,.96,1.1,-.14],[eye-w*.60,1,1.15,-.13],[eye-w*.42,1,1.16,-.11],
    [eye-w*.27,.99,1.15,-.09],[eye-w*.17,.98,1.14,-.08],[eye-w*.09,.98,1.12,-.08],
    [eye,.98,1.12,-.08],[eye+w*.09,1,1.13,-.08],[eye+w*.19,1,1.13,-.07],
    [nose-w*.19,.99,1.11,-.04],[nose-w*.09,.98,1.08,-.01],[nose,.96,1.06,0],
    [nose+w*.08,.94,1.025,.01],[(nose+lip)*.5,.92,.99,.03],
    [lip-w*.07,.89,.91,.09],[lip,.88,.87,.14],[lip+w*.08,.85,.80,.20],
    [lip+(chin-lip)*.45,p.jaw/w,.69,.28],[chin-w*.14,p.jaw/w*.78,.5,.43],
    [chin-w*.05,.39,.32,.59],[chin,.19,.17,.66],[chin+.3,.01,.02,.66]
  ].map(([y,a,d,z])=>[y,a*w,d*w,z*w]);
  // Add intermediate loops across the eyelids and mouth, then sculpt a
  // convex globe below the brow and separate upper and lower lip ridges.
  for(const i of [18,17,9,8]){
    rows.splice(i+1,0,rows[i].map((v,j)=>(v+rows[i+1][j])*.5));
  }
  function face(pt,u,v,side){
    const x=Math.abs(pt.x)/w, y=pt.y;
    if(side>0){
      const orbit=(y-eye)/w, snout=(y-nose)/w, mouth=(y-lip)/w;
      pt.z+=w*Math.pow(v,.55)*(
        -.115*bell(x-.43,orbit,.22,.14)+.083*bell(x-.43,orbit,.162,.072)
        +.027*bell(x-.43,orbit+.071,.18,.032)-.023*bell(x-.43,orbit+.118,.174,.028)
        -.027*bell(x,mouth,.22,.022)+.074*bell(x-.44,orbit+.21,.29,.105)
        +.078*bell(x-.62,orbit-.29,.2,.18)+.17*bell(x,orbit-.25,.114,.32)
        +(blind||guard?.31:.26)*bell(x,snout+.044,.156,.137)
        +.108*bell(x-.15,snout,.08,.078)-.055*bell(x-.105,snout-.067,.054,.032)
        +.045*bell(x,mouth+.058,.25,.05)+.059*bell(x,mouth-.055,.24,.05)
        +.049*bell(x,(y-chin)/w+.175,.31,.115));
    }
  }
  loft(b,p,rows,chin,p.skin,{steps:36,shape:face,
    map:(pt,u,v,side)=>side>0?uv(atlas.face,pt.x,pt.y):uv(atlas.hair,u,.8)
  });
  // Sample the very same facial relief for the lids, brow and lip edges.
  function surface(x,y){
    let i=1;
    while(i<rows.length-1&&rows[i][0]<y)i++;
    const a=rows[i-1],c=rows[i],f=clamp((y-a[0])/(c[0]-a[0]),0,1);
    const dim=j=>T.MathUtils.lerp(a[j],c[j],f);
    const u=x/dim(1),v=Math.sqrt(1-u*u),pt={x,y,z:dim(3)+dim(2)*v};
    face(pt,u,v,1);
    return pt.z;
  }
  function ridge(path,radius,tone){
    b.tube(path.map(([x,y])=>[x*k,(chin-y)*k,(surface(x,y)+.4)*k]),radius,radius*.46,tone,"plain",
      (x,y)=>uv(atlas.face,x/k,chin-y/k));
  }
  const points=[-1,-.66,-.33,0,.33,.66,1];
  if(!blind)for(const s of [-1,1]){
    const cx=.433*s*w;
    const curve=h=>points.map(u=>[cx+u*w*.195,eye+w*(h*(1-u*u)-s*u*.022)]);
    ridge(curve(-.069),.0018,0x392621);
    ridge(curve(.061),.0013,p.skin);
    ridge(points.map(u=>[cx+.245*w*u,eye-w*(.203+.04*(1-u*u)+s*u*.016)]),guard?.0034:.0024,p.hair);
  }
  ridge(points.map(u=>[u*.34*w,lip-.057*w*(1-u*u)+.029*w*bell(u,0,.22,1)]),.0028,guard||blind?0x744633:0x914e43);
  ridge(points.map(u=>[u*.32*w,lip+.051*w*(1-u*u)]),.003,medic?0xb87065:0x925644);
  ridge(points.map(u=>[u*.34*w,lip-.012*w*u*u]),.0013,0x502c27);
  for(const s of [-1,1]){
    const x=s*.126*w,y=nose+.055*w;
    b.ball(x*k,(chin-y)*k,surface(x,y)*k,.0036,.0017,.0017,0x502c27);
  }
  for(const s of [-1,1]){
    const x=s*w*k;
    b.ball(x,(chin-eye-w*.18)*k,-.005,.013,.029,.015,p.skin,0,-s*.17);
    b.ball(x+s*.008,(chin-eye-w*.18)*k,.001,.006,.018,.008,0x784536);
    b.tube([[x,(chin-eye)*k,.007],[x+s*.010,(chin-eye)*k+.003,.001],
      [x+s*.012,(chin-eye)*k-.022,.006],[x+s*.004,(chin-eye)*k-.033,.007]],.003,.0018,p.skin);
  }
  // The side hairline is cut around the ear. The back of the head has
  // its own UV island so the coiled bun and ponytail can stand clear.
  loft(b,p,[[eye-w*1.55,2,3,-6],[eye-w*1.44,w*.63,w*.78,-6],[eye-w*1.19,w*.95,w*1.10,-5],
    [eye-w*.82,w*1.10,w*1.27,-4],[eye-w*.5,w*1.13,w*1.31,-4],[eye,w*1.06,w*1.23,-5],
    [eye+w*.38,w*.91,w*1.10,-6],[eye+w*.78,w*.66,w*.81,-7]],chin,p.hair,{
    steps:22,map:(pt,u,v,sign,i)=>uv(atlas.hair,u,i/7),shape(pt,u,v,side,i){
      const rise=Math.max(0,v)**1.55;
      pt.y-=rise*Math.max(0,pt.y-p.hairline+2+(7-i)*.62);
      pt.z+=Math.sin(u*28+i*.3)*.48;
    }
  });
  loft(b,p,p.cap,chin,medic?0xe7e4dd:guard?0x202133:blind?0x5c4938:p.hair,{
    steps:26,cap:true,map:(pt,u,v,sign,i)=>uv(atlas.cap,sign>0?u:u*.18+.72,i/(p.cap.length-1)),shape(pt,u,v,side,i){
      if(medic){
        const edge=1-Math.abs(u)**1.7;
        pt.y-=Math.max(0,(pt.y-66)/45)*edge*(side===1?37:19);
      }
      if(runner){
        pt.y-=Math.max(0,(pt.y-91)/24)*Math.max(0,v)*11;
      }
      if(medic&&i>=4)pt.z-=Math.max(0,v)*5;
    }
  });
  if(guard){
    patch(b,p,chin,(u,v)=>{
      const x=(u-.5)*28*(1-.55*v**4);
      return [x,45+28*v,48+9*v-3*(2*u-1)**2];
    },0xc59b53,6,5,6,null);
    b.ring(0,(chin-60)*k,.137,.016,.003,0xe3bf76);
    b.ball(0,(chin-60)*k,.137,.009,.012,.004,0x927140);
  }
  if(blind||guard){
    const y=(chin-(blind?62:95))*k;
    b.ball(0,y,.096,.099,.009,.069,blind?0x503925:0x17171a,0,0,.125);
    b.tube([[-.091,y,.116],[-.061,y-.004,.152],[0,y-.006,.164],[.061,y-.004,.152],[.091,y,.116]],
      .0024,.0024,blind?0x987258:0x454342);
  }
  if(blind){
    for(const s of [-1,1]){
      b.ball(s*.039,(chin-eye)*k,.085,.037,.023,.009,0x191516,s*.22);
      b.part(new T.TorusGeometry(.03,.0022,5,22).scale(1.22,.76,1),s*.039,(chin-eye)*k,.089,0x392b24,s*.22);
      b.tube([[s*.071,.13,.082],[s*.085,.132,.043],[s*.09,.12,-.01]],.0037,.0028,0x34261f);
    }
    b.tube([[-.016,.124,.096],[0,.128,.103],[.016,.124,.096]],.0038,.0035,0x302722);
  }
  if(medic||runner){
    for(const s of [-1,1]){
      b.tube([[s*.063,.138,.049],[s*.073,.118,.043],[s*.074,.079,.032],[s*.076,.041,.02]],
        .007,.0009,p.hair);
    }
    if(medic){
      b.ball(0,.089,-.109,.056,.054,.046,p.hair);
      for(let i=-2;i<=2;i++)b.tube([[-.035,.121,-.133],[i*.011,.096,-.155],[.036,.058,-.132]],.003,.001,0x482c22);
    }else{
      b.box(0,.185,.098,.065,.034,.02,0x19171a);
      b.box(0,.186,.111,.045,.018,.005,0xbeb8a3);
    }
  }
  // Sculpted tapered whisker ridges stand above the lip.
  if(blind||guard)for(const s of [-1,1]){
    const y=(chin-lip)*k;
    b.tube([[s*.002,y+.017,w*k*1.103],[s*.014,y+.014,w*k*1.087],
      [s*.028,y+.01,w*k*1.002],[s*.037,y+.001,w*k*.925]],.006,.002,blind?0xaca69c:0x281c19);
  }
  b.finish();
  const tail=pivot(head,"hair",0,.194,-.096);
  if(runner){
    const h=modelPart(tail,mats);
    h.ball(0,.003,-.008,.038,.035,.033,p.hair);
    h.tube([[0,.005,0],[0,-.014,-.045],[0,-.112,-.072],[.004,-.205,-.055],[.019,-.279,-.028]],.045,.012,p.hair);
    for(let i=-3;i<=3;i++){
      const x=i*.011;
      h.tube([[x*.56,.011,-.01],[x,-.035,-.072],[x*1.12,-.127,-.088+.002*i*i],
        [x,-.22,-.069],[x+.012,-.282+.006*i,-.015]],.008,.001,i%2?0x321f1a:0x1a1110);
    }
    h.ring(0,0,-.021,.039,.006,0x242224);
    h.finish();
  }
  return tail;
}
