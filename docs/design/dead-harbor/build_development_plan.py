from pathlib import Path
import json,html,math
P=Path(__file__).parent
m=json.loads((P/'master/harbor-layout.json').read_text())
# Provisional graph and profile task lists. Planning data only, not game source.
rows=[
('P01',1,'ค้นหาฟิวส์','D','ค้นหาไอเทม',[]),
('P02',1,'หาเชื้อเพลิง','B','สำรวจ',[]),
('P03',1,'ซ่อมเครื่องกำเนิดไฟ','C','ต่อสายไฟ',['P01']),
('P04',1,'เติมเชื้อเพลิง','C','ควบคุมวาล์ว',['P02']),
('P05',1,'เปิดระบบจ่ายไฟ','C','จับจังหวะเบรกเกอร์',['P03','P04']),
('P06',2,'ตรวจทะเบียนเรือ','A','ค้นเอกสาร',['P05']),
('P07',2,'กู้คืนข้อมูลคอมพิวเตอร์','A','เรียงข้อมูล',['P05']),
('P08',2,'ตรวจหมายเลขตู้','E','จับคู่รหัส',['P05']),
('P09',2,'ตรวจตราประทับสินค้า','G','เปรียบเทียบสัญลักษณ์',['P05']),
('P10',2,'เปิดตู้เซฟผู้จัดการ','A','หมุนรหัส',['P05']),
('P11',3,'ซ่อมแผงควบคุมเครน','F','ต่อวงจร',['P05']),
('P12',3,'ปลดล็อกเครน','F','เรียงคันโยก',['P11']),
('P13',3,'เคลื่อนตู้ที่ขวางทาง','F','ควบคุมตำแหน่ง',['P12']),
('P14',3,'ซ่อมเครื่องกว้าน','I','ประกอบชิ้นส่วน',['P05']),
('P15',3,'คืนระบบควบคุมท่าเทียบ','J','ปรับแรงดัน',['P14']),
('P16',4,'กู้คืนภาพ CCTV','A','เรียงลำดับภาพ',['P07']),
('P17',4,'ตรวจตู้ปริศนา 0333','H','ปลดล็อกรหัส',['P08']),
('P18',4,'ค้นสมุดบันทึกเจ้าหน้าที่','G','สำรวจหลักฐาน',['P09']),
('P19',4,'ค้นบันทึกกัปตัน','L','ค้นเอกสาร',['P15']),
('P20',4,'กู้คืนเทปบันทึกเสียง','L','ปรับคลื่นเสียง',['P15']),
('P21',4,'เชื่อมโยงหลักฐานทั้งหมด','A','จับคู่เหตุการณ์',['P06','P07','P08','P09','P10','P16','P17','P18','P19','P20']),
('P22',5,'ซ่อมเครื่องวิทยุ','A','ต่อวงจร',['P05']),
('P23',5,'ตั้งความถี่ฉุกเฉิน','A','ปรับคลื่น',['P22']),
('P24',5,'ส่งพิกัดท่าเรือ','A','ยืนยันสัญญาณ',['P21','P23','P13','P15'])]
tasks={i:dict(id=i,chapter=c,name_th=n,zone=z,mechanic_th=k,requires=d) for i,c,n,z,k,d in rows}
def ids(n):return [f'P{k:02d}' for k in range(1,n+1)]
def profile(id,nmin,nmax,area,seconds,main,side,hides,cams,exits,selected,overrides):
 zones=m['scopes_zone_reservations_only'][id]
 assert len(selected)==main and len(set(selected))==main
 resolved=[]
 for i in selected:
  t=dict(tasks[i],**overrides.get(i,{}));assert t['zone'] in zones,(id,i)
  assert all(x in selected and x!=i for x in t['requires']),(id,i,t['requires'])
  resolved.append(t)
 seen=set();left=resolved[:]
 while left:
  avail=[t for t in left if all(x in seen for x in t['requires'])]
  assert avail,(id,'cycle')
  for t in avail:left.remove(t);seen.add(t['id'])
 assert len(seen)==main and 'P24' in seen
 return dict(id=id,survivors_min=nmin,survivors_max=nmax,target_area_percent=area,seconds=seconds,open_zones=zones,required=main,optional_target=side,hiding_target=hides,cctv_target=cams,osman_camera_target=cams,escape_ids=exits,task_ids=selected,task_overrides=overrides,resolved_tasks=resolved)
