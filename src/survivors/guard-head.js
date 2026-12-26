import { modelPart, pivot } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";

const {abs,sin,cos,PI,exp,sqrt}=Math;
const bell=(u,v=0)=>exp(-u*u-v*v);
const mix=(a,b,t)=>a+(b-a)*t;
const sides=[-1,1];

export function guardHead(head,mats,p){
  const b=modelPart(head,mats),mesh=detail(b,p,p.chin);
  portrait(mesh,p);
  crewCut(mesh,p);
  peakedCap(mesh,p);
  b.finish();
  // Keep the animation pivot, but bind the short hair rigidly with the cap.
  return pivot(head,"hair",0,.194,-.096);
}

function portrait({panel,cord,bead},p){
  // Depth from the side plane to the face and to the occiput varies
  // independently, so the jaw can stay broad below the ear.
  const rows=[
    [78,34,40,43,-4],[90,37,44,46,-4],[97,37,44,46,-4],
    [101,37,44,46,-4],[104,37,44,46,-4],[107,37,43,46,-4],
    [109,37,43,46,-4],[110.5,37,43,46,-4],[112,37,43,46,-4],
    [114,37.4,43,46,-4],[115.5,37.8,43,45,-4],[117,38,43,45,-4],
    [120,38,43,44,-4],[123,38,43,43,-4],[126,38,43,42,-4],
    [128,37.8,43,41,-4],[130,37.6,43,40,-4],[131.6,37.5,43,39,-4],
    [133,37.4,43,38,-4],[134.4,37.3,43,37,-4],[136,37,43,36,-4],
    [139,36.8,42,33,-3],[141,36.5,41,32,-2],[143,36,40,31,-1],
    [144.5,35.8,39,30,0],[146.3,35.6,38,29,1],[148,35,37,28,2],
    [150,34.5,36,27,3],[153,33.5,34,25,5],[157,31,31,24,8],
    [161,27,26,22,13],[165,21,20,18,17],[168,14,12,12,21],[169,6,5,6,23],[169.4,.2,.2,.2,23]
  ];
  function surface(x,[y,w,d,,z]){
    const a=abs(x),t=sqrt(Math.max(0,1-(a/w)**2));
    const eye=y-112+.075*(a-16),lip=y-144.5-.007*a*a;
    const fold=10+.65*(y-131)-.012*(y-131)**2;
    const brow=2.8*bell((a-14)/12,(eye+8)/4.1)-3.3*bell((a-16)/10,eye/5.5)
      +2.1*bell((a-16)/6.7,eye/2.8)-.8*bell((a-16)/7,(eye+3.4)/1.1)
      +1.1*bell((a-17)/7,(eye-4.6)/1.6);
    const cheek=3.4*bell((a-23)/10,(y-122)/7.6)+1.6*bell((a-24)/9,(y-142)/11)
      -1.55*bell((a-fold)/2,(y-139)/8);
    const nose=6.3*bell(a/5.1,(y-118)/12.3)+10.2*bell(a/6.65,(y-128.1)/5.7)
      +6.4*bell((a-7.1)/3.4,(y-130)/3.2)-1.25*bell((a-5)/2,(y-132.5)/1.3);
    const mouth=2.3*bell(a/14,(y-140)/7)-.6*bell(a/1.5,(y-137)/3)
      +bell(a/11)*(1.8*bell((lip+1.8)/1.6)-.6*bell(lip/.83)+2.38*bell((lip-2)/1.8)
        -1.1*bell((lip-6)/2.3)+2.3*bell((y-157)/5));
    return z+d*t**.82+t*(brow+cheek+nose+mouth);
  }
  function skin(x,y){
    const i=rows.findIndex(r=>r[0]>=y),a=rows[i-1],b=rows[i];
    return mix(surface(x,a),surface(x,b),(y-a[0])/(b[0]-a[0]));
  }
  const cuts=[0,1.8,3.6,5.3,7,8.7,10.5,12.5,14.5,16.5,18.5,21,23.5,26,29,32,35,37,38];
  const mid=cuts.length-1;
  panel(2*mid,rows.length-1,(u,v,j,i)=>{
    const [y,w]=rows[i],x=Math.sign(j-mid)*w*(cuts[abs(j-mid)]/38);
    const light=1-.064*(x/w)**4-.17*bell((y-96)/9)-.13*bell((y-133)/1.8,x/10)
      -.16*bell((y-169)/6)+.013*cos(x*2.1+y);
    return [x,y,surface(x,rows[i]),light,uv(p.atlas.face,x,y)];
  },p.skin);
  panel(10,rows.length-1,(u,v,j,i)=>{
    const [y,w,,d,z]=rows[i];
    return [w*cos(u*PI),y,z-(d-3.5*bell((y-100)/22))*sin(u*PI),.86+.022*sin(PI*v)];
  },p.skin);
  for(const s of sides){
    const rim=[[0,-11],[4,-12],[8,-10],[10,-6],[10,-1],[8,5],[6,12],[3,15],[0,15],[-3,12],[-4,4],[-4,-4]];
    panel(rim.length,8,(u,v,j,i)=>{
      const [x,y]=rim[j],r=[.02,.37,.54,.68,.84,1,.95,.61,.01][i];
      return [s*(36+x*r),119+y*r,-.92*x*r+[1,2,6,4,7,5,0,-4,-6][i],
        [.42,.56,.95,.67,1.09,.98,.77,.65,.73][i]];
    },p.skin,{loop:true,flip:s<0});
    bead(s*37,120,5,2,3.2,2.65,p.skin);
    bead(s*5.7,131.9,skin(5.7,131.9),2.5,1.15,1.4,0x3b1b14,s*.45,s*.21,.36);
    // Low inner brow, upper lid and a full, downturned chevron moustache.
    panel(11,3,(u,v)=>{
      const x=s*(5+23*u),y=102-2.4*sin(u*PI)+v*(.6+3.6*sin(PI*u)**.55)+u;
      return [x,y,skin(x,y)+.15+1.14*sin(v*PI),.7+.24*v,uv(p.atlas.hair,u*s,v*.32)];
    },p.hair,{flip:s<0});
    cord(Array.from({length:9},(_,i)=>{
      const t=i/8,x=s*(9+14.8*t),y=112.7-1.2*t-2.1*sin(PI*t);
      return [x,y,skin(x,y)+.26,.12+.34*sin(PI*t)];
    }),.4,0x38221e,4);
    function whisker(u,v){
      const x=s*(.1+15.2*u+v*3.5*u),y=133.8+8.5*u*u+v*(6.55-2.1*u**4)+1.1*bell(u/.19);
      return [x,y,skin(x,y)+.1+(.41+2.1*sin(v*PI))*(1-u**5)];
    }
    panel(14,5,(u,v,j)=>{
      const [x,y,z]=whisker(u,v);
      return [x,y+.38*v**4*sin(j*5),z,.65+.28*sin(v*PI),uv(p.atlas.hair,s*u,v*.56)];
    },p.hair,{flip:s<0});
    for(let i=0;i<13;i++){
      cord([.12,.41,.76,1].map(v=>{
        const [x,y,z]=whisker((i+.5)/13,v);
        return [x+s*.39*v,y+v*v*(i%3)*.38,z+.15,.22-.14*v];
      }),.2,i%4?0x281b18:0x55413a,3);
    }
  }
}

