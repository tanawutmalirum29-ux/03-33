from pathlib import Path
import json, html
P=Path(__file__).parent
rooms=[
 ('A1','ห้อง CCTV',[.35,.35,7.9,8.55],'P07 / P16'),
 ('A2','ห้องเอกสาร',[8.5,.35,6.65,8.55],'P06 / P21'),
 ('A3','ห้องผู้จัดการ',[18.85,.35,14.8,8.55],'P10'),
 ('A4','ห้องวิทยุ',[.35,13.1,10.05,8.55],'P22 / P23 / P24'),
 ('A5','ประชาสัมพันธ์',[10.65,13.1,12.7,8.55],'ทางเข้าสำหรับบุคคลทั่วไป'),
 ('A6','ห้องพักพนักงาน',[23.6,13.1,10.05,8.55],'จุดพักและหลบสายตา')]
corridors=[('H1',[.35,9.15,33.3,3.7]),('H2',[15.4,.35,3.2,8.8])]
doors=[
 ('D1','ภายนอกเหนือ','N',[17,0],3,'H2','ถนนด้านเหนือ'),
 ('D2','ภายนอกตะวันออก','E',[34,11],3,'H1','ทางเชื่อม A–B'),
 ('D3','ภายนอกใต้','S',[17,22],3,'A5','ถนน R02'),
 ('D4','CCTV','S',[4.3,9.025],1.8,'A1','H1'),
 ('D5','เอกสาร','S',[11.7,9.025],1.8,'A2','H1'),
 ('D6','ผู้จัดการ','S',[26.1,9.025],1.8,'A3','H1'),
 ('D7','วิทยุ','N',[5.2,12.975],1.8,'A4','H1'),
 ('D8','ประชาสัมพันธ์','N',[17,12.975],2.6,'A5','H1'),
 ('D9','พักพนักงาน','N',[28.7,12.975],1.8,'A6','H1'),
 ('D10','ทางเชื่อมเจ้าหน้าที่','E',[8.375,5.5],1.6,'A1','A2')]
# Wall lines are centre lines; door gaps are cut precisely. All x/z coordinates local.
walls=[('outer N',[0,0],[34,0],.35),('outer S',[0,22],[34,22],.35),('outer W',[0,0],[0,22],.35),('outer E',[34,0],[34,22],.35),
 ('north corridor',[0,9.025],[15.4,9.025],.25),('north corridor 2',[18.6,9.025],[34,9.025],.25),('south corridor',[0,12.975],[34,12.975],.25),
 ('CCTV/archive',[8.375,0],[8.375,9.025],.25),('archive/vestibule',[15.275,0],[15.275,9.025],.25),('vestibule/manager',[18.725,0],[18.725,9.025],.25),
 ('radio/reception',[10.525,12.975],[10.525,22],.25),('reception/staff',[23.475,12.975],[23.475,22],.25)]
props=[
('A1-01','A1','ผนังจอ CCTV',[1,1.1,6.5,.7],'console'),('A1-02','A1','แผงคอมพิวเตอร์',[1.3,3,4.9,1.2],'desk'),('A1-03','A1','ตู้เซิร์ฟเวอร์',[.8,6.1,.85,2.2],'cabinet'),
('A2-01','A2','ชั้นแฟ้ม 1',[8.9,.9,.7,3.4],'cabinet'),('A2-02','A2','ชั้นแฟ้ม 2',[13.9,1.1,.7,3.4],'cabinet'),('A2-03','A2','โต๊ะค้นหลักฐาน',[10.2,3.3,2.5,1.4],'desk'),
('A3-01','A3','โต๊ะผู้จัดการ',[21,2.7,3.2,1.5],'desk'),('A3-02','A3','ตู้เซฟ',[32,1,.9,1],'cabinet'),('A3-03','A3','โต๊ะประชุม',[27.2,2.3,4.2,1.8],'desk'),('A3-04','A3','ตู้เก็บเอกสาร',[29.6,6.2,3.4,.7],'cabinet'),
('A4-01','A4','โต๊ะวิทยุ',[1.1,19.3,5.5,1.3],'console'),('A4-02','A4','ตู้สื่อสาร',[.9,14.1,1.1,1.8],'cabinet'),('A4-03','A4','โต๊ะชิ้นส่วน',[7,16.9,2.6,1.2],'desk'),
('A5-01','A5','เคาน์เตอร์ประชาสัมพันธ์',[11.1,16.1,4,1.1],'desk'),('A5-02','A5','เก้าอี้รอ',[20.8,15.5,1.6,3.7],'seat'),('A5-03','A5','ป้ายทะเบียนเรือ',[11.2,20.5,3.2,.6],'cabinet'),
('A6-01','A6','ล็อกเกอร์',[24.3,13.9,3,.7],'cabinet'),('A6-02','A6','โซฟา',[31.6,16,.9,3.7],'seat'),('A6-03','A6','โต๊ะพัก',[26.3,17.9,2.8,1.4],'desk'),('A6-04','A6','ตู้เสบียง',[24,20.3,2.3,.7],'cabinet')]
# Keep all props inside rooms and out of required approach strips.
def overlap(a,b):
 x,z,w,d=a;u,v,s,t=b
 return min(x+w,u+s)>max(x,u)+1e-8 and min(z+d,v+t)>max(z,v)+1e-8
