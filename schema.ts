/**
 * The shape of a news edition, and the rules every edition must pass.
 * Kün runs this before showing an edition; check.ts runs it before one can be published.
 */
export interface Text {
  en: string;
  ru: string;
  /** Optional. Without it, the Kazakh interface shows the Russian text. */
  kk?: string;
}
export interface Credit {
  by: string;
  url: string;
  /** Language of the original page. */
  lang: 'ru' | 'en' | 'kk';
  day: string;
  /** True only when the source is under CC BY 4.0. */
  cc?: boolean;
  /** Who the outlet itself was quoting. */
  via?: Text;
}
/** How deep a reader must go to see a part: 0 in 30 seconds, 1 in a minute, 2 in the full story. */
export type Depth = 0 | 1 | 2;
export type Block =
  | { k: 'p'; d: Depth; text: Text }
  /** Bars that light up one by one as the reader scrolls past the line written for each. */
  | { k: 'chart'; d: Depth; title: Text; unit: Text; digits: number; points: { at: Text; v: number; say: Text }[]; src: Text }
  /** Two amounts of the same thing, drawn to scale, with a divider to drag between them. */
  | { k: 'compare'; d: Depth; title: Text; from: Side; to: Side; src: Text }
  /** A slider and what it leads to: input × mul + add, rounded up to a whole number when `up` is set. */
  | { k: 'calc'; d: Depth; title: Text; ask: Text; unit: Text; min: number; max: number; step: number; start: number; outs: { label: Text; unit: Text; mul: number; add?: number; up?: boolean; digits: number }[]; src: Text }
  /** The reader guesses a number on a slider, then sees the real one. */
  | { k: 'guess'; d: Depth; title: Text; ask: Text; unit?: Text; min: number; max: number; step: number; digits: number; answer: number; reveal: Text; src: Text }
  /** A big number as a crowd of dots. Groups add up: the first is lit alone, the next joins it. */
  | { k: 'dots'; d: Depth; title: Text; each: Text; groups: { fig: Text; label: Text; n: number }[]; src: Text }
  /** What each side says, with equal room for both. */
  | { k: 'sides'; d: Depth; title: Text; sides: { who: Text; says: Text }[]; src: Text }
  /** A journey, one tap at a time. `done` is true only for what has already happened. */
  | { k: 'steps'; d: Depth; title: Text; steps: { head: Text; text: Text; done: boolean }[]; src: Text }
  /** A rate that runs while the reader watches. `beat` makes it pulse once per count. */
  | { k: 'live'; d: Depth; title: Text; unit: Text; perMinute: number; digits: number; beat?: boolean; note: Text; src: Text }
  /** Things to put in order, smallest first. */
  | { k: 'share'; d: Depth; title: Text; fig: Text; n: number; line: Text; src: Text }
  | { k: 'levels'; d: Depth; title: Text; items: { name: Text; fig: Text; v: number }[]; src: Text }
  | { k: 'note'; d: Depth; title: Text; items: Text[]; src: Text }
  | { k: 'order'; d: Depth; title: Text; ask?: Text; items: { name: Text; fig: Text; v: number }[]; src: Text }
  /** Pick the case that is yours. */
  | { k: 'pick'; d: Depth; title: Text; ask: Text; options: { label: Text; fig: Text; text: Text }[]; src: Text }
  /** The reader sets the time they get up; Kün compares it with sunrise where they live. */
  | { k: 'morning'; d: Depth; title: Text; ask: Text; src: Text }
  /** Somebody's public post. The platform's own copy loads only when the reader taps; `what` says what it shows. */
  | { k: 'post'; d: Depth; title: Text; url: string; who: string; what: Text; doubt?: 'ai' | 'unsure'; src: Text }
  /** A photograph from Wikimedia Commons under a free licence. `alt` says what is in it, `src` where and when it was taken. */
  | { k: 'photo'; d: Depth; title: Text; file: string; w: number; h: number; alt: Text; author: string; licence: string; src: Text };
