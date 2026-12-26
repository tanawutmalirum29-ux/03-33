import * as T from "three";

const {sin,cos,PI,min,max}=Math;
const {lerp,smoothstep}=T.MathUtils;
const tau=PI*2;
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

// All coordinates and seam distances in metres. UVs stay on the fabric
// while the hem moves. The last two attributes control fraying and heat.
export function clothPanel(p,columns,rows,color,sample){
  const pos=[],uv=[],tint=[],wear=[],index=[];
  const dye=new T.Color(color).convertLinearToSRGB();
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const [x,y,z,u,v,shade,edge=.15,heat=0]=sample(i/columns,j/rows,i,j);
    pos.push(x,y,z);
    uv.push(u/.46,v/.46);
    tint.push(dye.r*shade,dye.g*shade,dye.b*shade);
    wear.push(edge,heat);
    if(i&&j){
      const k=j*(columns+1)+i;
      index.push(k-columns-2,k-1,k,k-columns-2,k,k-columns-1);
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,values,width] of [["position",pos,3],["tint",tint,3],["uv",uv,2],["wear",wear,2]]){
    g.setAttribute(name,new T.Float32BufferAttribute(values,width));
  }
  g.setIndex(index);
  g.computeVertexNormals();
  p.part(g,0,0,0,color,"shroud");
}

// Cut each gore separately. Long diagonal cuts, split tips and short
// hanging tabs break the outline differently from every direction.
// Each list starts at the breast and runs around the back to the left.
// Heights here are above the floor at the centre of the idle hover.
const layers=[
  {radius:.163,depth:.126,dye:0x2c272e,split:.32,width:7,rows:10,
   tips:[.164,.58,.29,.67,.38,.63,.49,.31,.57,.38,.21,.57,.40,.64,.33,.62]},
  {radius:.276,depth:.191,dye:0x383338,split:.41,width:8,rows:12,
   tips:[.57,.74,.42,.91,.57,.68,.66,1.17,.62,.43,.72,.49,.83,.68,.46,.84,.53,.81]},
  {radius:.338,depth:.219,dye:0x403a3b,split:.46,width:9,rows:10,
   tips:[1.18,.83,1.24,.98,.76,1.27,1.12,.69,1.10,.86,1.24,.96,.77,1.27,1.15,.98]},
  {radius:.365,depth:.211,dye:0x453e3e,split:.20,width:9,rows:6,
   tips:[1.53,1.65,1.51,1.62,1.57,1.44,1.58,1.47,1.31,1.17,1.39,1.48,1.63,1.42,1.55,1.60,1.47,1.63]}
];

function tatters(p,level,waist){
  const {radius,depth,dye,split,width,rows,tips}=layers[level],rand=random(633+level*19);
  const weights=tips.map(()=>.61+rand()*.78),scale=tau/weights.reduce((a,b)=>a+b);
  let start=-weights[0]*scale*.5;
  for(const [j,tip] of tips.entries()){
    const arc=weights[j]*scale,centre=start+arc*.5;
    const peak=2+Math.floor(rand()*(width-3)),left=split*(.32+rand()*.65),right=split*(.26+rand()*.74);
    const cut=Array.from({length:width+1},(_,i)=>{
      const lift=i<peak?left*(1-i/peak):right*(i-peak)/(width-peak);
      return i===peak?tip:tip+lift*(.64+.5*rand())+rand()*.047;
    });
    const phase=rand()*tau,skew=(rand()-.5)*.37,shade=.84+rand()*.24;
    const hot=rand()<.49?.09:.79;
    const top=1.91+.012*sin(centre*3)-.125*max(0,cos(centre))**4;
    clothPanel(p,width,rows,dye,(u,v,i)=>{
      const free=smoothstep(v,.24,1),y=lerp(top,cut[i],v)+.014*sin(phase+u*3+v*7)*sin(v*PI);
      const down=top-y,drop=smoothstep(down,0,.12);
      const twist=.053*sin(6*centre+down*3.7)+.022*cos(11*centre+down*8);
      const a=start+arc*(u+(u-.5)*(.19-.58*free))+twist+skew*free+.064*sin(v*8+phase)*free;
      // Shoulders round over into lengthwise ridges. The outermost
      // shawl flares at the sides, the inner shreds taper to a hollow.
      const billow=sin(PI*u+.56*sin(phase+v*4));
      const fold=.020*billow+.011*sin(u*8+phase+v*3)+.006*sin(a*33+down*5);
      const ripple=.018*sin(a*6+down*2.5)+.009*cos(a*11-down*3);
      const hanging=.76+.24*smoothstep(down,.22,1.12);
      const fan=level===3?.76+.28*smoothstep(down,0,.36):hanging;
      const taper=1-(level===0?.63:level===1?.26:.04)*(1-smoothstep(y,.14,.84));
      const sweep=fold+ripple+.025*free*(rand()-.5);
      const w=lerp(.117,radius*fan*taper,drop)+sweep;
      const d=lerp(.100,depth*fan*taper,drop)+sweep*.81;
      const x=sin(a)*w+free*.016*sin(phase+down*8);
      const z=cos(a)*d-.011-.026*free*free-.06*(1-smoothstep(down,.03,.13))*max(0,cos(a))**4;
      // Leave a few threads intact at the tips. A hard zero around an
      // entire triangle would cut detached bands out of a diagonal tear.
      const edge=min((1-v)*(top-cut[i])+.0035,min(u,1-u)*arc*radius+.059*(1-free)**3+.002);
      const ember=hot*(level===0?.25:1)*(.25+.75*smoothstep(y,.28,.81));
      const ao=(level===3?.98:.64+.36*smoothstep(down,.12,.55))*(.62+.32*billow+fold*7.5);
      return [x,y-waist,z,(start+arc*u)*radius,y+phase,shade*ao,edge,ember];
    });
    start+=arc;
  }
}