profiles=[
 profile('compact',1,2,40,14*60+33,10,2,12,4,['X1','X2'],ids(6)+['P08','P09','P13','P24'],{'P01':{'zone':'B','variant_th':'ฟิวส์สำรองที่ลานรถ; D ปิด'},'P13':{'requires':['P05'],'variant_th':'เครนเตรียมพร้อมแล้ว; ยังต้องเลื่อนตู้'},'P24':{'requires':['P06','P08','P09','P13'],'variant_th':'ใช้หลักฐานสำรอง A แทนเรือและวิทยุที่เตรียมไว้; รวมตรวจเหตุการณ์กับยืนยันสัญญาณ'}}),
 profile('standard',3,4,65,18*60+33,15,4,20,6,['X1','X2','X4'],ids(6)+['P08','P09','P10','P11','P13','P14','P16','P21','P24'],{'P13':{'requires':['P11'],'variant_th':'ย่อขั้น P12 เป็นส่วนของการซ่อม'},'P16':{'requires':['P06','P05'],'variant_th':'ใช้ทะเบียนและข้อมูลสำรอง A ไม่บังคับ P07'},'P21':{'requires':['P06','P08','P09','P10','P16'],'variant_th':'หลักฐานสำรองแทนเขตปิด'},'P24':{'requires':['P21','P13','P14'],'variant_th':'วิทยุเตรียมไว้แล้ว'}}),
 profile('large',5,6,85,22*60+33,20,6,28,8,['X1','X2','X4'],ids(18)+['P21','P24'],{'P21':{'requires':['P06','P07','P08','P09','P10','P16','P17','P18'],'variant_th':'ใช้หลักฐานสำรอง A แทน L'},'P24':{'requires':['P21','P13','P15'],'variant_th':'วิทยุเตรียมไว้แล้ว'}}),
 profile('full',7,8,100,25*60+33,24,8,36,10,['X1','X2','X3','X4'],ids(24),{})]
