// F2 local prototypes. Use the same instrument racks, ventilated lockers,
// carts and trauma frames as the two lower storeys. Doors are animated by
// the shared fixture manager. Only the unobstructed bed foot is a hide.
import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {outpatientModel} from "./hospital-opd-models.js";
import {basementModel} from "./hospital-b1-models.js";
const reuseOPD=new Set(["crash","ecg","screen","wheelchair","meds","network","triageBed"]);
const reuseB1=new Set(["locker","instruments","supplyCart"]);
const sides=[-1,1],pi=Math.PI,ink=0x182b33,graphite=0x415357,steel=0x8a9da0,chrome=0xc8d3cb,
  bone=0xd9ddcc,paper=0xe9e0c5,jade=0x659588,teal=0x347875,blue=0x477791,ochre=0xc68a45,
  copper=0x9a5e3e,plum=0x846672,red=0xab413d,wood=0x956d50,green=0x98dfbe;
const lateral=new Set(["autoclave","wardrobe","textiles","gown","reading"]);
// Low-poly padded edges, one prototype per bed variant. Deform the cover
// across the width of the mattress and roll it down over either side.
function padded(w,h,d,r){
  const shape=new RoundedBoxGeometry(w,h,d,1,r);
  const indexed=mergeVertices(shape);
  shape.dispose();
  return indexed;
}
function blanket(variant,dir){
  const length=variant===3?.74:1.31;
  const geo=new T.BoxGeometry(1,.046,length,12,1,9),p=geo.attributes.position;
  for(let j=0;j<p.count;j++){
    const x=p.getX(j),v=p.getZ(j),u=2*x;
    const ripple=Math.sin(14*x+3*v+variant)*.013+Math.cos(21*v+6*x)*.008;
    const fold=v>length*.36?.039:0;
    const drop=Math.abs(u)>.99?.144+.044*Math.sin(v*4+variant):0;
    p.setXYZ(j,x*1.16,p.getY(j)+ripple+fold-drop,
      v+.024*Math.cos(9*x+variant)+.04*u-.995+length/2);
  }
  if(dir<0)geo.rotateY(pi);
  geo.computeVertexNormals();
  return geo;
}
export function inpatientModel(b,p){
  const {model:m,variant:i,dir,x,z,w,d,wallSide}=p;
  if(reuseOPD.has(m))return outpatientModel(b,p);
  if(reuseB1.has(m))return basementModel(b,p);
  const side=lateral.has(m)||m==="settee"&&d>w;
  const yaw=side?wallSide*pi/2:0,A=side?d:w,D=side?w:d,F=-D/2;
  const pos=(u,y,v)=>side?[x+wallSide*v,y,z-wallSide*u]:[x+u,y,z+dir*v];
  const box=(u,y,v,a,h,c,col,rz=0,mat="plain")=>b.box(...pos(u,y,v),a,h,c,mat,col,yaw,rz);
  const lit=(u,y,v,a,h,c,col)=>box(u,y,v,a,h,c,col,0,"neon");
  const pipe=(u,y,v,r,h,col,axis="y",n=8)=>b.part(new T.CylinderGeometry(r,r,h,n),...pos(u,y,v),"plain",col,yaw,axis==="x"?pi/2:0,axis==="z"?pi/2:0);
  const ring=(u,y,v,r,t,col)=>b.part(new T.TorusGeometry(r,t,4,16),...pos(u,y,v),"plain",col,yaw);
  const hose=(pts,r=.014,col=steel)=>{
    const path=new T.CatmullRomCurve3(pts.map(t=>new T.Vector3(...pos(...t))));
    b.part(new T.TubeGeometry(path,9,r,4,false),0,0,0,"plain",col);
  };
  const folder=(u,y,v)=>{
    box(u,y+.012,v,.43,.024,.31,copper);box(u,y+.029,v,.38,.012,.28,paper);
    for(let k=0;k<4;k++)box(u-.02,y+.038,v-.073+k*.043,.27-.025*k,.005,.011,graphite);
    box(u+.18,y+.046,v,.032,.019,.116,steel);
  };
  const basin=(u,y,v,a)=>{
    box(u,y+.019,v,a,.04,.46,bone);box(u,y+.042,v,a-.095,.015,.37,steel);
    box(u,y+.052,v,a-.16,.013,.29,graphite);pipe(u,y+.068,v,.054,.018,ink);
    pipe(u,y+.21,v+.19,.025,.4,chrome);pipe(u,y+.39,v+.10,.024,.22,chrome,"z");
    for(const s of sides)pipe(u+s*.15,y+.086,v+.193,.039,.097,s>0?blue:red);
  };
  function monitor(u,y,v,a,trace=true){
    const h=.64*a;
    box(u,y,v,a,h,.079,ink);box(u,y,v-.046,a*.91,h*.84,.02,0x19383b);
    if(trace){
      for(const [x,t,len,spin] of [[-.29,0,.22,0],[-.15,.046,.12,1.05],[-.09,-.04,.28,-1.39],[0,-.035,.31,1.14],[.12,.06,.15,-.85],[.27,0,.21,0]])
        box(u+x*a,y+t*a,v-.063,len*a,.021,.011,green,spin,"neon");
      lit(u+a*.26,y+.19*a,v-.064,.15*a,.018,.01,ochre);
    }else{
      for(const s of sides)for(const k of sides)box(u+s*a*.21,y+k*h*.20,v-.063,a*.38,h*.36,.016,s===k?teal:steel);
      lit(u+a*.33,y+.15*a,v-.074,.07,.018,.015,red);
    }
  }
  function carriage(h,col){
    for(const s of sides)for(const t of sides){
      const u=(A*.5-.087)*s,v=(D*.5-.09)*t;
      pipe(u,.075,v,.075,.058,ink,"x");box(u,h*.5+.04,v,.044,h-.08,.048,steel);
    }
    box(0,.21,0,A-.05,.054,D-.042,graphite);
    box(0,h-.029,0,A,.058,D,chrome);
    box(0,h-.116,.013,A-.09,.12,D-.077,col);
    box(0,h-.103,F+.024,A*.44,.036,.044,ink);
  }
  function gas(u,v){
    pipe(u,.68,v,.116,1.12,jade);pipe(u,1.26,v,.094,.12,bone);
    pipe(u,1.37,v,.041,.14,chrome);pipe(u,1.46,v,.074,.029,red);
    box(u,.97,v-.116,.113,.155,.011,paper);
    pipe(u,1.39,v-.102,.074,.064,ink,"z");pipe(u,1.39,v-.137,.059,.018,bone,"z");
    box(u,1.4,v-.15,.012,.062,.012,graphite,.45);
  }
  function drip(u,v){
    pipe(u,1.40,v,.017,1.72,chrome);
    pipe(u*.79,2.237,v,.015,.249,chrome,"x");
    box(u*.58,2.033,v,.149,.349,.073,bone);
    box(u*.58,1.955,v,.151,.12,.077,jade);
    hose([[u*.58,1.86,v],[u*.61,1.41,v-.09],[u*.79,1.12,v-.27],[u*.50,.881,v-.419]],.009,bone);
  }
  function radio(u){
    box(u,1.183,-.025,.64,.282,.41,graphite);
    box(u,1.21,-.241,.476,.148,.021,ink);
    for(const s of sides)pipe(u+s*.115,1.21,-.258,.062,.014,steel,"z");
    lit(u-.08,1.11,-.243,.18,.014,.013,green);
    for(let j=-2;j<=2;j++)box(u+j*.094,1.064,-.32,.076,.05,.119,j===2?red:bone);
    box(u+.251,1.414,.12,.021,.37,.021,steel,-.11);
  }
  if(p.kind==="station"){
    const warm=["tea","file","writing","archive"].includes(m);
    const col=warm?wood:m==="isolate"?ochre:m==="console"?graphite:m==="intercom"?teal:jade;
    box(0,.108,0,w-.114,.216,d-.091,graphite);
    box(0,.565,.019,w-.064,.889,d-.069,col,0,"plaster");
    box(0,.994,0,w,.08,d,warm?0xcfac84:chrome);
    for(const s of sides)for(let j=0;j<3;j++){
      box(s*w*.231,.298+j*.24,F+.016,w*.444,.216,.027,j===2?col:steel);
      box(s*w*.231,.343+j*.24,F-.011,w*.187,.038,.054,graphite);
    }
    // Keep the centre of the near edge for animated workHardware.
    switch(m){
      case "console":
        box(0,1.49,.28,1.48,.882,.07,graphite);
        for(const s of sides)for(let j=0;j<2;j++)monitor(s*.357,1.37+.43*j,.206,.654,j===1&&s===1);
        box(0,1.057,-.248,.65,.042,.254,ink);
        for(let j=-3;j<=3;j++)for(const t of sides)box(.08*j,1.087,-.244+t*.048,.063,.018,.054,steel);
        folder(-.563,1.035,-.101);
        box(.573,1.113,-.109,.401,.157,.354,graphite);
        for(let k=0;k<4;k++)lit(.478+k*.063,1.127,-.296,.035,.023,.02,k===3?red:jade);
        break;
      case "intercom":
        box(0,1.461,.279,1.54,.788,.065,ink);
        for(let j=0;j<4;j++)for(let k=0;k<5;k++){
          const u=(k-2)*.267,y=1.23+.15*j;
          box(u,y,.24,.218,.109,.026,steel);lit(u-.06,y,.217,.039,.041,.016,(j+k)%3?jade:ochre);
          box(u+.02,y,.219,.083,.016,.012,bone);
        }
        folder(-.56,1.035,-.128);radio(0);break;
      case "recorder":radio(0);folder(-.55,1.035,0);break;
      case "oxygenPanel":case "pressure":case "relay":case "isolate":
        box(0,1.331,.24,w*.93,.6,.14,col);
        monitor(-.398,1.403,.123,.608);
        for(const s of sides){
          const u=.42+s*.168;
          pipe(u,1.401,.12,.125,.121,graphite,"z",12);pipe(u,1.401,.047,.109,.031,bone,"z",12);
          box(u,1.438,.026,.014,.103,.014,red,s*.46);
          pipe(u,1.18,.107,.041,.18,s<0?blue:ochre,"z");
        }
        break;
      case "scrub":
        if(p.dept==="surgery"){
          basin(-.541,1.036,.04,.531);
          if(i===4)radio(0);
          else for(let j=0;j<3;j++)pipe(.426+j*.113,1.16,.11,.044,.251,j?steel:blue);
        }else if(p.dept==="recovery"){basin(.458,1.036,.02,.644);folder(-.064,1.036,-.221);}
        else basin(.526,1.036,.015,.586);
        break;
      case "basin":
        basin(0,1.036,0,1.33);
        box(0,1.703,.336,1.39,.848,.079,chrome);box(0,1.703,.287,1.30,.767,.026,0x48666a);break;
      case "tea":case "writing":case "rounds":case "file":case "archive":
        if(m!=="archive")folder(0,1.035,-.204);
        for(let j=0;j<3;j++)box(-w*.39+j*.092,1.204,.21,.072,.339,.251,[copper,jade,blue][j],j===2?-.096:0);
        if(m!=="archive"){pipe(w*.33,1.147,.07,.092,.222,bone);pipe(w*.33,1.26,.07,.078,.009,ink);}
        break;
      case "stock":case "linenDesk":
        for(const s of sides)for(let j=0;j<3;j++)
          box(s*.55,1.088+j*.103,.013,.393,.092,.53,j===2?bone:blue,0,"plaster");
        break;
      default:throw Error("Unknown F2 counter "+m);
    }
    return;
  }
  if(p.kind==="bed"||m==="daybed"){
    if(m==="critical"||m==="recovery"||m==="prep"){
      outpatientModel(b,{...p,model:m==="critical"?"traumaBed":m==="recovery"?"observationBed":"observe"});
      if(m!=="prep"){
        box(0,1.338,1.024,.79,.164,.117,steel);
        for(const s of sides)pipe(s*.22,1.34,.939,.052,.068,s<0?blue:jade,"z");
      }
      return;
    }
    const soft=m==="quiet"||m==="daybed",surgical=m==="theatre";
    const cloth=surgical?[teal,teal,blue,jade,graphite][i]:soft?(i?plum:wood):
      m==="isolation"?ochre:m==="suite"?plum:[blue,jade,teal,0x7c9193][i];
    // The centre line under the mattress is clear up to 0.51 m.
    for(const s of sides)for(const t of sides){
      if(soft)box(s*.478,.284,t*.908,.074,.568,.086,wood);
      else{
        const u=s*.478,v=t*.908;
        box(u,.346,v,.064,.441,.071,chrome);
        pipe(u,.083,v,.083,.073,ink,"x");
        pipe(u,.083,v,.044,.078,steel,"x");
        pipe(u,.083,v,.018,.088,chrome,"x");
        box(u,.186,v,.098,.046,.118,graphite);
      }
    }
    box(0,.579,0,1.122,.121,d-.082,soft?wood:steel);
    if(surgical){
      for(const v of [-.73,-.08,.62])box(0,.727,v,.888,.173,.611,graphite);
      for(const s of sides){
        box(s*.532,.762,-.125,.18,.057,.774,chrome);
        box(s*.534,.813,-.12,.159,.049,.666,cloth);
      }
      box(0,.841,-.359,.904,.057,1.19,cloth,0,"plaster");
      box(0,.875,.673,.596,.124,.34,jade);
      for(const s of sides)box(s*.418,1.025,i===2?.566:-.63,.033,.663,.037,chrome);
      if(i===2)box(0,1.16,.566,.842,.437,.045,cloth);
      if(i===4)for(const s of sides)box(s*.25,.915,.60,.11,.173,.478,blue);
      return;
    }
    b.part(padded(1.034,.161,d-.165,.061),...pos(0,.712,0),"plain",bone);
    const pillow=new T.SphereGeometry(1,16,8),v=pillow.attributes.position;
    const soften=n=>Math.sign(n)*Math.abs(n)**.54;
    for(let j=0;j<v.count;j++){
      const u=soften(v.getX(j)),z=soften(v.getZ(j));
      v.setXYZ(j,u*.403,soften(v.getY(j))*(.075+.021*(u*u+z*z)),z*.229);
    }
    pillow.computeVertexNormals();
    b.part(pillow,...pos(.037*Math.cos(i),.847,.715),"plain",paper,dir*(i%3-1)*.124);
    b.part(blanket(i,dir),...pos(0,.821,0),"plain",cloth);
    if(soft){
      box(0,.932,.982,1.06,.524,.106,cloth,0,"plaster");
      for(const s of sides)box(s*.489,.873,.696,.126,.393,.60,cloth,0,"plaster");
      return;
    }
    box(0,.893,1.09,1.086,.589,.074,m==="suite"?wood:teal);
    box(0,1.184,1.09,1.091,.044,.093,chrome);
    // Low chart clip leaves the original hiding approach at the foot clear.
    box(.16,.62,-1.131,.394,.17,.032,graphite);
    box(.16,.621,-1.15,.332,.139,.013,paper);
    box(.163,.68,-1.162,.133,.034,.018,steel);
    for(let j=0;j<3;j++)box(.135,.643-.026*j,-1.16,.206-.043*j,.009,.007,blue);
    for(const s of sides){
      for(const t of sides){
        pipe(s*.593,.858,t*.512,.019,.39,steel);
        pipe(s*.562,.676,t*.512,.031,.094,steel,"x");
        box(s*.522,.637,t*.512,.053,.11,.073,graphite);
      }
      pipe(s*.593,1.05,0,.022,1.071,chrome,"z");
      pipe(s*.593,.941,0,.014,1.045,steel,"z");
    }
    if(m==="isolation"||m==="general"||m==="patient")drip(-.53,.941);
    if(m==="isolation"){
      box(0,1.41,1.065,.063,.55,.062,steel);monitor(0,1.637,1.028,.676);
    }else if(!p.bell){
      box(.46,1.052,1.033,.154,.19,.076,bone);
      pipe(.461,1.053,.983,.043,.035,red,"z");
    }
    return;
  }
  switch(m){
    case "anaesthetic":case "ventilator":case "scopeTower":case "infusion":{
      const tower=m==="scopeTower",inf=m==="infusion";
      carriage(.89,inf?blue:jade);
      box(0,.528,.075,A-.24,.517,D*.48,steel);
      box(0,1.096,.104,A-.136,.394,.39,graphite);
      for(let j=-2;j<=2;j++)pipe(j*.115,1.169,-.115,.036,.046,j?steel:ochre,"z");
      box(0,1.36,.19,.091,.387,.096,chrome);
      monitor(0,1.582,.121,A*.79);
      if(tower)monitor(0,2.083,.121,A*.76,false);
      if(inf)drip(.357,.279);
      else{
        for(const s of sides){
          const u=s*A*.315;
          pipe(u,1.037,-.132,.045,.117,s<0?teal:blue,"z");
          hose([[u,1.028,-.192],[u*1.27,.846,F+.104],[u*1.1,.395,F+.158],[u*.866,.411,-.13]],.026,s<0?bone:jade);
        }
        if(m==="anaesthetic")for(const s of sides){
          pipe(s*.105,1.035,-.118,.063,.224,bone);
          pipe(s*.105,1.165,-.118,.062,.04,s>0?ochre:plum);
        }
      }
      break;
    }
    case "tray":case "linenCart":case "tapeStore":
      carriage(.945,teal);
      if(m==="tray"){
        box(0,.974,0,A-.078,.047,D-.096,steel);
        for(let j=-2;j<=2;j++){
          pipe(.108*j,1.014,.088,.019,.536,chrome,"z");
          ring(.108*j,1.041,-.206,.041,.011,ink);
        }
        for(const s of sides)pipe(s*.139,.574,.19,.098,.605,bone);
      }else if(m==="linenCart"){
        box(0,.523,0,A-.138,.581,D-.15,wood);
        for(let j=-2;j<=2;j++)box(j*A*.139,.528,F+.067,.035,.486,.026,chrome);
        for(let k=0;k<4;k++)box(0,1+k*.11,.027,.817,.105,.646,k===1?jade:bone,0,"plaster");
      }else{
        for(let j=-3;j<=3;j++)box(j*.152,1.147,.016,.141,.41,.47,j===-2?red:ink);
        box(0,.51,0,A-.23,.46,D-.22,steel);folder(-.221,1.354,0);
      }
      break;
    case "wardrobe":case "textiles":{
      box(0,1.057,.039,A-.038,2.09,D-.087,m==="wardrobe"?graphite:steel);
      if(m==="wardrobe")for(const s of sides){
        box(s*A*.24,1.097,F+.017,A*.454,1.935,.048,p.dept==="ward"?wood:jade);
        box(s*.064,1.154,F-.023,.037,.226,.055,chrome);
        for(let j=0;j<3;j++)box(s*A*.24,1.767+.066*j,F-.02,A*.283,.023,.013,ink);
      }else for(let j=0;j<4;j++){
        box(0,.333+.482*j,F,1.98,.441,.038,ink);
        for(const s of sides)for(let k=0;k<3;k++)box(s*.439,.211+.482*j+k*.127,F-.015,.804,.121,.086,k===0?blue:bone,0,"plaster");
      }
      break;
    }
    case "autoclave":
      box(0,1.035,0,A,2.048,D,steel);
      box(0,1.169,F,1.69,1.625,.069,chrome);
      pipe(-.15,1.081,F-.026,.61,.058,graphite,"z",16);
      ring(-.15,1.081,F-.048,.508,.039,steel);pipe(-.155,1.081,F-.053,.223,.051,ink,"z");
      for(const s of sides)box(-.146,1.08,F-.058,.067,.653,.048,chrome,s*.82);
      lit(.61,1.696,F-.046,.32,.21,.043,jade);
      for(let k=0;k<5;k++)box(.632,.641+.053*k,F-.047,.19,.029,.031,ink);
      break;
    case "gasPost":case "oxygenRail":
      box(0,.097,0,A,.167,D,steel);
      for(const s of sides)gas(s*A*.221,.056);
      box(0,.821,.138,A-.061,.135,.047,chrome);break;
    case "drawers":case "kettle":
      box(0,.393,0,A-.041,.77,D-.045,jade);
      box(0,.81,0,A,.084,D,bone);
      for(let j=0;j<3;j++)box(0,.267+.203*j,F,A*.49,.029,.04,chrome);
      if(m==="kettle"){pipe(0,1.056,.014,.169,.396,graphite);ring(.177,1.051,.013,.108,.028,ink);}
      else{pipe(0,.953,0,.062,.219,blue);pipe(0,1.081,0,.048,.051,bone);}
      break;
    case "reading":case "visitor":case "settee":
      box(0,.278,0,A-.092,.493,D-.079,wood);
      box(0,.552,-.065,A-.109,.176,D-.206,m==="settee"?plum:jade,0,"plaster");
      box(0,.773,D*.376,A-.045,.817,D*.214,m==="settee"?plum:jade,0,"plaster");
      for(const s of sides)box(s*(A*.5-.075),.699,-.049,.136,.44,D*.811,wood);
      if(m==="reading")folder(0,.649,-.109);
      if(m==="settee")box(-.414,.728,-.03,.624,.179,.549,paper);
      break;
    case "porcelain":
      box(0,.21,-.026,.369,.415,.526,bone);
      b.ball(...pos(0,.394,.091),.294,.134,.303,"plain",bone);
      b.part(new T.TorusGeometry(.219,.043,6,16).scale(1.16,1,1),...pos(0,.529,.091),"plain",bone,0,0,pi/2);
      pipe(0,.541,.091,.179,.025,0x3d6268,"y",12);
      box(0,.691,-.289,.562,.619,.261,bone);box(0,1.012,-.289,.587,.042,.294,chrome);
      box(.19,.862,-.113,.129,.037,.059,steel);
      break;
    case "gown":
      box(0,1.156,D*.44,A,2.307,.089,teal);
      box(0,.5,0,A,.989,D-.028,jade);basin(-.33,.992,-.052,.807);
      for(let j=0;j<2;j++){
        const u=.29+j*.28;
        box(u,1.647,.27,.238,.902,.144,j?blue:paper,0,"plaster");
        box(u,2.16,.359,.05,.124,.226,chrome);
      }
      break;
    case "hazard":
      box(0,.438,0,.71,.876,.73,red);
      box(0,.916,0,.808,.091,.803,ochre);
      for(const t of [0,pi/2])box(0,.562,-.372,.327,.084,.018,bone,t);
      break;
    case "privacy":case "partition":case "stallDoor":
      box(0,1.19,0,w,2.081,d,m==="privacy"?plum:teal,0,"plaster");
      for(const s of sides)box(0,1.134,s*(d*.5-.036),w+.01,2.267,.063,steel);
      if(m==="stallDoor")box(0,1.14,.229,.196,.097,.089,ink);
      break;
    default:throw Error("Unknown F2 equipment "+m);
  }
}
