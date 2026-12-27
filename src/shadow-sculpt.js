import * as T from "three";
import {form} from "./ghost-geometry.js";

const {smoothstep,lerp}=T.MathUtils;
export const sides=[-1,1];

// Sweep an elliptical section along a lock of hair, a cloth fold or a wisp.
// The fourth coordinate is the local width. Carry the frame along the curve
// so a bent tip can curl back on itself without flipping its highlights.
export function sweep(p,points,color,depth=.55,steps=12,segments=7){
 const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
 const wide=new T.Vector3(),thin=new T.Vector3(),pos=[],uv=[],index=[],tint=[];
 const c=new T.Color(color).convertLinearToSRGB();
 for(let i=0;i<=steps;i++){
  const u=i/steps,center=curve.getPoint(u),axis=curve.getTangent(u);
  if(!i)wide.crossVectors(axis,Math.abs(axis.z)>.94?new T.Vector3(0,1,0):new T.Vector3(0,0,1)).normalize();
  thin.crossVectors(axis,wide).normalize();
  wide.crossVectors(thin,axis).normalize();
  const k=u*(points.length-1),n=Math.min(points.length-2,Math.floor(k));
  const w=lerp(points[n][3],points[n+1][3],k-n);
  for(let j=0;j<segments;j++){
   const a=j*2*Math.PI/segments,v=center.clone().addScaledVector(wide,w*Math.cos(a)).addScaledVector(thin,w*depth*Math.sin(a));
   const shade=(.74+.43*Math.sin(Math.PI*u))*(.91+.17*Math.cos(a*3));
   pos.push(v.x,v.y,v.z);uv.push(j/segments,u);tint.push(c.r*shade,c.g*shade,c.b*shade);
   if(i){
    const b=i*segments+j,d=i*segments+(j+1)%segments;
    index.push(b-segments,d-segments,d,b-segments,d,b);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
 g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
 g.setAttribute("tint",new T.Float32BufferAttribute(tint,3));
 g.setIndex(index);g.computeVertexNormals();p.part(g,0,0,0,color);
}

const skin=0xd2bcb9,hair=0x191921;
export function sculptHead(p){
 // Jaw, mouth, cheekbone, orbit, brow and forehead. Flatten the front of
 // the cheek planes, recess the eyes and ridge the bridge of the nose.
 form(p,[
  [-.109,.006,.009,.064],[-.104,.027,.029,.053],[-.092,.045,.049,.033],
  [-.072,.066,.068,.010],[-.056,.073,.078,.003],[-.043,.076,.082,.001],
  [-.038,.077,.084,0],[-.033,.078,.085,-.001],[-.026,.08,.086,-.001],
  [-.016,.084,.089,-.002],[.001,.085,.088,-.003],[.015,.084,.094,-.004],
  [.035,.086,.095,-.006],[.068,.083,.091,-.009],[.097,.068,.074,-.009],[.119,.02,.03,-.01]
 ],skin,{segments:64,facets:false,wrap:true,
  deform:([x,y,z],a,i)=>{
   const front=smoothstep(Math.cos(a),0,.78);
   // Cluster narrow rings beside the nose for a continuous tip and alae.
   x*=1-front*.48*Math.exp(-x*x/.0011);
   const l=Math.abs(x);
   const bridge=([0,0,0,0,0,.006,.019,.026,.024,.018,.011,.006][i]||0)*Math.exp(-x*x/.000095);
   const wing=(i===6||i===7)?.009*Math.exp(-((l-.011)**2)/.000031):0;
   return [x,y+smoothstep(l,.021,.07)*.013*(1-smoothstep(y,-.09,-.03)),
    z+front*(.008*smoothstep(l,.006,.054)+bridge+wing-(i===10?.006:0))];
  },
  shade:(x,y,z)=>.71+.29*smoothstep(z,.018,.081)-.32*Math.exp(-((y-.003)**2)/.00023-((Math.abs(x)-.036)**2)/.00068)
    -.13*smoothstep(y,.023,.052)-.12*(1-smoothstep(y,-.105,-.084))
 });
 for(const s of sides){
  const mirror=rows=>rows.map(([x,...v])=>[s*x,...v]);
  p.ball(s*.083,-.014,-.001,.013,.028,.017,0xb59595,"plain",-.16,0,-s*.15);
  p.ball(s*.094,-.012,.004,.002,.013,.009,0x835f63);
  sweep(p,mirror([[.092,-.029,.003,.001],[.095,-.006,.013,.003],[.093,.005,.003,.003],[.092,-.014,-.008,.001]]),0xc7a6a2,1,8,6);
  // Hooded, upturned eyes with a narrow silver catchlight.
  const eye=mirror([[.014,-.002,.084,.0007],[.031,.001,.083,.006],[.046,.003,.078,.005],[.058,.006,.072,.0004]]);
  sweep(p,eye,0xbbaeb1,.64,8);
  p.ball(s*.034,.0019,.0847,.0056,.005,.0018,0x211e27);
  p.ball(s*.032,.003,.0866,.0014,.0014,.0008,0xd4d2da);
  sweep(p,mirror([[.013,-.002,.085,.0006],[.03,.006,.086,.0025],[.046,.007,.08,.0026],[.062,.008,.07,.0003]]),0x2c2028,.9,8);
  sweep(p,mirror([[.009,.014,.093,.002],[.026,.017,.091,.005],[.053,.024,.082,.004],[.07,.021,.067,.0004]]),0x2d2227,.64,9);
  sweep(p,mirror([[.017,-.003,.084,.0006],[.032,-.004,.084,.0012],[.049,0,.078,.0013],[.058,.005,.072,.0004]]),0x62464b,.9,8);
  p.ball(s*.009,-.038,.094,.003,.001,.0015,0x61494c);
 }
 sweep(p,[[-.026,-.061,.08,.0004],[-.009,-.057,.084,.003],[0,-.058,.085,.0025],[.009,-.057,.084,.003],[.026,-.061,.08,.0004]],0x775256,.9,10);
 sweep(p,[[-.024,-.061,.08,.0005],[0,-.063,.085,.0038],[.024,-.061,.08,.0005]],0xaa7777,.82,8);
 p.tube([[-.025,-.061,.081],[0,-.06,.088],[.025,-.061,.081]],.0011,.0006,0x442e36,"plain",8,5);
 p.finish();
}

export function sculptHair(p){
 form(p,[[-.081,.043,.035,-.048],[-.018,.086,.073,-.037],[.045,.096,.103,-.015],
  [.086,.096,.106,-.009],[.12,.068,.084,-.01],[.139,.025,.033,-.012],[.141,.001,.001,-.012]],
  hair,{facets:false,fold:.047,segments:32,wrap:true,
   deform:([x,y,z],a,i)=>[x,y+Math.max(0,Math.cos(a))**2*[.146,.098,.037,.009,0,0,0][i],z]});
 for(const s of sides){
  // Uneven side part with swept-back layers and loose temple curls.
  for(let i=0;i<8;i++){
   const f=i/7,wave=Math.sin(i*4.12+s);
   sweep(p,[
    [-.017+.013*wave,.078+.057*f,.084-.117*f,.01],
    [s*(.025+.033*f),.118+.017*f+.008*wave,.088-.116*f,.026],
    [s*(.086+.012*wave),.084+.025*f,.073-.156*f,.026],
    [s*(.096-.019*f+.008*wave),.031+.051*f,.039-.174*f,.017],
    [s*(.078-.063*f),-.034+.05*f+.02*wave,.046-.167*f,.0004]
   ],[0x292934,0x20202a,0x30303b,0x22222b][i%4],.66,15,7);
   // Fine flyaways run back over the larger masses at the temples.
   sweep(p,[[s*.028,.108,.079-.074*f,.004],[s*(.087+.012*f),.092+.016*wave,.068-.085*f,.009],
    [s*(.104-.009*f),.057+.019*wave,.012-.1*f,.007],
    [s*(.077-.028*f),.026+.031*wave,-.112-.016*f,.0003]],i%2?0x353543:0x222231,.56,10,5);
  }
  for(let i=0;i<5;i++){
   const f=i/5;
   sweep(p,[[s*.03*f,.115,-.042,.016],[s*.076*f,.071,-.114+.027*f,.028],
    [s*.087*f,.007,-.112+.026*f,.025],[s*(.012+.071*f),-.095+.018*f+.011*Math.cos(4*i),-.075+.018*f,.0005]],
    i%2?0x252530:hair,.65,10);
  }
  for(let i=0;i<3;i++){
   const f=i/3;
   sweep(p,[[-.022,.082,.084,.012],[s*(.04+.024*f),.1+.015*f,.102-.011*f,.014],
    [s*(.069+.022*f),.055,.08-.012*f,.01],[s*(.055+.04*f),.002-.026*f+.008*Math.cos(i+s),.078-.036*f,.0004]],
    i===1?0x30303a:hair,.65);
  }
 }
 sweep(p,[[-.025,.091,.086,.011],[-.029,.068,.101,.009],[-.011,.036,.102,.004],[-.005,.009,.095,.0004]],0x24242c);
 p.finish();
}
