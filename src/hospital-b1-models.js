import * as T from "three";

const pi=Math.PI,both=[-1,1],rubber=0x182528,steel=0x95aaa7,chrome=0xc1d1ca,
  bone=0xe2e0c9,blue=0x386c84,teal=0x337a72,red=0xb73729,yellow=0xdba341,
  green=0x708675,rust=0x915637,ink=0x344447,water=0x446869;
const lateral=new Set(["switchboard","workbench","radiator","trauma","oxygen","keys","manifold",
  "instruments","coldBank","records","washer","dryer","electricalRack","bandages","folded","chemicals",
  "mops","urinal","porcelain","infectious","sharps","sealed","locker"]);

// Models are built in the same local frame as the other hospital furniture.
// The near edge is -Z. Side-wall equipment turns to face the centre aisle.
export function basementModel(b,p){
  const {model:m,dir,w,d,x,z,wallSide}=p;
  const side=lateral.has(m),angle=side?wallSide*pi/2:dir<0?pi:0;
  const ca=Math.cos(angle),sa=Math.sin(angle),a=side?d:w,c=side?w:d,f=-c/2;
  const pos=(u,y,v)=>[x+ca*u+sa*v,y,z+ca*v-sa*u];
  const part=(shape,u,y,v,color,rz=0,rx=0,ry=0,mat="plain")=>
    b.part(shape,...pos(u,y,v),mat,color,angle+ry,rz,rx);
  const box=(u,y,v,width,h,depth,color,rz=0,rx=0,mat="plain")=>
    b.box(...pos(u,y,v),width,h,depth,mat,color,angle,rz,rx);
  const lamp=(u,y,v,width,h,depth,col)=>box(u,y,v,width,h,depth,col,0,0,"neon");
  const pipe=(u,y,v,r,len,color,axis="y",n=10)=>
    part(new T.CylinderGeometry(r,r,len,n),u,y,v,color,axis==="x"?pi/2:0,axis==="z"?pi/2:0);
  const hoop=(u,y,v,r,t,color,axis="z")=>
    part(new T.TorusGeometry(r,t,5,16),u,y,v,color,0,axis==="y"?pi/2:0,axis==="x"?pi/2:0);
  const wire=(pts,r,col)=>b.wire(pts.map(q=>pos(...q)),r,col);
  const gauge=(u,y,v,r=.11)=>{
    pipe(u,y,v,r,.064,rubber,"z",16);pipe(u,y,v-.036,r*.85,.02,bone,"z",16);
    box(u,y+r*.22,v-.05,.016,r*.95,.013,red,u<0?.61:-.54);
    for(const s of both)box(u+s*r*.6,y,v-.05,.02,.017,.01,ink);
  };
  const plinth=(col=ink)=>box(0,.085,0,a,.17,c,col);
  const legs=(height,wheeled=false)=>{
    for(const s of both)for(const k of both){
      const u=s*(a*.5-.1),v=k*(c*.5-.1);
      box(u,height/2+(wheeled?.055:0),v,.052,height-(wheeled?.11:0),.052,steel);
      if(wheeled)pipe(u,.081,v,.081,.072,rubber,"x");
    }
  };
  const table=(col=steel,h=1.035,rolling=false)=>{
    legs(h,rolling);box(0,h-.045,0,a,.09,c,col);
    box(0,h-.124,0,a-.095,.077,c-.1,ink);
  };
  const pad=(u,y,v,width=.49)=>{
    box(u,y,v,width,.05,.32,rust);
    box(u,y+.034,v,width*.91,.02,.29,bone);
    for(let i=0;i<4;i++)box(u,y+.046,v-.09+.054*i,width*(i===3?.45:.71),.004,.009,ink);
    box(u-width*.44,y+.046,v,.023,.008,.32,rubber);
  };
  const pack=(u,y,v,width,h,depth,col,mark=false)=>{
    box(u,y,v,width,h,depth,col);
    box(u,y+h*.39,v,width+.018,h*.17,depth+.013,mark?teal:ink);
    box(u,y,v-depth/2-.006,width*.54,h*.35,.02,bone);
    box(u,y,v-depth/2-.018,width*.36,.021,.011,mark?red:ink);
    if(mark)box(u,y,v-depth/2-.019,.024,h*.28,.012,red);
  };
  const bottle=(u,y,v,col,r=.09)=>{
    pipe(u,y+.15,v,r,.30,col);pipe(u,y+.32,v,r*.55,.05,bone);
    pipe(u,y+.36,v,r*.60,.045,red);pipe(u,y+.14,v,r+.003,.095,chrome);
  };
  const racks=(rows,col)=>{
    legs(rows.at(-1)+.09);
    for(const y of rows)box(0,y,0,a,.055,c,col);
  };
  const basin=(u,top,v,width)=>{
    box(u,top,v,width,.07,.52,chrome);box(u,top+.038,v,width-.11,.026,.41,water);
    box(u,top+.055,v,width-.16,.01,.34,ink);
    pipe(u,top+.16,v+.231,.026,.30,steel);
    box(u,top+.30,v+.13,.049,.046,.21,chrome);pipe(u,top+.27,v+.039,.024,.075,steel);
    for(const s of both)box(u+s*.17,top+.079,v+.221,.085,.06,.061,s>0?red:blue);
  };
  const monitor=(u,y,v)=>{
    box(u,y-.22,v,.083,.39,.12,steel);box(u,y,v,.79,.47,.1,rubber);
    for(const s of both)for(const k of both){
      box(u+s*.18,y+.096*k,v-.055,.345,.177,.016,s*k>0?water:ink);
      box(u+s*.18,y+.096*k-.045,v-.066,.192,.012,.01,steel);
    }
    lamp(u+.34,y-.213,v-.057,.041,.018,.01,0x69cf90);
  };
  const radio=(u,y,v)=>{
    box(u,y+.14,v,.27,.28,.15,rubber);box(u,y+.21,v-.081,.20,.068,.016,green);
    for(let i=0;i<3;i++)box(u,y+.05+i*.039,v-.081,.2,.013,.012,steel);
    pipe(u-.106,y+.41,v,.014,.33,ink);pipe(u+.07,y+.305,v,.034,.055,rubber);
  };
  const motor=(u,y,v,r,len,col)=>{
    pipe(u,y,v,r,len,col,"z",16);
    for(let i=0;i<8;i++)pipe(u,y,v+len*(i/8-.44),r+.035,.041,i%2?ink:steel,"z",16);
    pipe(u,y,v-len*.5,r*.88,.11,ink,"z");
    pipe(u,y,v-len*.5-.07,r*.42,.067,steel,"z");
    for(const s of both)box(u+s*r*.65,y/2,v,.09,y,len*.82,ink);
  };
  const bin=(u,v,width,depth,h,col)=>{
    box(u,h*.47,v,width*.92,h*.89,depth*.89,col);
    box(u,h*.91,v,width,.055,depth,rubber);box(u,h*.97,v,width,.09,depth,col);
    box(u,h+.04,v,.32,.045,.093,ink);
    box(u,h*.67,v-depth*.45,width*.54,.25,.02,bone);
    box(u,h*.67,v-depth*.46,width*.36,.042,.012,red);
    box(u,.10,v-depth*.45,.24,.043,.086,steel);
    for(const s of both)pipe(u+s*width*.39,.11,v+depth*.28,.11,.079,rubber,"x");
  };
  switch(m){
    case "locker":{
      // Original double leaves animate independently in fixtures(). Leave
      // both the centre of the lower bay and the .75 m eye line empty.
      const col=dir<0?green:0x728c86;
      box(0,1.13,c/2-.06,a-.06,2.26,.079,ink);
      for(const s of both)box(s*(a/2-.08),1.13,0,.075,2.26,c-.06,col);
      for(const y of [1.2,1.72,2.26])box(0,y,0,a-.055,.065,c-.055,col);
      for(let j=0;j<2;j++)for(let i=0;i<4;i++){
        const u=(i-1.5)*.51,y=1.45+j*.52;
        if(p.dept==="toilet"||p.dept==="waste"){
          pipe(u,y,-.22,.185,.40,chrome);pipe(u,y+.198,-.22,.066,.01,ink);
        }else pack(u,y,-.20,.45,.40,.73,[steel,0xb8986d,green,bone][(i+j)%4]);
      }
      break;
    }
    case "switchboard":{
      plinth();const bay=(a-.08)/4;
      for(let i=0;i<4;i++){
        const u=(i-1.5)*bay;
        box(u,1.36,0,bay-.016,2.48,c-.05,i%2?green:0x60756f,0,0,"plaster");
        box(u,1.45,f+.024,bay-.08,2.09,.048,0x738680);
        box(u,1.96,f,.86,.46,.043,ink);
        for(const s of both)gauge(u+.20*s,1.99,f-.014);
        for(let k=0;k<3;k++){
          box(u,1.53-.23*k,f,.65,.168,.05,rubber);
          box(u,1.57-.23*k,f-.046,.32,.043,.063,k===1?red:bone);
          lamp(u-.41,1.53-.23*k,f-.03,.056,.056,.04,k===2?red:0x73b48a);
        }
        for(let k=0;k<5;k++)box(u,.48+k*.065,f,.66,.024,.03,ink);
        box(u+.46,1.3,f-.03,.037,.32,.049,chrome);
        for(const s of both)pipe(u+s*.107,3.08,.08,.049,.99,s>0?rubber:rust);
      }
      break;
    }
    case "fusePanel":case "starter":case "pressure":{
      const color=m==="fusePanel"?green:m==="starter"?yellow:blue;
      plinth();
      box(0,.69,.055,a-.13,1.14,c-.12,ink);
      box(0,1.145,0,a,.21,c,color);
      box(0,1.55,.14,a,.76,.107,color);
      box(0,1.92,.063,a,.061,.26,ink);
      for(const s of both){
        gauge(s*.63,1.66,.037,.14);
        box(s*.63,1.34,.018,.50,.16,.094,rubber);
        for(let i=0;i<3;i++)lamp(s*.63+(i-1)*.13,1.35,-.041,.068,.057,.029,[red,yellow,teal][i]);
        if(m==="pressure")pipe(s*.59,.64,-.114,.072,.97,blue);
        else for(let i=0;i<6;i++)box(s*.56,.45+.086*i,-.093,.51,.042,.044,steel);
      }
      if(m==="fusePanel")box(0,1.259,-.063,.54,.05,.263,rubber);
      if(m==="pressure")pipe(0,.59,-.078,.089,1.14,steel);
      break;
    }
    case "diesel":{
      plinth();box(0,.23,0,a-.17,.18,c-.12,green);
      motor(0,.92,-1.30,.61,1.50,green);
      box(0,.89,.66,1.32,1.12,2.39,0x4f705c,0,0,"plaster");
      for(const s of both){
        for(let i=0;i<5;i++){
          const v=-.22+i*.43;
          box(s*.40,1.53,v,.67,.39,.38,green,s*.18);
          box(s*.46,1.74,v,.63,.093,.36,steel,s*.18);
          pipe(s*.794,1.09,v,.099,.78,rust);
        }
        pipe(s*.80,1.37,.63,.115,2.43,rust,"z");
        pipe(s*1.04,.49,.48,.087,2.95,yellow,"z");
        for(const t of both){
          box(s*1.04,.355,.48+t*1.31,.09,.23,.098,ink);
          pipe(s*1.04,.49,.48+t*1.42,.116,.066,steel,"z");
        }
        wire([[s*.8,1.37,-.51],[s*.84,1.49,-1.01],[s*.52,1.27,-1.38]],.058,rubber);
      }
      box(0,1.16,1.985,1.87,1.68,.38,ink);
      for(let i=0;i<9;i++)box(0,.58+i*.156,1.77,1.76,.06,.068,steel);
      pipe(0,2.55,1.2,.151,1.84,ink);pipe(0,2.57,1.2,.22,.91,steel);
      for(const y of [2.17,2.98])pipe(0,y,1.2,.233,.05,rust);
      box(0,.97,-2.152,.87,.31,.082,yellow);
      box(0,.97,-2.213,.48,.062,.024,ink);
      break;
    }
    case "fuel":case "reservoir":{
      const tank=m==="fuel",r=a*.45;
      plinth();
      if(tank){
        pipe(0,1,0,r,c-.16,0x887d54,"z",16);
        for(const s of both){
          pipe(0,1,1.1*s,r+.034,.095,ink,"z",16);
          box(0,.36,1.1*s,a-.18,.42,.145,steel);
        }
        pipe(0,1.81,-.3,.104,.54,rust);gauge(0,1,f+.037,.21);
      }else{
        pipe(0,1.48,0,r,2.67,0x517787,"y",18);
        for(const y of [.34,1.46,2.67])pipe(0,y,0,r+.031,.085,ink,"y",18);
        pipe(0,2.93,0,.24,.26,steel);pipe(0,3.29,0,.085,.57,blue);
        pipe(.2,1.5,f+.11,.051,2,chrome);
        for(const y of [.52,2.48])pipe(.2,y,f+.155,.075,.21,red,"z");
      }
      break;
    }
    case "radiator":case "battery":{
      plinth();box(0,1.14,0,a-.065,2.1,c-.08,green);
      if(m==="radiator")for(const s of both){
        const u=s*.76;
        pipe(u,1.2,f+.05,.68,.064,rubber,"z",18);
        for(let j=0;j<5;j++)box(u,1.2,f,.14,1.26,.043,steel,j*pi/5);
        pipe(u,1.2,f-.03,.16,.083,ink,"z");
        for(let j=0;j<8;j++)box(u,.63+j*.158,f-.04,1.22,.026,.026,ink);
        pipe(u,2.85,0,.09,1.39,blue);
      }else for(let i=0;i<3;i++)for(const s of both)pack(s*.49,.55+i*.62,f+.08,.85,.48,.17,ink);
      break;
    }
    case "pump":{
      plinth();motor(0,.69,-.59,.45,1.74,blue);
      pipe(0,.76,.72,.67,.63,blue,"z",16);
      for(const v of [.37,1.03])pipe(0,.76,v,.7,.072,steel,"z",16);
      pipe(0,.76,1.32,.241,.69,water,"z");
      pipe(.32,2.2,.76,.157,2.77,blue);
      for(const y of [1.5,1.75,2.98])pipe(.32,y,.76,.24,.089,steel);
      gauge(.32,1.98,.60,.145);
      box(-.25,1.26,-.69,.48,.29,.54,blue);
      break;
    }
    case "manifold":{
      for(const u of [-.86,0,.86]){
        pipe(u,1.86,.095,.129,3.72,blue);
        for(const y of [.36,1.2,2.62])pipe(u,y,.095,.185,.09,steel);
        pipe(u,1.16,-.17,.047,.44,rust,"z");
        hoop(u,1.16,f,.175,.029,red);
        for(let i=0;i<3;i++)box(u,1.16,f,.026,.36,.026,red,i*pi/3);
        gauge(u,1.85,-.044,.126);
      }
      pipe(0,2.51,.097,.112,a-.08,blue,"x");
      break;
    }
    case "inspection":case "parts":case "workbench":{
      const bench=m==="workbench";
      table(0x997554);box(0,.34,.12,a-.14,.08,c-.3,steel);
      if(bench){
        box(0,1.82,c*.42,a-.12,1.59,.091,ink);
        for(let i=0;i<10;i++){
          const u=(i-4.5)*.32,h=.59-.031*i;
          box(u,2.12-h*.5,c*.36,.055,h,.045,chrome);
          if(i<6)hoop(u,2.16,c*.36,.074,.027,steel);
          else box(u,2.14,c*.36,.089,.19,.093,i%2?yellow:red);
          box(u,2.22,c*.393,.062,.038,.12,rust);
        }
        box(-.85,1.13,-.12,.42,.19,.58,blue);
        for(const v of [-.32,.11])box(-.85,1.29,v,.45,.18,.12,steel);
        pipe(-.85,1.12,-.46,.032,.25,ink,"z");
        pipe(-.85,1.12,-.565,.021,.39,steel);
        for(let i=0;i<4;i++)pack(.03+.39*i,1.15,.14,.33,.23,.34,rust);
      }else{
        pad(-.63,1.064,.052);
        if(m==="inspection"){radio(.58,1.04,.11);hoop(.11,1.07,.12,.18,.03,rubber,"y");}
        else for(const s of both)pack(s*.54,.56,.12,.69,.37,.42,green);
      }
      break;
    }
    case "reels":{
      table(ink,.68,true);
      for(const s of both){
        const u=a*.22*s;
        pipe(u,1,0,.269,c*.61,s<0?rust:blue,"z",14);
        for(const k of both){
          pipe(u,1,k*c*.33,.327,.042,0xb38e60,"z",14);
          pipe(u,1,k*c*.356,.095,.058,rubber,"z");
        }
      }
      break;
    }
    case "crewDesk":case "dispatch":case "guard":{
      table(0x88644a);
      if(m==="crewDesk"){radio(.31,1.034,.13);pad(-.24,1.06,0);break;}
      if(m==="dispatch"){pad(-.64,1.064,0);radio(.68,1.039,.09);break;}
      for(const s of both)monitor(s*.423,1.44,.263);
      pad(0,1.062,-.18,.65);radio(-.72,1.035,-.14);
      pipe(.76,1.39,-.08,.026,.72,ink);
      part(new T.CylinderGeometry(.067,.161,.18,10),.76,1.73,-.08,teal);
      lamp(.76,1.637,-.08,.19,.024,.19,0xffcc88);
      break;
    }
    case "chair":{
      box(0,.085,0,.58,.067,.07,ink);
      pipe(0,.25,0,.062,.48,steel);box(0,.09,0,.068,.074,.65,ink);
      box(0,.49,0,.61,.136,.58,0x805748);
      box(0,.76,.27,.084,.65,.074,steel);box(0,.97,.27,.57,.39,.119,0x805748);
      break;
    }
    case "keys":{
      box(0,1.08,0,a,2.16,c,ink);box(0,1.45,f,a-.09,1.18,.03,0x967652);
      for(let i=0;i<4;i++)for(const y of [1.16,1.52,1.88]){
        const u=(i-1.5)*.25;
        box(u,y,f-.012,.17,.054,.012,bone);box(u,y-.09,f-.03,.028,.15,.04,steel);
        box(u,y-.158,f-.033,.086,.08,.027,i%2?red:blue);
      }
      break;
    }
    case "stretcher":case "mortuaryCart":case "autopsy":{
      const steelTop=m!=="stretcher",exam=m==="autopsy";
      const h=exam?.94:.81;
      table(steel,h,!exam);
      for(const s of both){
        box(s*a*.425,.37,0,.049,.052,c*.90,steel);
        box(s*a*.44,h+.08,0,.047,.16,c-.08,chrome);
        if(!exam){
          for(const t of both)pipe(s*a*.43,h+.14,t*.66,.022,.31,steel);
          pipe(s*a*.43,h+.287,0,.023,1.34,chrome,"z");
        }
      }
      if(steelTop){
        box(0,h+.018,0,a*.81,.049,c-.08,0x71898b);
        for(let i=0;i<13;i++)box(0,h+.047,(i-6)*.14,a*.71,.016,.046,chrome);
        box(0,h+.123,.84,.54,.13,.34,steel);
        if(exam){
          pipe(0,.44,0,.19,.86,steel);box(0,.09,0,.86,.18,1.66,ink);
          pipe(0,h+.06,-.96,.071,.014,ink);
          pipe(.39,h+.26,1,.026,.54,chrome);pipe(.22,h+.52,1,.026,.39,chrome,"x");
        }
      }else{
        box(0,h+.076,0,a*.82,.144,c-.16,0x507f80);
        box(0,h+.196,.78,.72,.13,.39,bone);
        for(const v of [-.52,.31]){
          box(0,h+.167,v,a*.92,.035,.109,yellow);box(0,h+.191,v,.13,.031,.092,rubber);
        }
      }
      break;
    }
    case "oxygen":{
      plinth();
      for(const u of [-.57,0,.57]){
        pipe(u,1,0,.218,1.73,0x427058);
        part(new T.SphereGeometry(.216,10,6),u,1.84,0,chrome);
        pipe(u,2.081,0,.052,.16,rust);pipe(u,2.16,0,.102,.047,red);gauge(u,2.04,-.13,.084);
        pipe(u,1.32,0,.222,.19,bone);
      }
      for(const s of both)box(s*.888,.86,0,.055,1.65,.62,steel);
      box(0,1.09,-.25,a,.077,.06,steel);
      break;
    }
    case "trauma":case "instruments":case "records":case "bandages":case "electricalRack":
    case "chemicals":case "detergent":case "linen":{
      const chemicals=m==="chemicals"||m==="detergent";
      const col=chemicals?blue:m==="electricalRack"?yellow:m==="trauma"?red:teal;
      racks([.19,.71,1.23,1.75,2.27],col);
      if(m==="instruments"||m==="trauma")box(0,1.16,c*.46,a-.03,2.29,.075,green);
      const n=Math.floor(a/(chemicals?.345:m==="records"?.26:.56)),width=(a-.21)/n;
      for(let j=0;j<4;j++)for(let i=0;i<n;i++){
        if((i+3*j)%11===2)continue;
        const u=(i-(n-1)/2)*width,y=.219+j*.52;
        if(chemicals)bottle(u,y,f+.24,[teal,bone,0xca9945,blue][(i+j)%4],.114);
        else if(m==="linen")for(let k=0;k<3;k++)box(u,y+.064+k*.13,f+.4,width-.06,.119,.71,k===1?steel:bone);
        else if(m==="instruments"){
          box(u,y+.05,f+.43,width-.035,.09,.78,chrome);
          for(const k of both)pipe(u+k*.11,y+.21,f+.22,.067,.23,i%2?steel:bone);
        }else if(m==="electricalRack"&&j===2){
          pipe(u,y+.216,f+.34,.21,.52,ink,"z");
          pipe(u,y+.216,f+.062,.107,.056,rust,"z");
        }else pack(u,y+.19,f+.36,width-.033,.37,.62,m==="records"?rust:m==="bandages"?bone:
          m==="electricalRack"?(i%2?yellow:blue):red,m==="trauma"||m==="bandages");
      }
      break;
    }
    case "backpack":case "supplyCart":{
      table(steel,.73,true);
      if(m==="backpack")for(const s of both){
        pack(.303*s,1.015,0,.52,.57,.42,red,true);
        box(.303*s,1.328,0,.21,.061,.043,rubber);
        box(.303*s,.85,-.233,.43,.06,.07,yellow);
      }else{
        box(0,.21,0,a,.037,c,ink);
        for(const y of [.44,.96])for(const s of both)pack(.24*s,y,0,.42,.39,.56,bone,true);
      }
      break;
    }
    case "pathology":case "registry":case "folding":case "spares":case "medical":case "transport":
    case "washSink":case "disinfect":case "sink":case "vanity":{
      const high=m==="folding",wet=["washSink","disinfect","sink","vanity"].includes(m);
      const h=high?1.27:1.035;
      table(wet?chrome:steel,h);
      if(!wet){
        box(0,.52,.06,a-.15,.97,c-.139,m==="spares"?green:teal,0,0,"plaster");
        if(m==="registry")pad(.65,h+.026,0);
        if(m==="pathology"){
          pad(0,h+.029,-.17);
          basin(.60,h,.03,.69);
          box(-.61,h+.032,0,.58,.057,.51,steel);
          for(let i=0;i<4;i++)box(-.8+i*.12,h+.08,.03,.037,.045,.36,ink);
        }
        if(high)for(const s of both)for(let i=0;i<3;i++)box(s*.62,h+.052+i*.1,0,.55,.094,.61,i===1?steel:bone);
        if(m==="spares")radio(-.58,h,-.18);
        if(m==="medical"||m==="transport")pack(-.61,h+.165,0,.52,.33,.57,m==="medical"?bone:blue,m==="medical");
      }else if(m==="washSink"){
        pad(-.58,h+.026,-.19);
        box(0,.39,0,a-.1,.073,.67,steel);
        for(let j=0;j<4;j++)bottle(-.63+j*.41,.43,.04,j%2?blue:bone);
        pipe(.86,1.35,.34,.029,.68,steel);pipe(.74,1.68,.34,.029,.27,steel,"x");
        box(0,1.054,.207,1.21,.049,.28,water);
      }else{
        const vanity=m==="vanity";
        for(const u of m==="disinfect"?[.28]:[-.46,.46]){
          basin(u,h,-.02,.77);
          pipe(u,.53,.084,.057,1.05,steel);
          if(m!=="disinfect"){
            box(u,1.75,.347,.89,.97,.091,vanity?0x8b5b51:ink);
            box(u,1.75,.291,.824,.91,.026,0x84acb5);
            for(const s of both)box(u+s*.08,1.75,.27,.034,.85,.013,chrome,-.47);
          }
        }
        if(m==="disinfect")bottle(-.66,h,.11,blue,.13);
        else bottle(0,h+.02,.17,vanity?0xa07980:teal,.066);
      }
      break;
    }
    case "scale":{
      table(steel,.88,true);
      box(0,1.07,0,.49,.37,.56,teal);gauge(0,1.081,-.281,.152);
      pipe(0,1.29,0,.073,.13,chrome);
      part(new T.CylinderGeometry(.341,.137,.115,14),0,1.389,0,steel);
      break;
    }
    case "coldBank":{
      box(0,1.24,0,a-.035,2.48,c-.048,ink);
      for(let i=0;i<3;i++)for(const s of both){
        const u=s*.57,y=.4+i*.76;
        box(u,y,f+.048,1.1,.726,.096,steel);
        box(u,y,f,1.026,.65,.024,0x829896);
        for(const k of both){
          box(u+k*.196,y,f-.034,.044,.052,.061,ink);
          box(u,y+k*.245,f-.021,.923,.026,.028,chrome);
        }
        box(u,y,f-.068,.45,.058,.04,ink);
        box(u+.329,y+.127,f-.024,.11,.068,.027,0xb6925c);
      }
      lamp(0,2.384,f,.139,.045,.029,teal);
      break;
    }
    case "washer":case "dryer":{
      const wash=m==="washer",col=wash?bone:steel;
      plinth();
      box(0,1.12,0,a-.063,1.99,c-.052,col,0,0,"plaster");
      box(0,1.146,f+.036,a-.17,1.79,.066,col);
      pipe(0,1,f,.573,.05,ink,"z",20);pipe(0,1,f-.037,.455,.021,water,"z",20);
      hoop(0,1,f-.019,.507,.059,chrome);
      box(.47,1,f-.049,.089,.33,.069,rubber);
      box(0,1.84,f,1.53,.26,.038,ink);
      for(let i=0;i<5;i++)lamp(-.56+.14*i,1.84,f-.022,.085,.044,.017,i===2?red:0x78a78c);
      for(const u of [.33,.59])pipe(u,1.84,f-.037,.078,.07,steel,"z");
      if(!wash){
        pipe(0,3,.38,.225,1.91,steel);
        for(const y of [2.2,2.84,3.47])pipe(0,y,.38,.247,.06,ink);
      }else for(const s of both)pipe(s*.18,3,.37,.051,1.91,s>0?blue:rust);
      break;
    }
    case "clean":case "soiled":case "hazardCart":{
      const col=m==="clean"?teal:m==="soiled"?rust:red;
      legs(1.03,true);
      box(0,.568,0,a-.135,.77,c-.122,col,0,0,"plaster");
      box(0,.969,0,a,.079,c,steel);box(0,.996,0,a-.084,.032,c-.085,ink);
      if(m==="hazardCart"){
        box(0,1.045,0,a,.108,c,red);box(0,1.117,0,.37,.057,.088,rubber);
      }else for(let i=0;i<3;i++)box(.054*i-.1,1.04+i*.086,.03,a*.66,.093,c*.66,i===1?steel:bone,i*.033);
      break;
    }
    case "wheelchair":{
      for(const s of both){
        const u=s*.427;
        hoop(u,.348,.24,.313,.035,rubber,"x");hoop(u+s*.038,.348,.24,.256,.013,chrome,"x");
        pipe(u,.348,.24,.057,.121,steel,"x");
        for(let i=0;i<6;i++)box(u,.348,.24,.012,.61,.012,steel,0,i*pi/6);
        pipe(u,.085,-.36,.085,.069,ink,"x");
        box(s*.34,.47,.46,.043,.87,.048,steel);
        box(s*.34,.94,.53,.049,.054,.247,rubber);
        box(s*.34,.39,-.31,.041,.61,.042,steel,0,.18);
        box(s*.34,.685,.04,.061,.072,.77,ink);
        box(s*.24,.139,-.531,.32,.047,.261,steel);
      }
      box(0,.48,.036,.71,.061,.71,blue);box(0,.727,.43,.71,.44,.066,blue);
      for(const s of both)box(0,.31,0,.044,.766,.043,steel,s*1.12);
      break;
    }
    case "folded":case "mops":{
      plinth();
      if(m==="folded")for(let i=0;i<3;i++){
        const u=-1.38+i*.78;
        for(const s of both)pipe(u+s*.29,1.12,0,.032,2.22,chrome);
        box(u,1.1,0,.57,1.63,.13,i===1?rust:teal);
        for(const y of [.59,1.59])box(u,y,0,.66,.062,.18,ink);
      }
      for(let i=0;i<3;i++){
        const u=a/2-.26-i*(m==="mops"?.55:.33);
        pipe(u,1.13,0,.028,2.1,steel);
        if(m==="mops"){
          box(u,.235,0,.39,.16,.32,bone);box(u,.346,0,.46,.051,.35,teal);
          for(let j=0;j<5;j++)box(u+(j-2)*.071,.21,-.16,.038,.16,.06,steel);
        }else{
          box(u,2.21,0,.236,.086,.15,ink);box(u,1.54,0,.17,.063,.105,rust);
        }
      }
      box(0,1.36,.075,a-.061,.104,.119,ink);
      break;
    }
    case "mopCart":{
      legs(1.12,true);box(0,.21,0,a,.106,c,ink);
      for(const s of both){
        const v=s*.32;
        part(new T.CylinderGeometry(.307,.218,.56,12),0,.546,v,s>0?red:yellow);
        pipe(0,.826,v,.274,.016,ink);hoop(0,.821,v,.306,.023,steel,"y");
      }
      box(0,1.14,.58,a,.081,.108,steel);pipe(.39,1.23,-.12,.027,1.91,teal);
      break;
    }
    case "infectious":case "sealed":case "sharps":{
      if(m==="sharps"){
        table(steel,.75);pack(0,1.03,0,.65,.55,.68,yellow);
        box(0,1.33,0,.66,.09,.71,red);box(0,1.39,0,.29,.058,.14,ink);
      }else bin(0,0,a,c,1.07,m==="sealed"?rust:red);
      break;
    }
    case "partition":case "stallDoor":{
      const door=m==="stallDoor";
      box(0,1.19,0,a,2.08,c,p.roomName==="ห้องน้ำชาย"?0x527771:0x946968,0,0,"plaster");
      box(0,2.24,0,a,.059,c+.008,steel);
      if(door){
        for(const s of both)box(s*.059,1.17,.19,.062,.165,.07,ink);
        box(0,1.2,-.27,.091,2.06,.026,steel);
      }else{
        for(const s of both)box(s*.82,.093,0,.064,.185,.069,steel);
      }
      break;
    }
    case "porcelain":{
      box(0,.207,.033,.39,.414,.53,bone);
      b.ball(...pos(0,.405,-.086),.311,.142,.304,"plain",bone);
      part(new T.TorusGeometry(.22,.044,6,18).scale(1.16,1,1),0,.532,-.086,bone,0,pi/2);
      pipe(0,.543,-.086,.17,.02,water,"y",16);
      box(0,.68,.275,.579,.602,.26,bone);box(0,.994,.275,.63,.053,.29,chrome);
      box(.185,.86,.128,.117,.037,.056,steel);
      pipe(-.23,.99,.039,.092,.169,bone,"x");box(-.23,.99,.127,.182,.035,.093,steel);
      box(-.23,.919,-.05,.146,.143,.016,bone);
      break;
    }
    case "urinal":{
      box(0,.873,.118,.52,.88,.245,bone);
      b.ball(...pos(0,.532,-.019),.254,.21,.277,"plain",bone);
      box(0,.83,-.023,.39,.54,.073,steel);pipe(0,.245,0,.046,.49,chrome);
      pipe(0,1.41,.16,.024,.25,steel);box(0,1.50,.15,.135,.109,.16,chrome);
      break;
    }
    case "wastebasket":case "sanitary":bin(0,0,a,c,.62,m==="sanitary"?bone:teal);break;
    default:throw new Error("Missing B1 model "+m);
  }
}
