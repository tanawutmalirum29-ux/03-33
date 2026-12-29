"""Generate a Thai, paired iteration report from validated benchmark output.
Usage: python scripts/report-role-iteration.py BASE CANDIDATE DEST ITER SOURCE TESTS [--team DIR] [--ladder DIR] [--note TEXT]
Do not mix files across game revisions or treat unfinished team rounds as wins.
"""
import argparse
import collections
import csv
import hashlib
import json
from pathlib import Path
import zipfile

def load_matches(path):
    rows = [json.loads(f.read_text()) for f in path.glob("*.json")]
    assert len(rows) == 36
    keys = {(r["map"], r["i"], r["expert"]) for r in rows}
    assert len(keys) == 36 and all(r["result"] in ("won", "lost") for r in rows)
    return rows

def load_roles(path):
    with (path / "roles.csv").open(encoding="utf-8-sig") as file:
        rows = list(csv.DictReader(file))
    assert len(rows) == 54
    return {(r["map"], r["role"]): r for r in rows}

def read_lines(path):
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]

def validate_raw(path):
    fights = [r for f in path.glob("fights-*.jsonl") for r in read_lines(f)]
    skills = [r for f in path.glob("skills-*.jsonl") for r in read_lines(f)]
    assert len(fights) == 1728 and len(skills) == 288
    assert len({(r["map"], r["expert"], r["job"], r["type"], r["scenario"]) for r in fights}) == 1728
    assert len({(r["map"], r["role"], r["level"], r["k"]) for r in skills}) == 288