def inside(a,b):
 x,z,w,d=a;u,v,s,t=b
 return x>=u and z>=v and x+w<=u+s and z+d<=v+t
for i,p in enumerate(props):
 assert inside(p[3],next(r[2] for r in rooms if r[0]==p[1])),p
 for q in props[i+1:]: assert not overlap(p[3],q[3]),(p,q)
for p in props: assert not overlap(p[3],[15.4,13.1,3.2,8.55]),p # reception pass-through
def world(r): return [r[0]+10,r[1]+20,*r[2:]]
plan={'schema':'03-33.harbor.office-plan.v1','scope':'approximate 2D floor plan, no implementation','origin_global_map':[10,20],'size_m':[34,22],'level_y':0,'wall_height_suggested_m':3.4,'coordinates':'local X east, local Z south; global mapX=localX+10,mapZ=localZ+20; Three worldX=globalX-120, worldZ=globalZ-90','rooms':[dict(id=i,name_th=n,rect_local=r,rect_global=world(r),purpose=q) for i,n,r,q in rooms],'corridors':[dict(id=i,rect_local=r,rect_global=world(r)) for i,r in corridors],'doors':[dict(id=i,name_th=n,side=s,point_local=p,point_global=[p[0]+10,p[1]+20],width_m=w,connects=[fr,to]) for i,n,s,p,w,fr,to in doors],'walls':[dict(id=i,start_local=a,end_local=b,thickness_m=t) for i,a,b,t in walls],'props':[dict(id=i,room=r,name_th=n,rect_local=b,rect_global=world(b),type=t) for i,r,n,b,t in props],'windows_suggested':[{'wall':'north','x_span':[2,6]},{'wall':'north','x_span':[23,28]},{'wall':'south','x_span':[12,15]},{'wall':'east','z_span':[16,19]}],'notes':['ยึดประตูภายนอกจากผังแม่บท N/E/S ตรงพิกัดเดิม ไม่เพิ่มประตูตะวันตก','ทางเดินกึ่งกลาง 3.7 ม. ทางเข้าเหนือ 3.2 ม. ทางผ่านประชาสัมพันธ์กลางห้อง 3.2 ม.','ห้อง CCTV กับห้องเอกสารมีประตูเชื่อมเพิ่มเพื่อให้เกิดทางวน','ผังเฟอร์นิเจอร์ยังปรับได้ ไม่ใช่ collider หรือผลทดสอบในเกม']}
P.joinpath('office-layout.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
W,H=2020,1360; ox,oy,S=100,182,39
a=[]
def add(s):a.append(s)
def rect(x,y,w,h,fill,stroke='',sw=1,rx=0):
 add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" stroke="{stroke or "none"}" stroke-width="{sw}" rx="{rx}"/>')
def line(x,y,u,v,stroke,width=1,dash=''):
 add(f'<line x1="{x}" y1="{y}" x2="{u}" y2="{v}" stroke="{stroke}" stroke-width="{width}" stroke-linecap="butt" '+(f'stroke-dasharray="{dash}"' if dash else '')+'/>')
def txt(x,y,s,size=22,color='#e9f0ea',anchor='start',bold=False):
 add(f'<text x="{x}" y="{y}" fill="{color}" font-family="Noto Sans Thai,sans-serif" font-size="{size}" font-weight="{"700" if bold else "400"}" text-anchor="{anchor}">{html.escape(str(s))}</text>')
def mr(r,f,c='',width=1,rx=0):x,z,w,d=r;rect(ox+x*S,oy+z*S,w*S,d*S,f,c,width,rx)
def ml(x,z,u,v,c,width=1,dash=''):line(ox+x*S,oy+z*S,ox+u*S,oy+v*S,c,width,dash)
def mt(x,z,s,size=20,c='#ebf3e8',anchor='middle',b=False):txt(ox+x*S,oy+z*S,s,size,c,anchor,b)
add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
rect(0,0,W,H,'#101f29')
txt(100,50,'03:33 / DEAD HARBOR    ·    ZONE A',26,'#a9cbd4',bold=True)
txt(100,103,'สำนักงานควบคุมท่าเรือ · ผังภายในโดยประมาณ',39,bold=True)
txt(1426,51,'34 × 22 ม.  |  1 ชั้น',25,'#a9cbd4','end')
txt(1426,104,'N ↑ เหนือ   ·   มาตราส่วนช่องละ 2 ม.',23,'#9ddfbe','end')
mr([0,0,34,22],'#26373d')
for i,n,b,q in rooms:mr(b,'#33454c' if i in ['A1','A2','A3'] else '#3c4e51')
for i,r in corridors:mr(r,'#253b42')
# lightweight grid
for x in range(0,35,2):
 ml(x,0,x,22,'#526368',.7);mt(x,-.33,str(x),17,'#b4cbd0')
for z in range(0,23,2):
 ml(0,z,34,z,'#526368',.7);mt(-.42,z+.13,str(z),17,'#b4cbd0')
# furniture
colors={'console':'#5d9b98','desk':'#ad9472','cabinet':'#7b8b9e','seat':'#847e96'}
for i,r,n,b,t in props:
 mr(b,colors[t],'#cdd6ce',1.5,3);mt(b[0]+b[2]/2,b[1]+b[3]/2+.12,i.split('-')[-1],14,'#17242d',b=True)
# render true wall gaps at exact door points
for wid,a1,b1,t in walls:
 vertical=a1[0]==b1[0]; fixed=a1[0] if vertical else a1[1]; lo=a1[1] if vertical else a1[0];hi=b1[1] if vertical else b1[0]
 gaps=[]
 for d,n,side,p,w,fr,to in doors:
  if (side in ['E','W'])==vertical and abs((p[0] if vertical else p[1])-fixed)<.0001:
   c=p[1] if vertical else p[0]
   if lo <= c <= hi:gaps.append((max(lo,c-w/2),min(hi,c+w/2)))
 cur=lo
 for start,end in sorted(gaps)+[(hi,hi)]:
  if start>cur:
   if vertical:ml(fixed,cur,fixed,start,'#e0e4d5',t*S)
   else:ml(cur,fixed,start,fixed,'#e0e4d5',t*S)
  cur=end
# thin door indicators and IDs
for d,n,side,p,w,fr,to in doors:
 x,z=p; vert=side in ['E','W']
 if vert:ml(x,z-w/2,x,z+w/2,'#70e2b6',6)
 else:ml(x-w/2,z,x+w/2,z,'#70e2b6',6)
 if d in ['D1','D2','D3']:
  if d=='D1':mt(x,z-.65,'ประตูเหนือ 3 ม.',19,'#76e9bb',b=True)
  if d=='D3':mt(x,z+.8,'ประตูใต้ 3 ม.',19,'#76e9bb',b=True)
  if d=='D2':mt(x-.2,z-.8,'ออกตะวันออก',17,'#76e9bb','end',True)
 else:
  mt(x+(.22 if vert else 0),z+(-.32 if side=='N' else .55),d,16,'#a6efcc',b=True)
# windows on outside; separate cyan indicators
for start,end,z in [(2,6,0),(23,28,0),(12,15,22)]:ml(start,z,end,z,'#6dc6e2',4)
ml(34,16,34,19,'#6dc6e2',4)
# room plaques located above or below furniture; title no overlaps
labels={'A1':(4.3,5.9),'A2':(11.85,6.95),'A3':(26.15,5.5),'A4':(5.25,16.0),'A5':(17,14.25),'A6':(28.6,15.6)}
for i,n,r,q in rooms:
 x,z=labels[i];mt(x,z,i+'   '+n,22,'#f6f4e7',b=True)
 if i not in ['A5','A6']:mt(x,z+.75,q,16,'#b7d6d5')
mt(12,11.3,'ทางเดินกลาง 3.7 ม.',26,'#b6edd2',b=True)
mt(17,4.6,'ทางเข้า',18,'#b6edd2',b=True);mt(17,5.3,'กว้าง 3.2 ม.',15,'#b6edd2')
# main through route dashed without obscuring room titles
ml(17,.5,17,8.1,'#74d8a4',3,'7 8');ml(17,10.1,17,12,'#74d8a4',3,'7 8');ml(17,15.2,17,21.5,'#74d8a4',3,'7 8')
# sidebar
sx=1475;rect(sx,170,510,1010,'#192e38','#46606a',2,14)
txt(sx+23,215,'ห้องและภารกิจ',28,bold=True)
y=265
for i,n,r,q in rooms:
 txt(sx+24,y,i+'  '+n,24,'#9fe1c1',bold=True)
 txt(sx+25,y+31,f'{r[2]:.2f} × {r[3]:.2f} ม.  ·  {q}',18,'#c0d5d8')
 line(sx+24,y+47,sx+482,y+47,'#3c5561',1)
 y+=77
txt(sx+24,y+15,'ทางออกเดิมจากผังใหญ่',24,'#9fe1c1',bold=True)
for j,(d,n,side,p,w,fr,to) in enumerate(doors[:3]):
 yy=y+55+j*42;txt(sx+24,yy,d+' '+n,20);txt(sx+475,yy,f'({p[0]+10}, {p[1]+20})',18,'#b7d5d8','end')
y+=208;txt(sx+24,y,'สัญลักษณ์',23,bold=True)
for j,(c,label) in enumerate([('#70e2b6','ประตู'),('#6dc6e2','หน้าต่าง'),('#ad9472','โต๊ะ/เคาน์เตอร์'),('#7b8b9e','ตู้/ชั้นเก็บ'),('#5d9b98','ระบบควบคุม'),('#847e96','โซฟา/ที่นั่ง')]):
 xx=sx+25+(j%2)*240;yy=y+22+(j//2)*42;rect(xx,yy,28,18,c);txt(xx+37,yy+17,label,18)
txt(100,1110,'พิกัดท้องถิ่น (X → ตะวันออก, Z ↓ ใต้) · จุด (0,0) ตรงกับผังใหญ่ (10,20)',23,bold=True)
txt(100,1150,'ทางเข้าเหนือเชื่อมทางเดินกลางได้โดยตรง · ประตูใต้ผ่านประชาสัมพันธ์โดยไม่ชนเคาน์เตอร์',21,'#bdd6d9')
# scale
for i in range(4):rect(100+i*2.5*S,1195,2.5*S,18,'#dae4d6' if i%2==0 else '#344a53','#dae4d6',1)
for i in [0,5,10]:txt(100+i*S,1240,str(i)+' ม.',19,'#b6d4d5','middle')
txt(620,1218,'ประตูภายใน 1.6–2.6 ม. · ประตูหลัก 3 ม. · ไม่มีชั้นบน',23,'#b8dbd0',bold=True)
txt(100,1300,'ผังออกแบบเบื้องต้นสำหรับ AI สร้างฉาก | ไฟล์ JSON มีพิกัดประตู กำแพง ห้อง และเฟอร์นิเจอร์ | ยังไม่ทดสอบการเดินในเกม',21,'#92b7bf')
add('</svg>');P.joinpath('office-plan.svg').write_text('\n'.join(a))
print('Validated',len(rooms),'rooms',len(doors),'doors',len(props),'prop groups')
