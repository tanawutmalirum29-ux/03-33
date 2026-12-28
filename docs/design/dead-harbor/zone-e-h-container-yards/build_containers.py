from pathlib import Path
import json,html,math
P=Path(__file__).parent
master_path=P.parent/'master'/'harbor-layout.json'
if not master_path.exists():master_path=P.parent/'harbor-master'/'harbor-layout.json'
if not master_path.exists():master_path=P/'harbor-layout.json'
master=json.loads(master_path.read_text())
specs={
'E':dict(title='ลานตู้สินค้าฝั่ง A',ring=[[1.5,1.5],[56,1.5],[56,43],[1.5,43],[1.5,1.5]],routes=[
 ('E-R1',[[1.5,11],[56,11]],'ทางหลักเหนือ'),('E-R2',[[10.5,11],[10.5,43]],'ทางตัดตะวันตก'),
 ('E-R3',[[29,11],[29,36.5],[40,36.5]],'ทางตัดกลาง'),('E-R4',[[40,11],[40,43]],'ทางตัดตะวันออก'),
 ('E-R5',[[10.5,36.5],[29,36.5]],'ทางตัดใต้'),('E-T1',[[10.5,15.25],[29,15.25]],'ตู้เดินทะลุ E04')],
 tunnel=('E04',0),points=[[10.5,11],[29,11],[40,11],[10.5,36.5],[29,36.5],[40,36.5]],
 quest=('P08','ตรวจหมายเลขตู้',[42,9.5])),
'H':dict(title='ลานตู้สินค้าฝั่ง B',ring=[[1.5,1.5],[43.5,1.5],[43.5,28.25],[1.5,28.25],[1.5,1.5]],routes=[
 ('H-R1',[[1.5,10.5],[43.5,10.5]],'ทางหลักเหนือ'),('H-R2',[[10.5,10.5],[10.5,28.25]],'ทางตัดตะวันตก'),
 ('H-R3',[[29,10.5],[29,28.25]],'ทางตัดกลาง'),('H-R4',[[40.5,10.5],[40.5,28.25]],'ทางตัดตะวันออก'),
 ('H-R5',[[10.5,21],[29,21]],'ทางวนกลาง'),('H-T1',[[10.5,25.25],[29,25.25]],'ตู้เดินทะลุ H06')],
 tunnel=('H06',0),points=[[10.5,10.5],[29,10.5],[40.5,10.5],[10.5,21],[29,21]],
 quest=('P17','ตรวจตู้ปริศนา 0333',[20,19.5]))}
def inside(a,b):
 x,z,w,h=a;u,v,s,t=b;return x>=u and z>=v and x+w<=u+s and z+h<=v+t
def overlap(a,b):
 x,z,w,h=a;u,v,s,t=b;return min(x+w,u+s)>max(x,u)+1e-8 and min(z+h,v+t)>max(z,v)+1e-8
