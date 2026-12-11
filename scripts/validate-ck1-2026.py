"""Validate reviewed exam-collection JSON and rebuild each index.json.

Collections: ck1 (Đề tháng 11/2026, lớp 6–9), ninhbinh (CKI - Ninh Bình, lớp 6–9) and
nbprimary (CKI - Ninh Bình · Cấp 1, lớp 3–5; items are lessons titled "Bài NN").
Usage: py -X utf8 scripts/validate-ck1-2026.py [--collection ck1|ninhbinh|nbprimary] [--grade N] [--exam ID] [--draft-ok]
--draft-ok skips checks that only reviewed papers must pass (explanations, transcripts).
Exit code 1 when any error is found.
"""
import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
COLLECTIONS = {
    'ck1': {'grades': (6, 7, 8, 9), 'folder': 'grade{g}-ck1-2026', 'glob': 'ck1-g{g}-2026-*.json'},
    'ninhbinh': {'grades': (6, 7, 8, 9), 'folder': 'grade{g}-cki-ninhbinh', 'glob': 'nb-g{g}-*.json'},
    'nbprimary': {'grades': (3, 4, 5), 'folder': 'grade{g}-cki-ninhbinh', 'glob': 'nb-g{g}-*.json', 'title': 'Bài'},
}
KINDS = {'choice', 'tf', 'text', 'manual'}
PARTS = {'LISTENING', 'LANGUAGE FOCUS', 'READING', 'WRITING', 'SPEAKING'}
EXPLANATION_TAGS = {'p', 'strong', 'em', 'u', 'br', 'ul', 'ol', 'li', 'span', 'b', 'i'}
VIETNAMESE = re.compile(r'[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹáàãéèíìóòõúùýĂÂĐÊÔƠƯ]')


class Tags(HTMLParser):
    def __init__(self):
        super().__init__(); self.tags = set()
    def handle_starttag(self, tag, attrs):
        self.tags.add(tag)


def tags(value):
    parser = Tags(); parser.feed(value); return parser.tags


def plain(value):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', value or '')).strip()


