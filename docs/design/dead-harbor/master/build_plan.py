from pathlib import Path
import json, math, html, zipfile
P=Path(__file__).parent
def zone(id,th,en,r,kind,desc,**extra): return dict(id=id,name_th=th,name_en=en,rect=r,kind=kind,construction=desc,**extra)
zones=[
zone('A','สำนักงานควบคุม','Port office',[10,20,34,22],'building','อาคารชั้นเดียว; จองขอบอาคารเท่านั้น',doors=[[27,20],[44,31],[27,42]],doorWidths=[3,3,3],quests=['P06','P07','P10','P16','P21','P22','P23','P24']),
zone('B','ลานรถบรรทุก','Truck yard',[63,18,42,25],'yard','รถ 6 คันและป้อมยามแบบพร็อพ',quests=['P02']),
zone('C','อาคารไฟฟ้า','Power building',[125,20,30,22],'building','อาคารชั้นเดียว; ยังไม่จัดห้องหรือเครื่องจักรภายใน',doors=[[140,20],[140,42]],doorWidths=[3.5,3.5],quests=['P03','P04','P05']),
zone('D','ลานเครื่องจักร','Machine repair',[185,18,32,25],'yard','จองกลุ่มรถยก อะไหล่ ถัง และเครื่องมือ',quests=['P01']),
zone('E','ลานตู้สินค้า A','Container yard A',[10,53,58,45],'containers','กลุ่มตู้สลับแนวและช่องเดิน; ซ้อน 1–3 ชั้น',quests=['P08']),
zone('F','ลานเครนกลาง','Crane apron',[82,53,65,45],'yard','จองฐานเครน 2 จุด แขนเครนเป็นขอบเขตเหนือพื้น',quests=['P11','P12','P13']),
zone('G','โกดังสินค้า','Warehouse',[163,55,55,40],'building','อาคารชั้นเดียว; ไม่มีผังภายใน',doors=[[190.5,55],[218,75],[190.5,95],[163,75]],doorWidths=[5,4,5,4],quests=['P09','P18']),
zone('H','ลานตู้สินค้า B','Container yard B',[10,109,45,30],'containers','กลุ่มตู้เก่า จองตู้ 0333',quests=['P17']),
zone('I','ลานขนถ่ายริมทะเล','Quayside cargo',[68,110,65,25],'yard','จองกลุ่มพาเลต รอก เชือก และเครื่องกว้าน',quests=['P14']),
zone('J','สะพานเทียบเรือ','Pier',[156,120,18,45],'pier','พื้นท่าเดียวกับแผ่นดิน; ส่วนยื่นลงทะเล 21 ม.',quests=['P15']),
zone('K','จุดกู้ภัยทางทะเล','Rescue station',[200,118,20,18],'rescue','จองโรงเก็บของเล็กและทางลงเรือกู้ภัย',quests=[]),
zone('L','เรือขนส่งสินค้า','Cargo ship',[77,156,75,18],'ship','ขอบตัวเรือและพื้นที่ดาดฟ้าเท่านั้น; ไม่กำหนดห้อง',quests=['P19','P20'])]
roads=[
 dict(id='R01',name='ถนนหน้าท่า',rect=[0,2,240,10],width=10),
 dict(id='R02',name='ถนนหลักเหนือ',rect=[0,44,240,9],width=9),
 dict(id='R03',name='ถนนหลักใต้',rect=[0,99,240,10],width=10),
 dict(id='R04',name='ถนนเลียบตะวันตก',rect=[0,12,8,127],width=8),
 dict(id='R05',name='ถนนเลียบตะวันออก',rect=[228,12,12,127],width=12),
 dict(id='R06',name='ทางเข้าเหนือกลาง',rect=[110,0,10,44],width=10),
 dict(id='R07',name='ทางเชื่อม A–B',rect=[48,12,10,32],width=10),
 dict(id='R08',name='ทางเชื่อม C–D',rect=[167,12,10,32],width=10),
 dict(id='R09',name='ทางเชื่อม E–F',rect=[70,53,10,56],width=10),
 dict(id='R10',name='ทางเชื่อม F–G',rect=[150,53,10,56],width=10),
 dict(id='R11',name='ทางเชื่อม H–I',rect=[57,109,10,30],width=10),
 dict(id='R12',name='ทางเชื่อม I–J',rect=[138,109,10,30],width=10),
 dict(id='R13',name='ทางเชื่อม J–K',rect=[183,109,10,30],width=10),
 dict(id='R14',name='ทางเดินเลียบขอบท่า',rect=[0,139,240,5],width=5,kind='walkway')]
