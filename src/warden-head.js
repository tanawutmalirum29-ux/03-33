import * as T from "three";
import { form, strip } from "./ghost-geometry.js";

const { sin, cos, PI, abs, sqrt, max }=Math;
const sides=[-1,1], skin=0xc2b0ab, hair=0x201c21;

// Chin to crown in metres, with the head pivot between the ears. The
// tighter spacing around the mouth and nose keeps their profile in turns.
const faceRings=[
  [-.125,0,0,.062],[-.123,.021,.027,.050],[-.118,.033,.041,.043],
  [-.108,.046,.055,.032],[-.097,.056,.066,.021],[-.087,.062,.074,.015],
  [-.079,.064,.079,.012],[-.071,.066,.082,.010],[-.061,.068,.085,.008],
  [-.052,.070,.087,.006],[-.045,.072,.089,.005],[-.040,.073,.090,.005],
  [-.034,.075,.092,.004],[-.026,.079,.094,.003],[-.015,.082,.097,.001],
  [-.004,.083,.099,0],[.009,.083,.099,-.002],[.021,.084,.100,-.003],
  [.030,.084,.102,-.004],[.042,.084,.105,-.006],[.059,.084,.106,-.010],
  [.079,.082,.105,-.014],[.099,.074,.095,-.017],[.120,.053,.074,-.021],
  [.132,.023,.043,-.022],[.134,.002,.004,-.022]
];
const bump=(x,y,cx,cy,w,h)=>Math.exp(-(((x-cx)/w)**2+((y-cy)/h)**2));
function relief(x,y) {
  x=abs(x);
  return -.015*bump(x,y,.041,.007,.024,.019)      // socket
    +.008*bump(x,y,.038,.030,.033,.009)
    -.0025*bump(x,y,.010,.041,.004,.015)
    +.010*bump(x,y,.057,-.019,.026,.014)         // zygomatic arch
    -.015*bump(x,y,.055,-.058,.019,.025)
    +.017*bump(x,y,0,-.007,.012,.046)            // bridge
    +.023*bump(x,y,0,-.034,.014,.015)
    +.014*bump(x,y,.014,-.041,.009,.009)
    -.005*bump(x,y,.011,-.049,.006,.004)
    -.003*bump(x,y,0,-.058,.005,.008)
    -.0045*bump(x,y,.023-(y+.044)*.37,-.060,.004,.022)
    +.008*bump(x,y,0,-.071,.025,.017)
    +.006*bump(x,y,0,-.108,.025,.012);
}
function depth(x,y){
  let i=1;
  while(i<faceRings.length-1&&y>faceRings[i][0])i++;
  const a=faceRings[i-1],b=faceRings[i],t=(y-a[0])/(b[0]-a[0]);
  const w=T.MathUtils.lerp(a[1],b[1],t),d=T.MathUtils.lerp(a[2],b[2],t);
  const front=w?sqrt(max(0,1-(x/w)**2)):0;
  return T.MathUtils.lerp(a[3],b[3],t)+(d+relief(x,y))*front;
}
function face(h){
  form(h,faceRings,skin,{
    segments:56,facets:false,wrap:true,
    deform:([,y],a,i)=>{
      // Spend more of the circumference on the face than the covered skull.
      a-=.55*sin(a);
      const [,w,d,z]=faceRings[i],x=w*sin(a);
      const crown=1-.16*T.MathUtils.smoothstep(y,.066,.118);
      return [x*crown,y,(cos(a)>0?depth(x,y):z+d*cos(a))*crown];
    },
    shade:(x,y,z)=>{
      if(z<.015)return .81;
      x=abs(x);
      return .96-.48*bump(x,y,.042,.003,.034,.026)
        -.33*bump(x,y,.053,-.060,.022,.029)
        +.10*bump(x,y,.060,-.023,.023,.010)
        -.31*bump(x,y,.011,-.049,.016,.006)
        -.24*bump(x,y,.022-(y+.044)*.37,-.062,.005,.023)
        -.19*bump(x,y,.010,.041,.004,.015)
        -.14*bump(x,y,0,-.088,.022,.009)
        -.21*bump(x,y,.078,.058,.025,.062)
        +.031*sin(x*287+y*135)*sin(y*209)+.029*sin(x*289+y*212);
    }
  });
  for(const s of sides){
    // Recessed ear bowl, rim, lobe and antihelix.
    h.part(new T.SphereGeometry(1,10,7).scale(.012,.031,.017),s*.083,-.012,-.015,0xaf928c,"plain",-.20,s*.30);
    h.part(new T.SphereGeometry(1,8,5).scale(.005,.019,.011),s*.091,-.010,-.011,0x714f49,"plain",-.23,s*.25);
    h.tube([[s*.084,-.007,-.006],[s*.090,.005,-.001],[s*.096,.013,-.010],[s*.098,.005,-.027],
      [s*.095,-.014,-.026],[s*.092,-.034,-.012],[s*.085,-.030,-.007]],.0037,.0024,0xbd9e98,"plain",13,5);
    h.tube([[s*.089,-.023,-.011],[s*.095,-.015,-.013],[s*.096,-.009,-.018],[s*.094,.002,-.014]],.0026,.0008,0xba9e96,"plain",4);
    const line=(pts,d)=>pts.map(([x,y])=>[s*x,y,depth(x,y)+d]);
    h.tube(line([[.014,.026],[.022,.031],[.036,.036],[.051,.037],[.071,.028]],-.0006),.0039,.0005,0x3a2a28,"plain",8);
    h.part(new T.SphereGeometry(1,8,4).scale(.0046,.0018,.0027),s*.010,-.046,.108,0x392527,"plain",.34,s*.15,s*.25);
  }
  // Pressed, downturned mouth. Both lips taper into the same corners.
  const upper=[],lower=[],crease=[];
  for(let i=-7;i<=7;i++){
    const t=i/7,x=t*.028,amp=1-t*t,y=-.072-.006*t*t;
    const at=(dy,d)=>[x,y+dy,depth(x,y+dy)+.00035+d*amp];
    const edge=at(0,.006),base=at(-.0018*amp,.005);
    upper.push([edge,at((.005+.003*sin(abs(t)*PI*1.6))*amp,.001)]);
    crease.push([base,edge]);
    lower.push([at(-.0085*amp,.001),base]);
  }
  for(const [rows,color] of [[upper,0x55252b],[crease,0x1e1216],[lower,0x80424a]]){
    strip(h,rows.map(([a,b])=>[b,a]),color);
  }
}

