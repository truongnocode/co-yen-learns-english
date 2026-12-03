"""Prepare the «CKI - Ninh Bình» papers (end-of-term I, 2026-2027, Ninh Bình teacher group 1).

Usage:
  uv run --no-project --with openpyxl --with gdown python -X utf8 scripts/import-ninhbinh.py prepare SRC_DIR

SRC_DIR holds the downloaded teacher packages extracted per spreadsheet row (x/E6-01, x/E7-05 …)
and inventory.json (see docs/NINHBINH-CKI-IMPORT.md). For every distinct paper this script:
  - numbers the papers per grade in spreadsheet order (duplicate uploads are skipped),
  - dumps the paper and every key/transcript document to tmp/ninhbinh-import/gNN-NN/*.txt
    (highlighted text marked ⟦like this⟧, images saved under public/data/gradeN-cki-ninhbinh/images),
  - converts every audio file to MP3 96 kbps (audio only, never cut),
  - writes a skeleton JSON (metadata + audio) unless a reviewed JSON already exists.
Sections, answers, explanations and transcripts are then filled in by review (reviewed: true).
"""
import hashlib
import importlib.util
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('vedec', BASE / 'scripts/import-grade6-vedec.py')
vedec = importlib.util.module_from_spec(spec)
spec.loader.exec_module(vedec)

AUDIO = ('.mp3', '.wav', '.m4a', '.aac', '.wma', '.mp4', '.ogg')
KEYWORDS = ('ĐÁP ÁN', 'DAP AN', 'DAP_AN', 'ANSWER', 'HƯỚNG DẪN', 'HUONG DAN', 'HDC', 'TAPESCRIPT', 'TRANSCRIPT', 'MA TRẬN', 'ĐẶC TẢ', 'NỘI DUNG', 'BẢN ĐẶC')


def nfc(value):
    return unicodedata.normalize('NFC', value)


def is_aux(path):
    name = nfc(path.name).upper()
    return any(k in name for k in KEYWORDS)


def dump(path, exam_id, is_key):
    lines = []
    for b in vedec.read_doc(path, exam_id, is_key):
        marks = set(b['marks'])
        marked = ''.join('⟦' + ch + '⟧' if i in marks else ch for i, ch in enumerate(b['text'])).replace('⟧⟦', '')
        images = re.findall(r'<img src="([^"]+)"', b['html'])
        lines.append(('[TF] ' if b.get('tf') else '') + marked + (' [IMG ' + ' '.join(images) + ']' if images else ''))
    return '\n'.join(lines)


def prepare(src, grades=(6, 7, 8, 9)):
    inventory = json.loads((src / 'inventory.json').read_text(encoding='utf-8'))
    seen = {}
    counters = {}
    plan = []
    for row, info in inventory.items():
        grade = int(row[1])
        if grade not in grades: continue
        root = src / 'x' / row
        files = [f for f in sorted(root.rglob('*')) if f.is_file() and '__MACOSX' not in f.parts and not f.name.startswith(('._', '~$'))]
        docs = [f for f in files if f.suffix.lower() == '.docx' and not f.name.startswith('~$')]
        audio = [f for f in files if f.suffix.lower() in AUDIO]
        papers = [f for f in docs if not is_aux(f)]
        highlighted = [f for f in docs if 'VÀNG' in nfc(f.name).upper() or 'VANG' in nfc(f.name).upper()]
        paper = max(papers, key=lambda f: f.stat().st_size) if papers else (highlighted[0] if highlighted else None)
        if paper is None:
            plan.append({'row': row, 'skip': 'no paper document'}); continue
        digest = hashlib.sha256(paper.read_bytes()).hexdigest()
        if digest in seen:
            plan.append({'row': row, 'skip': f'duplicate of {seen[digest]}'}); continue
        counters[grade] = counters.get(grade, 0) + 1
        number = counters[grade]
        exam_id = f'nb-g{grade}-{number:02d}'
        seen[digest] = row
        plan.append({'row': row, 'id': exam_id, 'paper': str(paper.relative_to(root)), 'keys': [str(f.relative_to(root)) for f in docs if f != paper], 'audio': [str(f.relative_to(root)) for f in audio]})

        folder = f'grade{grade}-cki-ninhbinh'
        out = BASE / 'public/data' / folder
        vedec.OUT = out; vedec.DATA_URL = f'/data/{folder}'; vedec.GRADE = grade
        review = BASE / 'tmp/ninhbinh-import' / exam_id
        review.mkdir(parents=True, exist_ok=True)
        (review / 'paper.txt').write_text(dump(paper, exam_id, False), encoding='utf-8')
        # Same blocks as HTML (bold, underline, images) to copy into question html.
        (review / 'paper.html.txt').write_text('\n'.join(b['html'] for b in vedec.read_doc(paper, exam_id, False)), encoding='utf-8')
        for i, key in enumerate(f for f in docs if f != paper):
            (review / f'key{i + 1}.txt').write_text(f'# {nfc(key.name)}\n' + dump(key, exam_id, True), encoding='utf-8')
        tracks = []
        for ai, f in enumerate(audio):
            name = f'{exam_id}-{ai + 1}.mp3'
            dest = out / 'audio' / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            if not dest.exists():
                subprocess.run(['ffmpeg', '-y', '-v', 'error', '-nostdin', '-i', str(f), '-map', '0:a:0', '-codec:a', 'libmp3lame', '-b:a', '96k', str(dest)], check=True)
            duration = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', str(dest)], text=True).strip())
            tracks.append({'title': f'Bài nghe {ai + 1}' if len(audio) > 1 else 'Bài nghe đầy đủ', 'sourceName': nfc(f.name), 'src': f'/data/{folder}/audio/{name}', 'duration': round(duration, 2)})
        (review / 'source.txt').write_text(f'row: {row}\npaper: {nfc(paper.name)}\nkeys: ' + ', '.join(nfc(f.name) for f in docs if f != paper) + '\naudio: ' + ', '.join(f"{t['src']} ← {t['sourceName']} ({t['duration']:.0f}s)" for t in tracks), encoding='utf-8')
        target = out / f'{exam_id}.json'
        if target.exists() and json.loads(target.read_text(encoding='utf-8')).get('reviewed'):
            continue
        skeleton = {'id': exam_id, 'number': number, 'title': f'Đề {number:02d}', 'subtitle': f'Tiếng Anh {grade} · CKI - Ninh Bình · Năm học 2026-2027',
                    'sourceRow': row, 'sourceHash': digest, 'sections': [], 'audio': tracks}
        target.write_text(json.dumps(skeleton, ensure_ascii=False, indent=2), encoding='utf-8')
    (BASE / 'tmp/ninhbinh-import/plan.json').write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding='utf-8')
    print({g: n for g, n in sorted(counters.items())}, 'skipped:', [p for p in plan if 'skip' in p])


if __name__ == '__main__':
    if len(sys.argv) not in (3, 4) or sys.argv[1] != "prepare":
        sys.exit(__doc__)
    prepare(Path(sys.argv[2]), tuple(int(g) for g in sys.argv[3].split(",")) if len(sys.argv) == 4 else (6, 7, 8, 9))