def main():
    p = argparse.ArgumentParser()
    for name in ("baseline", "candidate", "dest"):p.add_argument(name,type=Path)
    p.add_argument("iteration");p.add_argument("source");p.add_argument("tests")
    p.add_argument("--team",type=Path);p.add_argument("--ladder",type=Path);p.add_argument("--note",default="")
    a = p.parse_args();a.dest.mkdir(parents=True,exist_ok=True)
    validate_raw(a.baseline);validate_raw(a.candidate)
    before,after = load_matches(a.baseline),load_matches(a.candidate)
    lookup=lambda rows:{(r["map"],r["i"],r["expert"]):r for r in rows}
    for k,r in lookup(before).items():
        q=lookup(after)[k]
        assert all(q[key]==r[key] for key in ("seed","roles","type","start")),k
    rb,ra=load_roles(a.baseline),load_roles(a.candidate)
    assert rb.keys()==ra.keys()
    tree=(a.candidate/"source-tree.txt").read_text().strip().replace("\n"," / ")
    baseline_manifest=a.baseline/"source-tree.txt"
    baseline=baseline_manifest.read_text().strip().replace("\n"," / ") if baseline_manifest.exists() else "ไม่ได้ระบุ SHA ใน manifest"
    stem="iteration-"+a.iteration
    archive=a.dest/(stem+"-full-data.zip")
    content=[f for f in sorted(a.candidate.glob("*.json*"))]
    with zipfile.ZipFile(archive,"w",compression=zipfile.ZIP_DEFLATED) as z:
        for f in content:z.write(f,f.name)
        for f in ["roles.csv","matches.csv","skills.csv","fights.csv","source-tree.txt"]:z.write(a.candidate/f,f)
        if a.team:
            for f in sorted(a.team.glob("*.jsonl")):z.write(f,"full-8v2/"+f.name)
        if a.ladder:z.write(a.ladder/"ladder.jsonl","ladder/ladder.jsonl")
    digest=hashlib.sha256(archive.read_bytes()).hexdigest()
    t=[f"# รอบ {a.iteration} — ผลหลังปรับครบทั้งชุด","",f"Baseline {baseline}; candidate {tree} (commit บน PR {a.source}). ชุดเดิม 36 เกม Standard 4v1 / 1,728 ปะทะ / 288 ด่านสกิล; ตรวจคู่และข้อมูลครบ. Focused tests {a.tests}.","",a.note,"","| ฝั่ง/แมพ | ชนะทีม ก่อน→หลัง | เสมอ ก่อน→หลัง | ปะทะสำเร็จ ก่อน→หลัง | สกิลสำเร็จ ก่อน→หลัง |","|---|---:|---:|---:|---:|"]
    def vals(matches,roles,side,mp):
        m=[r for r in matches if r["expert"]==side and (mp=="all" or r["map"]==mp)]
        rows=[r for (map,_),r in roles.items() if map==mp and r["side"]==side]
        return (f'{sum(r["winner"]==side for r in m)}/{len(m)}',sum(r["winner"]=="draw" for r in m),
                f'{sum(int(r["firstContactWins"]) for r in rows)}/{sum(int(r["contacts"]) for r in rows)}',
                f'{sum(int(r["skillSuccess"]) for r in rows)}/{sum(int(r["opportunities"]) for r in rows)}')
    for side,name in (("survivors","คน"),("hunter","ผี")):
        for mp,label in (("dorm","หอพัก"),("hospital","โรงพยาบาล"),("all","รวม")):
            t.append("| "+name+" "+label+" | "+" | ".join(f"{x}→{y}" for x,y in zip(vals(before,rb,side,mp),vals(after,ra,side,mp)))+" |")
    for mp,label in (("all","รวม"),("dorm","หอพัก"),("hospital","โรงพยาบาล")):
        t+=["",f"## รายตัว: {label}","","| ตัวละคร | ทีมชนะ ก่อน→หลัง | ปะทะ ก่อน→หลัง | สกิล ก่อน→หลัง | คะแนนเทียบยาก ก่อน→หลัง |","|---|---:|---:|---:|---:|"]
        for key,b in rb.items():
            if key[0]!=mp:continue
            c=ra[key]
            def pair(k,n):return f'{b[k]}/{b[n]}→{c[k]}/{c[n]}'
            def gain(r):return r["scoreChangePercent"]+"%" if r["scoreChangePercent"] else "—"
            t.append("| "+b["name"]+" | "+" | ".join([pair("teamWins","matches"),pair("firstContactWins","contacts"),pair("skillSuccess","opportunities"),gain(b)+"→"+gain(c)])+" |")
    if a.team:
        t+=["","## Full 8v2 แยกจากชุดเดิม","12 รอบ รอบละ 90 วินาที; เกมที่ยังไม่จบไม่ใช่แพ้หรือชนะ. แยกจาก benchmark เดิม.","","| ฝั่งผู้เชี่ยวชาญ | แมพ | ผี | งาน | หัวใจตีได้ | ผล |","|---|---|---|---:|---:|---|"]
        for side in ("survivors","hunter"):
            rows=read_lines(a.team/(side+".jsonl"));assert len(rows)==6
            for r in rows:
                assert len(r["scores"])==10
                t.append(f'| {side} | {r["map"]} | {", ".join(r["types"])} | {r["work"]} | {sum(x.get("heartsHit",0) for x in r["scores"])} | {r["result"]} |')
    if a.ladder:
        rows=read_lines(a.ladder/"ladder.jsonl")
        assert len(rows)==288 and len({(r["map"],r["side"],r["role"],r["level"],r["scenario"]) for r in rows})==288
        t+=["","## ระดับทั้งสี่: ชุดเสริม 288 สถานการณ์","เทียบฝ่ายยากโดยใช้ seed และคู่ตัวเดิม; ไม่ใช่เกมเต็ม.","","| ฝั่ง | ง่าย | ปกติ | ยาก | ผู้เชี่ยวชาญ |","|---|---:|---:|---:|---:|"]
        for side,label in (("survivors","คนหลบ"),("hunter","ผีตีโดน")):
            vals=[]
            for level in ("easy","normal","hard","expert"):
                v=[r for r in rows if r["level"]==level and r["side"]==side]
                vals.append(f'{sum(r["hit"]==(side=="hunter") for r in v)}/{len(v)}')
            t.append("| "+label+" | "+" | ".join(vals)+" |")
    t+=["",f"ข้อมูลดิบและ CSV: [{archive.name}]({archive.name})",f"SHA-256: `{digest}`.","", "เกณฑ์ >80% เดิมไม่เปลี่ยน. ห้ามนำชุดนี้แทน baseline ห้าม resume ข้ามต้นฉบับ และไม่สรุปว่าทุกอาชีพผ่านจากผลรวม. ไม่ทดสอบ iPad/WAN."]
    (a.dest/(stem+"-full-report.th.md")).write_text("\n".join(t)+"\n",encoding="utf-8")

if __name__=="__main__":main()
