/**
 * Sinh câu ngữ âm từ phiên âm Anh-Anh của từ vựng, không đoán:
 * - Trọng âm: bốn từ cùng số âm tiết, ba từ cùng vị trí dấu ˈ, một từ khác.
 * - Âm: bốn từ cùng có nhóm chữ gạch chân, ba từ đọc giống nhau, một từ khác. Chỉ dùng những chỗ chắc chắn chữ nào đọc âm nào:
 *   nguyên âm của từ một âm tiết, «th», «ch», chữ đầu từ (c, g, h, nguyên âm).
 */
import { PRIMARY_IPA } from '@/data/primaryIpa';

export interface PhoneticWord { en: string; ipa: string; mark?: [start: number, end: number] }
export interface PhoneticQuestion { kind: 'stress' | 'sound'; words: PhoneticWord[]; answer: number }
type Rng = () => number;

const NUCLEUS = /eɪ|aɪ|ɔɪ|əʊ|aʊ|ɪə|eə|ʊə|iː|uː|ɑː|ɔː|ɜː|[ɪiʊueəæʌɒɔɑa]/g;
const SYLLABIC = /[pbtdkɡfvszʃʒθð][lnm](?=$|[^ɪiʊueəæʌɒɔɑaɜj])/g;

// Đọc được hai kiểu (danh từ / động từ), hoặc giọng máy đọc kiểu Mỹ khác phiên âm Anh-Anh: không đem ra hỏi.
const TWO_WAYS = new Set(('present record export import increase decrease produce project object subject desert contest conflict protest permit rebel contract transport progress suspect contrast refund perfect '
  + 'read live wind tear bow lead use close wound row minute excuse house '
  + 'adult address research weekend magazine cigarette cafe garage brochure ballet detail laboratory advertisement debris donate locate translate vacate rotate dictate hairdresser shopkeeper '
  + 'what was aunt laugh ate again math gray favorite tomato tour poor sure envelope data either neither').split(' '));

