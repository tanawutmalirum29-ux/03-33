"""Validate and summarize the separate adjacent-tier screen; no win claims."""
import argparse, collections, hashlib, json, pathlib, zipfile
p=argparse.ArgumentParser()
p.add_argument("source",type=pathlib.Path)
p.add_argument("dest",type=pathlib.Path)
p.add_argument("label")
a=p.parse_args()
tiers=[("normal","easy",.6),("hard","normal",.6),("expert","hard",.8)]
maps=("dorm","hospital")
rows=[]
keys=set()
for higher,lower,_ in tiers:
    for m in maps:
        f=a.source/f"{higher}-{m}.jsonl"
        part=[json.loads(l) for l in f.read_text().splitlines()]
        assert len(part)==144
        for r in part:
            assert r["higher"]==higher and r["lower"]==lower and r["map"]==m
            k=(higher,m,r["side"],r["role"],r["scenario"],r["control"])
            assert k not in keys and r["success"]==(r["hit"]== (r["side"]=="hunter"))
            keys.add(k)
        rows+=part
assert len(rows)==864
pairs=collections.defaultdict(list)
for r in rows:
    pairs[(r["higher"],r["map"],r["side"],r["role"],r["scenario"])].append(r)
for k,pair in pairs.items():
    assert len(pair)==2 and {r["control"] for r in pair}=={False,True}
    assert all(pair[0][x]==pair[1][x] for x in ("seed","job","type","lower"))
a.dest.mkdir(parents=True,exist_ok=True)
archive=a.dest/f"{a.label}-adjacent-screen-data.zip"
with zipfile.ZipFile(archive,"w",compression=zipfile.ZIP_DEFLATED) as z:
    for f in sorted(a.source.glob("*.jsonl")):z.write(f,f.name)
    z.write(a.source/"source-tree.txt","source-tree.txt")
sha=hashlib.sha256(archive.read_bytes()).hexdigest()
t=["# ผลทดสอบไต่ระดับ — ด่านปะทะ (ไม่ใช่เกมเต็ม)","",f"Source tree: {(a.source/'source-tree.txt').read_text().strip()}. ตรวจครบ 864 แถว, 432 คู่ทดสอบ/ควบคุม. แยกจากชุดเดิม. จำนวนเท่ากันทั้งคู่ทดสอบและควบคุม.","",
"| คู่ระดับ | แมพ | ฝั่ง | สำเร็จ | ควบคุมระดับล่าง | เกณฑ์ |","|---|---|---|---:|---:|---|"]
def stats(h,m,side,role=None):
    v=[r for r in rows if r["higher"]==h and (m=="all" or r["map"]==m) and r["side"]==side and (role is None or r["role"]==role)]
    def count(c):
        w=[r for r in v if r["control"]==c]
        return sum(r["success"] for r in w),len(w)
    return count(False),count(True)
def show(pair):
    x,n=pair
    return f"{x}/{n} ({100*x/n:.1f}%)"
for h,l,goal in tiers:
    for m in ("all",*maps):
        for side in ("survivors","hunter"):
            actual,control=stats(h,m,side)
            frac=actual[0]/actual[1]
            passed=frac>goal if h=="expert" else frac>=goal
            t.append(f"| {h}/{l} | {m} | {side} | {show(actual)} | {show(control)} | {'ผ่านด่านปะทะ' if passed else 'ยังไม่ผ่าน'} |")
for h,l,_ in tiers:
    t+=["",f"## {h}/{l} แยกอาชีพ","| ฝั่ง | อาชีพ | หอพัก | โรงพยาบาล | รวม | ควบคุมรวม |","|---|---|---:|---:|---:|---:|"]
    for side in ("survivors","hunter"):
        for role in sorted({r["role"] for r in rows if r["side"]==side}):
            t.append(f"| {side} | {role} | {show(stats(h,'dorm',side,role)[0])} | {show(stats(h,'hospital',side,role)[0])} | {show(stats(h,'all',side,role)[0])} | {show(stats(h,'all',side,role)[1])} |")
t+=["","ด่านปะทะใช้สถานการณ์ contact/chase/kit/juke 6 วินาที ตรวจการถูกตีหรือหลบได้ ไม่สะท้อนการทำงานหรือชนะในเกมเต็ม; ไม่สรุปว่าระดับผ่านทั้งเกมจากชุดนี้.",f"ข้อมูลดิบ [{archive.name}]({archive.name}) SHA-256 {sha}."]
(a.dest/f"{a.label}-adjacent-screen.th.md").write_text("\n".join(t)+"\n")