def check_exam(path, draft_ok, title_word='Đề'):
    errors, warnings = [], []
    err = errors.append
    exam = json.loads(path.read_text(encoding='utf-8'))
    if exam['id'] != path.stem: err('id does not match file name')
    if not draft_ok and exam.get('reviewed') is not True: err('reviewed must be true')
    if not re.fullmatch(title_word + r' \d{2}', exam.get('title', '')): err(f'title must be "{title_word} NN"')
    section_ids, question_ids = set(), set()
    listening = []
    for s in exam['sections']:
        if s['id'] in section_ids: err(f"duplicate section id {s['id']}")
        section_ids.add(s['id'])
        if s['part'] not in PARTS: err(f"{s['id']}: part '{s['part']}' must be one of {sorted(PARTS)}")
        if not s.get('title', '').strip(): err(f"{s['id']}: empty title")
        # A listening section whose questions are all unscored (paper came without its recording) needs no audio.
        if s['part'] == 'LISTENING' and s['questions'] and not all(q.get('unscored') for q in s['questions']): listening.append(s['id'])
        for q in s['questions']:
            qid = q['id']
            if qid in question_ids: err(f'duplicate question id {qid}')
            question_ids.add(qid)
            if not qid.startswith(s['id'] + '-q'): err(f'{qid}: id must start with its section id')
            if q['kind'] not in KINDS: err(f"{qid}: bad kind {q['kind']}")
            if not plain(q['html']) and '<img' not in q['html']: err(f'{qid}: empty html')
            if not str(q.get('number', '')).strip(): err(f'{qid}: empty number')
            answers = q.get('answers', [])
            if q['kind'] == 'choice':
                opts = q.get('options') or []
                if len(opts) < 2 or any(o not in 'ABCDEFGHIJ' or len(o) != 1 for o in opts): err(f'{qid}: choice options {opts}')
                if not q.get('unscored') and (not answers or any(a not in opts for a in answers)): err(f'{qid}: answers {answers} not in options {opts}')
            elif q['kind'] == 'tf':
                if q.get('options') != ['T', 'F']: err(f'{qid}: tf options must be ["T","F"]')
                if not q.get('unscored') and (len(answers) != 1 or answers[0] not in ('T', 'F')): err(f'{qid}: tf answers {answers}')
            elif q['kind'] == 'text':
                if q.get('options'): err(f'{qid}: text question must not have options')
                if not q.get('unscored') and (not answers or any(not a.strip() for a in answers)): err(f'{qid}: text needs answers')
            elif q['kind'] == 'manual' and answers: err(f'{qid}: manual must have answers []')
            if q.get('unscored') and not q.get('note'): err(f'{qid}: unscored questions need a note')
            for src in re.findall(r'<img[^>]+src="([^"]+)"', q['html'] + q.get('referenceHtml', '')):
                if not (BASE / 'public' / src.lstrip('/')).exists(): err(f'{qid}: missing image {src}')
            explanation = q.get('explanation', '')
            if not draft_ok:
                if len(plain(explanation)) < 40: err(f'{qid}: explanation missing or too short')
                elif not VIETNAMESE.search(explanation): err(f'{qid}: explanation must be Vietnamese')
                bad = tags(explanation) - EXPLANATION_TAGS
                if bad: err(f'{qid}: explanation uses tags {sorted(bad)}')
        for src in re.findall(r'<img[^>]+src="([^"]+)"', s.get('introHtml', '')):
            if not (BASE / 'public' / src.lstrip('/')).exists(): err(f"{s['id']}: missing image {src}")
    covered = set()
    for i, track in enumerate(exam.get('audio', [])):
        src = BASE / 'public' / track['src'].lstrip('/')
        if not src.exists(): err(f'audio {i}: missing file {track["src"]}')
        if not track.get('duration'): err(f'audio {i}: missing duration')
        ids = track.get('sectionIds')
        if not ids: err(f'audio {i}: sectionIds required')
        for sid in ids or []:
            if sid not in listening: err(f'audio {i}: sectionId {sid} is not a listening section with questions')
            covered.add(sid)
        if not draft_ok and len(plain(track.get('transcript', ''))) < 80: err(f'audio {i}: transcript missing')
    if exam.get('audio') and set(listening) - covered: err(f'listening sections without audio: {sorted(set(listening) - covered)}')
    if listening and not exam.get('audio'): err('listening questions but no audio')
    if not draft_ok and exam.get('scopeHtml') is not None and not plain(exam['scopeHtml']): err('scopeHtml is empty')
    numbers = [str(q['number']) for s in exam['sections'] for q in s['questions'] if q['kind'] != 'manual']
    dupes = sorted({n for n in numbers if numbers.count(n) > 1})
    if dupes: warnings.append(f'repeated printed numbers {dupes}')
    return exam, errors, warnings


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--collection', choices=sorted(COLLECTIONS), default='ck1'); ap.add_argument('--grade', type=int, choices=(3, 4, 5, 6, 7, 8, 9)); ap.add_argument('--exam'); ap.add_argument('--draft-ok', action='store_true')
    args = ap.parse_args()
    failed = False
    config = COLLECTIONS[args.collection]
    for grade in [args.grade] if args.grade else config['grades']:
        folder = BASE / 'public/data' / config['folder'].format(g=grade)
        if not folder.exists(): continue
        manifest = []
        for path in sorted(folder.glob(config['glob'].format(g=grade)), key=lambda p: json.loads(p.read_text(encoding='utf-8'))['number']):
            if args.exam and path.stem != args.exam:
                exam = json.loads(path.read_text(encoding='utf-8'))
            else:
                exam, errors, warnings = check_exam(path, args.draft_ok, config.get('title', 'Đề'))
                status = 'OK' if not errors else f'{len(errors)} ERROR(S)'
                print(f'{path.stem}: {status}')
                for e in errors: print('  ERROR', e)
                for w in warnings: print('  warn', w)
                failed |= bool(errors)
            manifest.append({k: exam[k] for k in ('id', 'number', 'title', 'subtitle')} | {
                'questionCount': sum(len(s['questions']) for s in exam['sections']), 'audioCount': len(exam.get('audio', []))})
        (folder / 'index.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
