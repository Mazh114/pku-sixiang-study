#!/usr/bin/env python3
"""build_data.py — 解析 draft4_<key>.md（大学生思想文化素养 25 讲：熊校良 15 + 贾方健 10）
key 形如 20261210_xiong。输出 data.js（SIXIANG：老师 -> 讲 -> 小节卡片），
并把草稿「帧号」行引用的 f_NNNN.jpg 复制到 images/<key>/。
"""
import json, os, re, shutil, sys

ROOT = "/Users/mzh24/agent/ali/课程学习/大学生思想文化素养课堂实录"
SITE = "/Users/mzh24/agent/ali/课程学习/大学生思想文化素养网页"

TEACHERS = [
    dict(suffix="xiong", id="xiong", title="熊校良 老师", note="周四 7-8 节 · 15 讲"),
    dict(suffix="jia", id="jia", title="贾方健 老师", note="周四 7-8 节 · 10 讲"),
]

TAG_RULES = [
    (r"^思考题", "思考题"),
    (r"^随堂", "思考题"),
    (r"^(开场|课间|课尾|课后|通知|事务)", "事务"),
]
DEFAULT_TAG = "知识点"


def tag_of(head: str) -> str:
    for pat, tag in TAG_RULES:
        if re.match(pat, head):
            return tag
    return DEFAULT_TAG


def parse_draft(key: str) -> dict:
    path = os.path.join(ROOT, f"draft4_{key}.md")
    lines = open(path, encoding="utf-8").read().split("\n")

    h1 = next((l for l in lines if l.startswith("# ")), "")
    note = "\n".join(l[2:] if l.startswith("> ") else l[1:]
                     for l in lines if l.startswith(">")).strip()

    sections, cur = [], None
    for line in lines:
        if line.startswith("## "):
            if cur:
                sections.append(cur)
            cur = dict(head=line[3:].strip(), body=[])
        elif cur is not None:
            cur["body"].append(line)
    if cur:
        sections.append(cur)

    out, no = [], 0
    for sec in sections:
        if "时间轴总览" in sec["head"]:
            continue
        no += 1
        time, frame_line, keep = "", "", []
        for l in sec["body"]:
            m = re.match(r"^- 时间[:：]\s*(.*)$", l)
            f = re.match(r"^- 帧号[:：]\s*(.*)$", l)
            if f:
                frame_line = f.group(1).strip()
            elif m:
                if "帧号：" in m.group(1):
                    t, frame_line = m.group(1).split("帧号：", 1)
                    time = t.strip().rstrip("；;")
                else:
                    time = m.group(1).strip()
            else:
                keep.append(l)
        frames, seen = [], set()
        if frame_line:
            for m in re.finditer(r"f_(\d{4})(?:\s*[–—-]\s*f_(\d{4}))?", frame_line):
                a = int(m.group(1))
                b = int(m.group(2)) if m.group(2) else a
                for i in range(a, b + 1):
                    name = f"f_{i:04d}.jpg"
                    if name not in seen:
                        seen.add(name)
                        frames.append(name)
        body = "\n".join(keep).strip()
        tag = tag_of(sec["head"])
        title = re.sub(r"^(知识点|思考题)[:：]\s*", "", sec["head"]) if tag != "事务" else sec["head"]
        out.append(dict(
            id=f"{key}-s{no:02d}", no=f"§{no}", tag=tag,
            title=title, time=time,
            frames=[dict(file=f, caption=frame_line) for f in frames],
            body=body,
        ))
    title = re.sub(r"^#\s*", "", h1).strip() or key
    return dict(key=key, title=title, note=note, sections=out)


teachers_out, needed = [], {}
for t in TEACHERS:
    lecs = []
    for fname in sorted(os.listdir(ROOT)):
        m = re.match(r"^draft4_(\d{8})_(\w+)\.md$", fname)
        if not m or m.group(2) != t["suffix"]:
            continue
        key = f"{m.group(1)}_{m.group(2)}"
        p = parse_draft(key)
        if not p["sections"]:
            print(f"WARN: no sections in {fname}", file=sys.stderr)
        for s in p["sections"]:
            if s["frames"]:
                needed.setdefault(key, set()).update(f["file"] for f in s["frames"])
        lecs.append(dict(dateDir=key, title=p["title"], note=p["note"], sections=p["sections"]))
    teachers_out.append(dict(id=t["id"], title=t["title"], note=t["note"], lectures=lecs))

js = ("/* data.js — 大学生思想文化素养 思考题与知识点（由 build_data.py 从 draft4_*.md 生成，勿手改）\n"
      " * 结构：SIXIANG = [老师 -> 讲 -> 小节卡片]；body 为 markdown。\n"
      " */\n\"use strict\";\n\nconst SIXIANG = " +
      json.dumps(teachers_out, ensure_ascii=False, indent=1) + ";\n")
out = os.path.join(SITE, "data.js")
open(out, "w", encoding="utf-8").write(js)

copied = missing = 0
for key, files in needed.items():
    dst = os.path.join(SITE, "images", key)
    os.makedirs(dst, exist_ok=True)
    for f in sorted(files):
        src = os.path.join(ROOT, key, "frames", f)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(dst, f))
            copied += 1
        elif os.path.exists(os.path.join(dst, f)):
            copied += 1
        else:
            print("MISSING frame:", src, file=sys.stderr)
            missing += 1

n_lec = sum(len(t["lectures"]) for t in teachers_out)
n_sec = sum(len(l["sections"]) for t in teachers_out for l in t["lectures"])
n_ref = sum(len(s["frames"]) for t in teachers_out for l in t["lectures"] for s in l["sections"])
print(f"teachers: {len(teachers_out)}")
print(f"lectures: {n_lec}")
print(f"sections: {n_sec}")
print(f"frame refs: {n_ref}  unique copied: {copied}  missing: {missing}")
print(f"data.js size: {os.path.getsize(out) // 1024} KB")
