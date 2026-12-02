# -*- coding: utf-8 -*-
import re
import pathlib

text = pathlib.Path(__file__).resolve().parent.parent.joinpath("src/lib/dict.ts").read_text(
    encoding="utf-8"
)
pat = re.compile(
    r'"([^"]+)":\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]'
)
dari_markers = [
    "می‌ش",
    "می‌ت",
    "می‌شو",
    "می‌گ",
    " است",
    "این ",
    "آن ",
    "اگر ",
    "هرگز ",
    "خود",
    "همان",
    "همین",
    "قبل",
    "بعد",
    "چند ",
    "از ",
    "به ",
    "در ",
    "با ",
    "برای ",
    "روی ",
    "ثبت‌ش",
    "لغو ",
    "شده ",
    "نیست",
    "نمی‌",
    "قابل ",
    "باید",
    "توانید",
    "خرید",
    "فروش",
    "محموله",
    "مشتری",
    "انبار",
    "هزینه",
    "قیمت",
]
items = []
for m in pat.finditer(text):
    key, fa, ps, en = m.group(1), m.group(2), m.group(3), m.group(4)
    if not ps.strip():
        continue
    if fa == ps:
        continue
    hits = [x for x in dari_markers if x in ps]
    if hits:
        items.append((key, ps, hits))
print("count", len(items))
for key, ps, hits in items:
    print(key)
    print("  ", ps.replace("\n", " ")[:160])