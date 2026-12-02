import re
import pathlib
text = pathlib.Path("src/lib/dict.ts").read_text(encoding="utf-8")
keys = re.findall(r'"([a-z0-9_.]+)":', text)
pathlib.Path("scripts/dict-keys.txt").write_text("\n".join(keys), encoding="utf-8")
print(len(keys))