export interface Side {
  tag: Text;
  fig: Text;
  line: Text;
  v: number;
}
export interface Full {
  blocks: Block[];
  /** Words explained on tap. Each must appear, spelled the same way, in a paragraph. */
  terms?: { word: Text; means: Text }[];
  /** 2 to 5 names a reader would follow: people, companies, places, subjects. */
  tags?: Text[];
  /** Words in a paragraph that open the post they speak of, or the outlet's page that shows it. */
  links?: { word: Text; url: string }[];
  sources: { by: string; url: string }[];
}
/** Pictures drawn for Kün, one per subject. CLAUDE.md says what each one suits. */
export const ART = [
  'coins', 'card', 'chart', 'factory', 'oil', 'scales', 'gavel', 'cuffs', 'lock', 'parliament',
  'ballot', 'megaphone', 'globe', 'helmet', 'phone', 'chip', 'robot', 'satellite', 'rocket', 'planet',
  'pills', 'syringe', 'heart', 'microscope', 'train', 'car', 'plane', 'traffic', 'mic', 'film',
  'book', 'guitar', 'trophy', 'football', 'gamepad', 'pyramid', 'tree', 'flame', 'umbrella', 'cold',
  'paw', 'city', 'crane', 'bulb', 'tap', 'apple', 'cap', 'clock', 'gift', 'bag',
  'idea', 'chatbot', 'deadline', 'scrolling', 'couple', 'abroad', 'crowd', 'coworker', 'goggles', 'alone',
  'laptop', 'server', 'brain', 'thinking', 'computer', 'fake', 'drone', 'battery', 'headphones', 'camera',
  'signal', 'robotarm', 'screen', 'power', 'balloon', 'hourglass', 'eye', 'magnifier', 'key', 'letter',
  'maze', 'chess', 'dice', 'domino', 'magnet', 'ladder', 'chair', 'suitcase', 'coffee', 'sleep',
  'summit', 'volcano', 'ship', 'compass', 'telescope', 'dna', 'flask', 'dumbbell', 'bike', 'burger',
  'plate', 'ring', 'pen', 'vinyl', 'puzzle', 'bowl', 'candle', 'crown', 'scissors', 'calculator',
  'piggy', 'sun',
] as const;
export type ArtId = (typeof ART)[number];
/** What a news story is about. Readers filter the whole edition by it. */
export const TOPICS = ['country', 'politics', 'law', 'money', 'world', 'ai', 'tech', 'science', 'health', 'nature', 'auto', 'travel', 'culture', 'stars', 'games', 'sport'] as const;
export interface Story extends Credit {
  topic?: (typeof TOPICS)[number];
  title: Text;
  /** The picture above the story, an id from ART. */
  art?: string;
  text: Text[];
  /** The long version. The short one above is always shown first. */
  full?: Full;
}
export const TINTS = ['night', 'steel', 'plum', 'ember', 'moss', 'dusk'] as const;
export interface BriefStory extends Story {
  id: string;
  fig: Text;
  unit: Text;
  tint: (typeof TINTS)[number];
}
/** A short item under The Brief: a headline, one sentence and the link. */
export interface MoreStory extends Credit {
  topic: (typeof TOPICS)[number];
  title: Text;
  /** The picture above its article, an id from ART. */
  art?: string;
  line: Text;
  /** The article it opens. */
  full?: Full;
}
export interface PlaceStory extends Story {
  at: Text;
  lon: number;
  lat: number;
}
export const SERIES = ['world', 'people', 'ai', 'tech', 'mind', 'money', 'culture', 'how', 'weekend', 'sun', 'love', 'work', 'health', 'food', 'history', 'space', 'nature', 'travel', 'games'] as const;
/** An article that is not news. It has no outlet behind it, only the sources listed in `full`. */
export interface Read {
  id: string;
  day: string;
  series: (typeof SERIES)[number];
  title: Text;
  line: Text;
  art: string;
  full: Full;
}
/** Kün replaces these in the paragraphs of a Read with the reader's own day, for example {sunrise} with 08:17. */
export const TOKENS = ['city', 'sunrise', 'sunset', 'day', 'latest', 'latestDay'] as const;
/**
 * A promise a story reports, filed away until its date (see vows.json on the archive branch).
 * Russian only, like the page that shows them.
 */
export const VOW_TOPICS = ['transport', 'city', 'life', 'nature', 'economy', 'culture'] as const;
export interface VowNew { title: string; who: string; when: string; due: string | null; plan: boolean; topic?: (typeof VOW_TOPICS)[number] }
/** What a later story says became of one. `id` is the promise's id in vows.json. */
export interface VowNews { id: string; state: 'kept' | 'late' | 'moved'; note: string; when?: string; due?: string }

