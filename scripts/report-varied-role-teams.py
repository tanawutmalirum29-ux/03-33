"""Validate scope, paired starts, roles, loadouts and actual full-round outcomes."""
import argparse, collections, hashlib, json, pathlib, zipfile
p=argparse.ArgumentParser();p.add_argument("source",type=pathlib.Path);p.add_argument("destination",type=pathlib.Path);p.add_argument("label");p.add_argument("--tier",choices=("normal","hard","expert"),default="expert");p.add_argument("--blocks",type=int,default=1);a=p.parse_args()
sizes={"solo":(1,1,"compact"),"pair":(2,1,"compact"),"five":(5,1,"large"),"six":(6,2,"large")}
lower={"normal":"easy","hard":"normal","expert":"hard"}[a.tier]
rows=[];files=[]
for block in range(a.blocks):
 for m in ("dorm","hospital"):
  for key,(n,h,scope) in sizes.items():
   group=[]
   for side in ("survivors","hunter","control"):
    f=a.source/f"{a.tier}-{block}-{m}-{key}-{side}.json";x=json.loads(f.read_text());files.append(f)
    assert (x["higher"],x["lower"],x["block"],x["map"],x["key"],x["expert"],x["scope"])==(a.tier,lower,block,m,key,side,scope)
    assert (len(x["survivors"]),len(x["opponents"]),len(x["starts"]))==(n,h,n+h)
    assert x["result"] and x["winner"] in ("survivors","hunter","draw")
    group.append(x)
   assert all(all(x[k]==group[0][k] for k in ("seed","scope","roles","types","starts")) for x in group)
   rows.extend(group)
assert len(rows)==24*a.blocks
a.destination.mkdir(parents=True,exist_ok=True)
z=a.destination/f"{a.label}-varied-team-data.zip"
with zipfile.ZipFile(z,"w",compression=zipfile.ZIP_DEFLATED) as zz:
 for f in files:zz.write(f,f.name)
 zz.write(a.source/"source-tree.txt","source-tree.txt")
t=["# เกมทีมหลายขนาด — ผลเกมเต็ม", "",f"Source tree: {(a.source/'source-tree.txt').read_text().strip()}; {len(rows)} เกม, {len(rows)//3} คู่เทียบสามฝั่ง. Seed, ตำแหน่งเริ่ม, อาชีพ, เปิร์ก และขนาดแมพตรงกันในแต่ละคู่. บอทใช้กติกาจริงทั้งรอบ, ไม่วาร์ป ไม่แก้ไขงานเพื่อให้สำเร็จ.","",f"คู่ระดับ {a.tier}/{lower}; Compact (1v1,2v1) และ Large (5v1,6v2) ตามจำนวนคน. แยกชุดนี้จาก Standard 4v1, Full 8v2 และด่าน 6 วินาที.","","| แมพ | ขนาดทีม | ฝั่งระดับสูงกว่า | ชนะ | เสมอ | แพ้ | ควบคุมชนะ |","|---|---|---|---:|---:|---:|---:|"]
for m in ("all","dorm","hospital"):
 for key in ("all",*sizes):
  for side in ("survivors","hunter"):
   g=[x for x in rows if x["expert"]==side and (m=="all" or x["map"]==m) and (key=="all" or x["key"]==key)]
   c=[x for x in rows if x["expert"]=="control" and (m=="all" or x["map"]==m) and (key=="all" or x["key"]==key)]
   n=len(g);w=sum(x["winner"]==side for x in g);d=sum(x["winner"]=="draw" for x in g)
   t.append(f"| {m} | {key} | {side} | {w}/{n} ({100*w/n:.1f}%) | {d} | {n-w-d} | {sum(x['winner']==side for x in c)}/{len(c)} |")
t+=["","## ทุกเกม","| แมพ | ชุด | scope | seed | ทีมคน | ผี | ฝั่งทดสอบ | ผล | หนีได้ | งาน | เวลาจบ (วิ) |","|---|---|---|---:|---|---|---|---|---:|---:|---:|"]
for x in rows:t.append(f"| {x['map']} | {x['key']} | {x['scope']} | {x['seed']} | {', '.join(x['roles'])} | {', '.join(x['types'])} | {x['expert']} | {x['winner']} | {x['escaped']}/{len(x['roles'])} | {x['work']} | {x['seconds']} |")
t+=["","ตัวอย่างนี้ยังจำกัด; ห้ามใช้ค่าเฉลี่ยกลบแมพ/อาชีพที่ตกเกณฑ์. รายละเอียดคะแนน อาชีพ เปิร์ก และสถานะเมื่อจบในข้อมูลดิบ.",f"ข้อมูลดิบ [{z.name}]({z.name}) SHA-256 {hashlib.sha256(z.read_bytes()).hexdigest()}."]
(a.destination/f"{a.label}-varied-team.th.md").write_text("\n".join(t)+"\n")
