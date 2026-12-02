# -*- coding: utf-8 -*-
"""PS strings that still look like untranslated Dari."""
import re
import pathlib

text = pathlib.Path(__file__).resolve().parent.parent.joinpath("src/lib/dict.ts").read_text(
    encoding="utf-8"
)
pat = re.compile(
    r'"([^"]+)":\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]'
)
markers = [
    "خرید",
    "فروش",
    "محموله",
    "مشتری",
    "انبار",
    "فروشنده",
    "مصرف",
    "گزارش",
    "جستجو",
    "ویرایش",
    "ذخیره",
    "خروج",
    "ورود",
    "اگر ",
    "این ",
    "با ",
    "می‌ش",
    "می‌ت",
    "خود",
    "همان",
    "همین",
]
for m in pat.finditer(text):
    key, fa, ps, en = m.group(1), m.group(2), m.group(3), m.group(4)
    if ps == fa:
        continue
    if any(x in ps for x in markers):
        print(f"{key}\t{ps[:100]}")