def obj(i,z,kind,r,description,**e): return dict(id=i,zone=z,kind=kind,rect=r,description_th=description,**e)
objects=[]
for j,x in enumerate([66,72,78,84,90,96],1):objects.append(obj(f'B{j:02}','B','truck',[x,22,3,11],'จุดจอดรถบรรทุก',orientation='N-S'))
objects.append(obj('B07','B','booth_prop',[100,37,3,3],'ป้อมยามพร็อพ ไม่ทำห้องภายใน'))
for i,r,th in [('D01',[189,22,8,7],'รถยกและเครื่องยนต์'),('D02',[205,22,8,7],'อะไหล่และถังน้ำมัน'),('D03',[190,35,9,4],'ชั้นเครื่องมือกลางแจ้ง'),('D04',[206,35,6,4],'อุปกรณ์ซ่อมสำรอง')]:objects.append(obj(i,'D','prop_cluster',r,th))
for i,r,direction in [('E01',[13,56,24,5],'E-W'),('E02',[46,56,12,5],'E-W'),('E03',[13,67,5,24],'N-S'),('E04',[24,67,12,5],'E-W'),('E05',[42,67,5,12],'N-S'),('E06',[53,68,5,24],'N-S'),('E07',[24,82,12,5],'E-W'),('E08',[24,91,24,2.5],'E-W'),('H01',[13,112,12,5],'E-W'),('H02',[31,112,18,5],'E-W'),('H03',[13,122,5,12],'N-S'),('H04',[24,122,12,5],'E-W'),('H05',[42,122,5,12],'N-S'),('H06',[24,133,12,2.5],'E-W')]:
    objects.append(obj(i,i[0],'container_cluster',r,'ขอบกลุ่มตู้สินค้า (ไม่ใช่กำแพงทึบเต็มกลุ่ม)',orientation=direction,stack_levels=3 if i in ['E01','E06','H02'] else 2 if i not in ['E04','H04','H06'] else 1,feature='ตู้ 0333 สำรองจุด' if i=='H04' else 'จองตู้เดินทะลุ' if i=='E04' else None))