def build(zid,spec):
 zone=next(z for z in master['zones'] if z['id']==zid);gx,gz,W,D=zone['rect'];groups=[];units=[]
 for o in master['objects']:
  if o['zone']!=zid or o['kind']!='container_cluster':continue
  x,z,w,d=o['rect'];x-=gx;z-=gz
  angle=o['orientation'];long=w if angle=='E-W' else d;side=d if angle=='E-W' else w
  rows=round(side/2.5);assert abs(side-2.5*rows)<.01
  lengths=[]
  q=long
  while q>0.01:
   k=12 if q>=12 else 6
   assert q>=k and k in [6,12];lengths.append(k);q-=k
  group=dict(id=o['id'],rect_local=[x,z,w,d],rect_global=o['rect'],orientation=angle,stack_levels=o['stack_levels'],feature=o.get('feature'))
  groups.append(group)
  for row in range(rows):
   off=0
   for col,L in enumerate(lengths):
    b=[x+off,z+row*2.5,L,2.5] if angle=='E-W' else [x+row*2.5,z+off,2.5,L]
    tunnel=o['id']==spec['tunnel'][0] and row==spec['tunnel'][1]
    mystery=zid=='H' and o['id']=='H04' and row==1 and col==0
    units.append(dict(id=f'{o["id"]}-{row+1}{col+1}',group=o['id'],rect_local=b,rect_global=[b[0]+gx,b[1]+gz,*b[2:]],length_m=L,width_m=2.5,stack_levels=1 if tunnel or mystery else o['stack_levels'],orientation=angle,walkthrough=tunnel,mystery0333=mystery))
    off+=L
 for i,u in enumerate(units):
  assert inside(u['rect_local'],[0,0,W,D])
  for v in units[i+1:]:assert not overlap(u['rect_local'],v['rect_local']),(u,v)
 # Routes validated with clearance to closed container rectangles and through marked open tunnel.
 # Approx clearance radius 0.9 m; treat open tunnel as passable only along its marked centerline.
 solid=[u['rect_local'] for u in units if not u['walkthrough']]
 def clear(x,z):
  if not(.85<=x<=W-.85 and .85<=z<=D-.85):return False
  return all(not (a-.85<x<a+w+.85 and b-.85<z<b+h+.85) for a,b,w,h in solid)
 def sample(pts):
  for (x,z),(u,v) in zip(pts,pts[1:]):
   steps=max(1,int(math.hypot(u-x,v-z)/.2))
   for n in range(steps+1):
    yield x+(u-x)*n/steps,z+(v-z)*n/steps
 for p in sample(spec['ring']):assert clear(*p),(zid,'ring',p)
 for i,pts,label in spec['routes']:
  for p in sample(pts):assert clear(*p),(zid,i,p)
 return dict(id=zid,title_th=spec['title'],origin_global=[gx,gz],size_m=[W,D],groups=groups,containers=units,perimeter_route_local=spec['ring'],routes=[dict(id=i,points_local=pts,points_global=[[x+gx,z+gz] for x,z in pts],label_th=label,walkthrough=i.endswith('T1')) for i,pts,label in spec['routes']],decision_points_local=spec['points'],quest=dict(id=spec['quest'][0],name_th=spec['quest'][1],point_local=spec['quest'][2],point_global=[spec['quest'][2][0]+gx,spec['quest'][2][1]+gz]),notes_th=['พิกัดกลุ่มตรงผังแม่บทเดิม; ไม่ย้ายขอบเขต','ขนาดตู้แบบเกม 6/12 × 2.5 ม. สูงเสนอ 2.6 ม. ต่อชั้น; ทางเดินทะลุเป็นชั้นเดียวและเปิดปลายทั้งสอง','เส้นทางเป็นแนวกลางทางเดินตัวอย่าง ผ่านการตรวจกรอบตู้และระยะเผื่อ 0.85 ม. ยังไม่ยืนยัน AI/collider/สมดุลไล่ล่าในเกม'])
