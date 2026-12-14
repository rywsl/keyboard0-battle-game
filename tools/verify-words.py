"""Run with python tools/verify-words.py path/to/syllabus.pdf (requires pypdf)."""
# https://cet.neea.edu.cn/res/Home/1704/55b02330ac17274664f06d9d3db8249d.pdf
import hashlib
import json
import re
import sys
from pathlib import Path
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != "9166d3c03b7bc43abd9d9df91bd2ef8085b4419286f1e5ca100dea68f3cfd1f1":
    sys.exit("Expected the NEEA 2016 edition, please verify the source")
pool = [line.split()[0] for line in (root/'tools/words.txt').read_text(encoding='utf-8').splitlines()]
pages = {}
pdf = PdfReader(source)
for number in range(20,149):
    for raw in pdf.pages[number].extract_text().splitlines():
        # Keep headwords and derivatives on the same unstarred entry.
        row = raw.strip()
        if '★' in row or not re.match('[A-Za-z]',row):
            continue
        for word in row.split():
            if word in pool and 5 <= len(word) <= 7:
                pages.setdefault(word,number-4)
verified = {w:pages[w] for w in pool if w in pages}
print('Verified',len(verified),'unmatched',set(pool)-pages.keys())
(root/'src/lexicon.json').write_text(json.dumps(verified,indent=2)+'\n',encoding='utf-8')