function spectacles(h){
  const wire=0x826448;
  for(const s of sides){
    const cx=s*.041,cy=.005,cz=.103,yaw=s*.20;
    // Shallow convex smoked lenses with a dark reverse side. The bridge
    // and hinges sit on the tilted wire rims, clear of the cheekbones.
    const lens=new T.SphereGeometry(1,26,6).scale(.030,.0045,.030).rotateX(PI/2);
    const pos=lens.attributes.position,colors=[];
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      const f=.038+.085*bump(x,y,-.014,.019,.019,.007)+.018*y/.030;
      colors.push(f,f*.99,f*1.12);
    }
    lens.setAttribute("tint",new T.Float32BufferAttribute(colors,3));
    h.part(lens,cx,cy,cz,0x100f13,"plain",-.06,yaw);
    h.part(new T.TorusGeometry(.030,.0015,5,30),cx,cy,cz,wire,"plain",-.06,yaw);
    h.box(s*.074,.009,.097,.008,.005,.006,0xb39a77,"plain",0,yaw);
    h.tube([[s*.074,.009,.097],[s*.089,.011,.072],[s*.097,.015,-.010],[s*.096,-.003,-.034]],.0019,.0015,0x6e513b,"plain",8);
    h.tube([[cx-.019,.025,cz+.002+s*.004],[cx-.014,.028,cz+.002+s*.003],[cx-.009,.029,cz+.002+s*.002]],.0009,.0002,0x565055,"plain",4,4);
  }
  h.tube([[-.012,.008,.109],[-.008,.012,.113],[0,.014,.114],[.008,.012,.113],[.012,.008,.109]],.0019,.0019,wire,"plain",8);
}

