# -*- coding: utf-8 -*-
"""Replace Pashto column in dict.ts using per-key translations."""
import re
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DICT_PATH = ROOT / "src/lib/dict.ts"

# Full Pashto strings per key (business Afghan Pashto)
PS: dict[str, str] = {}

def ps(key: str, fa: str, en: str) -> str:
    return PS.get(key, None)

# Load inline translations from ps_data below
exec(open(ROOT / "scripts/ps-data.py", encoding="utf-8").read(), {"PS": PS})

pat = re.compile(
    r'"([^"]+)":\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]'
)

text = DICT_PATH.read_text(encoding="utf-8")
missing: list[str] = []

def repl(m: re.Match) -> str:
    key, fa, old_ps, en = m.group(1), m.group(2), m.group(3), m.group(4)
    new_ps = PS.get(key)
    if not new_ps:
        missing.append(key)
        new_ps = old_ps
    def esc(s: str) -> str:
        return s.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{key}": ["{esc(fa)}", "{esc(new_ps)}", "{esc(en)}"]'

new_text = pat.sub(repl, text)
DICT_PATH.write_text(new_text, encoding="utf-8")
print(f"updated {len(PS)} keys, missing {len(missing)}")
if missing:
    pathlib.Path(__file__).parent.joinpath("ps-missing.txt").write_text("\n".join(missing), encoding="utf-8")