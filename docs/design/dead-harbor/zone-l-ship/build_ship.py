from pathlib import Path
import json,html
P=Path(__file__).parent
origin=[77,156];hull=[[0,9],[5,3],[13,0],[75,0],[75,18],[13,18],[5,15]]
# Actual master external anchors, not two north entries from the sketch.
gangways=[dict(id='L-GW1',name='สะพานจากลานริมทะเล',rect_global=[120,144,4,12],join_local=[45,0],width=4),dict(id='L-GW2',name='สะพานจากท่าเทียบเรือ J',rect_global=[152,158,4,4],join_local=[75,4],width=4)]
deck_areas=[
 ('L1','หัวเรือ',[8,5.2,7.7,7.6],'ลานเปิด/พร็อพ'),
 ('L2','ดาดฟ้าขนสินค้า',[16,3,37,12],'คงทางผ่านด้านริมเรือ'),
 ('L3','ห้องควบคุม',[58,2.5,12.5,5.3],'P19 · บันทึกกัปตัน'),
 ('L4','ทางลงห้องเครื่อง',[58,10.2,12.5,5.3],'P20 · บันทึกเสียง / เตรียมทางหนี')]
deck_props=[('L1-01','L1','เสาผูกเรือ',[8.4,6.3,2.1,2.1],'prop'),
 ('L2-01','L2','กลุ่มตู้/ลังสินค้าเหนือ',[19,3.6,11.5,3.3],'cargo'),
 ('L2-02','L2','กลุ่มตู้/ลังสินค้าใต้',[18,11.6,11.0,2.8],'cargo'),
 ('L2-03','L2','กลุ่มตู้/ลังสินค้าด้านท้าย',[44,10.9,7.3,3.6],'cargo'),
 ('L2-04','L2','กลุ่มลังด้านเหนือท้าย',[39,3.6,7.2,3.0],'cargo'),
 ('L3-01','L3','แผงควบคุมกัปตัน',[61.5,3.1,7,1.0],'console'),
 ('L3-02','L3','โต๊ะบันทึกกัปตัน',[60,5.8,2.3,.9],'desk'),
 ('L4-01','L4','บันไดลงห้องเครื่อง',[64,11.0,4.5,2.2],'stairs')]
hatches=[('H1','ทางลงห้องสินค้า A',[31,3.7,3.2,3.5]),('H2','ทางลงห้องสินค้า B',[40,11.0,3.2,3.5])]
doors=[('D1','ห้องควบคุม',[58,5.15],1.8,'W'),('D2','ทางลงห้องเครื่อง',[58,12.85],1.8,'W')]
# Interior is just two playable areas below deck, not the entire ship.
lower=[('L5','ห้องเก็บสินค้า',[21,3,32,12]),('L6','ห้องเครื่อง',[58,3,13,12])]
lower_connect=[53,7.4,5,3.2]
lower_props=[('L5-01','L5','ลังสินค้า',[22,3.7,5.5,3.0],'cargo'),('L5-02','L5','ลังสินค้า',[22,11,5.5,2.9],'cargo'),('L5-03','L5','แถวชั้นสินค้า',[47,3.7,5,3.0],'cargo'),('L5-04','L5','แถวชั้นสินค้า',[47,11,5,2.9],'cargo'),('L6-01','L6','เครื่องยนต์ (พร็อพ)',[60,3.8,8.8,3.0],'engine'),('L6-02','L6','โต๊ะบันทึกเสียง P20',[59.1,11.5,3.8,1.2],'console')]
lower_stairs=[('H1',[31,3.7,3.2,3.5]),('H2',[40,11,3.2,3.5]),('S3',[64,11,4.5,2.2])]
escape=[35,9]  # master X3 global 112,165
# Polygon membership and reservation validation.
def point_in(x,z):
 c=False
 for i,(a,b) in enumerate(hull):
  u,v=hull[(i+1)%len(hull)]
  if (b>z)!=(v>z) and x<(u-a)*(z-b)/(v-b)+a:c=not c
 return c
def overlap(a,b):
 x,z,w,d=a;u,v,s,t=b;return min(x+w,u+s)>max(x,u)+1e-8 and min(z+d,v+t)>max(z,v)+1e-8
def inside(a,b):
 x,z,w,d=a;u,v,s,t=b;return x>=u and z>=v and x+w<=u+s and z+d<=v+t
def glob(b):return [b[0]+77,b[1]+156,*b[2:]]
for i,p in enumerate(deck_props):
 rect=p[3];assert all(point_in(x,z) for x,z in [(rect[0],rect[1]),(rect[0]+rect[2],rect[1]),(rect[0],rect[1]+rect[3]),(rect[0]+rect[2],rect[1]+rect[3])]),p
 assert inside(rect,next(a[2] for a in deck_areas if a[0]==p[1]))
 for q in deck_props[i+1:]:assert not overlap(rect,q[3]),(p,q)
 for h in hatches:assert not overlap(rect,h[2]),(p,h)