function crewCut({panel},p){
  // Hair starts inside the sweatband. The lower contour runs from the
  // temple down the sideburn, up over the helix and across the nape.
  const edge=[[.84,95],[1,100],[1.14,106],[1.22,116],[1.31,119],[1.36,111],
    [1.46,106],[1.64,105],[1.81,111],[1.91,125],[2.08,134],[2.5,137],[PI,138]];
  for(const s of sides){
    panel(34,8,(u,v,j,i)=>{
      const a=mix(edge[0][0],PI,u);
      const n=Math.max(1,edge.findIndex(([angle])=>angle>=a));
      const [a0,h0]=edge[n-1],[a1,h1]=edge[n];
      const end=mix(h0,h1,(a-a0)/(a1-a0));
      const y=mix(87-7*cos(a),end,v)+v**5*.69*sin(63*a);
      const fade=Math.max(0,(y-112)/26);
      const r=1-.09*(1-v)**3-.08*v**20+.009*sin(46*a+v*2)*v;
      const d=cos(a)<0?46.7+1.5*bell((y-115)/7)-10*fade**1.8:51;
      return [s*39.6*r*sin(a),y,-4+d*r*cos(a),.72+.26*sin(PI*v)+.12*fade,uv(p.atlas.hair,s*u,v)];
    },p.hair,{flip:s<0});
  }
}