export function shroud(p,waist){
  for(let level=0;level<layers.length;level++)tatters(p,level,waist);
  p.finish();
}

// Ruched cowl. The front dips into a stack of overlapping folds below
// the hollow hood. The back runs up behind the nape on a different arc.
export function cowl(p){
  const folds=[
    [.45,.096,.10,.06,.46],[.427,.127,.14,.10,.74],[.402,.148,.163,.138,1.05],
    [.387,.152,.169,.124,.54],[.375,.167,.182,.146,1.12],[.364,.181,.19,.142,.97],
    [.346,.179,.177,.128,.46],[.35,.199,.20,.151,1.09],[.335,.207,.204,.158,1],
    [.319,.199,.185,.149,.49],[.32,.208,.177,.120,.63],
    // Fold the underside back into the breast, including the profile
    // under the chin when the hood turns away from the shoulders.
    [.288,.193,.178,.133,.46],[.229,.176,.159,.124,.72],
    [.155,.128,.127,.119,.51],[.086,.101,.077,.092,.37]
  ];
  clothPanel(p,56,folds.length-1,0x413b3c,(u,v,i,j)=>{
    const [y,w,d,dip,tone]=folds[j],a=u*tau,f=cos(a),s=sin(a);
    const ripple=.006*sin(9*a+v*3)+.003*cos(17*a-v*4)+.012*sin(a*13+v*5)*smoothstep(j,9,12);
    const drop=dip*(max(0,f)**4+.58*max(0,-f)**3);
    return [s*(w*1.15+ripple),y+.048-drop+.021*sin(3*a+v*3),.032+f*(d*1.22+ripple)-(.021+.034*(1-smoothstep(v,0,.44)))*max(0,f)**2,
      u*1.2,v*.3,tone*(.86+13*ripple)];
  });
  p.finish();
}

// Sleeve caps and dangling, split cuffs rotate with the upper arm.
export function sleeve(p,side){
  const rand=random(302+side),cols=64;
  const edge=Array.from({length:cols},(_,i)=>{
    const a=i*tau/cols;
    return -.30-.008*side*sin(a)-.086*sin(5*a)**4-.12*rand()**3;
  });
  clothPanel(p,cols,9,0x423c3e,(u,v,i)=>{
    const a=tau*u+.1*sin(v*4),x=sin(a),z=cos(a),y=lerp(.078,edge[i%cols],v);
    const fold=.014*sin(a*6+v*3)+.009*cos(a*11-v*5);
    const r=(.095+fold+.038*v*v)*Math.sqrt(smoothstep(v,0,.22));
    const flare=.005*v*v*side;
    return [x*r+flare,y-.02*side*x*v,z*r*.96-.044*v*v,.62*u,y,.74+fold*16+.12*v,
      (1-v)*(.078-edge[i%cols]),.88];
  });
}