export interface Edition {
  edition: string;
  brief: BriefStory[];
  /** Optional, so that editions from before this part existed still pass. */
  more?: MoreStory[];
  /** Optional. The newest article first, then up to three from the days before. */
  reads?: Read[];
  number: { title: Text; sub: Text; suffix: string; digits: number; points: { at: string; v: number }[]; sources: { by: Text; url: string }[]; full?: Full };
  thread: { title: Text; sub: Text; steps: { day: string; head: Text; text: Text; by: string; url: string }[]; full?: Full };
  many: { title: Text; sub: Text; day: string; takes: { t: string; by: string; m: string; angle: Text; url: string }[]; full?: Full };
  places: PlaceStory[];
}

/** Links may only go to these sites (and their subdomains). Add an outlet here on purpose, never in passing. */
export const OUTLETS = [
  'tengrinews.kz', 'tengrihealth.kz', 'tengrisport.kz', 'kursiv.media', 'nur.kz', 'inbusiness.kz', 'digitalbusiness.kz', 'kapital.kz', 'astanatimes.com',
  'zakon.kz', 'informburo.kz', 'vlast.kz', 'forbes.kz', 'inform.kz', 'the-steppe.com', 'primeminister.kz', 'gov.kz', 'nationalbank.kz', 'globalvoices.org',
];

/** Where articles that are not news may take their facts from, besides the outlets. */
export const REFERENCE = ['nih.gov', 'nhs.uk', 'who.int', 'nasa.gov', 'noaa.gov', 'esa.int', 'rmg.co.uk', 'arxiv.org', 'nobelprize.org', 'un.org', 'unesco.org', 'worldbank.org', 'imf.org', 'oecd.org', 'europa.eu', 'ourworldindata.org', 'nature.com', 'science.org', 'theconversation.com', 'smithsonianmag.com', 'si.edu', 'loc.gov', 'bbc.com', 'bbc.co.uk', 'reuters.com', 'apnews.com', 'webarchive.library.unt.edu'];

