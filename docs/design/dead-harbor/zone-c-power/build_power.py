from pathlib import Path
import json,html
P=Path(__file__).parent
# Local envelope: x east, z south. Master C origin (125,20).
rooms=[('C1','ห้องเครื่องกำเนิดไฟ',[.35,.35,12.4,12.05],'P03 / P04 · ซ่อมเครื่องและเติมเชื้อเพลิง'),
       ('C2','ห้องตู้ควบคุมระบบไฟ',[17.25,.35,12.4,12.05],'P05 · เปิดระบบจ่ายไฟ'),
       ('C3','ห้องอะไหล่',[.35,12.65,12.4,9.0],'ชั้นเครื่องมือและอะไหล่'),
       ('C4','ห้องแบตเตอรี่',[17.25,12.65,12.4,9.0],'อุปกรณ์สำรองไฟและตรวจสถานะ')]
corridor=[13, .35, 4,21.3]
doors=[
('D1','ประตูหน้าเหนือ',[15,0],3.5,'N','H','ภายนอกเหนือ'),
('D2','ประตูหลังใต้',[15,22],3.5,'S','H','ถนน R02'),
('D3','ห้องเครื่อง',[12.875,7],2.4,'E','C1','H'),
('D4','ห้องควบคุม',[17.125,7],2.4,'W','C2','H'),
('D5','ห้องอะไหล่',[12.875,17],1.8,'E','C3','H'),
('D6','ห้องแบตเตอรี่',[17.125,17],1.8,'W','C4','H')]
walls=[('N',[0,0],[30,0],.35),('S',[0,22],[30,22],.35),('W',[0,0],[0,22],.35),('E',[30,0],[30,22],.35),
       ('left corridor',[12.875,0],[12.875,22],.25),('right corridor',[17.125,0],[17.125,22],.25),
       ('left partition',[0,12.525],[12.875,12.525],.25),('right partition',[17.125,12.525],[30,12.525],.25)]
props=[
('C1-01','C1','เครื่องกำเนิดไฟหลัก',[2,2.4,6.2,3.9],'generator'),
('C1-02','C1','แผงซ่อมเครื่อง P03',[2.4,8.65,3.5,1.1],'console'),
('C1-03','C1','จุดเติมเชื้อเพลิง P04',[8.9,2.1,2.6,1.7],'fuel'),
('C1-04','C1','ตู้เครื่องมือ',[.8,10.6,3.4,.7],'shelf'),
('C2-01','C2','ตู้วงจร 1 · ไฟส่วนกลาง',[18.2,2.5,2.9,3.5],'switch'),
('C2-02','C2','ตู้วงจร 2 · โกดังและตู้สินค้า',[22.35,2.5,2.9,3.5],'switch'),
('C2-03','C2','ตู้วงจร 3 · ท่าเทียบเรือ',[26.5,2.5,2.4,3.5],'switch'),
('C2-04','C2','แผงควบคุมหลัก P05',[22.3,9.5,4.2,1.1],'console'),
('C3-01','C3','ชั้นอะไหล่ 1',[1,13.5,7.4,.9],'shelf'),
('C3-02','C3','ชั้นอะไหล่ 2',[1,20.1,7.4,.9],'shelf'),
('C3-03','C3','โต๊ะซ่อม',[2.5,16.3,3.4,1.1],'console'),
('C3-04','C3','ลังอะไหล่',[8.7,19.2,2.3,1.5],'shelf'),
('C4-01','C4','แถวแบตเตอรี่สำรอง A',[18.3,13.5,4.1,1.5],'battery'),
('C4-02','C4','แถวแบตเตอรี่สำรอง B',[24.2,13.5,4.4,1.5],'battery'),
('C4-03','C4','ชั้นอุปกรณ์สำรอง',[18.9,20.15,4.5,.9],'shelf'),
('C4-04','C4','ตู้แสดงสถานะ',[26.6,19.3,2.1,1.5],'console')]
def inside(a,b):
 x,z,w,d=a;u,v,s,t=b;return x>=u and z>=v and x+w<=u+s and z+d<=v+t
def overlap(a,b):
 x,z,w,d=a;u,v,s,t=b;return min(x+w,u+s)>max(x,u)+1e-8 and min(z+d,v+t)>max(z,v)+1e-8
def glob(r):return [r[0]+125,r[1]+20,*r[2:]]
for i,p in enumerate(props):
 assert inside(p[3],next(r[2] for r in rooms if r[0]==p[1])),p
 assert not overlap(p[3],corridor),p
 for q in props[i+1:]:assert not overlap(p[3],q[3]),(p,q)