zones=[build(k,s) for k,s in specs.items()]
plan=dict(schema='03-33.harbor.container-yards.v1',phase='approximate 2D game art and route planning only',coordinate_system='local x east z south; map global = local + zone origin; Three worldX = globalX-120, worldZ=globalZ-90',zones=zones)
P.joinpath('container-yards.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
def render(z):
 W,D=z['size_m'];wid,hei=2040,1540;ox,oy=100,190;S=min(1340/W,1070/D)
 a=[]
 def add(s):a.append(s)
 def rect(x,y,w,d,f,c='none',sw=1,rx=0):add(f'<rect x="{x}" y="{y}" width="{w}" height="{d}" fill="{f}" stroke="{c}" stroke-width="{sw}" rx="{rx}"/>')
 def ln(x,y,u,v,c,sw=1,dash=''):add(f'<line x1="{x}" y1="{y}" x2="{u}" y2="{v}" stroke="{c}" stroke-width="{sw}" '+(f'stroke-dasharray="{dash}"' if dash else '')+'/>')
 def t(x,y,s,size=22,c='#ebf1e8',anchor='start',b=False):add(f'<text x="{x}" y="{y}" font-family="Noto Sans Thai,sans-serif" font-size="{size}" font-weight="{"700" if b else "400"}" fill="{c}" text-anchor="{anchor}">{html.escape(str(s))}</text>')
 def mr(r,f,c='none',sw=1,rx=0):x,z,w,d=r;rect(ox+x*S,oy+z*S,w*S,d*S,f,c,sw,rx)
 def ml(x,z,u,v,c,sw=1,dash=''):ln(ox+x*S,oy+z*S,ox+u*S,oy+v*S,c,sw,dash)
 def mt(x,z,s,size=20,c='#ebf1e8',anchor='middle',b=False):t(ox+x*S,oy+z*S,s,size,c,anchor,b)
 def path(pts,col,sw,dash):add('<polyline points="'+' '.join(f'{ox+x*S},{oy+v*S}' for x,v in pts)+f'" fill="none" stroke="{col}" stroke-width="{sw}" stroke-dasharray="{dash}" stroke-linejoin="round"/>')
 add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {wid} {hei}" width="{wid}" height="{hei}">')
 rect(0,0,wid,hei,'#101f29')
 t(100,51,'03:33 / DEAD HARBOR  ·  ZONE '+z['id'],26,'#a9cbd4',b=True)
 t(100,107,z['title_th']+' · ผังตู้และแนวไล่ล่า',39,b=True)
 t(1440,51,f'{W} × {D} ม.  |  ระดับพื้นเดียว',25,'#a9cbd4','end')
 t(1440,106,'N ↑ เหนือ   ·   ช่องละ 5 ม.',23,'#9ddfbe','end')
 mr([0,0,W,D],'#2b3d42','#b7cad0',2)
 for x in range(0,W+1,5):ml(x,0,x,D,'#516468',.7);mt(x,-.45,x,17,'#b6d2d7')
 for v in range(0,D+1,5):ml(0,v,W,v,'#516468',.7);mt(-.55,v+.15,v,17,'#b6d2d7')
 col={1:'#829d97',2:'#9c8969',3:'#a16e5d'}
 for u in z['containers']:
  r=u['rect_local'];f='#38796b' if u['walkthrough'] else '#8c6c9c' if u['mystery0333'] else col[u['stack_levels']]
  mr(r,f,'#c8d1c5',1.2,2)
  if u['stack_levels']>1:
   x,v,w,d=r;ml(x+.25,v+.25,x+w-.25,v+d-.25,'#c1b6a2',.7)
 # group labels
 for g in z['groups']:
  x,v,w,d=g['rect_local'];mt(x+w/2,v+d/2+.27,g['id'],19,'#f6f3e7',b=True)
 path(z['perimeter_route_local'],'#8ca1ae',3.5,'10 9')
 for r in z['routes']:path(r['points_local'],'#8ee4b0' if r['walkthrough'] else '#70bddd',5 if r['walkthrough'] else 3.7,'8 7')
 for i,(x,v) in enumerate(z['decision_points_local'],1):
  add(f'<circle cx="{ox+x*S}" cy="{oy+v*S}" r="11" fill="#e5b757" stroke="#e8d090" stroke-width="1.5"/>')
  mt(x,v+.21,i,14,'#273136',b=True)
 q=z['quest'];x,v=q['point_local'];add(f'<circle cx="{ox+x*S}" cy="{oy+v*S}" r="14" fill="#6b529c" stroke="#e4cfff" stroke-width="2"/>');mt(x,v+.24,q['id'],13,'#fff',b=True)
 # sidebar
 sx=1480;rect(sx,190,525,1060,'#192e38','#47636e',2,15)
 t(sx+23,234,'รายการกลุ่มตู้',27,b=True)
 y=284
 for g in z['groups']:
  x,v,w,d=g['rect_local'];rect(sx+25,y-20,26,26,col[g['stack_levels']],'#d9dfd1',1,3)
  t(sx+65,y,g['id']+'  '+g['orientation']+'  ·  '+str(g['stack_levels'])+' ชั้น',22,b=True)
  t(sx+65,y+28,f'X {x:g} Z {v:g} · {w:g} × {d:g} ม.',18,'#bcd4d8')
  y+=74
 t(sx+25,y+10,'ตู้และจุดสำคัญ',25,'#a0dfc1',b=True)
 t(sx+25,y+51,str(len(z['containers']))+' ตู้ฐาน (จองแยกใบ)',20)
 t(sx+25,y+90,'ตู้ทะลุ: '+', '.join(x['id'] for x in z['containers'] if x['walkthrough']),20,'#8ee4b0')
 t(sx+25,y+128,q['id']+' '+q['name_th'],20,'#dbc5f9')
 y+=175;t(sx+25,y,'สัญลักษณ์',24,b=True)
 for j,(c,label) in enumerate([('#70bddd','แนวทางเดินหลัก/ทางตัด'),('#8ca1ae','แนวเดินรอบนอก'),('#8ee4b0','ตู้เดินทะลุ'),('#e5b757','จุดตัดสินใจ')]):
  yy=y+32+j*40;rect(sx+25,yy,30,18,c);t(sx+65,yy+17,label,20)
 # footer below map
 by=oy+D*S
 t(100,max(by+58,1288),f'พิกัดท้องถิ่น (0,0) = ผังใหญ่ ({z["origin_global"][0]}, {z["origin_global"][1]}) · หน่วยเมตร',24,b=True)
 t(100,max(by+103,1332),'ตู้ใช้กรอบกลุ่มเดิม · 6/12 × 2.5 ม. · ตู้ทะลุเปิดสองด้านและอยู่ชั้นเดียว',22,'#bcd8d9')
 t(100,max(by+153,1382),'แนววิ่งผ่านตรวจกรอบและระยะเผื่อ 0.85 ม. เบื้องต้น; ยังไม่ทดสอบ collider หรือ AI ในเกม',21,'#94b7bf')
 add('</svg>');P.joinpath('yard-'+z['id'].lower()+'.svg').write_text('\n'.join(a))
for z in zones:render(z)
print([(z['id'],len(z['groups']),len(z['containers']),len(z['routes'])) for z in zones])