export interface Post { site: 'Instagram' | 'TikTok' | 'YouTube' | 'Threads' | 'X'; id: string; /** Null when the platform won't play its posts on other sites. */ embed: string | null; tall: boolean }
/** The post behind a link, or null when it isn't one Kün can show. */
export function postOf(url: unknown): Post | null {
  if (typeof url !== 'string') return null;
  const yt = url.match(/^https:\/\/(?:www\.youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})$/);
  if (yt) return { site: 'YouTube', id: yt[2]!, embed: `https://www.youtube-nocookie.com/embed/${yt[2]}?playsinline=1&rel=0`, tall: yt[1] === 'shorts/' };
  const ig = url.match(/^https:\/\/www\.instagram\.com\/(p|reel)\/([\w-]{5,40})\/?$/);
  if (ig) return { site: 'Instagram', id: ig[2]!, embed: `https://www.instagram.com/${ig[1]}/${ig[2]}/embed/captioned/`, tall: true };
  const th = url.match(/^https:\/\/www\.threads\.com\/@([\w.]{1,30})\/post\/([\w-]{5,40})$/);
  if (th) return { site: 'Threads', id: th[2]!, embed: `https://www.threads.com/@${th[1]}/post/${th[2]}/embed`, tall: true };
  const x = url.match(/^https:\/\/x\.com\/\w{1,15}\/status\/(\d{10,22})$/);
  // `dnt` asks X not to use the visit for advertising.
  if (x) return { site: 'X', id: x[1]!, embed: `https://platform.twitter.com/embed/Tweet.html?dnt=true&id=${x[1]}`, tall: true };
  const tt = url.match(/^https:\/\/www\.tiktok\.com\/@[\w.]{2,30}\/video\/(\d{15,22})$/);
  if (tt) return { site: 'TikTok', id: tt[1]!, embed: null, tall: true };
  return null;
}
/** A single post, also on the networks Kün can link to but not show. */
export const postLink = (url: unknown): boolean => postOf(url) !== null || (typeof url === 'string' && /^https:\/\/(t\.me\/\w{4,32}\/\d+|www\.facebook\.com\/[\w.]+\/(posts|videos)\/[\w-]+\/?)$/.test(url));
/** Licences that let anyone show a picture as long as its author is named. */
export const LICENCE = /^(Public domain|CC0( 1\.0)?|CC BY(-SA)? [1-4]\.[05]( [a-z]{2,4})?)$/i;
const FILE = /^[^/\\?#<>[\]{}|]{3,200}\.(jpe?g|png|webp)$/i;
export const photoUrl = (file: string): string => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=960`;
export const photoPage = (file: string): string => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export const referenceOk = (url: unknown): boolean => linkOk(url, [...OUTLETS, ...REFERENCE]);
export const outletOk = (url: unknown): boolean => linkOk(url, OUTLETS);
function linkOk(url: unknown, sites: string[]): boolean {
  if (typeof url !== 'string') return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.port && sites.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function realDay(v: unknown): boolean {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** A short, stable name for a story: its own id, or a hash of the page it came from. */
export function keyOf(x: { url?: string; id?: string }): string {
  if (!x.url) return x.id ? `r-${x.id}` : '';
  let n = 2166136261;
  for (let i = 0; i < x.url.length; i++) n = Math.imul(n ^ x.url.charCodeAt(i), 16777619);
  return `s-${(n >>> 0).toString(36)}`;
}

/** Everything wrong with an edition, in plain words. An empty list means it can be shown. */
export const checkEdition = (x: unknown): string[] => check(x, false);
/** The same for one article filed away on its own. */
export const checkArticle = (x: unknown): string[] => check(x, true);

function check(x: unknown, filed: boolean): string[] {
  const bad: string[] = [];
  const text = (v: unknown, at: string, max: number): void => {
    if (!isObj(v)) return void bad.push(`${at}: needs en and ru text`);
    for (const l of ['en', 'ru', 'kk']) {
      const s = v[l];
      if (l === 'kk' && s === undefined) continue;
      if (typeof s !== 'string' || !s.trim()) bad.push(`${at}.${l}: is missing`);
      else if (s.length > max) bad.push(`${at}.${l}: ${s.length} characters, the limit is ${max}`);
    }
  };
  const str = (v: unknown, at: string, max: number): void => {
    if (typeof v !== 'string' || !v.trim() || v.length > max) bad.push(`${at}: needs text of up to ${max} characters`);
  };
  const url = (v: unknown, at: string): void => {
    if (!outletOk(v)) bad.push(`${at}: link must be https and go to an approved outlet`);
  };
  const day = (v: unknown, at: string): void => {
    if (!realDay(v)) bad.push(`${at}: needs a real date, YYYY-MM-DD`);
  };
  /** A section may hold as many stories as there are. */
  const ANY = Infinity;
  const list = (v: unknown, at: string, min: number, max: number, each: (o: Obj, at: string) => void): void => {
    if (!Array.isArray(v) || v.length < min || v.length > max) return void bad.push(`${at}: needs ${max === ANY ? `at least ${min}` : `${min} to ${max}`} items`);
    v.forEach((o, i) => (isObj(o) ? each(o, `${at}[${i}]`) : bad.push(`${at}[${i}]: is not an item`)));
  };
  const credit = (o: Obj, at: string): void => {
    text(o.title, `${at}.title`, 70);
    // Kün picks a picture itself when it does not know the name, so only check.ts insists on a known one.
    if (o.art !== undefined) str(o.art, `${at}.art`, 20);
    str(o.by, `${at}.by`, 30);
    url(o.url, `${at}.url`);
    day(o.day, `${at}.day`);
    if (o.lang !== 'ru' && o.lang !== 'en' && o.lang !== 'kk') bad.push(`${at}.lang: must be ru, en or kk`);
    if (o.via !== undefined) text(o.via, `${at}.via`, 90);
    if (o.cc !== undefined && typeof o.cc !== 'boolean') bad.push(`${at}.cc: must be true or left out`);
  };
  const vows = (o: Obj, at: string): void => {
    if (o.vow !== undefined) {
      const v = o.vow;
      if (!isObj(v)) bad.push(`${at}.vow: is not a promise`);
      else {
        str(v.title, `${at}.vow.title`, 90);
        str(v.who, `${at}.vow.who`, 60);
        str(v.when, `${at}.vow.when`, 40);
        if (v.due !== null) day(v.due, `${at}.vow.due`);
        if (typeof v.plan !== 'boolean') bad.push(`${at}.vow.plan: must be true or false`);
        if (v.topic !== undefined && !VOW_TOPICS.includes(v.topic as never)) bad.push(`${at}.vow.topic: must be one of ${VOW_TOPICS.join(', ')}`);
      }
    }
    if (o.settles !== undefined) {
      const v = o.settles;
      if (!isObj(v)) return void bad.push(`${at}.settles: is not an update`);
      if (typeof v.id !== 'string' || !/^s-[\w-]{1,40}$/.test(v.id)) bad.push(`${at}.settles.id: must be a promise's id from vows.json`);
      if (v.state !== 'kept' && v.state !== 'late' && v.state !== 'moved') bad.push(`${at}.settles.state: must be kept, late or moved`);
      str(v.note, `${at}.settles.note`, 200);
      if (v.when !== undefined) str(v.when, `${at}.settles.when`, 40);
      if (v.due !== undefined) day(v.due, `${at}.settles.due`);
    }
  };
  const story = (o: Obj, at: string): void => {
    if (!Array.isArray(o.text) || o.text.length < 1 || o.text.length > 3) bad.push(`${at}.text: needs 1 to 3 paragraphs`);
    else o.text.forEach((p, i) => text(p, `${at}.text[${i}]`, 320));
    credit(o, at);
    if (o.topic !== undefined && !TOPICS.includes(o.topic as never)) bad.push(`${at}.topic: must be one of ${TOPICS.join(', ')}`);
    vows(o, at);
    if (o.full !== undefined) full(o.full, `${at}.full`);
  };
  const num = (v: unknown, at: string): void => {
    if (typeof v !== 'number' || !Number.isFinite(v)) bad.push(`${at}: must be a number`);
  };
  const digits = (v: unknown, at: string): void => {
    if (v !== 0 && v !== 1 && v !== 2) bad.push(`${at}: must be 0, 1 or 2`);
  };
  const full = (x: unknown, at: string, read = false): void => {
    if (!isObj(x)) return void bad.push(`${at}: is not an article`);
    const said = { en: '', ru: '' };
    let first = false;
    let widgets = 0;
    list(x.blocks, `${at}.blocks`, 3, 16, (o, b) => {
      if (o.d !== 0 && o.d !== 1 && o.d !== 2) bad.push(`${b}.d: must be 0, 1 or 2`);
      if (o.k === 'p') {
        text(o.text, `${b}.text`, 480);
        if (o.d === 0) first = true;
        if (isObj(o.text)) for (const s of Object.values(o.text)) for (const [, w] of String(s).matchAll(/\{(.*?)\}/g)) if (!read || !TOKENS.includes(w as never)) bad.push(`${b}.text: {${w}} is not something Kün can fill in here`);
        if (isObj(o.text)) for (const l of ['en', 'ru'] as const) said[l] += ` ${String(o.text[l])}`;
        return;
      }
      widgets++;
      text(o.title, `${b}.title`, 70);
      text(o.src, `${b}.src`, 220);
      if (o.k === 'chart') {
        text(o.unit, `${b}.unit`, 40);
        digits(o.digits, `${b}.digits`);
        list(o.points, `${b}.points`, 2, 8, (p, c) => {
          text(p.at, `${c}.at`, 18);
          num(p.v, `${c}.v`);
          if (typeof p.v === 'number' && p.v < 0) bad.push(`${c}.v: bars cannot be negative`);
          text(p.say, `${c}.say`, 240);
        });
      } else if (o.k === 'compare') {
        for (const side of ['from', 'to']) {
          const p = o[side];
          if (!isObj(p)) bad.push(`${b}.${side}: is missing`);
          else {
            text(p.tag, `${b}.${side}.tag`, 18);
            text(p.fig, `${b}.${side}.fig`, 9);
            text(p.line, `${b}.${side}.line`, 60);
            if (typeof p.v !== 'number' || !(p.v > 0) || !Number.isFinite(p.v)) bad.push(`${b}.${side}.v: must be above zero`);
          }
        }
      } else if (o.k === 'calc') {
        text(o.ask, `${b}.ask`, 60);
        text(o.unit, `${b}.unit`, 20);
        for (const n of ['min', 'max', 'step', 'start']) num(o[n], `${b}.${n}`);
        if (!(Number(o.min) < Number(o.max)) || !(Number(o.step) > 0) || Number(o.start) < Number(o.min) || Number(o.start) > Number(o.max)) bad.push(`${b}: the slider needs min < max, a step above zero and a start between them`);
        list(o.outs, `${b}.outs`, 1, 3, (p, c) => {
          text(p.label, `${c}.label`, 60);
          text(p.unit, `${c}.unit`, 20);
          num(p.mul, `${c}.mul`);
          if (p.add !== undefined) num(p.add, `${c}.add`);
          if (p.up !== undefined && typeof p.up !== 'boolean') bad.push(`${c}.up: must be true or left out`);
          digits(p.digits, `${c}.digits`);
        });
      } else if (o.k === 'guess') {
        text(o.ask, `${b}.ask`, 120);
        if (o.unit !== undefined) text(o.unit, `${b}.unit`, 30);
        text(o.reveal, `${b}.reveal`, 240);
        digits(o.digits, `${b}.digits`);
        for (const n of ['min', 'max', 'step', 'answer']) num(o[n], `${b}.${n}`);
        if (!(Number(o.min) < Number(o.max)) || !(Number(o.step) > 0) || Number(o.answer) < Number(o.min) || Number(o.answer) > Number(o.max)) bad.push(`${b}: the slider needs min < max, a step above zero and an answer between them`);
      } else if (o.k === 'dots') {
        text(o.each, `${b}.each`, 80);
        let total = 0;
        list(o.groups, `${b}.groups`, 1, 4, (p, c) => {
          text(p.fig, `${c}.fig`, 14);
          text(p.label, `${c}.label`, 70);
          if (!Number.isInteger(p.n) || Number(p.n) < 1) bad.push(`${c}.n: must be a whole number above zero`);
          else total += Number(p.n);
        });
        if (total > 600) bad.push(`${b}: ${total} dots, the limit is 600`);
      } else if (o.k === 'sides') {
        list(o.sides, `${b}.sides`, 2, 3, (p, c) => {
          text(p.who, `${c}.who`, 26);
          text(p.says, `${c}.says`, 260);
        });
      } else if (o.k === 'steps') {
        let open = false;
        list(o.steps, `${b}.steps`, 3, 7, (p, c) => {
          text(p.head, `${c}.head`, 60);
          text(p.text, `${c}.text`, 240);
          if (typeof p.done !== 'boolean') bad.push(`${c}.done: must be true or false`);
          if (p.done === true && open) bad.push(`${c}.done: nothing can be done after a step that is not`);
          if (p.done === false) open = true;
        });
      } else if (o.k === 'live') {
        text(o.unit, `${b}.unit`, 30);
        text(o.note, `${b}.note`, 240);
        digits(o.digits, `${b}.digits`);
        if (typeof o.perMinute !== 'number' || !(o.perMinute > 0) || !Number.isFinite(o.perMinute)) bad.push(`${b}.perMinute: must be above zero`);
        if (o.beat !== undefined && typeof o.beat !== 'boolean') bad.push(`${b}.beat: must be true or left out`);
        // Anything faster than this flashes too quickly to be safe or readable.
        if (o.beat === true && Number(o.perMinute) > 150) bad.push(`${b}.perMinute: a beat can be 150 a minute at most`);
      } else if (o.k === 'share') {
        text(o.fig, `${b}.fig`, 14);
        text(o.line, `${b}.line`, 110);
        if (typeof o.n !== 'number' || !(o.n >= 0) || !(o.n <= 100)) bad.push(`${b}.n: must be a share from 0 to 100`);
      } else if (o.k === 'levels') {
        list(o.items, `${b}.items`, 2, 4, (p, c) => {
          text(p.name, `${c}.name`, 34);
          text(p.fig, `${c}.fig`, 10);
          if (typeof p.v !== 'number' || !(p.v > 0) || !Number.isFinite(p.v)) bad.push(`${c}.v: must be above zero`);
        });
      } else if (o.k === 'note') {
        if (!Array.isArray(o.items) || o.items.length < 2 || o.items.length > 4) bad.push(`${b}.items: needs 2 to 4 lines`);
        else o.items.forEach((x, n) => text(x, `${b}.items[${n}]`, 110));
      } else if (o.k === 'order') {
        if (o.ask !== undefined) text(o.ask, `${b}.ask`, 120);
        list(o.items, `${b}.items`, 3, 6, (p, c) => {
          text(p.name, `${c}.name`, 40);
          text(p.fig, `${c}.fig`, 14);
          if (typeof p.v !== 'number' || !(p.v >= 0) || !Number.isFinite(p.v)) bad.push(`${c}.v: must be zero or more`);
        });
      } else if (o.k === 'pick') {
        text(o.ask, `${b}.ask`, 120);
        list(o.options, `${b}.options`, 2, 6, (p, c) => {
          text(p.label, `${c}.label`, 40);
          text(p.fig, `${c}.fig`, 16);
          text(p.text, `${c}.text`, 240);
        });
      } else if (o.k === 'morning') {
        text(o.ask, `${b}.ask`, 60);
      } else if (o.k === 'post') {
        if (!postOf(o.url)) bad.push(`${b}.url: must be the plain address of one Instagram, Threads, X, TikTok or YouTube post`);
        str(o.who, `${b}.who`, 40);
        text(o.what, `${b}.what`, 240);
        if (o.doubt !== undefined && o.doubt !== 'ai' && o.doubt !== 'unsure') bad.push(`${b}.doubt: must be ai, unsure or left out`);
      } else if (o.k === 'photo') {
        if (typeof o.file !== 'string' || !FILE.test(o.file)) bad.push(`${b}.file: must be the name of a picture on Wikimedia Commons, without “File:”`);
        for (const n of ['w', 'h']) if (!Number.isInteger(o[n]) || Number(o[n]) < 300) bad.push(`${b}.${n}: must be the picture's size in pixels, at least 300`);
        text(o.alt, `${b}.alt`, 200);
        str(o.author, `${b}.author`, 80);
        if (typeof o.licence !== 'string' || !LICENCE.test(o.licence)) bad.push(`${b}.licence: must be a free licence, such as CC BY-SA 4.0 or Public domain`);
      } else bad.push(`${b}.k: is not a block Kün knows`);
    });
    if (!first) bad.push(`${at}: needs a paragraph with d 0`);
    if (widgets > 3) bad.push(`${at}: ${widgets} widgets, the limit is 3`);
    if (x.terms !== undefined) {
      list(x.terms, `${at}.terms`, 1, 6, (o, b) => {
        text(o.word, `${b}.word`, 40);
        text(o.means, `${b}.means`, 260);
        if (isObj(o.word)) for (const l of ['en', 'ru'] as const) if (!said[l].includes(String(o.word[l]))) bad.push(`${b}.word.${l}: does not appear in any paragraph`);
      });
    }
    if (x.tags !== undefined) {
      if (!Array.isArray(x.tags) || x.tags.length < 1 || x.tags.length > 5) bad.push(`${at}.tags: needs 2 to 5`);
      else {
        x.tags.forEach((g, i) => text(g, `${at}.tags[${i}]`, 28));
        if (new Set(x.tags.map((g) => String((g as Obj | null)?.ru).toLowerCase())).size < x.tags.length) bad.push(`${at}.tags: one is there twice`);
      }
    }
    if (x.links !== undefined) {
      list(x.links, `${at}.links`, 1, 6, (o, b) => {
        text(o.word, `${b}.word`, 60);
        if (isObj(o.word)) for (const l of ['en', 'ru'] as const) if (!said[l].includes(String(o.word[l]))) bad.push(`${b}.word.${l}: does not appear in any paragraph`);
        if (!postLink(o.url) && !outletOk(o.url) && !(read && referenceOk(o.url))) bad.push(`${b}.url: must be the plain address of one post, or the page of an outlet in OUTLETS that shows it`);
      });
    }
    list(x.sources, `${at}.sources`, 1, 6, (o, b) => {
      str(o.by, `${b}.by`, 40);
      if (!read) url(o.url, `${b}.url`);
      else if (!referenceOk(o.url)) bad.push(`${b}.url: link must be https and go to a site listed in OUTLETS or REFERENCE`);
    });
  };

  if (!isObj(x)) return ['the edition is not readable'];
  if (filed) {
    text(x.title, 'title', 70);
    day(x.day, 'day');
    if (x.art !== undefined) str(x.art, 'art', 20);
    if (x.url !== undefined) url(x.url, 'url');
    if (x.series !== undefined && !SERIES.includes(x.series as never)) bad.push('series: is unknown');
    full(x.full, 'full', x.series !== undefined);
    return bad;
  }
  day(x.edition, 'edition');
  const ids = new Set<unknown>();
  list(x.brief, 'brief', 4, ANY, (o, at) => {
    str(o.id, `${at}.id`, 30);
    if (ids.has(o.id)) bad.push(`${at}.id: is used twice`);
    ids.add(o.id);
    text(o.fig, `${at}.fig`, 7);
    text(o.unit, `${at}.unit`, 42);
    if (!TINTS.includes(o.tint as never)) bad.push(`${at}.tint: must be one of ${TINTS.join(', ')}`);
    story(o, at);
  });
  if (x.more !== undefined) {
    list(x.more, 'more', 4, ANY, (o, at) => {
      if (!TOPICS.includes(o.topic as never)) bad.push(`${at}.topic: must be one of ${TOPICS.join(', ')}`);
      text(o.line, `${at}.line`, 200);
      if (o.full !== undefined) full(o.full, `${at}.full`);
      vows(o, at);
      credit(o, at);
    });
  }
  if (x.reads !== undefined) {
    list(x.reads, 'reads', 1, ANY, (o, at) => {
      str(o.id, `${at}.id`, 30);
      day(o.day, `${at}.day`);
      if (!SERIES.includes(o.series as never)) bad.push(`${at}.series: must be one of ${SERIES.join(', ')}`);
      text(o.title, `${at}.title`, 70);
      text(o.line, `${at}.line`, 200);
      str(o.art, `${at}.art`, 20);
      full(o.full, `${at}.full`, true);
    });
  }
  if (!isObj(x.number)) bad.push('number: is missing');
  else {
    const n = x.number;
    text(n.title, 'number.title', 70);
    text(n.sub, 'number.sub', 260);
    if (typeof n.suffix !== 'string' || n.suffix.length > 3) bad.push('number.suffix: needs up to 3 characters');
    if (n.digits !== 0 && n.digits !== 1 && n.digits !== 2) bad.push('number.digits: must be 0, 1 or 2');
    list(n.points, 'number.points', 4, 40, (o, at) => {
      if (typeof o.v !== 'number' || !Number.isFinite(o.v)) bad.push(`${at}.v: must be a number`);
      if (!realDay(typeof o.at === 'string' && o.at.length === 7 ? `${o.at}-01` : o.at)) bad.push(`${at}.at: needs YYYY-MM or YYYY-MM-DD`);
    });
    if (n.full !== undefined) full(n.full, 'number.full');
    list(n.sources, 'number.sources', 1, 3, (o, at) => {
      text(o.by, `${at}.by`, 40);
      url(o.url, `${at}.url`);
    });
  }
  if (!isObj(x.thread)) bad.push('thread: is missing');
  else {
    text(x.thread.title, 'thread.title', 70);
    text(x.thread.sub, 'thread.sub', 160);
    if (x.thread.full !== undefined) full(x.thread.full, 'thread.full');
    let last = '';
    list(x.thread.steps, 'thread.steps', 3, 8, (o, at) => {
      day(o.day, `${at}.day`);
      if (typeof o.day === 'string' && o.day < last) bad.push(`${at}.day: steps must run from oldest to newest`);
      if (typeof o.day === 'string') last = o.day;
      text(o.head, `${at}.head`, 60);
      text(o.text, `${at}.text`, 180);
      str(o.by, `${at}.by`, 30);
      url(o.url, `${at}.url`);
    });
  }
  if (!isObj(x.many)) bad.push('many: is missing');
  else {
    text(x.many.title, 'many.title', 70);
    text(x.many.sub, 'many.sub', 160);
    if (x.many.full !== undefined) full(x.many.full, 'many.full');
    day(x.many.day, 'many.day');
    list(x.many.takes, 'many.takes', 3, 6, (o, at) => {
      if (typeof o.t !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(o.t)) bad.push(`${at}.t: needs a time, HH:MM`);
      str(o.by, `${at}.by`, 30);
      str(o.m, `${at}.m`, 2);
      text(o.angle, `${at}.angle`, 70);
      url(o.url, `${at}.url`);
    });
  }
  list(x.places, 'places', 4, ANY, (o, at) => {
    text(o.at, `${at}.at`, 40);
    if (typeof o.lon !== 'number' || typeof o.lat !== 'number' || o.lon < 46 || o.lon > 88 || o.lat < 40 || o.lat > 56) bad.push(`${at}: lon and lat must be inside Kazakhstan`);
    story(o, at);
  });
  return bad;
}
