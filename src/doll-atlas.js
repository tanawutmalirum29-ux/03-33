import * as T from "three";

// UV rectangles in canvas pixels, with a gutter for mip filtering.
// The face is projected from the front in metres, including the lip seam.
const size=1024;
const tiles={
  face:[3,3,506,506], china:[515,3,506,506], linen:[3,515,506,506],
  hair:[515,515,506,340], glass:[515,863,506,147]
};
export function dollUV(tile,u,v){
  const [x,y,w,h]=tiles[tile];
  return [(x+u*w)/size,1-(y+(1-v)*h)/size];
}
export const faceUV=(x,y)=>[.5+x/.222,(y+.12)/.26];

// The same map is shared by the lobby, the corridor and close-ups. Keep
// the seed private so generating a costume never changes the building.
export function dollAtlas(){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const c=canvas.getContext("2d",{willReadFrequently:true});
  let seed=333182;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function stain(x,y,r,opacity,hue="67,41,30"){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,`rgba(${hue},${opacity})`);
    g.addColorStop(.73,`rgba(${hue},${opacity*.48})`);
    g.addColorStop(1,`rgba(${hue},0)`);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function stroke(points,color,w){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function wear(fabric){
    c.fillStyle="#fbf9f7";c.fillRect(0,0,512,512);
    for(let i=0;i<155;i++){
      const x=rand()*512,y=rand()*512,r=rand()**2*46+3;
      stain(x,y,r,rand()*(fabric?.22:.12));
      c.fillStyle="#482516";
      for(let j=0;j<15;j++){
        const a=x+r*(rand()-.5),b=y+r*(rand()-.5);
        c.globalAlpha=rand()*(fabric?.27:.21);
        c.fillRect(a,b,.5+rand()*2,.5+rand()**3*(fabric?12:3));
      }
      c.globalAlpha=1;
    }
    // Rust freckles around the damp patches, in small irregular clusters.
    for(let i=0;i<(fabric?450:160);i++){
      const x=rand()*512,y=rand()*512;
      c.fillStyle=i%3?"#442920":"#76442f";
      for(let j=0;j<16;j++){
        c.globalAlpha=rand()*.35;
        c.fillRect(x+rand()*14,y+rand()*18,rand()*1.9,rand()*2.4);
      }
    }
    c.globalAlpha=1;
    if(fabric){
      for(let i=0;i<512;i+=3){
        stroke([[i,0],[i+1,222],[i,512]],"#643b2428",.8);
        stroke([[0,i],[512,i]],"#3c231120",1);
      }
    }
  }
  // A thin exposed edge on one side of each dark fissure reads at close
  // range without adding raised wires over the cheeks.
  function crack(points,w){
    const path=[points[0]];
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[a,b]=points[i],steps=Math.ceil(Math.hypot(a-x,b-y)/5);
      for(let j=1;j<steps;j++)path.push([x+(a-x)*j/steps+rand()*3-1.5,y+(b-y)*j/steps+rand()*3-1.5]);
      path.push([a,b]);
    }
    stroke(path,"#61381d40",w*3.3);
    stroke(path.map(([x,y])=>[x+1,y+1]),"#fff9eac7",w*1.15);
    stroke(path,"#311e19d9",w);
  }
  c.lineJoin="round";c.lineCap="round";
  wear(false);
  function maskMark(x,y){
    const [u,v]=faceUV(x,y);
    return [3+u*506,3+(1-v)*506];
  }
  for(const s of [-1,1]){
    const eye=maskMark(s*.043,.008);
    stain(...eye,89,.88,"38,22,19");stain(...eye,66,1,"18,11,14");
    stain(...maskMark(s*.058,-.029),48,.29,"135,51,32");
    stain(...maskMark(s*.089,.017),71,.43);
  }
  stain(256,56,175,.46);
  for(let i=-6;i<=6;i++){
    const x=i*.01,y=-.064+.011*(x/.066)**2;
    stain(...maskMark(x,y),16,.56,"83,41,28");
    for(const s of [-1,1])stain(...maskMark(x,y+s*.011),5,.53);
  }
  for(const path of [
    [[106,44],[138,99],[171,109],[174,140],[199,168],[186,204]],
    [[171,109],[202,76],[236,83],[275,42]],[[199,168],[239,151],[246,124],[227,95],[236,83]],
    [[239,151],[248,177],[266,184],[272,213],[251,232],[205,215]],
    [[266,184],[303,161],[308,123],[343,101],[359,53]],[[308,123],[280,115],[246,124]],
    [[343,101],[367,125],[396,122],[417,175],[394,217]],
    [[134,196],[96,183],[76,142],[24,136]],[[96,183],[55,235],[73,261],[115,253],[138,222]],
    [[150,238],[145,279],[118,302],[84,291],[73,261]],[[145,279],[174,299],[171,333],[205,370],[194,404],[159,431]],
    [[174,299],[213,270],[208,240]],[[213,270],[234,291],[217,324],[171,333]],
    [[118,302],[107,346],[138,367],[125,409]],[[205,370],[245,381],[257,405],[239,438],[247,480]],
    [[382,233],[410,268],[437,265],[476,223]],[[410,268],[384,302],[397,326],[442,345]],
    [[346,238],[364,265],[384,302]],[[364,265],[320,283],[292,250],[285,224]],
    [[320,283],[315,310],[334,336],[321,362],[352,391],[341,423],[351,454]],
    [[315,310],[289,318],[272,354]],[[352,391],[388,376],[397,326]],
    [[257,405],[291,399],[308,432],[341,423]]
  ])crack(path,1.1+rand()*.9);
  c.save();c.translate(512,0);wear(false);
  c.beginPath();c.rect(0,0,512,512);c.clip();
  for(let i=0;i<16;i++){
    let x=rand()*512,y=rand()*512;
    const path=[[x,y]];
    for(let j=0;j<5;j++)path.push([x+=rand()*50-25,y+=rand()*29]);
    crack(path,.7+rand()*.9);
    const [a,b]=path[2];crack([[a,b],[a+21,b-4],[a+28,b+8],[a+45,b+3]],.75);
  }
  c.restore();
  c.save();c.translate(0,512);wear(true);c.restore();
  // Fine strands flow with the UVs of each lock, including the turned ends.
  c.save();c.translate(512,512);
  c.beginPath();c.rect(0,0,512,512);c.clip();
  c.fillStyle="#9d8f88";c.fillRect(0,0,512,350);
  for(let i=0;i<1450;i++){
    const x=rand()*536-12,f=rand()*6;
    c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+8*Math.sin(f),134,x-11*Math.sin(f),210,x+3*Math.cos(f),350);
    c.lineWidth=rand()**4*2+.4;
    c.strokeStyle=rand()<.38?"#fff6e584":"#180e0d98";c.stroke();
  }
  // Smoked glass, iron scale marks, and the last trace of fluid.
  c.translate(0,348);
  const glass=c.createLinearGradient(0,0,512,0);
  for(const [x,col] of [[0,"#50463e"],[.20,"#bca997"],[.30,"#776764"],[.375,"#a99f95"],
    [.39,"#fefaf1"],[.41,"#aaa39e"],[.53,"#c8c4bc"],[.68,"#655c59"],[.72,"#eee5d9"],[.75,"#786860"],[1,"#50463e"]])glass.addColorStop(x,col);
  c.fillStyle=glass;c.fillRect(0,0,512,164);
  c.fillStyle="#460d0cd1";c.fillRect(0,132,512,32);
  for(let i=0;i<26;i++)for(const x of [0,128,256,384,512]){
    const y=8+i*5;
    stroke([[x-15,y],[x+(i%5===0?18:0),y]],"#342721d4",1.4);
  }
  c.restore();
  const pixels=c.getImageData(0,0,size,size);
  for(let i=0;i<pixels.data.length;i+=4){
    const grain=(rand()+rand()-1)*36;
    for(let j=0;j<3;j++)pixels.data[i+j]+=grain;
  }
  c.putImageData(pixels,0,0);
  // Neutral texels for unpatterned details (thread, metal and leather).
  c.fillStyle="#fff";c.fillRect(994,1012,30,12);
  return new T.CanvasTexture(canvas);
}