objects += [obj('F01','F','crane_base',[92,63,7,7],'ฐานเครนตะวันตก',boom_end=[121,68]),obj('F02','F','crane_base',[130,83,7,7],'ฐานเครนตะวันออก',boom_end=[103,87]),obj('F03','F','loading_pad',[111,75,12,5],'พื้นที่จองตู้ที่เครนเคลื่อนย้าย'),
obj('I01','I','prop_cluster',[72,115,10,5],'กองพาเลต'),obj('I02','I','prop_cluster',[90,115,9,5],'รอกและเชือก'),obj('I03','I','prop_cluster',[108,115,10,5],'ถังและลังสินค้า'),obj('I04','I','winch',[125,128,4,4],'เครื่องกว้านริมท่า'),
obj('J01','J','winch',[168,139,3,3],'เครื่องกว้านท่าเทียบเรือ'),obj('K01','K','small_building',[202,119,8,6],'โรงเก็บอุปกรณ์กู้ภัย; ขอบอาคารเท่านั้น',door=[206,125],doorWidth=2.5),obj('K02','K','prop_cluster',[212,128,6,5],'จองอุปกรณ์ช่วยชีวิต')]
water_access=[
dict(id='L-GW1',name='สะพานขึ้นเรือจากลานริมทะเล',rect=[120,144,4,12],connects=['I','L'],width=4),
dict(id='L-GW2',name='สะพานขึ้นเรือจากท่าเทียบ',rect=[152,158,4,4],connects=['J','L'],width=4),
dict(id='K-DK',name='ทางลงเรือกู้ภัย',rect=[210,136,5,17],connects=['K','K-BOAT'],width=5),
dict(id='K-BOAT',name='เรือกู้ภัย',rect=[207,153,10,8],connects=['K-DK'],width=10)]
exits=[
dict(id='X1',number=1,name='ประตูหน้าท่าเรือ',point=[115,1],zone='R06',width=10,direction='N',notes='เชื่อมถนนภายนอก'),
dict(id='X2',number=2,name='ประตูขนส่งด้านข้าง',point=[1,104],zone='R03',width=10,direction='W',notes='ไปถนนบริการนอกขอบแมพ ไม่ใช่ลงทะเล'),
dict(id='X3',number=3,name='เรือขนส่งสินค้า',point=[112,165],zone='L',notes='จุดหลบหนีบนดาดฟ้า ไม่ลงน้ำ'),
dict(id='X4',number=4,name='เรือกู้ภัย',point=[212,157],zone='K-BOAT',notes='จุดหลบหนีบนเรือ') ]
ship_poly=[[77,165],[82,159],[90,156],[152,156],[152,174],[90,174],[82,171]]
scopes={'compact':['A','B','C','E','F','G'],'standard':['A','B','C','D','E','F','G','I','K'],'large':['A','B','C','D','E','F','G','H','I','J','K'],'full':[z['id'] for z in zones]}
plan={
 'schema':'03-33.harbor-master-plan.v1','title_th':'ท่าเรือมรณะ','title_en':'Dead Harbor','phase':'2D master layout only; no 3D/interior implementation',
 'coordinate_system':{'units':'meters','origin':'northwest of 240 × 180 map envelope','map_x':'east positive','map_z':'south positive','map_bounds':[0,0,240,180],'elevation':'y=0 deck/blockout datum; water non-playable','three_js_world_transform':'worldX = mapX - 120; worldY = elevation; worldZ = mapZ - 90','rect_format':'[x_min,z_min,width_x,depth_z]','point_format':'[x,z]','rotation':'N-S / E-W; no perspective scaling'},
 'terrain':{'land_rect':[0,0,240,144],'sea_rect':[0,144,240,36],'shoreline_z':144,'water_access_only':['J','L','L-GW1','L-GW2','K-DK','K-BOAT'],'no_swimming':True,'external_gate_connections':['X1','X2']},
 'zones':zones,'roads':roads,'objects':objects,'water_access':water_access,'ship_hull_polygon':ship_poly,'exits':exits,
 'scopes_zone_reservations_only':scopes,
 'notes_th':['ผังแม่บทสำหรับ AI ปั้น ไม่ใช่ผังห้องหรือโมเดลจริง','R02/R03 + R04/R05 สร้างวงเดินเชื่อม และ R09/R10 เป็นทางตัดกลาง','ท่าชายฝั่งต่อเรือได้ 2 ทางอิสระ; ห้ามทำทะเลเดินได้','กลุ่มตู้กำหนดขอบพื้นที่ไว้ ยังไม่ล็อกประตูเปิดหรือ collider รายใบ','จุดภารกิจภายในอาคารและจุดเกิด/กล้อง จัดวางภายหลังเมื่อทำผังเฉพาะพื้นที่','ขนาดและสัดส่วนเป็นพิกัด blockout ตามบรีฟ ไม่ใช่พื้นที่เดินสุทธิหรือผลบาลานซ์']
}
P.joinpath('harbor-layout.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
# Geometric validation -- footprints and primary roads must not conflict.
def overlap(a,b):
 x,z,w,d=a;u,v,s,t=b
 return min(x+w,u+s)-max(x,u)>1e-8 and min(z+d,v+t)-max(z,v)>1e-8
def inside(a,b):
 x,z,w,d=a;u,v,s,t=b
 return x>=u and z>=v and x+w<=u+s and z+d<=v+t
assert len(zones)==12 and len(exits)==4
for i,z in enumerate(zones):
 assert inside(z['rect'],[0,0,240,180])
 for q in zones[i+1:]: assert not overlap(z['rect'],q['rect']),(z['id'],q['id'])
for o in objects:
 z=next(z for z in zones if z['id']==o['zone'])
 assert inside(o['rect'],z['rect']),o
for i,o in enumerate(objects):
 for q in objects[i+1:]: assert not overlap(o['rect'],q['rect']),(o['id'],q['id'])
for r in roads:
 for z in zones:
  if z['kind']=='building':assert not overlap(r['rect'],z['rect']),(r['id'],z['id'])
# Paths to both escape vessels are visibly continuous on this plan.
assert water_access[0]['rect'][1]==144 and water_access[0]['rect'][1]+water_access[0]['rect'][3]==156
assert water_access[1]['rect'][0]==152 and water_access[1]['rect'][0]+water_access[1]['rect'][2]==156
assert water_access[2]['rect'][1]+water_access[2]['rect'][3]==153
# SVG: exact coordinate-to-pixel ratio, no perspective.
W,H=2550,1730; ox,oy,S=100,172,7.4
a=[]
def add(s): a.append(s)
def esc(s): return html.escape(str(s))
def rect(px,py,w,h,fill,stroke=None,sw=1,rx=0,extra=''):
 add(f'<rect x="{px:.2f}" y="{py:.2f}" width="{w:.2f}" height="{h:.2f}" rx="{rx}" fill="{fill}"'+(f' stroke="{stroke}" stroke-width="{sw}"' if stroke else '')+f' {extra}/>')
def line(x1,y1,x2,y2,color,width=1,dash=None,extra=''):
 add(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{color}" stroke-width="{width}"'+(f' stroke-dasharray="{dash}"' if dash else '')+f' {extra}/>')
def text(px,py,s,size=22,fill='#ebf5f4',bold=False,anchor='start',extra=''):
 add(f'<text x="{px:.2f}" y="{py:.2f}" font-family="Noto Sans Thai, sans-serif" font-size="{size}" font-weight="{"700" if bold else "400"}" fill="{fill}" text-anchor="{anchor}" {extra}>{esc(s)}</text>')
def mp(x,z): return ox+x*S,oy+z*S
def mrect(r,fill,stroke=None,sw=1,rx=0,extra=''):
 x,z,w,d=r; px,py=mp(x,z);rect(px,py,w*S,d*S,fill,stroke,sw,rx,extra)
def ml(x,z,u,v,cs,width=1,dash=None,extra=''):
 p=mp(x,z);q=mp(u,v);line(*p,*q,cs,width,dash,extra)
def mt(x,z,s,size=22,fill='#eef5f3',bold=False,anchor='middle',extra=''):
 text(*mp(x,z),s,size,fill,bold,anchor,extra)
def circle(x,z,r,fill,stroke=None,sw=1):
 px,py=mp(x,z);add(f'<circle cx="{px}" cy="{py}" r="{r}" fill="{fill}"'+(f' stroke="{stroke}" stroke-width="{sw}"' if stroke else '')+'/>')
add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs><pattern id="waves" width="56" height="26" patternUnits="userSpaceOnUse"><path d="M0 13 Q14 2 28 13 T56 13" stroke="#427488" stroke-width="1.3" opacity=".5" fill="none"/></pattern><pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 10L10 0" stroke="#9baeb0" stroke-opacity=".25" stroke-width="1.5"/></pattern></defs>')
rect(0,0,W,H,'#101f2b')
text(100,58,'03:33  /  DEAD HARBOR',34,'#a5c5cf',True)
text(100,112,'ท่าเรือมรณะ · ผังแม่บท 2D',48,'#f4f6ec',True)
text(1880,57,'MASTER PLAN  ·  REV 01',25,'#85d5bd',True,'end')
text(1880,110,'240 × 180 ม.  |  มาตราส่วน 1 ช่อง = 10 ม.',27,'#c0d9de',False,'end')
# frame + base
mrect([0,0,240,144],'#56615f','#c3d3c9',2)
mrect([0,144,240,36],'#154257','#6695ab',2)
mrect([0,144,240,36],'url(#waves)')
# zone pavement, walkable shoreline and roads
for r in roads:
 mrect(r['rect'],'#303e43' if r['id']!='R14' else '#78837c')
 # Center line for road only (no conflicting geometry/invisible width)
 if r['id']!='R14':
  x,z,w,d=r['rect']
  if w>=d: ml(x+1,z+d/2,x+w-1,z+d/2,'#bbc0ad',1.8,'12 11')
  else: ml(x+w/2,z+1,x+w/2,z+d-1,'#bbc0ad',1.8,'12 11')
# grid drawn lightly over surfaces, 10m line and 20m labeled axes
for x in range(0,241,10):
 ml(x,0,x,180,'#ddebdf',1 if x%20==0 else .6,None,'opacity=".20"')
 if x%20==0:text(ox+x*S,oy-13,str(x),18,'#c7dedf',False,'middle')
for z in range(0,181,10):
 ml(0,z,240,z,'#ddebdf',1 if z%20==0 else .6,None,'opacity=".20"')
 if z%20==0:text(ox-15,oy+z*S+6,str(z),18,'#c7dedf',False,'end')
# shore reference
ml(0,144,240,144,'#a4dfd1',3,'10 7')
# buildings/generic zone outlines. No inner structures and no interior room partitions.
colors={'building':('#a59980','#e5d4a8'),'yard':('#657472','#a9c3b6'),'containers':('#6b6354','#d0b68e'),'pier':('#87918a','#dbe5db'),'rescue':('#577972','#bfe1cf'),'ship':('#a09484','#f4dcb7')}
for z in zones:
 if z['id']=='L':continue
 fill,stroke=colors[z['kind']]
 mrect(z['rect'],fill,stroke,3,0)
# ship actual hull: preserve coordinate bounds
pts=' '.join(f'{mp(x,z)[0]},{mp(x,z)[1]}' for x,z in ship_poly)
add(f'<polygon points="{pts}" fill="#a09484" stroke="#f4dcb7" stroke-width="3"/>')
# bridge/water-access footprints
for q in water_access:
 mrect(q['rect'],'#c8c7a7' if q['id']!='K-BOAT' else '#bbd1bf','#f1eccb',2)
 if q['id']=='K-BOAT':mrect(q['rect'],'url(#hatch)')
# detail groups - building roof only, objects outside marked with IDs.
for o in objects:
 k=o['kind']; r=o['rect']; x,z,w,d=r
 fill,stroke={'truck':('#949fa0','#e2e7df'),'booth_prop':('#d1bca0','#f1dfbc'),'prop_cluster':('#677d77','#d1ded0'),'container_cluster':('#b08b63','#e2c79f'),'crane_base':('#c8ab58','#f9df88'),'loading_pad':('#9b7953','#e2bf9a'),'winch':('#707d76','#d7e5dc'),'small_building':('#b9ad91','#f6dfb9')}[k]
 mrect(r,fill,stroke,1.8)
 if k=='container_cluster':
  # hatch indicates reservation, not delineation of actual container geometry
  mrect(r,'url(#hatch)')
 if k=='crane_base':
  end=o['boom_end'];ml(x+w/2,z+d/2,*end,'#f3cf64',5,'16 7');circle(x+w/2,z+d/2,8,'#f4cf65')
 if k=='truck':
  # Cab / trailer orientation marker, not vehicle model
  mrect([x,z, w,2.4],'#c2c8c0')
 # tiny text is still large in the original 2550px sheet
 if k in ['truck','container_cluster'] and d>w:
  px,py=mp(x+w/2,z+d/2);text(px,py,o['id'],15,'#15242c',True,'middle',f'transform="rotate(90 {px} {py})"')
 else:
  mt(x+w/2,z+d/2+.6,o['id'],15,'#182730',True)
# exterior door locations only. White marks represent clear door thresholds.
for z in zones:
 for pt,width in zip(z.get('doors',[]),z.get('doorWidths',[])):
  x,y=pt; rx,rz,w,d=z['rect']
  if x==rx or x==rx+w: ml(x,y-width/2,x,y+width/2,'#b4fff0',5)
  else: ml(x-width/2,y,x+width/2,y,'#b4fff0',5)
# Add zone tags using consistent dark plaques; avoid marker clusters.
def plaque(x,z,w,h,letter,lines,dim):
 mrect([x,z,w,h],'#22343b','#d8e4d9',1.5,5,'opacity=".95"')
 baseline=z+(2.8 if h<5 else 4.0)
 mt(x+2.2,baseline,letter,22 if h<5 else 25,'#81debc',True,'start')
 mt(x+w/2+1,baseline,lines,18 if h<5 else 21,'#f1f5ed',True)
 if dim:mt(x+w/2,z+7.0,dim,17,'#bfd2d1')
plaque(11.5,27,31,10,'A','สำนักงาน','34 × 22 ม.')
plaque(65,35,33,7.5,'B','ลานรถ','42 × 25 ม.')
plaque(126.5,27,27,10,'C','อาคารไฟฟ้า','30 × 22 ม.')
plaque(187,29.3,28,5.5,'D','เครื่องจักร','')
plaque(12,94.1,39,3.7,'E','ตู้สินค้า A','')
# E label narrow 3.5 m height; use adjusted custom (below overwrite text) avoided by alternative roadway tag
# Additional zone labels with larger free patches
plaque(103,55,42,9,'F','ลานเครนกลาง','65 × 45 ม.')
plaque(172,69,37,10,'G','โกดังสินค้า','55 × 40 ม.')
# H plaque located by the left edge of zone on clear top border road (not on objects)
plaque(11,135.7,43,3.2,'H','ตู้สินค้า B','')
plaque(71,124,48,9,'I','ขนถ่ายริมทะเล','65 × 25 ม.')
plaque(157,122,16,10,'J','ท่าเทียบ','18 × 45')
plaque(196,109.6,27,7.8,'K','กู้ภัย','20 × 18 ม.')
plaque(82,157,30,7.0,'L','เรือสินค้า','75 × 18')
# Small site marks and target arrows
mt(115,15,'ทางเข้าเมือง',18,'#f1e7d0',True)
mt(120,49.8,'R02 · 9 ม.',16,'#d9e4df',False)
mt(120,105,'R03 · 10 ม.',16,'#d9e4df',False)
mt(145,146.8,'แนวขอบท่า z=144',16,'#b1e4db',True)
mt(116,151,'GW1',17,'#ecf1d7',True,'end')
mt(154,155.5,'GW2',17,'#ecf1d7',True)
mt(217,145,'K-DK',16,'#ecf1d7',True,'start')
mt(29,158,'ทะเล  /  NO WALK',28,'#9ed4e2',True)
mt(29,163,'ไม่ให้ผู้เล่นหรือบอทเดินลงน้ำ',21,'#a6d1dc')
# Exit circles and short labels. X1 and X2 boundary gates.
for e in exits:
 x,z=e['point'];circle(x,z,24,'#167a5d','#b5f9dc',3);mt(x,z+.95,str(e['number']),26,'#ffffff',True)
# North and scale under map.
text(100,1544,'พิกัด X → ตะวันออก  /  Z ↓ ใต้    |    จุด 0,0 = มุมเหนือ–ตะวันตก',25,'#e7f0e9',True)
# Scale bar 0-20-40
sx,sy=100,1591
for i in range(4):rect(sx+i*10*S,sy,10*S,17,'#dce6d5' if i%2==0 else '#263d42','#dce6d5',1)
for i in [0,20,40]:text(sx+i*S,sy+42,str(i)+' ม.',18,'#b5d0d0',False,'middle')
text(690,1605,'พื้นดิน z 0–144  ·  ทะเล z 144–180  ·  พื้นที่เล่นหลักระดับเดียว',24,'#e5f0e5',True)
text(690,1644,'เส้นทางหลัก 8–12 ม. | เส้นทางริมท่า 5 ม. | สะพานขึ้นเรือ 2 จุด',22,'#b9d6d3')
# sidebar structured table
sx=1930; sw=585
rect(sx,171,sw,1332,'#19303b','#44636f',2,16)
text(sx+25,212,'พิกัดสร้าง  /  BUILD KEY',28,'#e9f2ea',True)
text(sx+25,249,'[ X, Z, กว้าง, ลึก ] หน่วยเมตร',23,'#b8d3d7')
line(sx+24,266,sx+sw-24,266,'#48717a',2)
y=303
for z in zones:
 zid=z['id'];fill,stroke=colors[z['kind']]
 rect(sx+25,y-24,31,31,fill,stroke,1.5,4)
 text(sx+40.5,y-2,zid,20,'#17242c',True,'middle')
 text(sx+69,y,z['name_th'],25,'#eef3ed',True)
 r=z['rect']; text(sx+69,y+30,'X '+str(r[0])+'  Z '+str(r[1])+'   •   '+str(r[2])+' × '+str(r[3])+' ม.',20,'#a9c9ce')
 line(sx+25,y+44,sx+sw-25,y+44,'#39545e',1)
 y+=67
text(sx+25,y+6,'ทางหนี 4 จุด',29,'#91e2bd',True)
y+=45
for e in exits:
 add(f'<circle cx="{sx+40}" cy="{y-7}" r="15" fill="#167a5d" stroke="#b5f9dc" stroke-width="1.5"/>')
 text(sx+40,y,str(e['number']),20,'#fff',True,'middle')
 text(sx+65,y,e['name'],22,'#f2f4eb',True)
 text(sx+sw-25,y,'('+str(e['point'][0])+', '+str(e['point'][1])+')',19,'#b8d8cb',False,'end')
 y+=44
line(sx+25,y,sx+sw-25,y,'#48717a',2)
text(sx+25,y+35,'สัญลักษณ์',25,'#d8ede5',True)
rect(sx+25,y+49,29,20,'#a59980','#e5d4a8',2)
text(sx+65,y+67,'อาคาร (เฉพาะขอบ)',20,'#d6e5df')
rect(sx+300,y+49,29,20,'#b08b63','#e2c79f',2)
text(sx+340,y+67,'กลุ่มตู้',20,'#d6e5df')
line(sx+25,y+93,sx+53,y+93,'#b4fff0',5)
text(sx+65,y+100,'ช่องประตูภายนอก',20,'#d6e5df')
line(sx+300,y+93,sx+329,y+93,'#bbc0ad',2,'7 6')
text(sx+340,y+100,'ถนนหลัก',20,'#d6e5df')
# North compass oriented above map, not obscuring coordinate labels
text(1250,110,'N ↑  เหนือ',30,'#e1f3e9',True,'end')
text(1930,1545,'ขอบเขตงาน',29,'#9ddbbf',True)
text(1930,1585,'• 12 โซน / อาคารหลัก 3 + โรงเก็บเล็ก 1',22,'#d3e5df')
text(1930,1620,'• รหัสย่อย = จุดจองสร้าง ไม่ใช่โมเดลจริง',22,'#d3e5df')
text(1930,1655,'• ไม่จัดห้อง ไม่เพิ่ม 3D ไม่แก้เกม',22,'#d3e5df')
text(100,1690,'สำหรับ AI ผู้สร้างฉาก: ใช้ harbor-layout.json เป็นพิกัดอ้างอิงเดียว  |  ภาพนี้ไม่ใช่ผลทดสอบในเกม',22,'#9ebfc6')
add('</svg>')
P.joinpath('harbor-master.svg').write_text('\n'.join(a))
print(f'Validated {len(zones)} zones, {len(roads)} road segments, {len(objects)} construction group footprints, {len(exits)} exits')