function shuffle<T>(list: T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Phiên âm trần: bỏ gạch chéo, khoảng trắng. Trả về '' nếu có nhiều cách đọc. */
function bare(ipa: string | undefined): string {
  const text = (ipa ?? '').trim().replace(/^\/|\/$/g, '').trim();
  return !text || /[\s/,;()[\]]/.test(text) ? '' : text;
}

export function stressOf(ipa: string): { syllables: number; stress: number } | null {
  const text = bare(ipa);
  if (!text) return null;
  const count = (part: string, whole: string) => (part.match(NUCLEUS)?.length ?? 0) + (whole.match(SYLLABIC)?.length ?? 0);
  const at = text.indexOf('ˈ');
  const clean = text.replace(/[ˈˌ]/g, '');
  const syllables = count(clean, clean);
  if (syllables < 2) return { syllables, stress: syllables };
  if (at < 0) return null;
  const before = text.slice(0, at).replace(/ˌ/g, '');
  return { syllables, stress: count(before, before) + 1 };
}

interface Spelling { pattern: string; sound: string; mark: [number, number] }

/** Những nhóm chữ trong từ mà ta biết chắc đọc thành âm gì. */
export function spellingsOf(en: string, ipa: string): Spelling[] {
  const word = en.toLowerCase();
  const shape = stressOf(ipa);
  if (!shape) return [];
  const sounds = bare(ipa).replace(/[ˈˌ]/g, '');
  const found: Spelling[] = [];

  if (shape.syllables === 1) {
    const m = word.match(/^(qu|y(?=[aeiou])|w(?=[aeiou])|[bcdfghjklmnpqrstvxz]+(?:w(?=[aeiou]))?|wh|wr|tw|sw|)([aeiou]+y?|y)(w?)([bcdfghjklmnpqrstvxz]*)(e?)$/);
    const nucleus = sounds.match(NUCLEUS)?.[0];
    if (m && nucleus && nucleus !== 'ʊə') {
      const [, head, run, w, coda] = m;
      const pattern = run + w;
      // «a» đọc /ɑː/ mà không có r, l, h theo sau (class, dance…): giọng Mỹ đọc khác.
      const bath = nucleus === 'ɑː' && !/^[rlh]/.test(coda);
      if (!bath) found.push({ pattern: `v:${pattern}`, sound: nucleus, mark: [head.length, head.length + pattern.length] });
    }
  }

  const pair = (letters: string, options: string[]) => {
    const at = word.indexOf(letters);
    if (at < 0 || word.indexOf(letters, at + 1) >= 0) return;
    const heard = options.filter(sound => sounds.includes(sound));
    if (heard.length === 1) found.push({ pattern: letters, sound: heard[0], mark: [at, at + letters.length] });
  };
  pair('th', ['θ', 'ð']);
  if (word.indexOf('ch') >= 0 && !/tch|sch|[ckqx].*ch|ch.*[ckqxt]|sh|ti|ci/.test(word.replace(/ch/, 'ch'))) pair('ch', ['tʃ', 'k', 'ʃ']);

  const first = (letter: string, options: string[]) => {
    const heard = options.find(sound => sounds.startsWith(sound));
    if (word[0] === letter && heard) found.push({ pattern: `^${letter}`, sound: heard, mark: [0, 1] });
  };
  if (word[1] !== 'h') first('c', ['k', 's']);
  first('g', ['ɡ', 'dʒ']);
  if (word[0] === 'h') found.push({ pattern: '^h', sound: sounds[0] === 'h' ? 'h' : '-', mark: [0, 1] });
  if (shape.syllables > 1 && /^[aeiou][bcdfghjklmnpqrstvxz]/.test(word)) {
    const sound = sounds.match(/^(?:juː|ju|eɪ|aɪ|ɔɪ|əʊ|aʊ|ɪə|eə|iː|uː|ɑː|ɔː|ɜː|[ɪiʊueəæʌɒ])/)?.[0];
    if (sound && !(sound === 'ɑː' && word[1] !== 'r')) found.push({ pattern: `^${word[0]}`, sound: sound.replace(/^ju$/, 'juː'), mark: [0, 1] });
  }
  return found;
}

const groupBy = <T,>(list: T[], key: (item: T) => string) => {
  const map = new Map<string, T[]>();
  list.forEach(item => { const k = key(item); map.set(k, [...(map.get(k) ?? []), item]); });
  return map;
};

export function buildPhonetics(vocabulary: { en: string; ipa?: string }[], total = 10, rng: Rng = Math.random): PhoneticQuestion[] {
  const pool = new Map<string, PhoneticWord>();
  vocabulary.forEach(({ en, ipa }) => {
    const word = en.trim();
    const sound = ipa ?? PRIMARY_IPA[word.toLowerCase()];
    if (/^[a-z]{2,}$/i.test(word) && bare(sound) && !TWO_WAYS.has(word.toLowerCase())) pool.set(word.toLowerCase(), { en: word, ipa: sound! });
  });
  const words = [...pool.values()];

  // Mỗi nhóm = các từ cùng dạng câu hỏi, chia theo đáp án (vị trí trọng âm hoặc âm đọc).
  type Entry = { word: PhoneticWord; value: string };
  const families: { kind: PhoneticQuestion['kind']; parts: Entry[][] }[] = [];
  const addFamilies = (kind: PhoneticQuestion['kind'], entries: (Entry & { key: string })[]) => {
    groupBy(entries, e => e.key).forEach(group => {
      const parts = [...groupBy(group, e => e.value).values()];
      if (parts.length > 1 && parts.some(p => p.length >= 3)) families.push({ kind, parts });
    });
  };
  addFamilies('stress', words.flatMap(word => {
    const shape = stressOf(word.ipa);
    return shape && shape.syllables >= 2 && shape.syllables <= 4 ? [{ key: String(shape.syllables), value: String(shape.stress), word }] : [];
  }));
  addFamilies('sound', words.flatMap(word => spellingsOf(word.en, word.ipa).map(s => ({ key: s.pattern, value: s.sound, word: { ...word, mark: s.mark } }))));

  const used = new Set<string>();
  const free = (part: Entry[]) => part.filter(e => !used.has(e.word.en));
  const make = (kind: PhoneticQuestion['kind']): PhoneticQuestion | null => {
    for (const family of shuffle(families.filter(f => f.kind === kind), rng)) {
      const open = family.parts.map(free);
      const major = shuffle(open.filter(p => p.length >= 3), rng).find(p => open.some(q => q !== p && q.length > 0));
      if (!major) continue;
      const odd = shuffle(shuffle(open.filter(p => p !== major && p.length > 0), rng)[0], rng)[0].word;
      const same = shuffle(major, rng).slice(0, 3).map(e => e.word);
      const list = shuffle([odd, ...same], rng);
      list.forEach(w => used.add(w.en));
      return { kind, words: list, answer: list.indexOf(odd) };
    }
    return null;
  };

  const questions: PhoneticQuestion[] = [];
  let wantStress = true;
  while (questions.length < total) {
    const next: PhoneticQuestion | null = make(wantStress ? 'stress' : 'sound') ?? make(wantStress ? 'sound' : 'stress');
    if (!next) break;
    questions.push(next);
    wantStress = next.kind !== 'stress';
  }
  return shuffle(questions, rng);
}
