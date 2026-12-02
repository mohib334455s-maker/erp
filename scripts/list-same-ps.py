# -*- coding: utf-8 -*-
import re
import pathlib

text = pathlib.Path(__file__).resolve().parent.parent.joinpath("src/lib/dict.ts").read_text(
    encoding="utf-8"
)
pat = re.compile(
    r'"([^"]+)":\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]'
)
items = [(m.group(1), m.group(2), m.group(3)) for m in pat.finditer(text)]
same = [(k, fa) for k, fa, ps in items if fa == ps and fa.strip()]
print("total", len(items), "same", len(same))
for k, fa in same:
    print(f"{k}\t{fa}")