// Hair flows from an uneven centre part, over both ears and into a folded
// chignon at the occiput. Each row recedes towards the tie at the back.
function sweep(a,t){
  const part=.07*cos(a)*(1-t);
  const start=.738+.60*(1-cos(a))-.053*sin(3*a)**2-.066*bump(a,0,0,0,.12,1)
    +.52*bump(abs(a),0,1.70,0,.33,1);
  const phi=start+(PI-start)*t;
  const flow=a+(.29*sin(a)+.115*sin(2*a))*sin(PI*t)+part;
  const ridge=1+.012*cos(a*20+sin(3*a))+.009*sin(a*8+5*t)-.016*bump(a,0,0,0,.075,1);
  return [.100*sin(flow)*sin(phi)*ridge,
    .003+(.144-.041*max(0,-cos(flow)))*cos(flow)*sin(phi)*ridge+.014*t,
    -.014+.142*cos(phi)*ridge];
}
function coiffure(h,w){
  const rows=Array.from({length:12},(_,i)=>[i,1,1]);
  // Cross sections run clockwise as viewed from the front, towards -Z.
  form(h,rows,hair,{segments:80,wrap:true,facets:false,
    deform:(_,a,i)=>{
      const v=sweep(a>PI?a-2*PI:a,max(0,i-1)/10);
      return i?v:v.map(n=>n*.76);
    },
    shade:(x,y,z,j)=>.94+.26*cos(j*2*PI/80*17)+.13*sin(j*2*PI/80*11)
  });
  for(const s of sides){
    for(let i=0;i<14;i++){
      const a=s*(.055+i*.102+.026*sin(45*i));
      const lock=Array.from({length:10},(_,j)=>{
        const [x,y,z]=sweep(a+.022*sin(j*.8+i),j*.08);
        const r=j===0?.992:j===9?.978:1.005+.005*cos(i+j);
        return [x*r,y*r,z*r];
      });
      h.tube(lock,i%3?.00065:.0011,.0002,[0x3e3439,0x130f14,0x30292e][i%3],"plain",9,3);
    }
    // Flyaways share their roots with the swept hair but move on their
    // own joint during the gait and attack.
    w.tube([[s*.032,.097,.056],[s*.073,.065,.069],[s*.086,.002,.040],
      [s*.082,-.051,.038],[s*.089,-.097,.027],[s*.085,-.145,.036]],.0028,.00025,0x261d1e,"plain",14,4);
    w.tube([[s*.032,.106,.053],[s*.069,.046,.073],[s*.087,-.017,.063],
      [s*.078,-.077,.052],[s*.081,-.133+s*.021,.050]],.00125,.0002,0x33262a,"plain",10,5);
    w.tube([[s*.077,.017,-.062],[s*.068,-.050,-.070],[s*.063,-.097,-.077],[s*.071,-.154,-.062]],.0017,.0002,hair,"plain",9,4);
  }
  form(h,[[-.062,0,0,-.158],[-.054,.043,.039,-.163],[-.034,.065,.059,-.163],
    [-.004,.075,.068,-.164],[.019,.070,.063,-.163],[.034,.059,.054,-.161],
    [.049,.066,.064,-.155],[.069,.062,.056,-.153],[.087,.050,.041,-.151],
    [.098,.032,.027,-.146],[.105,0,0,-.144]],0x211c20,{
      segments:36,wrap:true,facets:false,
      deform:([x,y,z],a,i)=>{
        const wave=1+.076*cos(9*a+i*1.3)+.037*sin(5*a+i);
        return [x*wave,y+.012*sin(a+.35*i)*sin(PI*i/10),-.16+(z+.16)*wave];
      },shade:(x,y,z,j)=>.88+.23*cos(j*PI*.5+Math.floor(j/36)*1.3)
    });
}
export function wardenHead(head,mats,{joint,painter}){
  const h=painter(head,mats),wisps=joint(head,"hair.wisps"),w=painter(wisps,mats);
  face(h);
  spectacles(h);
  coiffure(h,w);
  h.finish();w.finish();
  return wisps;
}
