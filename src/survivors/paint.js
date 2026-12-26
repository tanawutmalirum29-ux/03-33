import { runnerPortrait, runnerPrints, jersey } from "./runner-paint.js";
import { guardPortrait, croppedHair, guardPatches } from "./guard-paint.js";
// Pixel-free inputs: all paint is constructed from the tailoring measurements,
// paths and seeded brush marks. The game and the GLB exporter share this file.
import { medicPortrait } from "./medic-paint.js";
import { layout, size } from "./layout.js";
import { patterns } from "./patterns.js";

const hex=n=>"#"+n.toString(16).padStart(6,"0");
const gold="#c7a566",blue="#91acb4",red="#ad3431";
const sides=[-1,1];

export function paintSurvivor(canvas,job){
  const p=patterns[job],atlas=layout(p),c=canvas.getContext("2d");
  const runner=job==="runner",medic=job==="medic",blind=job==="blind",guard=job==="guard";
  const skin=hex(p.skin),fabric=hex(p.shirt),pants=hex(p.lower),hair=hex(p.hair);
  let seed=p.sole;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  c.scale(canvas.width/size,canvas.height/size);
  c.lineCap="round";c.lineJoin="round";
  function fill(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function oval(color,x,y,w,h,rotation=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,rotation,0,Math.PI*2);c.fill();
  }
  function path(points){
    c.beginPath();c.moveTo(...points[0]);
    for(const a of points.slice(1)){
      if(a.length===2)c.lineTo(...a);
      else if(a.length===4)c.quadraticCurveTo(...a);
      else c.bezierCurveTo(...a);
    }
  }
  function draw(color,points){path(points);c.fillStyle=color;c.fill();}
  function line(color,w,points){path(points);c.lineWidth=w;c.strokeStyle=color;c.stroke();}
  function fade(x,y,w,h,color){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
    fill(g,-1,-1,2,2);c.restore();
  }
  function text(str,x,y,fontSize,color){
    c.font="bold "+fontSize+"px sans-serif";c.fillStyle=color;c.textAlign="center";c.fillText(str,x,y);
  }
  function cross(x,y,a){fill(red,x-a,y-a*.33,2*a,a*.66);fill(red,x-a*.33,y-a,a*.66,a*2);}
  function area(x,y,w,h,color){
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();fill(color,x,y,w,h);
  }
  function use(panel){c.translate(panel.x,panel.y);c.scale(panel.sx,panel.sy);}
  // Airbrushed socket and cheek planes under defined lids and a dark limbal ring.
  area(0,0,430,430,skin);
  c.translate(216,202);
  if(runner)runnerPortrait({c,draw,line,fade,oval,path,rand},p);
  else if(medic)medicPortrait({c,draw,line,fade,oval,path,rand});
  else if(guard)guardPortrait({c,draw,line,oval,fade,path,rand},p);
  else genericPortrait();
  function genericPortrait(){
    const mouth=(p.lip-p.eye)*127/p.temple,nose=(p.nose-p.eye)*127/p.temple;
    fade(0,-26,173,206,"#ffc18a68");
    fade(0,-133,176,76,"#371813be");
    fade(0,mouth+52,124,32,"#491f1dab");
    fade(0,mouth+25,54,27,"#ffcf9a66");
    fade(0,nose+10,41,17,"#431614ac");
    fade(0,nose-27,15,63,"#ffdcaf88");
    for(const s of sides){
      c.save();c.scale(s,1);
      fade(136,52,50,146,"#4a2323ba");
      fade(87,44,53,24,"#ffd6a578");
      fade(86,63,62,42,"#983c3057");
      fade(73,85,39,38,"#4d211843");
      fade(22,nose-28,15,47,"#64352c8a");
      fade(19,nose,13,10,"#ffdcbb85");
      oval("#51231f",15,nose+4,6.5,2.9,-.19);
      line("#67332696",1.5,[[23,nose+4],[32,nose,23,nose-9]]);
      if(blind){
        line("#51281d82",1.6,[[29,nose+2],[52,nose+19,58,mouth+18]]);
        fade(48,mouth+26,42,34,"#29232468");
        for(let i=0;i<450;i++)oval("#341e191a",rand()*94,mouth+rand()*44,.8,1);
      }
      if(blind){
        // Sun spots, lower lid creases, jowls and the shadow from the frame.
        fade(69,22,68,29,"#290e0b88");
        fade(63,67,12,39,"#5428149f");
        fade(76,79,10,41,"#f8c39477");
        fade(94,93,27,63,"#381b1585");
        fade(84,43,36,18,"#ffca9572");
        for(let j=0;j<3;j++){
          line("#3c1a1570",1.15,[[50,24+j*4],[92,37+j*3,111,15+j*6]]);
          line("#ffd8b153",1,[[50,25+j*4],[92,38+j*3,111,16+j*6]]);
        }
        line("#592c1e99",2,[[28,nose-1],[63,nose+17,64,mouth+5],[61,mouth+15,51,mouth+20]]);
        line("#461c1670",1.4,[[80,78],[95,105,70,127]]);
        line("#3718119f",1.8,[[6,-28],[11,-42,5,-52]]);
        for(let i=0;i<170;i++)oval("#551b0e33",68+rand()*65,25+rand()*72,rand()*2,rand()*2.2);
        fade(16,nose-3,16,9,"#ffd7a38b");
      }
      fade(59,-2,62,34,"#3d1716ca");
      fade(61,10,42,17,"#8d43396e");
      const cx=60,slant=3;
      c.translate(cx,0);c.rotate(-slant*.018);
      const height=10;
      const outline=[[-28,2],[-14,-height*1.56,13,-height*1.2,29,-1],[11,height, -11,height,-28,2]];
      draw(blind?"#513329":"#d7c0a4",outline);
      c.save();path(outline);c.clip();
      oval("#251515",-2,0,12.7,13.4);
      oval("#573525",-2,.3,10,11);
      for(let j=0;j<32;j++){
        const a=j*Math.PI/16;
        line("#ab73436b",.68,[[-2+Math.cos(a)*6,Math.sin(a)*6],[-2+Math.cos(a)*10,Math.sin(a)*10]]);
      }
      oval("#120f0f",-2,0,6.8,7.6);
      if(!blind)oval("#fff8da",-2-4*s,-3,2.5,2.5);oval("#f3b687ad",3,3,1.3,1);
      c.restore();
      line("#301819",3.1,outline.slice(0,2));
      line("#633a30",1.3,[[29,-1],[11,height,-11,height,-28,2]]);
      line("#673322aa",1.6,[[-24,-6],[-5,-height-11,14,-height-5,27,-5]]);
      line("#ffd0ab77",1.5,[[-16,9],[2,14,21,6]]);
      if(blind)for(let j=0;j<3;j++)line("#3c201d76",1.1,[[28,4+j*3],[41,6+j*5,48,11+j*6]]);
      const arch=11;
      draw(blind?"#695449":"#311e19",[[-36,-21],[-19,-25-arch,12,-24-arch,24,-28],[39,-23],[10,-25,-9,-22,-35,-14]]);
      for(let i=0;i<30;i++){
        const x=i*2.2-34;
        line(blind?"#b5abaa9a":"#231412a6",1.4,[[x,-19-arch*Math.cos(x/24)],[x+7,-22-arch*Math.cos(x/24)]]);
      }
      c.restore();
    }
    const lipW=44;
    c.save();c.translate(0,mouth);c.scale(lipW/44,.91);
    draw("#733626",[[-44,-1],[-26,-4,-17,-12,-6,-7],[0,-4,7,-8],[20,-11,27,-4,44,-1],[0,6,-44,-1]]);
    draw("#ab6151",[[-44,-1],[-24,17,22,17,44,-1],[0,3,-44,-1]]);
    line("#49201e",2.8,[[-43,-1],[-18,1,-9,-2,0,0],[16,-2,30,2,43,-1]]);
    fade(-4,5,20,4,"#ffd2b9ba");c.restore();
    if(blind){
      fade(0,-81,195,69,"#30140fc9");
      for(let j=0;j<4;j++){
        const y=-46-j*10;
        const wrinkle=[[-94,y+4],[-46,y-10,-30,y+2,-4,y], [36,y-6,44,y-6,81,y-3]];
        line("#51291990",1.7,wrinkle);
        c.save();c.translate(0,1.6);line("#f7bf8b67",1.25,wrinkle);c.restore();
      }
      fade(0,mouth+18,43,10,"#3a1913b8");
      line("#3f1d12a6",2.4,[[-46,mouth+3],[-29,mouth-3,29,mouth-3,46,mouth+3]]);
    }
  }
  for(let i=0;i<1400;i++)oval("#62312027",rand()*260-130,rand()*270-118,rand(),rand());
  c.restore();

  // Combed hair, cap and lamp band.
  area(438,207,425,223,hair);
  if(guard)croppedHair({line,rand,fade});
  else for(let i=0;i<760;i++){
    const x=rand()*440+430;
    if(medic){
      line(i%3?"#dda77724":"#130b0d6a",.45+rand()*1.7,[[x,204],[x+7,262,x-10,318,x+3,432]]);
      continue;
    }
    if(blind){
      const y=190+rand()*162;
      line(i%3?"#efe7e451":"#160e1366",.5+rand()*1.8,[[x,y],[x+12,y+34,x-13,y+70,x-6,y+118]]);
      continue;
    }
    line(i%3?"#ffc69718":"#0f090b8a",.48+rand()*1.35,[[x,204],[x+3,266,x-5,360,x+2,432]]);
  }
  c.restore();
  const hat=runner?hair:medic?"#f1ece5":guard?"#1c2131":"#604c3b";
  area(438,0,425,202,hat);
  fade(620,43,207,143,blind?"#ffebc427":"#ffebc43f");
  if(guard)for(const s of sides){
    line("#251b173f",2,[[650,3],[650+s*119,32,650+s*129,182]]);
    line("#fff4ce3a",1,[[651,3],[651+s*119,32,651+s*129,182]]);
  }
  if(runner){
    fill("#29272d",438,0,425,202);
    for(let x=438;x<864;x+=3)line("#e4d8cd16",.94,[[x,0],[x+13,202]]);
    for(const y of [33,162]){
      fill("#110f17",438,y-3,425,5);
      c.setLineDash([4,3]);line("#aa958885",1.64,[[438,y],[864,y]]);c.setLineDash([]);
    }
  }else if(guard){
    fill("#151416",425,127,460,122);
    fill("#49512c",427,136,451,54);
    line(gold,2,[[430,151],[865,151]]);
  }else if(medic){
    c.save();c.translate(650,98);c.scale(1,2.78);cross(0,0,18);c.restore();
    for(const y of [28,168]){
      line("#867c744f",2,[[458,y],[844,y]]);
      c.setLineDash([2,2]);line("#fffdf7",2,[[458,y+2],[844,y+2]]);c.setLineDash([]);
    }
    for(const s of sides){
      c.save();c.translate(650,0);c.scale(s,1);
      line("#aca298",1.6,[[58,76],[92,111,146,107]]);
      for(let i=0;i<8;i++){
        const x=65+i*10,y=83+i*(6-.4*i);
        for(const sign of sides){
          oval("#b9aea48c",x,y+sign*11,2.9,11,sign*.51);
          oval("#fffaf1c2",x+1,y+sign*11,1.5,10,sign*.51);
        }
      }
      c.restore();
    }
  }else{
    for(const x of [515,583,717,785]){
      line("#20181299",4,[[x,15],[x,137]]);
      for(const d of [-4,4]){
        c.setLineDash([2,2]);line("#dfc89b8a",1.3,[[x+d,16],[x+d,137]]);c.setLineDash([]);
      }
    }
    // Two-tone mountain embroidery and double rows of bill stitching.
    c.save();c.translate(650,18);c.scale(.72,.76);c.translate(-650,-18);
    const peaks=[[619,122],[642,86],[651,101],[659,90],[681,122]];
    draw("#35271f",peaks);line("#382419",3,[...peaks,peaks[0]]);
    draw("#d7aa70",peaks);
    draw("#48423e",[[620,121],[641,97],[649,111],[659,101],[680,121]]);
    line("#efca95",1.4,[[621,119],[642,87],[651,102],[659,91],[680,120]]);
    line("#997a58",1,[[619,122],[681,122]]);
    c.restore();
    for(const y of [181,185,189]){
      line("#2819129a",1.5,[[440,y],[860,y]]);
      c.setLineDash([1,1]);line("#e1ba88ab",1,[[440,y+1],[860,y+1]]);c.setLineDash([]);
    }
  }
  c.restore();

  function weave(x,y,w,h,amount){
    for(let i=0;i<amount;i++){
      const a=x+rand()*w,b=y+rand()*h,d=(rand()-.5)*.5*w;
      line("#1b0f111a",h*.018,[[a,b],[a+d*.6,b+3,a+d,b-7]]);
      line("#ffe9c716",h*.008,[[a,b-3],[a+d*.6,b,a+d,b-10]]);
    }
  }
  for(const back of [false,true]){
    const left=back?438:0,shirt=back?atlas.back:atlas.shirt;
    area(left,439,429,397,fabric);
    fade(left+212,602,221,226,"#fff4cf24");
    fade(left+207,455,136,72,"#24130f97");
    if(!medic)weave(left,699,430,132,27);
    use(shirt);
    if(runner){
      jersey({c,draw,line,fade,text},back);
    }else if(medic){
      if(back){
        line("#8c807874",.85,[[0,166],[0,285]]);
      }else{
        draw(blue,[[-36,152],[36,152],[24,190],[11,206],[-11,206],[-24,190]]);
        draw("#c89070",[[-18,154],[0,193],[18,154]]);
        line("#65858e",1.25,[[-16,162],[5,202]]);
        for(const s of sides){
          line("#8e81765c",.8,[[s*64,181],[s*58,203,s*44,203]]);
          for(let i=0;i<6;i++){
            const x=s*(52-i*1.5),y=187+2.4*i;
            oval("#c1b7ad",x,y,2.2,.89,-s*.85);
            oval("#fffaf2",x,y-.55,2.2,.85,-s*.85);
          }
        }
        fill("#eee8e1",14,222,28,30);cross(28,237,7.6);
        for(const x of [-32,27])fade(x,275,16,18,"#6d56432b");
      }
      fade(0,282,77,6,"#70574359");
    }else if(blind){
      if(!back){
        // Reserve the left edge of this panel for the exposed knitwear.
        fill("#483148",-139,120,90,300);
        fade(-91,216,41,143,"#a275983f");
        fade(-90,155,41,41,"#170e1ca0");
        fill("#362336",-138,377,85,26);
        for(let x=-133;x<-54;x+=2)fill("#af8aaa58",x,377,.7,25);
        line("#10081178",1.4,[[-132,376],[-55,376]]);
        for(const y of [324,352,366])fade(-75,y,25,7,"#0d081c6e");
      }
      const y=back?194:222,x=back?0:55;
      line("#1f130fbe",2.2,[[x-110,y+8],[x,y-5,x+110,y+8]]);
      line("#dab5887a",.95,[[x-110,y+6],[x,y-7,x+110,y+6]]);
      if(back){
        line("#39271d",1.5,[[0,152],[0,402]]);
        fill("#2a1916",-53,327,106,22);fill(fabric,-53,327,106,18);
        for(const y of [329,343])fill("#ddbc8861",-52,y,104,.85);
      }else{
        fade(34,181,45,39,"#241512ee");
        fade(-6,268,11,149,"#190a0777");
        fade(48,259,13,107,"#23130e87");
      }
    }else{
      for(const s of sides){
        const stripes=[[s*76,167],[s*61,264],[s*56,341],[s*53,380]];
        line("#394029",17,stripes);line("#acbf4e",15,stripes);line("#b4b89b",8,stripes);
        line("#e3e6b155",5,stripes);
      }
      if(back){
        fill("#43472f",-114,199,228,22);
        fill("#afbd54",-114,201,228,18);fill("#c1c4aa",-114,205,228,10);
        line("#3c4450",1.2,[[-103,226],[0,222,103,226]]);
      }else{
        fade(0,187,64,33,"#140d12a4");
        for(const s of sides){
          line("#354050",1.4,[[s*7,212],[s*7,381]]);
          const x=s*53-29;
          fill("#435163",x,241,58,65);fill("#556373",x+1,242,56,62);
          line("#33404e",1.4,[[x+2,298],[x+6,303],[x+52,303],[x+56,298]]);
          for(const dx of [22,35])fill("#374355",x+dx,244,1,58);
          draw("#303849",[[x,243],[x+58,243],[x+58,263],[x+28,268],[x,263]]);
          draw("#657486",[[x,242],[x+58,242],[x+58,261],[x+28,265],[x,261]]);
          line("#9b9c9c",.58,[[x+1,259],[x+28,263],[x+57,259]]);
        }
        for(const y of [313,336,361,375])fade(0,y,92,6,"#1d1e2c5d");
      }
    }
    c.restore();
    area(left,841,429,383,blind?fabric:pants);
    for(let i=0;i<18;i++)fade(left+rand()*430,1100,8+rand()*20,306,i%2?"#271d1919":"#f9e1c515");
    use(back?atlas.rear:atlas.seat);
    if(medic){
      fade(0,313,85,17,"#594a3949");
      if(!back){
        for(const x of [-49,49])fade(x,355,39,45,"#56423150");
        line("#9383727d",.92,[[24,354],[24,389],[60,389],[60,351]]);
        line("#fffaf370",.8,[[25,354],[25,388],[60,388]]);
      }else line("#998d858f",1,[[0,317],[0,517]]);
      for(const x of [-49,49]){
        line("#64564970",1.35,[[x*.88,467],[x,511]]);
        line("#fff9ecbd",1.6,[[x*.88+1.6,467],[x+1.6,511]]);
      }
      line("#9b90887f",1,[[-96,497],[0,500,96,497]]);
    }else if(blind){
      line("#34251e",2,[[0,360],[0,610]]);
      line("#b69a7777",1.1,[[-116,596],[116,596]]);
      c.setLineDash([2,1]);line("#d4ae7a80",1,[[-116,600],[116,600]]);c.setLineDash([]);
      for(const s of sides){
        if(!back){
          const pocket=[[s*54,375],[s*56,450],[s*60,457,s*89,457],[s*95,452,s*94,375]];
          line("#241712",3,pocket);line("#997656",.8,pocket);
          fade(s*74,393,29,14,"#110909cd");
        }
        for(let i=0;i<115;i++){
          const x=s*(35+rand()*55),y=550+rand()*57;
          line(i%4?"#dfbd882f":"#200e0cb3",.3+rand(),[[x,y],[x+rand()*2,y+rand()*3]]);
        }
      }
    }else{
      line("#15161b",1.5,[[0,p.hip-28],[0,p.hip+49]]);
      if(back)for(const s of sides)line("#62616a",.8,[[s*18,p.hip-7],[s*21,p.hip+21],[s*45,p.hip+28],[s*58,p.hip+18],[s*59,p.hip-7],[s*18,p.hip-7]]);
    }
    c.restore();
  }
  // Sleeves, trousers, gathered cuffs and boots.
  for(const rear of [false,true]){
    const x=rear?1204:872;
    area(x,0,330,780,skin);
    const cuff=runner?262:medic?295:guard?327:422;
    const sleeve=runner?"#342e2b":medic?blue:fabric;
    use(rear?atlas.sleeve:atlas.arm);
    fill(sleeve,-1.3,120,2.6,cuff-120);
    fill("#1b141549",-1.3,cuff-7,2.6,7);
    fill(runner?"#ca7433":blind?"#312224":medic?"#c2d0cd":"#82929f",-1.3,cuff-10,2.6,1.7);
    if(medic){
      for(const y of [242,254,265]){
        c.save();c.transform(1,9*rand()-4,0,1,0,y);
        fade(0,0,1.13,4.5,"#26334048");fade(0,4,1.33,3,"#e2f6f344");c.restore();
      }
      for(const y of [273,285])fill("#41566465",-1.3,y,2.6,.74);
    }
    if(blind){
      fill("#3e293b",-1.3,417,2.6,25);
      for(let i=-1;i<1;i+=.064)fill("#b190ab68",i,417,.019,21);
      for(const y of [380,397,412]){
        fill("#27170fc2",-1.3,y,2.6,1.6);
        fill("#dcb78089",-1.3,y-1,2.6,.75);
      }
      for(const y of [275,289,307,332]){
        c.save();c.translate(0,y);c.transform(1,(rand()-.5)*22,0,1,0,0);
        fade(0,0,1.2,7,"#210f0dac");fade(0,6,1.2,5,"#d8b5824f");c.restore();
      }
      c.save();c.scale(.028,1);
      oval("#261a18",12,388,5,5);oval("#705d47",12,388,4,4);oval("#34251e",12,388,3,3);
      c.restore();
    }
    if(guard){
      for(const y of [253,276,288]){
        c.save();c.transform(1,y%2?8:-6,0,1,0,y);
        fade(0,0,1.25,6,"#19202e72");fade(0,4,1.2,4,"#dadad339");c.restore();
      }
      fill("#3d4756",-1.3,289,2.6,3);fill("#748495",-1.3,292,2.6,2);
      fill("#475468",-1.3,314,2.6,1.4);
    }
    fade(0,cuff+1,1.7,14,"#32160c94");
    fade(-.39,p.wrist-34,.31,52,"#ffdbad52");
    c.restore();
    area(x,830,330,685,medic?skin:pants);
    if(guard)weave(x,1160,330,281,29);
    use(rear?atlas.calf:atlas.leg);
    if(medic){
      fade(-.27,574,.44,89,"#ffe6c25b");fade(.2,520,1.9,27,"#62291e62");
    }else{
      fill("#06091442",-.92,p.hip,.025,400);
      fill("#d4c4a324",-.88,p.hip,.009,400);
      if(runner){
        for(const y of [523,548,560,623,633,643]){
          c.save();c.transform(1,7*Math.sin(y),0,1,0,y);
          fade(0,0,1.3,6,"#090911a6");fade(0,5,1,5,"#ffe0c134");c.restore();
        }
        fill("#403a37",.993,421,.014,226);
        fill("#38313a",.974,421,.012,226);
        fade(1,485,.33,44,"#111119a4");
      }
      if(guard){
        for(const y of [548,573,617,631,644]){
          c.save();c.transform(1,8*Math.sin(y),0,1,0,y);
          fade(0,0,1.45,5,"#080815ab");fade(0,5,1.1,4,"#dfcbb628");c.restore();
        }
        fill("#12121c", -1.1,547,2.2,1.7);
        fill("#3a3533", -1.1,549,2.2,.7);
        fill("#242022",-1.2,645,2.4,110);
        for(const y of [650,655,696,703])fill("#443932",-1.2,y,2.4,.74);
      }else if(runner){
        fill("#151722",-1.2,647,2.4,23);
        for(let x=-1;x<1;x+=.1)fill("#aea1a733",x,648,.03,17);
        fill(skin,-1.2,666,2.4,59);
        fade(0,666,1.5,9,"#4120189e");
      }else fill("#46392e",-1.2,736,2.4,22);
    }
    c.restore();
  }
  area(872,782,660,44,medic?"#b4a28d":"#242122");
  if(runner)for(let x=875;x<1531;x+=3)fill("#bc967736",x,782,1,44);
  for(const y of [786,808])line("#eee3b051",1.8,[[875,y],[1534,y]]);
  c.restore();
  area(0,1235,430,300,hex(p.shoe));
  if(runner)runnerPrints({c,draw,fill,fade,line,oval,text,rand});
  else{
    fill(medic?"#d4c8bb":"#181613",0,1400,430,147);
    fade(200,1332,142,75,"#f1daba39");
    line("#ffffff44",2,[[58,1374],[216,1391,383,1374]]);
  }
  c.restore();
  const leather=medic?"#bcaa96":blind?"#4b3025":runner?"#46382d":"#201f20";
  area(440,1234,420,300,leather);
  fade(637,1360,187,184,"#f8ddb629");
  if(guard){
    guardPatches({c,fill,oval,draw,line,text,use});
  }else if(medic){
    // Canvas wear, double border and placket shadow. Only the large
    // dressing case carries the embroidered cross on its flap.
    fade(622,1472,227,91,"#49322460");
    fade(650,1282,174,65,"#fff3db63");
    for(let i=0;i<2;i++){
      c.strokeStyle=i?"#ffeddb9f":"#473b2a89";
      c.setLineDash(i?[3,3]:[]);c.lineWidth=2;
      c.strokeRect(502+i*5,1278+i*5,296-i*10,205-i*10);
    }
    c.setLineDash([]);
    for(let i=0;i<150;i++)fade(450+rand()*410,1240+rand()*260,3+rand()*10,8,"#4b36251d");
  }else if(blind){
    fade(665,1349,165,37,"#140709bb");
    for(const s of sides){
      fade(650+s*129,1447,43,58,"#d0925c71");
      fade(650+s*83,1398,22,60,"#1d0a099c");
      line("#321712",3,[[650+s*137,1260],[650+s*141,1442],[650+s*140,1471,650+s*120,1477]]);
    }
    c.setLineDash([4,3]);
    line("#e2b47799",1.3,[[509,1343],[527,1356,643,1356],[773,1356,793,1343]]);
    c.setLineDash([]);
    for(let i=0;i<330;i++){
      const x=rand()*325+489,y=rand()*220+1270;
      line("#f7cd9629",rand()*1.5,[[x,y],[x+rand()*9,y-rand()*6]]);
    }
  }else{
    for(let i=0;i<200;i++)fade(461+rand()*379,1241+rand()*274,6+rand()*19,3+rand()*11,"#29191336");
    for(const y of [1300,1346,1351]){
      fill("#251a19",461,y,385,4);
      c.setLineDash([3,2]);
      line("#bf9f788f",1.5,[[464,y+3],[830,y+3]]);c.setLineDash([]);
    }
    c.setLineDash([4,3]);c.strokeStyle="#b1957480";c.lineWidth=1.8;
    c.strokeRect(508,1289,280,172);
    c.setLineDash([]);
  }
  c.restore();
  // Reproducible weave and weathering independent of gameplay random state.
  c.save();c.globalAlpha=guard?.07:.017;
  for(let j=430;j<1510;j+=3)fill(j%2?"#ffffff":"#100e13",0,j,1536,.8);
  c.globalAlpha=.095;
  for(let j=0;j<5400;j++)oval(j%2?"#ead1ad":"#271d1c",rand()*1536,432+rand()*1060,rand()*2.8,rand()*1.3);
  c.restore();
  weathering(c,canvas.width,rand,!blind);
  fill("#ffffff",1480,1485,56,51);
  return canvas;
}

// Multi-scale wear: coarse sun bleaching beneath the fine grain of the
// canvas, suede and leather. Generated once at the actual atlas resolution.
function weathering(c,width,rand,medic){
  const pixels=c.getImageData(0,0,width,width),data=pixels.data;
  const noise=Float32Array.from({length:65536},()=>rand()-.5);
  function cloud(x,y){
    const i=x|0,j=y|0,u=x-i,v=y-j,k=i+256*j;
    return (noise[k&65535]*(1-u)+noise[(k+1)&65535]*u)*(1-v)
      +(noise[(k+256)&65535]*(1-u)+noise[(k+257)&65535]*u)*v;
  }
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    const face=x<width*.28&&y<width*.28;
    const grain=(rand()-.5)*26+cloud(x*.43,y*.43)*18+cloud(x*.11,y*.11)*15;
    const tone=face?grain*.57:grain+cloud(x*.027,y*.027)*19;
    // Keep the stronger patina on the bags and away from exposed skin.
    const shade=medic?tone*(x>width*.56?.14:y>width*.8?.81:.4):tone;
    data[i]+=shade;data[i+1]+=shade*.91;data[i+2]+=shade*.76;
  }
  c.putImageData(pixels,0,0);
}
