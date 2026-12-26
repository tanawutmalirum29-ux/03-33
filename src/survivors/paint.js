// Pixel-free inputs: all paint is constructed from the tailoring measurements,
// paths and seeded brush marks. The game and the GLB exporter share this file.
import { layout, size } from "./layout.js";
import { patterns } from "./patterns.js";

const hex=n=>"#"+n.toString(16).padStart(6,"0");
const ink="#251b1b",gold="#c7a566",cream="#e9dfce",blue="#91acb4",red="#ad3431";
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
  const mouth=(p.lip-p.eye)*127/p.temple,nose=(p.nose-p.eye)*127/p.temple;
  fade(0,-26,173,206,medic?"#ffdfb77a":"#ffc18a68");
  fade(0,-133,176,76,"#371813be");
  fade(0,mouth+52,124,32,"#491f1dab");
  fade(0,mouth+25,54,27,"#ffcf9a66");
  fade(0,nose+10,41,17,"#431614ac");
  fade(0,nose-27,15,63,"#ffdcaf88");
  for(const s of sides){
    c.save();c.scale(s,1);
    fade(136,52,50,146,"#4a2323ba");
    fade(87,44,53,24,"#ffd6a578");
    fade(86,63,62,42,medic?"#c24a476f":"#983c3057");
    fade(73,85,39,38,"#4d211843");
    fade(22,nose-28,15,47,"#64352c8a");
    fade(19,nose,13,10,"#ffdcbb85");
    oval("#51231f",15,nose+4,6.5,2.9,-.19);
    line("#67332696",1.5,[[23,nose+4],[32,nose,23,nose-9]]);
    if(guard||blind){
      line("#51281d82",1.6,[[29,nose+2],[52,nose+19,58,mouth+18]]);
      fade(48,mouth+26,42,34,"#29232468");
      for(let i=0;i<450;i++)oval("#1e16144d",rand()*94,mouth+rand()*44,.8,1);
    }
    fade(59,-2,62,34,"#3d1716ca");
    fade(61,10,42,17,"#8d43396e");
    const cx=60,slant=runner?5:guard?1:3;
    c.translate(cx,0);c.rotate(-slant*.018);
    const height=medic?12:guard?8:10;
    const outline=[[-28,2],[-14,-height*1.56,13,-height*1.2,29,-1],[11,height, -11,height,-28,2]];
    draw("#d7c0a4",outline);
    c.save();path(outline);c.clip();
    oval("#251515",-2,0,12.7,13.4);
    oval("#573525",-2,.3,10,11);
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      line("#ab73436b",.68,[[-2+Math.cos(a)*6,Math.sin(a)*6],[-2+Math.cos(a)*10,Math.sin(a)*10]]);
    }
    oval("#120f0f",-2,0,6.8,7.6);
    oval("#fff8da",-2-4*s,-3,2.5,2.5);oval("#f3b687ad",3,3,1.3,1);
    c.restore();
    line("#301819",3.1,outline.slice(0,2));
    line("#633a30",1.3,[[29,-1],[11,height,-11,height,-28,2]]);
    line("#673322aa",1.6,[[-24,-6],[-5,-height-11,14,-height-5,27,-5]]);
    line("#ffd0ab77",1.5,[[-16,9],[2,14,21,6]]);
    if(blind||guard)for(let j=0;j<3;j++)line("#3c201d76",1.1,[[28,4+j*3],[41,6+j*5,48,11+j*6]]);
    const arch=guard?6:11;
    draw(blind?"#695449":"#311e19",[[-36,-21],[-19,-25-arch,12,-24-arch,24,-28],[39,-23],[10,-25,-9,-22,-35,-14]]);
    for(let i=0;i<30;i++){
      const x=i*2.2-34;
      line(blind?"#b5abaa9a":"#231412a6",1.4,[[x,-19-arch*Math.cos(x/24)],[x+7,-22-arch*Math.cos(x/24)]]);
    }
    c.restore();
  }
  const lipW=guard?49:44;
  c.save();c.translate(0,mouth);c.scale(lipW/44,medic?1.05:.91);
  draw(medic?"#9d4440":"#733626",[[-44,-1],[-26,-4,-17,-12,-6,-7],[0,-4,7,-8],[20,-11,27,-4,44,-1],[0,6,-44,-1]]);
  draw(medic?"#c67262":"#ab6151",[[-44,-1],[-24,17,22,17,44,-1],[0,3,-44,-1]]);
  line("#49201e",2.8,[[-43,medic?-4:-1],[-18,1,-9,-2,0,0],[16,-2,30,2,43,medic?-4:-1]]);
  fade(-4,5,20,4,"#ffd2b9ba");c.restore();
  if(blind)for(let j=0;j<4;j++)line("#572f2277",1.5,[[-70,-57-j*9],[2,-50-j*10,69,-60-j*9]]);
  for(let i=0;i<1400;i++)oval("#62312027",rand()*260-130,rand()*270-118,rand(),rand());
  c.restore();

  // Combed hair, cap and lamp band.
  area(438,207,425,223,hair);
  for(let i=0;i<760;i++){
    const x=rand()*440+430;
    line(i%3?"#fbd5a721":"#130b0d55",.45+rand()*2,[[x,204],[x-35,266,x+27,360,x+6,432]]);
  }
  c.restore();
  const hat=runner?hair:medic?"#f1ece5":guard?"#1c2131":"#69513a";
  area(438,0,425,202,hat);
  fade(620,43,207,143,"#ffebc43f");
  for(const s of sides){
    line("#251b173f",2,[[650,3],[650+s*119,32,650+s*129,182]]);
    line("#fff4ce3a",1,[[651,3],[651+s*119,32,651+s*129,182]]);
  }
  if(runner||guard){
    fill("#151416",425,guard?127:90,460,122);
    fill(guard?"#49512c":"#302d30",427,guard?136:101,451,54);
    line(guard?gold:"#84736a",2,[[430,151],[865,151]]);
  }else if(medic){
    cross(650,78,31);
    for(const s of sides)for(let i=0;i<7;i++)oval("#c7bdb160",650+s*(83+i*10),91+i*8,4,10,-s*.55);
  }else{
    line("#ccad79",5,[[587,92],[630,52],[649,72],[673,52],[707,92]]);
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
    weave(left,699,430,132,27);
    use(shirt);
    if(runner){
      for(const s of sides){
        draw("#362e2c",[[s*26,161],[s*31,187],[s*57,193,s*53,240],[s*42,320],[s*58,380],[s*101,382],[s*100,160]]);
        line(cream,1.2,[[s*30,187],[s*57,193,s*53,240],[s*43,316],[s*56,362]]);
      }
      line("#382a26",6,[[-32,176],[0,216,32,176]]);
      if(!back){
        fill("#664233",-34,259,68,50);fill("#ecd7b5",-33,270,66,27);
        text("03:33",0,290,19,ink);text("THAI  DORMITORY",0,305,4.5,cream);
        line("#632e1c",1.3,[[22,222],[30,216],[37,222],[31,219],[24,224]]);
        text("RUN",30,228,4.3,"#692b19");
      }
    }else if(medic){
      if(back){
        for(const s of sides){
          line("#9a9289",13,[[s*46,163],[-s*29,290]]);
          line("#eee8df",11,[[s*46,163],[-s*29,290]]);
        }
      }else{
        draw(blue,[[-42,153],[42,153],[17,207],[-17,207]]);
        draw("#b27c5d",[[-20,154],[0,197],[20,154]]);
        for(const s of sides)line("#66868e",1,[[s*19,159],[s*33,189],[s*16,183],[0,198]]);
        line(blue,5,[[-48,211],[0,204,48,211]]);
        fill("#f2ece4",15,222,28,30);cross(29,237,8);
      }
      fill("#c4bcb1",-68,280,136,17);fill("#eee8de",-69,282,138,13);
    }else if(blind){
      if(!back){
        draw("#51374a",[[-40,105],[40,105],[18,254],[23,420],[-24,420],[-21,254]]);
        for(const s of sides){
          draw("#765b45",[[s*28,142],[s*76,181],[s*47,175],[s*21,250]]);
          line("#b19069",1.8,[[s*28,142],[s*76,181],[s*47,175],[s*21,250],[s*23,411]]);
        }
      }else line("#423125",2,[[0,127],[0,410]]);
      const d=back?1:-1;
      line("#371f17",16,[[d*67,147],[-d*75,402]]);
      line("#70503a",12,[[d*67,147],[-d*75,402]]);
      line("#b18960",.8,[[d*62,147],[-d*80,402]]);
    }else{
      for(const s of sides){
        const stripes=[[s*73,166],[s*61,279],[s*55,386]];
        line("#4f5832",19,stripes);line("#c2cc64",16,stripes);line("#d2d5b3",8,stripes);
      }
      if(back){
        fill("#c0ca65",-115,203,230,20);fill("#cdceb1",-115,208,230,10);
      }else{
        draw("#202331",[[-33,149],[33,149],[0,209]]);
        line("#374053",2,[[0,209],[0,380]]);
        for(const s of sides){
          const x=s*55-27;
          fill("#415062",x,244,54,61);fill("#596777",x+1,245,52,58);fill("#687484",x,244,54,17);
          oval("#694c35",s*56,257,4,4);
          fill("#1d2637",x,217,54,19);
        }
        text("SECURITY",55,229,8,gold);text("03 · 33",-55,229,7,cream);
        fill("#d8d9d6",20,247,29,45);fill("#a5bbcd",23,253,23,25);
        oval("#a27050",34,263,5,7);oval("#291c16",34,259,6,3);
        fill("#3b495e",27,270,15,7);text("ID 0333",34,286,4,ink);
      }
    }
    c.restore();
    area(left,841,429,383,blind?fabric:pants);
    for(let i=0;i<18;i++)fade(left+rand()*430,1100,8+rand()*20,306,i%2?"#271d1919":"#f9e1c515");
    use(back?atlas.rear:atlas.seat);
    if(medic){
      if(!back){
        fill("#ebe5db",-76,294,152,168);
        line(blue,12,[[-77,460],[0,472,77,460]]);
      }
      line("#91877c",1,[[-97,497],[0,506,97,497]]);
    }else if(blind){
      line("#34251e",2,[[0,360],[0,610]]);
      line("#87664c",2,[[-116,596],[116,596]]);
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
    if(guard){
      c.save();c.scale(.028,1);
      draw("#202b41",[[-12,219],[12,219],[10,241],[0,248],[-10,241]]);
      line(gold,1,[[-12,219],[12,219],[10,241],[0,248],[-10,241],[-12,219]]);
      oval(gold,0,233,5,6);c.restore();
    }
    fade(0,cuff+1,1.7,14,"#32160c94");
    fade(-.39,p.wrist-34,.31,52,"#ffdbad52");
    c.restore();
    area(x,830,330,685,medic?skin:pants);
    if(!medic)weave(x,1160,330,281,29);
    use(rear?atlas.calf:atlas.leg);
    if(medic){
      fade(-.27,574,.44,89,"#ffe6c25b");fade(.2,520,1.9,27,"#62291e62");
    }else{
      fill("#06091442",-.92,p.hip,.025,400);
      fill("#d4c4a324",-.88,p.hip,.009,400);
      if(guard||runner){
        const y=runner?449:474;
        fill("#ffffff0d",-.69,y,1.38,58);
        fill("#0809169a",-.79,y-.6,1.58,16);
        fill("#393948",-.79,y,1.58,12);
        fill("#ffffff25",-.79,y+10,1.58,1);
      }
      if(guard){
        fill("#1a1818",-1.2,646,2.4,110);
        fill("#363333",-1.2,652,2.4,9);
        if(!rear){
          c.save();c.scale(.03,1);
          for(let y=663;y<714;y+=9)for(const s of sides){
            line("#514837",2,[[s*13,y],[-s*13,y+8]]);oval("#8a7a65",s*13,y,1.8,2);
          }
          c.restore();
        }
      }else if(runner){
        fill("#151722",-1.2,647,2.4,23);
        fill(skin,-1.2,666,2.4,59);
      }else fill("#46392e",-1.2,736,2.4,22);
    }
    c.restore();
  }
  area(872,782,660,44,medic?"#ac9277":"#242122");
  for(const y of [786,808])line("#eee3b051",1.8,[[875,y],[1534,y]]);
  c.restore();
  area(0,1235,430,300,hex(p.shoe));
  fill(runner?"#f2dcb8":medic?"#d4c8bb":"#181613",0,1400,430,147);
  fade(200,1332,142,75,"#f1daba39");
  line("#ffffff44",2,[[58,1374],[216,1391,383,1374]]);
  c.restore();
  const leather=medic?"#b09b82":blind?"#4b3025":runner?"#46382d":"#201f20";
  area(440,1234,420,300,leather);
  fade(637,1360,187,184,"#f8ddb629");
  fill("#07060777",449,1360,402,16);
  for(let i=0;i<2;i++){
    c.strokeStyle=i?"#d0ad7770":"#190d0b86";c.lineWidth=3;c.setLineDash(i?[6,4]:[]);
    c.strokeRect(501+i*7,1274+i*6,298-i*14,210-i*12);
  }
  c.setLineDash([]);
  if(medic)cross(650,1318,33);
  if(guard)for(let i=0;i<6;i++)fill("#0b0a0a",563,1312+10*i,173,5);
  for(const x of blind?[565,735]:[650]){
    fill("#251a15",x-14,1362,28,99);fill("#8d704c",x-15,1398,30,22);
    fill("#43302a",x-9,1402,18,14);
  }
  c.restore();
  // Reproducible weave and weathering independent of gameplay random state.
  c.save();c.globalAlpha=.07;
  for(let j=430;j<1510;j+=3)fill(j%2?"#ffffff":"#100e13",0,j,1536,.8);
  c.globalAlpha=.095;
  for(let j=0;j<5400;j++)oval(j%2?"#ead1ad":"#271d1c",rand()*1536,432+rand()*1060,rand()*2.8,rand()*1.3);
  c.restore();
  fill("#ffffff",1480,1485,56,51);
  return canvas;
}