# Exact north/south openings match master C; room doors have approach clearance.
assert [doors[0][2][0]+125,doors[0][2][1]+20]==[140,20]
assert [doors[1][2][0]+125,doors[1][2][1]+20]==[140,42]
plan=dict(schema='03-33.harbor.power-plan.v1',phase='2D approximate game-art layout only',zone='C',origin_global=[125,20],size_m=[30,22],level_y=0,wall_height_suggested_m=4.0,coord='Local X east, Z south; globalMapX=local+125, globalMapZ=local+20; Three worldX=mapX-120, worldZ=mapZ-90',rooms=[dict(id=i,name_th=n,rect_local=r,rect_global=glob(r),purpose=q) for i,n,r,q in rooms],corridor=dict(id='H',rect_local=corridor,rect_global=glob(corridor)),doors=[dict(id=i,name_th=n,point_local=p,point_global=[p[0]+125,p[1]+20],width_m=w,side=s,connects=[fr,to]) for i,n,p,w,s,fr,to in doors],walls=[dict(id=i,start_local=a,end_local=b,thickness_m=t) for i,a,b,t in walls],props=[dict(id=i,room=r,name_th=n,rect_local=b,rect_global=glob(b),type=t) for i,r,n,b,t in props],circuits=[dict(id=1,prop='C2-01',zones_th='ส่วนกลาง'),dict(id=2,prop='C2-02',zones_th='โกดังและลานตู้สินค้า'),dict(id=3,prop='C2-03',zones_th='ระบบท่าเทียบเรือ')],notes_th=['ประตูหน้าและหลังเชื่อมตรงด้วยทางเดินกว้าง 4 เมตร ห้ามวางพร็อพขวาง','ภารกิจ P03/P04 ที่ห้องเครื่อง, P05 ที่ห้องควบคุม แผนผังเป็นพร็อพเกม ไม่ใช่แบบวงจรไฟฟ้าจริง','ไม่สร้าง 3D ไม่แก้ระบบไฟหรือมินิเกม ยังไม่ทดสอบ collider'])
P.joinpath('power-layout.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
W,H=2020,1360;ox,oy,S=105,185,43
a=[]
def add(s):a.append(s)
def rect(x,y,w,h,f,c='none',sw=1,rx=0):add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}" stroke="{c}" stroke-width="{sw}" rx="{rx}"/>')
def ln(x,y,u,v,c,sw=1,dash=''):add(f'<line x1="{x}" y1="{y}" x2="{u}" y2="{v}" stroke="{c}" stroke-width="{sw}" '+(f'stroke-dasharray="{dash}"' if dash else '')+'/>')
def t(x,y,s,size=22,c='#e9f0ea',anchor='start',bold=False):add(f'<text x="{x}" y="{y}" font-family="Noto Sans Thai,sans-serif" font-size="{size}" font-weight="{"700" if bold else "400"}" fill="{c}" text-anchor="{anchor}">{html.escape(str(s))}</text>')
def mr(r,f,c='none',sw=1,rx=0):x,z,w,d=r;rect(ox+x*S,oy+z*S,w*S,d*S,f,c,sw,rx)
def ml(x,z,u,v,c,w=1,dash=''):ln(ox+x*S,oy+z*S,ox+u*S,oy+v*S,c,w,dash)
def mt(x,z,s,size=20,c='#ebf3e8',anchor='middle',b=False):t(ox+x*S,oy+z*S,s,size,c,anchor,b)
add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
rect(0,0,W,H,'#101f29')
t(105,52,'03:33 / DEAD HARBOR  ·  ZONE C',27,'#a9cbd4',bold=True)
t(105,106,'อาคารระบบไฟฟ้า · ผังภายในโดยประมาณ',39,bold=True)
t(1395,52,'30 × 22 ม.  |  1 ชั้น',25,'#a9cbd4','end')
t(1395,106,'N ↑ เหนือ  ·  ช่องละ 2 ม.',23,'#9ddfbe','end')
mr([0,0,30,22],'#28393e')
for i,n,b,q in rooms:mr(b,'#48483b' if i in ['C1','C2'] else '#354750')
mr(corridor,'#243e46')
for x in range(0,31,2):ml(x,0,x,22,'#57656a',.8);mt(x,-.3,x,17,'#b8d2d6')
for z in range(0,23,2):ml(0,z,30,z,'#57656a',.8);mt(-.44,z+.14,z,17,'#b8d2d6')
colors={'generator':'#78917e','console':'#65a2a1','fuel':'#aa9671','switch':'#788f9e','shelf':'#a69376','battery':'#777c9b'}
for id,room,name,b,k in props:
 mr(b,colors[k],'#c9d3cf',1.5,5);x,z,w,d=b
 # visual texture for equipment categories
 if k=='generator':
  for ix in range(5):mr([x+.5+ix*1.1,z+.5,.38,d-1],'#384f47')
 if k=='switch':
  add(f'<circle cx="{ox+(x+w/2)*S}" cy="{oy+(z+.62)*S}" r="9" fill="#d98571"/>')
 if k=='battery':
  for ix in range(4):mr([x+.2+ix*(w-.4)/4,z+.3,(w-.5)/4-.1,d-.6],'#4a536f')
 mt(x+w/2,z+d/2+.12,id.split('-')[-1],16,'#15252d',b=True)
