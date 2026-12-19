"""Build the phone site as a portable Worker ES module. Run from the project root."""
import csv
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from tools.build import build

if __name__ == '__main__':
    build()
    with (ROOT/'data'/'places.csv').open(encoding='utf-8-sig') as f:
        directory = {r['id']:[r['name'],int(r['floor'])] for r in csv.DictReader(f)}
    page = (ROOT/'CampusCue_MITS.html').read_text(encoding='utf-8')
    source = (ROOT/'mobile'/'worker.js').read_text(encoding='utf-8')
    source = source.replace('__CAMPUS_DIRECTORY__',json.dumps(directory,ensure_ascii=False),1)
    source = source.replace('__CAMPUS_PAGE__',json.dumps(page,ensure_ascii=False),1)
    (ROOT/'mobile'/'index.mjs').write_bytes(source.encode('utf-8'))
    print('Mobile site module built in mobile/index.mjs')