assert [len(p['open_zones']) for p in profiles]==[6,9,11,12]
plan=dict(schema='03-33.harbor.development-plan.v1',status='planning_only_no_runtime',map_id='harbor',title_th='ท่าเรือมรณะ',title_en='Dead Harbor',size_m=[240,180],coverage_targets={'outdoor':80,'buildings':15,'ship_interior':5},layout_file='master/harbor-layout.json',tasks=list(tasks.values()),profiles=profiles,exit_open_work=50,minimum_hunter_spawn_gap_m=12,require_no_initial_los=True,freeze_scope_at_round_start=True,no_swimming=True,full_9_survivors_only_if_room_supports_9_plus_1=True,phase_status=[dict(id=i,complete=False) for i in range(1,8)],remarks_th=['กราฟและตัวเลือก profile เป็นข้อเสนอ implementation ที่ตรวจโครงสร้างแล้ว; ยังต้องทดสอบเนื้อเรื่องและการเล่นจริง','งานเสริมเป็นจำนวนเป้าหมาย ยังไม่มี ID/ตำแหน่งสุดท้าย','ตำแหน่งกล้อง จุดซ่อน และจุดเกิดยังต้อง author และทดสอบ','ไม่เก็บเป็น runtime config และไม่เปลี่ยน gameplay'])
(P/'development-plan.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
# Scope preview from actual master reservations. Color open and closed; don't imply measured playable area.
def esc(s):return html.escape(str(s))
a=[]
def add(s):a.append(s)
def txt(x,y,s,sz=22,col='#ebf2ec',b=False,anchor='start'):add(f'<text x="{x}" y="{y}" font-family="Noto Sans Thai,sans-serif" font-size="{sz}" font-weight="{"700" if b else "400"}" fill="{col}" text-anchor="{anchor}">{esc(s)}</text>')
def rect(x,y,w,h,f,c='none',sw=1,rx=0):add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}" stroke="{c}" stroke-width="{sw}" rx="{rx}"/>')
add('<svg xmlns="http://www.w3.org/2000/svg" width="2140" height="1750" viewBox="0 0 2140 1750">')
rect(0,0,2140,1750,'#101f29')
txt(70,55,'03:33 / DEAD HARBOR · MAP SCOPE',28,'#a9cbd4',True)
txt(70,111,'ผังเปิด–ปิดเขตตามจำนวนผู้รอดชีวิต',42,b=True)
txt(2070,108,'พิกัดจากแม่บท 240 × 180 ม. · เหนือ ↑',25,'#a7d4d6',False,'end')
for i,p in enumerate(profiles):
 x=70+(i%2)*1030;y=165+(i//2)*790;S=3.35
 rect(x,y,1000,750,'#19313b','#43616a',2,16)
 txt(x+28,y+48,p['id'].capitalize(),35,'#9fe1c1',True)
 txt(x+28,y+88,f'{p["survivors_min"]}–{p["survivors_max"]} คน · {len(p["open_zones"])} เขต · {p["required"]} งาน · {len(p["escape_ids"])} ทางหนี · {p["seconds"]//60}:{p["seconds"]%60:02}',24)
 ox=x+98;oy=y+111
 rect(ox,oy,240*S,180*S,'#234858')
 rect(ox,oy,240*S,144*S,'#3c4847')
 for z in m['zones']:
  u,v,w,d=z['rect'];active=z['id'] in p['open_zones']
  rect(ox+u*S,oy+v*S,w*S,d*S,'#719c84' if active else '#353d45','#b6d9c4' if active else '#68777c',2,4)
  txt(ox+(u+w/2)*S,oy+(v+d/2)*S+8,z['id'],26,'#142c2a' if active else '#8fa0a3',True,'middle')
 for e in m['exits']:
  u,v=e['point']
  color='#d9b05c' if e['id'] in p['escape_ids'] else '#68777c'
  add(f'<circle cx="{ox+u*S}" cy="{oy+v*S}" r="13" fill="{color}" stroke="#e3dfd0" stroke-width="1.2"/>')
  txt(ox+u*S,oy+v*S+5,e['number'],15,'#19313b',True,'middle')
 txt(x+28,y+734,f'พื้นที่เล่นเป้าหมาย ~{p["target_area_percent"]}% · งานเสริม {p["optional_target"]} · จุดซ่อน {p["hiding_target"]} · กล้อง {p["cctv_target"]}',21,'#d1e5df')
txt(70,1730,'เขียว = เขตเปิด  ·  เทา = เขตปิด  ·  ทอง = ทางหนีเปิดตามโปรไฟล์  |  สัดส่วนพื้นที่เป็นเป้าหมาย ยังไม่วัด navmesh จริง',22,'#adced2')
add('</svg>')
(P/'map-scopes.svg').write_text('\n'.join(a))
# Minigame concept art uses schematic UI, not copied screenshots or runnable code.
a=[];add('<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1200" viewBox="0 0 1800 1200">')
rect(0,0,1800,1200,'#101f29');txt(60,60,'03:33 / DEAD HARBOR · MINIGAME CONCEPT',28,'#a9cbd4',True);txt(60,120,'มินิเกมใหม่ 4 รูปแบบ · ภาพแนวคิด',42,b=True)
cards=[(60,170,'P13 · ควบคุมเครน','เลื่อนตู้เข้ากรอบเป้าหมายแล้วกดวาง'),(920,170,'P08 · ตรวจหมายเลขตู้','เปรียบเทียบใบทะเบียนกับรหัสจริง'),(60,665,'P23/P20 · ปรับคลื่น','ปรับคลื่นให้ตรงความถี่และความแรง'),(920,665,'P15 · ควบคุมแรงดัน','รักษาเข็มให้อยู่ในช่วงเป้าหมาย')]
for x,y,title,sub in cards:
 rect(x,y,820,460,'#19313b','#45616b',2,15);txt(x+25,y+42,title,27,'#9fe1c1',True);txt(x+25,y+78,sub,21)
# crane
x,y=60,170;rect(x+76,y+118,23,205,'#b7a16b');rect(x+76,y+118,615,23,'#b7a16b');rect(x+333,y+138,8,92,'#d2d9d2');rect(x+224,y+225,230,105,'#a97a60','#d6b59b',2,4);rect(x+517,y+295,225,105,'none','#89d6ad',3,4)
for j,lab in enumerate(['←','→','วาง']):rect(x+40+j*133,y+355,112,65,'#334d55',rx=10);txt(x+96+j*133,y+398,lab,24,b=True,anchor='middle')
# code
x,y=920,170
for j,s in enumerate(['TH-0271','TH-0333','TH-0194']):
 rect(x+80,y+115+j*99,660,82,'#344a52','#89d6ad' if j==1 else '#4f6268',2,9);txt(x+410,y+169+j*99,s,36,'#94e2b6' if j==1 else '#e3ece8',j==1,'middle')
# radio
x,y=60,665
for period,col in [(82,'#79ceae'),(120,'#e1b465')]:
 pts=[]
 for dx in range(0,671,4):pts.append(f'{x+72+dx},{y+235+62*math.sin(dx/period*math.pi)}')
 add('<polyline points="'+' '.join(pts)+f'" fill="none" stroke="{col}" stroke-width="6"/>')
for cx,lab in [(x+260,'ความถี่'),(x+550,'ความแรง')]:
 add(f'<circle cx="{cx}" cy="{y+365}" r="50" fill="#344a52" stroke="#82969b" stroke-width="3"/>')
 add(f'<line x1="{cx}" y1="{y+365}" x2="{cx+21}" y2="{y+328}" stroke="#e7ede6" stroke-width="6"/>')
 txt(cx,y+433,lab,20,'#d8e6df',False,'middle')
# pressure
x,y=920,665;cx=x+410;cy=y+315
add(f'<path d="M {cx-190} {cy} A 190 190 0 0 1 {cx+190} {cy}" stroke="#75898d" stroke-width="26" fill="none"/>')
add(f'<path d="M {cx+71} {cy-176} A 190 190 0 0 1 {cx+148} {cy-119}" stroke="#83d6a9" stroke-width="26" fill="none"/>')
add(f'<line x1="{cx}" y1="{cy}" x2="{cx+120}" y2="{cy-144}" stroke="#e8f0e9" stroke-width="8"/>')
add(f'<circle cx="{cx}" cy="{cy}" r="14" fill="#fff"/>')
for dx,label in [(-150,'−'),(30,'+')]:rect(cx+dx,cy+40,120,55,'#344a52',rx=8);txt(cx+dx+60,cy+77,label,29,b=True,anchor='middle')
txt(60,1167,'ภาพแสดงแนวคิด UX เท่านั้น · การควบคุม/เงื่อนไขผ่านจริงใช้ host และ minigame registry เดิม · ยังไม่พัฒนา UI',22,'#a2c4c9')
add('</svg>');(P/'minigames-concept.svg').write_text('\n'.join(a))
print('Verified 24 unique tasks, 4 acyclic profile graphs, scope counts and all task zones open:',[(p['id'],p['required']) for p in profiles])
