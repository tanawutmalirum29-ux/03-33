// The eyes, nostrils and lip line share the head mesh's pattern coordinates.
export function runnerPortrait({c,fade,draw,line,oval,rand,path},p){
  c.save();c.scale(146/p.temple,127/p.temple);c.translate(0,-p.eye);
  fade(0,123,33,46,"#ffc19160");
  fade(0,102,46,13,"#321717dc");
  fade(0,160,36,5,"#4a1e1a7d");
  fade(0,158,10,6,"#ffe0b487");
  fade(0,139.7,9,2.8,"#591f16ae");
  fade(-.4,130,3,10,"#ffdab582");
  fade(-.6,135.6,2.7,2,"#ffe5c8a4");
  fade(0,153.5,9,2.7,"#55201d74");
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    fade(30,126,12,38,"#491b1b8c");
    fade(19,134,14,10,"#b53b3254");
    fade(17,128,10,5,"#ffd3a972");
    fade(4.6,132,3,8,"#6d322575");
    fade(5.1,136.6,2.1,2.1,"#ffdbb27f");
    oval("#431a15",3.65,138.9,1.74,.73,-.24);
    line("#78342aaf",.38,[[5,139.2],[8.4,138.4,5.9,135.8]]);
    fade(12,120,12,7,"#461a16ca");
    fade(13,123,10,4,"#77332775");
    fade(13,125,7,1.2,"#ffd1ab65");
    const eye=[[5.9,121.9],[9,118,13.4,117.5,18.8,120],[16,122.4,10,124.6,5.9,121.9]];
    draw("#e9d3bc",eye);
    c.save();path(eye);c.clip();
    oval("#271515",11.84,120.75,2.86,3.1);
    oval("#744029",11.84,120.95,2.38,2.57);
    for(let j=0;j<26;j++){
      const a=j*Math.PI/13,x=Math.cos(a),y=Math.sin(a);
      line("#dba6666c",.16,[[11.84+1.5*x,121+1.5*y],[11.84+2.4*x,121+2.5*y]]);
    }
    oval("#130c0f",11.84,120.6,1.72,2);
    fade(12,118.5,10,3.8,"#1b0d0ceb");
    oval("#fff6e9",11.84-s,120.05,.54,.56);
    oval("#f1bf94df",11.84+s*.87,121.75,.27,.26);
    c.restore();
    draw("#241215",[[5.9,122],[9,117,13,117.3,17.6,119],[19,119.6,20,119,21,118.2],
      [19.7,120.6,18,121],[14,118.8,9.5,118.5,5.9,122]]);
    line("#58261ece",.33,[[6,121.9],[10,124.6,16,122.4,18.8,120]]);
    line("#623125b2",.44,[[6.4,119.9],[11.5,114.6,17,117,19,118]]);
    line("#ffcea66e",.38,[[8,119],[13,116.7,16,118]]);
    draw("#331b15",[[4.2,114.9],[9,112.7,15.8,109.2,22.4,114.9],[15,111.7,11,115.1,5,116.8]]);
    for(let j=0;j<56;j++){
      const x=j*.29+4.5,y=115.5-2.38*Math.sin((x-4.5)*.175)+rand()*1.22;
      line("#241112af",.32,[[x,y],[x+.62,y-1.23,x+2.5,y-1.8+(x-4)*.145]]);
    }
    c.restore();
  }
  fade(0,149,11,5,"#a7403d86");
  draw("#8c3b36",[[-10.2,149.3],[-7,148.8,-4.3,145.6,-1.9,146.5],[0,147.2,1.9,146.5],
    [4.4,145.6,7,148.8,10.2,149.3],[0,150,-10.2,149.3]]);
  draw("#bd5c51",[[-10.2,149.3],[-5,153.6,5,153.6,10.2,149.3],[0,148.4,-10.2,149.3]]);
  line("#4e1b19",.55,[[-10,149.3],[-6.3,149.6,-3.7,148.4,0,149.1],[3.7,148.4,6.3,149.6,10,149.3]]);
  fade(-.9,150.8,5,.93,"#ffe0c7b0");c.restore();
}

// Dedicated islands on the runner's atlas. Leave a mip gutter between
// the pinned paper, perforated shoe mesh and the two-sided can label.
export const bib={x:14,y:1249,sx:260,sy:188};
export const knit={x:144,y:1458,sx:127,sy:67};
export const label={x:298,y:1248,sx:116,sy:265};

export function runnerPrints({c,draw,fill,fade,line,oval,text,rand}){
  fill("#694331",0,1235,287,215);
  fill("#eedabb",17,1290,254,106);
  fade(142,1281,157,63,"#f0cfac49");
  fade(148,1438,198,53,"#21171799");
  text("03:33",144,1374,78,"#30201a");
  text("THAI  DORMITORY",144,1422,17,"#f7e4c6");
  text("N I G H T    R U N",144,1278,14,"#d4b48f");
  for(const x of [26,262])for(const y of [1261,1425])oval("#341f18",x,y,6,6);
  fill("#be5625",0,1451,286,85);
  for(let y=1453;y<1535;y+=4)for(let x=y%8;x<286;x+=7){
    oval("#5b211a70",x,y,1.7,1.22);
    oval("#ffb36749",x,y+1.6,1.6,.83);
  }
  c.save();c.translate(label.x,label.y);
  fill("#a51619",-8,-10,143,300);
  for(const y of [7,247])fill("#ffbe45",-8,y,143,7);
  fade(40,103,111,185,"#ff5d1aeb");
  for(let i=0;i<35;i++){
    const x=rand()*157-20,y=35+rand()*205;
    line("#ffbe4f61",1.4,[[x,y],[x+13,y-28]]);
  }
  draw("#301920",[[55,30],[105,30],[69,92],[101,90],[21,188],[43,114],[12,114]]);
  draw("#ffe267",[[50,23],[98,23],[62,85],[96,81],[20,177],[39,107],[9,108]]);
  draw("#fff6d4",[[50,23],[65,23],[21,99],[13,99]]);
  fill("#27181a",-6,186,136,50);
  text("ENERGY",58,217,24,"#ffdf89");
  c.restore();
}

export function jersey({c,draw,line,fade,text},back){
  // Raglan seams meet the neck binding and continue into the side panels.
  for(const s of [-1,1]){
    const edge=[[s*55,168],[s*40,173],[s*29,184,s*32,196],[s*36,210,s*49,224],[s*40,297],[s*42,380]];
    draw("#362f2e",[...edge,[s*102,386],[s*102,153]]);
    line("#f3d5aa",1.37,edge);
    line("#492c2060",.49,edge);
    fade(s*39,251,10,41,"#4a1e144a");
    fade(s*50,219,8,42,"#21151963");
  }
  for(const y of [313,325,335,368]){
    c.save();c.transform(1,.15*Math.sin(y),0,1,0,y);
    fade(0,0,45,5,"#461a1094");fade(0,-3.5,36,4,"#ffc47767");c.restore();
  }
  if(!back){
    fade(0,288,40,47,"#462018db");
    for(const x of [-28,28])fade(x,285,6,45,"#5b2415bd");
    const emblem="#66361f";
    line(emblem,1.37,[[20,222],[23,218],[25,220],[28,216],[32,222]]);
    line(emblem,.88,[[20,223],[26,221,32,224]]);
    text("TRAIL",26,228,4.1,emblem);
  }
}