function peakedCap({panel,cord,bead},p){
  // Different pitch for each ring. The leading lip stands up above the
  // badge while the soft rear quarters slope down over the band.
  const crown=[
    [.05,.06,0,54,0,.84],[15,17,0,54,7,.96],[32,35,0,54,14,1],
    [45,49,-1,55,19,1],[53,56,-2,56,21,.96],[56,59,-2,58,22,1],
    [56.9,59,-2,60,22,.72],[56,58,-2,63,21,.83],[52,55,-2,66,19,.92],
    [47,52,-2,71,15,.81],[43,50,-2,75,11,.63],[40,46,-2,76,10,.4]
  ];
  panel(36,crown.length-1,(u,v,j,i)=>{
    const [w,d,z,y,tilt,tone]=crown[i],a=2*PI*u,t=cos(a);
    const peak=Math.max(0,t)**4;
    return [w*sin(a),y-tilt*t-2*peak*v+10*sin(a)**2*sin(PI*v),z+d*t-3*peak*v,tone,uv(p.atlas.cap,sin(a),v*.57)];
  },0x1a1e2d,{loop:true});
  cord(Array.from({length:41},(_,i)=>{
    const a=PI*i/20,t=cos(a),peak=Math.max(0,t)**4;
    return [57*sin(a),60-22*t-peak+10*sin(a)**2,-2+59*t-1.64*peak];
  }),.85,0x242737,4);
  const band=[[72,40,47,.55],[73,43,49,.78],[75,43,49,1],[91,42.7,49,.96],
    [93,43,49,.55],[95,43.2,49.3,.83],[96,42,48,.51],[96,36,42,.42]];
  panel(36,band.length-1,(u,v,j,i)=>{
    const [y,w,d,light]=band[i],a=2*PI*u;
    return [w*sin(a),y-8*cos(a),-2+d*cos(a),light];
  },0x41482a,{loop:true});
  const strap=(a,v)=>[43.7*sin(a),86+6*v-8*cos(a),-2+50*cos(a)];
  panel(26,3,(u,v,j,i)=>[...strap((2*u-1)*1.4,v),[.64,1.13,.97,.55][i]],0x999251);
  for(const s of sides){
    bead(s*43.4,88,7.4,1.6,3.5,3.5,0xc8a060);
    for(const a of [.92,.99])cord([strap(s*a,0),strap(s*a,1)],.84,0x70673d,5);
  }
  // A curved patent leather peak with a rolled rim and dark underside.
  function bill(u,v){
    const a=(2*u-1)*1.34,t=cos(a);
    return [(40+3*v)*sin(a),94-7*t+v*(5+4*t**2),-2+46*t+v*(3+22*t)];
  }
  panel(26,6,(u,v,j,i)=>{
    const [x,y,z]=bill(u,[0,.44,.94,1,.99,.6,0][i]);
    return [x,y+[0,0,0,.3,2.4,2.7,2.7][i],z,[.7,.97,1,.8,.6,.57,.5][i]];
  },0x19191e);
  cord(Array.from({length:29},(_,i)=>bill(i/28,1)),.74,0x4a4240,5);
  badge({panel,cord});
}

function badge({panel,cord}){
  const gold=0xdfb66b;
  const outline=[[0,-16],[4,-13],[9,-14],[12,-10],[10,-7],[11,-1],[14,5],[13,10],[7,13],[3,14],[0,16]];
  const shield=outline.concat(outline.slice(1,-1).reverse().map(([x,y])=>[-x,y]));
  const mount=(x,y,h=0)=>[x,60+y,51.3-y*.22-.009*x*x+h];
  panel(shield.length,5,(u,v,j,i)=>{
    const [x,y]=shield[j],r=[.002,.72,.83,.92,1,1][i];
    return [...mount(x*r,y*r,[1,.7,.3,1,.4,-7][i]),[.77,.64,.44,1.13,.86,.52][i]];
  },gold,{loop:true});
  for(const r of [8.1,5.3]){
    cord(Array.from({length:17},(_,i)=>mount(r*sin(i*PI/8),r*cos(i*PI/8)-1,1.3)),.63,gold,4);
  }
  panel(10,2,(u,v,j,i)=>{
    const a=u*PI*2,r=[.01,1,.98][i]*(j%2?2.2:4.9);
    return [...mount(r*sin(a),-1-r*cos(a),[3,2,1][i]),[1.2,.94,.56][i]];
  },gold,{loop:true});
  panel(12,2,(u,v)=>{
    const x=20*u-10;
    return [...mount(x,7+v*3-.029*x*x,1.3),.76+.27*sin(v*PI)];
  },0xd2a05b);
  for(let i=-3;i<=3;i++)cord([mount(i*2,7.6-.11*i*i,1.5),mount(i*2,9.4-.11*i*i,1.5)],.32,0x604024,4);
}