for wid,a1,b1,th in walls:
 vert=a1[0]==b1[0];f=a1[0] if vert else a1[1];lo=a1[1] if vert else a1[0];hi=b1[1] if vert else b1[0];g=[]
 for d,n,p,w,s,fr,to in doors:
  if (s in ['E','W'])==vert and abs((p[0] if vert else p[1])-f)<.00001:
   c=p[1] if vert else p[0]
   if lo<=c<=hi:g.append((max(lo,c-w/2),min(hi,c+w/2)))
 cur=lo
 for st,en in sorted(g)+[(hi,hi)]:
  if st>cur:
   if vert:ml(f,cur,f,st,'#e7e7d7',th*S)
   else:ml(cur,f,st,f,'#e7e7d7',th*S)
  cur=en
for d,n,p,w,s,fr,to in doors:
 x,z=p
 if s in ['E','W']:ml(x,z-w/2,x,z+w/2,'#72e4b6',7)
 else:ml(x-w/2,z,x+w/2,z,'#72e4b6',7)
 if d=='D1':mt(x,z-.7,'ประตูหน้า 3.5 ม.',19,'#8fe7be',b=True)
 elif d=='D2':mt(x,z+.8,'ประตูหลัง 3.5 ม.',19,'#8fe7be',b=True)
 else:mt(x+(.35 if s=='E' else -.35),z+.13,d,16,'#acebcc',b=True)
# Corridor arrows and labels
ml(15,.7,15,5.1,'#73d7aa',3,'8 8');ml(15,11.5,15,21.2,'#73d7aa',3,'8 8')
mt(15,9,'ทางเดิน',20,'#b4edd3',b=True);mt(15,9.8,'4 ม.',19,'#b4edd3',b=True)
for id,n,b,q in rooms:
 x,z,w,d=b;zlabel=7.45 if id in ['C1','C2'] else 18.2 if id=='C3' else 17.1
 mt(x+w/2,zlabel,id+'  '+n,24,'#f2f4e8',b=True)
 if id=='C1':mt(x+w/2,zlabel+.65,'P03 / P04',18,'#bcd9d5')
 if id=='C2':mt(x+w/2,zlabel+.65,'P05',18,'#bcd9d5')
# Add room labels directly by circuit equipment
for x,n in [(19.65,'วงจร 1'),(23.8,'วงจร 2'),(27.7,'วงจร 3')]:mt(x,6.55,n,17,'#d6dccc')
# sidebar
sx=1442;rect(sx,181,540,989,'#192e38','#47636e',2,15)
t(sx+25,225,'ห้องและการใช้งาน',28,bold=True)
y=277
for id,n,b,q in rooms:
 t(sx+30,y,id+'  '+n,24,'#9fe1c1',bold=True)
 t(sx+30,y+29,f'{b[2]:.2f} × {b[3]:.2f} ม.',19,'#bcd8db')
 t(sx+30,y+55,q,18,'#d6e4df')
 ln(sx+26,y+70,sx+514,y+70,'#3c5460',1);y+=91
t(sx+25,y+22,'วงจรระบบไฟในเกม',25,'#9fe1c1',bold=True)
for j,name in enumerate(['01  ไฟพื้นที่ส่วนกลาง','02  ไฟโกดังและลานตู้สินค้า','03  ไฟระบบท่าเทียบเรือ']):
 t(sx+30,y+64+j*42,name,21)
y+=215
t(sx+25,y,'ประตูเดิมจากผังแม่บท',25,'#9fe1c1',bold=True)
t(sx+30,y+42,'D1 · เหนือ',20);t(sx+510,y+42,'(140, 20)',19,'#b7d6dc','end')
t(sx+30,y+80,'D2 · ใต้',20);t(sx+510,y+80,'(140, 42)',19,'#b7d6dc','end')
y+=125;t(sx+25,y,'สัญลักษณ์',23,bold=True)
for j,(col,label) in enumerate([('#72e4b6','ประตู'),('#78917e','เครื่องกำเนิด'),('#788f9e','ตู้ควบคุม'),('#777c9b','แบตเตอรี่'),('#65a2a1','โต๊ะ/แผงงาน'),('#a69376','ชั้น/อะไหล่')]):
 xx=sx+28+(j%2)*250;yy=y+19+(j//2)*37;rect(xx,yy,28,18,col);t(xx+37,yy+17,label,18)
t(105,1185,'พิกัดท้องถิ่น X → ตะวันออก / Z ↓ ใต้ · จุด (0,0) = ผังใหญ่ (125,20)',23,bold=True)
t(105,1226,'ประตูหน้า–หลังเชื่อมตรง · ทางเดินกลางโล่ง 4 ม. · ห้องแยก 4 ห้อง · ไม่วางของขวางประตู',21,'#b9d7d9')
t(105,1276,'ผังสำหรับ AI ปั้นฉากเกมเท่านั้น · JSON มีพิกัดห้อง ประตู ผนังและพร็อพ · ไม่ใช่แบบระบบไฟฟ้าจริง',20,'#95b9c1')
add('</svg>');P.joinpath('power-plan.svg').write_text('\n'.join(a))
print('validated',len(rooms),'rooms',len(doors),'doors',len(props),'props')