for i,p in enumerate(lower_props):
 assert inside(p[3],next(r[2] for r in lower if r[0]==p[1]))
 for q in lower_props[i+1:]:assert not overlap(p[3],q[3]),(p,q)
 for _,h in lower_stairs:assert not overlap(p[3],h),(p,h)
for p in deck_props:assert not overlap(p[3],[33.5,7.5,3,3]),p
assert [escape[0]+77,escape[1]+156]==[112,165]
plan=dict(schema='03-33.harbor.ship-plan.v1',phase='approximate 2D game-scene layout; no 3D or gameplay implementation',zone='L',origin_global=origin,size_m=[75,18],coordinates='Local x east z south; global map=(local+77,local+156); Three worldX=mapX-120 worldZ=mapZ-90',deck_y=0,lower_y_suggested=-3.2,hull_polygon_local=hull,hull_polygon_global=[[x+77,z+156] for x,z in hull],gangways=gangways,deck_areas=[dict(id=i,name_th=n,rect_local=r,rect_global=glob(r),purpose=q) for i,n,r,q in deck_areas],deck_props=[dict(id=i,zone=z,name_th=n,rect_local=r,rect_global=glob(r),type=k) for i,z,n,r,k in deck_props],deck_room_doors=[dict(id=i,name_th=n,point_local=p,point_global=[p[0]+77,p[1]+156],width=w,side=s) for i,n,p,w,s in doors],hatches=[dict(id=i,name_th=n,rect_local=r,rect_global=glob(r),to='L5') for i,n,r in hatches],lower_rooms=[dict(id=i,name_th=n,rect_local=r,rect_global=glob(r)) for i,n,r in lower],lower_connector=dict(rect_local=lower_connect,rect_global=glob(lower_connect),connects=['L5','L6']),lower_props=[dict(id=i,zone=z,name_th=n,rect_local=r,rect_global=glob(r),type=k) for i,z,n,r,k in lower_props],lower_stairs=[dict(id=i,rect_local=r,rect_global=glob(r),to_deck=True) for i,r in lower_stairs],escape=dict(id='X3',point_local=escape,point_global=[112,165]),notes_th=['คงหัวเรือด้านตะวันตกและโพลิกอนแม่บทเดิม','GW1 ขึ้นจากฝั่งเหนือที่ X=45 local; GW2 ขึ้นจากท่า J ที่ท้ายเรือทิศตะวันออก ไม่ย้ายทั้งสองจุดไปเหนือเหมือนภาพแนวคิด','เว้นทางเดินเลียบเหนือ/ใต้กว้างอย่างน้อยประมาณ 2.5 ม.; ทางเดินกลางข้ามไปหัวเรือและท้ายเรือได้','ดาดฟ้า X3 เป็นบริเวณเปิด ไม่ทับพร็อพ; เปิดทางหนีใช้เงื่อนไขระบบเกมเดิม','มีเพียงห้องควบคุมและช่องทางลงชั้นล่าง 2 ห้อง; ไม่สร้างห้องพักลูกเรือ','ห้องสินค้าใช้บันได H1 และ H2; ห้องเครื่องมีทาง S3 และทางเชื่อม L5; ค่าระดับเป็นข้อเสนอรอ graybox','ผังเพื่อสร้างเกม ไม่ใช่แบบวิศวกรรมเรือจริง; ยังไม่ยืนยัน collider หรือเส้นทาง AI จริง'])
P.joinpath('ship-layout.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
# Render top deck plus compact lower-level plan directly underneath.
ww,hh=2200,1400;ox,oy,S=100,192,20
a=[]
def add(s):a.append(s)
def rect(x,y,w,d,f,c='none',sw=1,rx=0):add(f'<rect x="{x}" y="{y}" width="{w}" height="{d}" fill="{f}" stroke="{c}" stroke-width="{sw}" rx="{rx}"/>')
def ln(x,y,u,v,c,sw=1,dash=''):add(f'<line x1="{x}" y1="{y}" x2="{u}" y2="{v}" stroke="{c}" stroke-width="{sw}" '+(f'stroke-dasharray="{dash}"' if dash else '')+'/>')
def t(x,y,s,size=22,c='#ebf1e8',anchor='start',b=False):add(f'<text x="{x}" y="{y}" font-family="Noto Sans Thai,sans-serif" font-size="{size}" font-weight="{"700" if b else "400"}" fill="{c}" text-anchor="{anchor}">{html.escape(str(s))}</text>')
def mr(r,f,c='none',sw=1,rx=0):x,z,w,d=r;rect(ox+x*S,oy+z*S,w*S,d*S,f,c,sw,rx)
def ml(x,z,u,v,c,sw=1,dash=''):ln(ox+x*S,oy+z*S,ox+u*S,oy+v*S,c,sw,dash)
def mt(x,z,s,size=20,c='#ebf1e8',anchor='middle',b=False):t(ox+x*S,oy+z*S,s,size,c,anchor,b)
add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {ww} {hh}" width="{ww}" height="{hh}">')
rect(0,0,ww,hh,'#101f29')
t(100,52,'03:33 / DEAD HARBOR  ·  ZONE L',27,'#a9cbd4',b=True)
t(100,106,'เรือขนส่งสินค้า · ผังดาดฟ้าและส่วนภายใน',40,b=True)
t(1600,52,'75 × 18 ม.  |  หัวเรืออยู่ตะวันตก',25,'#a9cbd4','end')
t(1600,104,'N ↑ เหนือ · ช่องละ 5 ม.',23,'#9ddfbe','end')
t(100,152,'ดาดฟ้า     Y = 0',25,'#9fe1c1',b=True)
# sea around exact hull; mark actual gangways, only visible section in the ship detail.
rect(ox-5,oy-10,1570,380,'#183f50')
add('<polygon points="'+' '.join(f'{ox+x*S},{oy+z*S}' for x,z in hull)+'" fill="#33464c" stroke="#e4e0cc" stroke-width="7"/>')
for x in range(15,76,5):ml(x,0,x,18,'#50676c',.7);mt(x,-.65,x,16,'#b5cfd3')
for z in range(0,19,5):mt(-.65,z+.15,z,16,'#b5cfd3')
# Cargo deck reserved area and room footprints
mr(deck_areas[1][2],'#4b4d42','#b7ac88',1.6,4)
for i,n,r,q in deck_areas[2:]:mr(r,'#435660','#d7ded3',5)
colors={'cargo':'#a38b6c','prop':'#778b91','console':'#6b9da0','desk':'#b2a385','stairs':'#747aac','engine':'#7c9983'}
for i,z,n,r,k in deck_props:
 mr(r,colors[k],'#c6d2cd',1.3,3)
 if k=='cargo':
  for j in [1,2]:ml(r[0]+r[2]*j/3,r[1],r[0]+r[2]*j/3,r[1]+r[3],'#675e4e',2)
 if k=='stairs':
  for j in range(1,5):ml(r[0]+r[2]*j/5,r[1],r[0]+r[2]*j/5,r[1]+r[3],'#404665',2)
 else:mt(r[0]+r[2]/2,r[1]+r[3]/2+.2,i.split('-')[-1],14,'#17252d',b=True)
for i,n,r in hatches:mr(r,'#747aac','#c5c3ef',1.8,3);mt(r[0]+r[2]/2,r[1]+r[3]/2+.24,i,18,'#f0edf7',b=True)
for i,n,p,w,s in doors:ml(p[0],p[1]-w/2,p[0],p[1]+w/2,'#79e9b8',6)
# Perimeter walking lines and connectors
ml(15,1.5,72,1.5,'#8cd5bb',2.5,'9 7');ml(15,16.5,72,16.5,'#8cd5bb',2.5,'9 7')
ml(55.5,1.5,55.5,16.5,'#8cd5bb',2.5,'9 7');ml(72.5,1.5,72.5,16.5,'#8cd5bb',2.5,'9 7')
mt(10.5,10.0,'หัวเรือ',24,b=True);mt(35,10.75,'ดาดฟ้าสินค้า',22,b=True)
mt(64.25,5.25,'L3 ห้องควบคุม',20,b=True);mt(64.25,7.0,'P19',17,'#bde4cc')
mt(64.25,14.55,'L4 ทางลงห้องเครื่อง',18,b=True);mt(66.15,12.55,'S3',15,'#f0edf7',b=True)
# Escapes and simplified gangway extensions
mr([43,-2.1,4,2.1],'#d6c89d','#e3dcc2',2);ml(43,0,47,0,'#79e9b8',9)
t(ox+45*S,oy-52,'GW1 · จากฝั่งเหนือ',18,'#9ce8c2','middle',True)
mr([75,2,2.5,4],'#d6c89d','#e3dcc2',2);ml(75,2,75,6,'#79e9b8',9)
mt(74.6,8,'GW2 → ท่า J',17,'#9ce8c2','end',True)
add(f'<circle cx="{ox+35*S}" cy="{oy+9*S}" r="23" fill="#177b5f" stroke="#b5f3d7" stroke-width="3"/>')
mt(35,9.32,'3',22,'#fff',b=True);mt(39,9.1,'X3 ทางหนี',17,'#a8e7c9',b=True)
# lower deck
t(100,626,'ส่วนภายในที่จำเป็น   Y ≈ −3.2 ม. (ข้อเสนอ)',26,'#9fe1c1',b=True)
oy=685
# faded hull for positional alignment
add('<polygon points="'+' '.join(f'{ox+x*S},{oy+z*S}' for x,z in hull)+'" fill="#182b34" stroke="#566668" stroke-width="2" stroke-dasharray="8 8"/>')
for i,n,r in lower:mr(r,'#40525b','#d6ded5',5)
mr(lower_connect,'#34544f','#75bdab',2)
for i,z,n,r,k in lower_props:
 mr(r,colors[k],'#c8d0c9',1.3,3);mt(r[0]+r[2]/2,r[1]+r[3]/2+.25,i.split('-')[-1],16,'#17252d',b=True)
for i,r in lower_stairs:mr(r,'#747aac','#c5c3ef',1.6,3);mt(r[0]+r[2]/2,r[1]+r[3]/2+.25,i+' ↑',18,'#f1eef9',b=True)
mt(36.7,9.15,'L5 ห้องเก็บสินค้า',24,b=True);mt(64.5,9.2,'L6 ห้องเครื่อง',23,b=True)
mt(55.5,7,'ทางเชื่อม',17,'#b9dfd2',b=True)
mt(60.9,14.1,'P20 บันทึกเสียง',17,'#bde4cc')
mt(11,9.2,'ไม่เปิดพื้นที่ภายในส่วนอื่น',20,'#9eb8bf',b=True)
# sidebar
sx=1650;rect(sx,175,520,920,'#192e38','#47636e',2,15)
t(sx+24,219,'พิกัดและจุดสำคัญ',28,b=True)
t(sx+24,270,'ดาดฟ้า',25,'#9fe1c1',b=True)
y=311
for i,n,r,q in deck_areas:
 t(sx+25,y,i+'  '+n,22,b=True);t(sx+25,y+28,f'X {r[0]:g} Z {r[1]:g} · {r[2]:g} × {r[3]:g} ม.',18,'#b8d3d6');y+=67
t(sx+24,y+9,'ทางขึ้นเรือจากผังแม่บท',24,'#9fe1c1',b=True)
t(sx+25,y+48,'GW1 เหนือ',20);t(sx+480,y+48,'(122,156)',18,'#c0d9da','end')
t(sx+25,y+86,'GW2 ท้ายเรือ/สะพาน J',20);t(sx+480,y+86,'(152,160)',18,'#c0d9da','end')
t(sx+25,y+124,'X3 ทางหนี',20);t(sx+480,y+124,'(112,165)',18,'#c0d9da','end')
y+=177;t(sx+24,y,'ห้องชั้นล่าง 2 ห้องเท่านั้น',24,'#9fe1c1',b=True)
for j,(i,n,r) in enumerate(lower):
 t(sx+25,y+42+j*63,i+' '+n,21,b=True);t(sx+25,y+69+j*63,f'{r[2]} × {r[3]} ม.',18,'#bcd4d7')
y+=181;t(sx+25,y,'สัญลักษณ์',22,b=True)
for j,(col,lab) in enumerate([('#79e9b8','ประตู/สะพาน'),('#a38b6c','ลัง/ตู้สินค้า'),('#747aac','บันได'),('#6b9da0','แผงควบคุม')]):
 x=sx+25+(j%2)*245;yy=y+19+(j//2)*40;rect(x,yy,25,18,col);t(x+35,yy+17,lab,18)
t(100,1110,'พิกัดท้องถิ่น X → ตะวันออก / Z ↓ ใต้ · (0,0) = ผังใหญ่ (77,156) · หน่วยเมตร',24,b=True)
t(100,1154,'หัวเรือและขอบตัวเรือตรงแม่บท · ไม่เพิ่มห้องพักลูกเรือ · ภายในเท่าที่จำเป็น',22,'#b9dfd4')
t(100,1203,'ทางเดินรอบดาดฟ้าเชื่อมสองสะพาน · H1/H2 ลงห้องสินค้า · S3 ลงห้องเครื่อง',22,'#bcd8db')
for i in range(4):rect(100+i*5*S,1238,5*S,18,'#dce6d8' if i%2==0 else '#324a53','#dce6d8',1)
for i in [0,10,20]:t(100+i*S,1279,str(i)+' ม.',18,'#bcd6d6','middle')
t(100,1350,'ผังสำหรับ AI สร้างฉากเกมเท่านั้น · JSON ระบุพิกัดทุกจุด · ยังไม่ปั้น 3D หรือทดสอบเส้นทางในเกม',21,'#95b9c1')
add('</svg>');P.joinpath('ship-plan.svg').write_text('\n'.join(a))
print('validated hull, 2 gangways, deck props, 2 lower rooms, escape position')
