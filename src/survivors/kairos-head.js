import * as T from "three";

const {sin,cos,PI}=Math;
const {smoothstep}=T.MathUtils;

// Flattened, tapered locks. The short axis follows the scalp normal so
// the flat side of each lock catches light along the sweep of the hair.
function lock(b,path,width,thickness,color){
  const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)));
  const positions=[],uv=[],indices=[],tints=[],base=new T.Color(color).convertLinearToSRGB();
  const n=10,around=8;
  for(let i=0;i<=n;i++){
    const t=i/n,center=curve.getPoint(t),tangent=curve.getTangent(t);
    const radial=center.clone().sub(new T.Vector3(0,.145,-.019));
    const side=radial.cross(tangent).normalize(),out=tangent.cross(side);
    const scale=(.65+.4*sin(PI*t))*(1-.98*smoothstep(t,.38,1));
    for(let j=0;j<around;j++){
      const theta=j*2*PI/around;
      const point=center.clone().addScaledVector(side,cos(theta)*width*scale)
        .addScaledVector(out,sin(theta)*thickness*scale);
      positions.push(...point.toArray());uv.push(0,0);
      const value=(.73+.23*sin(theta)+.09*cos(3*theta))*(.84+.16*sin(PI*t));
      tints.push(base.r*value,base.g*value,base.b*value);
      if(!i)continue;
      const a=i*around+j,c=i*around+(j+1)%around;
      indices.push(a-around,c-around,c,a-around,c,a);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("tint",new T.Float32BufferAttribute(tints,3));
  g.setIndex(indices);g.computeVertexNormals();b.part(g,0,0,0,color);
}

export function kairosHead(b,silver,zAt,sculpt){
  // Shadow under the rolled forelock, close-cropped temples and a low nape.
  sculpt(b,[[.049,.071,.077,-.033],[.098,.096,.103,-.019],[.142,.099,.113,-.014],
    [.184,.101,.115,-.014],[.222,.094,.102,-.020],[.251,.066,.080,-.022],
    [.266,.038,.050,-.018],[.270,0,0,-.018]],silver,{
    steps:48,
    deform:([x,y,z],a,i)=>{
      const front=smoothstep(cos(a),.20,.88);
      const hairline=.188+.014*sin(2*a+.52);
      const lift=Math.max(0,hairline+.006*i-y)*front;
      return [x-.016*smoothstep(y,.20,.27),y+lift+.003*sin(a*5),z+.002*cos(11*a+i)];
    },
    shade:(x,y,z,a)=>.46+.44*smoothstep(y,.08,.24)+.065*cos(a*19-25*y)
  });
  // Fan the crown back from the part, then curl three shorter locks over
  // the brow. Staggered lengths break up the silhouette from the rear.
  for(let i=0;i<7;i++){
    const u=i/6,x=2*u-1;
    lock(b,[[.042,.246,.028-.065*u],[.072*x-.01,.267-.037*x*x,-.040],
      [.099*x,.215-.022*x*x,-.127+.065*x*x],[.096*x,.133,-.136+.062*x*x],
      [.079*x,.055+.031*x*x+.013*sin(i*4),-.106+.043*x*x]],.027,.011,i%2?0xafbecb:silver);
  }
  lock(b,[[.057,.234,.044],[.017,.272,.067],[-.044,.253,.078],[-.088,.205,.049],[-.103,.154,.016]],.034,.019,silver);
  lock(b,[[.045,.226,.069],[.005,.254,.092],[-.052,.227,.102],[-.077,.168,.076],[-.071,.129,.068]],.027,.014,0xd8e0e3);
  lock(b,[[.038,.213,.077],[.016,.225,.104],[-.022,.206,.115],[-.048,.169,.098]],.016,.009,silver);
  lock(b,[[.042,.238,.059],[.082,.214,.067],[.099,.174,.036],[.089,.119,.020]],.025,.013,0xb2c1ce);
  for(const s of [-1,1]){
    lock(b,[[s*.076,.218,.041],[s*.099,.190,.004],[s*.103,.153,-.048],[s*.087,.092,-.084]],.021,.011,silver);
    lock(b,[[s*.091,.175,-.045],[s*.099,.128,-.065],[s*.096,.09,-.074],[s*.099,.062,-.078]],.016,.008,0x8c9dad);
    lock(b,[[s*.09,.18,.033],[s*.094,.133,.024],[s*.081,.090,.016]],.013,.007,0x8999aa);
  }

  // A clockmaker's loupe with an open centre, brass winding screw and
  // short retaining chain. Leave the iris and the old cheek scar visible.
  const brass=0xd6ad68;
  b.tube([[.045,.132],[.048,.123],[.053,.110],[.060,.098]].map(([x,y])=>[x,y,zAt(x,y)+.002]),.0019,.0006,0x985f51);
  b.ring(.04,.144,.105,.029,.0031,0x594135,.29);
  b.ring(.041,.144,.108,.027,.0015,brass,.29);
  b.tube([[.067,.147,.099],[.09,.149,.065],[.099,.145,.001],[.096,.128,-.023]],.003,.002,brass);
  b.ball(.071,.145,.098,.005,.006,.005,brass);
  b.tube([[.070,.140,.098],[.085,.081,.082],[.106,.068,.037],[.107,.109,-.006]],.0014,.001,brass);
  b.ball(.099,.098,-.006,.004,.005,.004,0x61bcc0);
}
