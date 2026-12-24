/**
 * Checks an edition before anyone is asked to approve it:
 *   node check.ts edition.json [previous.json]
 * Prints a report in Markdown. Exits with 1 if anything must be fixed.
 *
 * Must fix: wrong format, a dead link, a future date, or sentences copied from the source.
 * Look at: numbers that were not found in the source, and pages that refuse automatic reading.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ART, checkEdition, outletOk, referenceOk, TOPICS } from './schema.ts';
import type { Block, Edition, Full, Read, Story, Text } from './schema.ts';
import { articleProblems, postMentions, styleProblems } from './style.ts';
import { mediaProblems } from './media.ts';
import { postLink, postOf } from './schema.ts';

/** Every passage in a widget that a reader could take as fact. Labels and notes about the drawing itself are left out. */
function widgetTexts(v: unknown, key = ''): Text[] {
  if (['src', 'each', 'unit', 'note', 'ask'].includes(key) || typeof v !== 'object' || v === null) return [];
  if (Array.isArray(v)) return v.flatMap((x) => widgetTexts(x));
  const o = v as Record<string, unknown>;
  if (typeof o.en === 'string' && typeof o.ru === 'string') return [o as unknown as Text];
  return Object.entries(o).flatMap(([k, x]) => widgetTexts(x, k));
}

/** Everything a full article states as fact, and everything it says in its own words. */
function fullTexts(f: Full): { facts: Text[]; all: Text[] } {
  const plain = (n: number): Text => ({ en: String(n), ru: String(n) });
  const facts = f.blocks.flatMap((b): Text[] => {
    if (b.k === 'calc') return [b.title];
    if (b.k === 'chart') return [...widgetTexts(b), ...b.points.map((p) => plain(p.v))];
    if (b.k === 'guess') return [...widgetTexts(b), plain(b.answer)];
    if (b.k === 'live' && b.beat) return [...widgetTexts(b), plain(b.perMinute)];
    return widgetTexts(b);
  });
  return { facts, all: [...facts, ...(f.terms ?? []).map((t) => t.means)] };
}

/** The readable text of a page. */
export function pageText(html: string): string {
  const named: Record<string, string> = { nbsp: ' ', amp: '&', quot: '"', laquo: '«', raquo: '»', mdash: '—', ndash: '–', lt: '<', gt: '>' };
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    // Lazy-loaded images can carry a whole <svg> inside an attribute; drop those before looking for real ones.
    .replace(/="[^"]*<[^"]*"/g, '=""')
    .replace(/<(svg|noscript)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&([a-z]+);/g, (m, n: string) => named[n] ?? m)
    .replace(/\s+/g, ' ');
}

/** Numbers worth checking, written one way: 15 000 and 15,000 become 15000; 9,2 becomes 9.2. */
export function numbersIn(text: string): Set<string> {
  const flat = text.replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
  const found = new Set(flat.match(/\d+(?:\.\d+)?/g) ?? []);
  // “15 тысяч” also counts as 15000.
  for (const [, n] of flat.matchAll(/(\d+(?:\.\d+)?)\s*(?:тыс|мың|thousand)/giu)) found.add(String(Math.round(Number(n) * 1000)));
  return found;
}

const words = (s: string): string[] => s.toLowerCase().replace(/ё/g, 'е').match(/[\p{L}\p{N}]+/gu) ?? [];

/** The first run of `n` words that appears word for word in the source, or null. */
export function copied(ours: string, source: string, n = 8): string | null {
  const hay = ` ${words(source).join(' ')} `;
  const w = words(ours);
  for (let i = 0; i + n <= w.length; i++) {
    const run = w.slice(i, i + n).join(' ');
    if (hay.includes(` ${run} `)) return run;
  }
  return null;
}

/** The posts a page shows inside its own article. */
export function postsIn(page: string): string[] {
  const found = page.replace(/\\\//g, '/').match(/https:\/\/(?:www\.)?(?:instagram\.com\/(?:p|reel)\/[\w-]+|threads\.(?:com|net)\/@[\w.]+\/post\/[\w-]+|(?:x|twitter)\.com\/\w+\/status\/\d+|tiktok\.com\/@[\w.]+\/video\/\d+|youtube(?:-nocookie)?\.com\/embed\/[\w-]{11})/g) ?? [];
  const plain = found.map((u) => u.replace(/\/\/(www\.)?threads\.(com|net)/, '//www.threads.com').replace(/\/\/(www\.)?(x|twitter)\.com/, '//x.com').replace(/\/\/(www\.)?instagram/, '//www.instagram').replace(/\/\/(www\.)?tiktok/, '//www.tiktok').replace(/\/\/(www\.)?youtube(-nocookie)?\.com\/embed\//, '//www.youtube.com/watch?v='));
  return [...new Set(plain)].filter((u) => postOf(u));
}

type Page = { ok: true; text: string; posts: string[] } | { ok: false; dead: boolean; why: string };
async function open(url: string): Promise<Page> {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'NewsDeskCheck/1.0', accept: 'text/html' }, signal: AbortSignal.timeout(20_000) });
    if (!(outletOk(url) ? outletOk : referenceOk)(r.url)) return { ok: false, dead: true, why: 'the link leads away from the approved sites' };
    if (r.status === 404 || r.status === 410) return { ok: false, dead: true, why: 'the page does not exist' };
    if (!r.ok) return { ok: false, dead: false, why: `the site answered ${r.status}` };
    const raw = await r.text();
    return { ok: true, text: pageText(raw), posts: postsIn(raw) };
  } catch {
    return { ok: false, dead: false, why: 'the site did not answer' };
  }
}

/** Edition text is written by a model that read web pages, so nothing in it may act as Markdown or a mention. */
const safe = (s: string): string => s.replace(/[\\`*_{}[\]()#<>|~!]/g, '\\$&').replace(/@/g, '@\u200b').replace(/\s+/g, ' ');

/** Linked words beside a mention of a post that open an outlet's article without saying so. The reader taps them to see the post. */
export function hiddenOutlets(f: Full, known: Set<string> = new Set()): string[] {
  const outlets = f.sources.map((x) => x.by.toLowerCase());
  const links = f.links ?? [];
  return f.blocks.flatMap((b, i, all) => {
    if (b.k !== 'p' || known.has(b.text.ru) || !postMentions(b.text.ru).length) return [];
    const here = links.filter((l) => b.text.ru.includes(l.word.ru));
    if (here.some((l) => postLink(l.url)) || all[i - 1]?.k === 'post' || all[i + 1]?.k === 'post') return [];
    return here.map((l) => l.word.ru).filter((w) => !outlets.some((o) => w.toLowerCase().includes(o.slice(0, 6))));
  });
}

export async function review(x: unknown, previous: Edition | null, today: string): Promise<{ fix: string[]; look: string[]; report: string }> {
  const fix = checkEdition(x);
  const look: string[] = [];
  if (fix.length) return { fix, look, report: `## Not ready\n\n${fix.map((f) => `- ${safe(f)}`).join('\n')}\n` };
  const ed = x as Edition;
  if (ed.edition > today) fix.push(`The edition is dated ${ed.edition}, which is in the future.`);
  if (previous && ed.edition < previous.edition) look.push(`This edition is older than the published one (${previous.edition}). Merge it only if you are taking an edition back.`);

  // Every passage, with the page it came from.
  const parts: { name: string; url: string; lang: string; texts: Text[] }[] = [
    ...[...ed.brief, ...ed.places].map((s: Story) => ({ name: s.title.en, url: s.url, lang: s.lang, texts: [s.title, ...s.text, ...('fig' in s ? [(s as Edition['brief'][number]).fig] : [])] })),
    ...(ed.more ?? []).map((m) => ({ name: m.title.en, url: m.url, lang: m.lang, texts: [m.title, m.line] })),
    ...ed.thread.steps.map((s) => ({ name: s.head.en, url: s.url, lang: 'ru', texts: [s.head, s.text] })),
    ...ed.many.takes.map((k) => ({ name: k.angle.en, url: k.url, lang: 'ru', texts: [k.angle] })),
  ];
  const reads = ed.reads ?? [];
  const everything = [...ed.brief, ...(ed.more ?? []), ...ed.places];
  for (const s of everything) if (!s.topic) fix.push(`“${safe(s.title.en)}” needs a topic: set it to one of the names in CLAUDE.md`);
  for (const s of everything) if (!s.full) fix.push(`“${safe(s.title.en)}” has no full article. Every published story needs one.`);
  const empty = TOPICS.filter((k) => !everything.some((s) => s.topic === k));
  if (empty.length) look.push(`No story yet about: ${empty.join(', ')}`);
  if (ed.brief.length !== 12) look.push(`The Brief has ${ed.brief.length} cards. It should have 12, or 9 to 11 on a thin day.`);
  for (const k of TOPICS) {
    const n = ed.brief.filter((s) => s.topic === k).length;
    if (n > 2) fix.push(`The Brief has ${n} cards about ${k}, the limit is 2`);
  }
  const shown = new Map<string, number>();
  for (const s of everything) {
    if (!ART.includes(s.art as never)) fix.push(`“${safe(s.title.en)}” needs a picture: set art to one of the names in CLAUDE.md`);
    else shown.set(s.art!, (shown.get(s.art!) ?? 0) + 1);
  }
  for (const r of reads) {
    if (!ART.includes(r.art as never)) fix.push(`“${safe(r.title.en)}” needs a picture: set art to one of the names in CLAUDE.md`);
    if (r.day > ed.edition) fix.push(`“${safe(r.title.en)}” is dated after the edition`);
    if (r.full.sources.length < 2) fix.push(`“${safe(r.title.en)}” needs at least two sources`);
  }
  // There are only so many pictures, so a bigger edition may repeat them more often.
  const most = Math.max(2, Math.ceil((everything.length + reads.length) / 20));
  for (const [a, n] of shown) if (n > most) fix.push(`The picture ${a} is used ${n} times, the limit is ${most}`);
  const top = ed.brief.map((b) => b.art);
  // In The Brief the same picture may come back, but not within the next eleven cards.
  for (const a of new Set(top.filter((x, i) => x && top.slice(Math.max(0, i - 11), i).includes(x)))) fix.push(`The picture ${safe(a!)} is used twice in The Brief, close together`);
  // The three sections open an article of their own too.
  const sections = [ed.number, ed.thread, ed.many];
  for (const s of sections) if (!s.full) fix.push(`“${safe(s.title.en)}” has no full article. Every published story needs one.`);
  const long: { title: Text; full: Full }[] = [...[...everything, ...sections].filter((s): s is typeof s & { full: Full } => s.full !== undefined), ...reads];
  // Readers asked for long reads. A thin source can justify a shorter one, so this is a note and not a block.
  for (const s of long) {
    const words = s.full.blocks.reduce((n, b) => n + (b.k === 'p' ? b.text.ru.trim().split(/\s+/).length : 0), 0);
    if (words < 180) look.push(`The full article “${safe(s.title.en)}” is short: ${words} Russian words. Aim for 200 or more.`);
  }
  // Reading should be restful: a card tells, it never tests the reader.
  for (const s of long) for (const b of s.full.blocks) {
    if (b.k === 'guess') fix.push(`“${safe(s.title.en)}” has a guess card. Kün no longer shows it: use another card, or put the number in the text.`);
    if ((b.k === 'pick' || b.k === 'calc' || b.k === 'morning') && [b.title, b.ask].some((t) => /\?/.test(t.en + t.ru))) fix.push(`The card “${safe(b.title.en)}” asks the reader a question. Say it as a statement in title and ask.`);
    if (b.k === 'order' && b.ask) fix.push(`The card “${safe(b.title.en)}” has an ask. Leave it out: the list is shown already in order.`);
  }
  // Posts and photographs: at most two in an article, and each is checked with the site it comes from.
  await Promise.all(long.map(async (s) => {
    const media = s.full.blocks.filter((b) => b.k === 'post' || b.k === 'photo');
    if (media.length > 2) fix.push(`“${safe(s.title.en)}” has ${media.length} posts and photos, the limit is 2`);
    if (media.some((b) => b.k === 'post') && (s as Partial<Story>).topic === 'law') look.push(`“${safe(s.title.en)}” shows a post in a story about crime or courts. Take it out if it shows a private person, a victim or a child.`);
    for (const b of media) {
      const r = await mediaProblems(b);
      fix.push(...r.fix.map((w) => `“${safe(s.title.en)}”: ${safe(w)}`));
      look.push(...r.look.map((w) => `“${safe(s.title.en)}”: ${safe(w)}`));
    }
  }));
  // The written standard, STYLE.md. Texts that are already published are left alone: only what is new has to pass.
  const passages = (v: unknown): string[] => (typeof v !== 'object' || v === null ? [] : Array.isArray(v) ? v.flatMap(passages) : typeof (v as Text).ru === 'string' ? [(v as Text).ru] : Object.values(v).flatMap(passages));
  const known = new Set(passages(previous));
  const paragraphs = (f: Full): string[] => f.blocks.flatMap((b) => (b.k === 'p' ? [b.text.ru] : []));
  for (const s of [...everything, ...reads, ...sections]) {
    const wrong = new Set(passages(s).filter((t) => !known.has(t)).flatMap(styleProblems));
    if (s.full && paragraphs(s.full).some((t) => !known.has(t))) for (const w of articleProblems(paragraphs(s.full))) wrong.add(w);
    for (const w of wrong) fix.push(`“${safe(s.title.ru)}” breaks STYLE.md: ${safe(w)}`);
  }
  // Tags tie stories together, so every new article has them, spelled the way they already are.
  const spelled = new Map<string, Text>();
  const same = (g: Text): string => g.en.toLowerCase();
  if (previous) for (const s of [...previous.brief, ...(previous.more ?? []), ...previous.places, ...(previous.reads ?? [])]) for (const g of s.full?.tags ?? []) spelled.set(same(g), g);
  for (const s of long) {
    if (sections.includes(s as never) || paragraphs(s.full).every((t) => known.has(t))) continue;
    if ((s.full.tags ?? []).length < 2) fix.push(`“${safe(s.title.en)}” needs 2 to 5 tags in full.tags, see “Tags” in CLAUDE.md`);
    for (const g of s.full.tags ?? []) if (spelled.has(same(g)) && spelled.get(same(g))!.ru !== g.ru) fix.push(`The tag “${safe(g.ru)}” in “${safe(s.title.en)}” already exists as “${safe(spelled.get(same(g))!.ru)}”: spell it the same way`);
  }
  // A reader who hears of a post wants to open it: a link on those words, or the post itself beside them.
  for (const s of long) {
    const links = s.full.links ?? [];
    const any = links.length > 0 || s.full.blocks.some((b) => b.k === 'post');
    s.full.blocks.forEach((b, i, all) => {
      if (b.k !== 'p' || known.has(b.text.ru)) return;
      const here = links.some((l) => b.text.ru.includes(l.word.ru)) || all[i - 1]?.k === 'post' || all[i + 1]?.k === 'post';
      for (const m of postMentions(b.text.ru)) {
        if (here || (!m.named && any)) continue;
        // An article that isn't news may speak of posts in general, so there a person decides.
        ((s as Partial<Read>).series ? look : fix).push(`“${safe(s.title.en)}” speaks of a post the reader can't open: “${safe(m.said.slice(0, 90))}”. Put the post card next to that paragraph, or add the words to full.links with the address of the post or of the outlet's page that shows it.`);
      }
    });
    for (const w of hiddenOutlets(s.full, known)) fix.push(`“${safe(s.title.en)}”: the words “${safe(w)}” open an outlet's article, not the post. Link the post itself; if that is impossible, name the outlet in the linked words, for example «скриншот показал Tengrinews».`);
    for (const l of links) if (postOf(l.url)) {
      const r = await mediaProblems({ k: 'post', d: 0, title: l.word, what: l.word, src: l.word, url: l.url, who: '' } as Block, undefined, true);
      fix.push(...r.fix.map((w) => `“${safe(s.title.en)}”: ${safe(w)}`));
    }
  }
  // An article is never only text, except a grave one that no card would suit.
  for (const s of long) {
    if (s.full.blocks.some((b) => b.k !== 'p') || paragraphs(s.full).every((t) => known.has(t))) continue;
    const say = `“${safe(s.title.en)}” is text only. Add the card that fits it best: a widget with a fact from its sources, a post or a photo.`;
    ((s as Partial<Story>).topic === 'law' ? look : fix).push(say);
  }
  const urls = [...new Set([...parts.map((p) => p.url), ...long.flatMap((s) => s.full.sources.map((x) => x.url)), ...ed.number.sources.map((s) => s.url)])];
  const pages = new Map<string, Page>();
  // A few at a time, to be polite to the outlets.
  const queue = [...urls];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let u = queue.shift(); u; u = queue.shift()) pages.set(u, await open(u));
  }));
  for (const u of urls) {
    const p = pages.get(u)!;
    if (!p.ok) (p.dead ? fix : look).push(`${p.dead ? 'Dead link' : 'Could not be opened automatically'}: ${u} (${p.why})`);
  }
  for (const p of parts) {
    const page = pages.get(p.url)!;
    if (!page.ok) continue;
    const have = numbersIn(page.text);
    const miss = new Set<string>();
    for (const t of p.texts) {
      for (const n of numbersIn(p.lang === 'en' ? t.en : t.ru)) if (Number(n) > 9 && !have.has(n)) miss.add(n);
      for (const l of [t.en, t.ru, t.kk ?? '']) {
        const run = copied(l, page.text);
        if (run) fix.push(`“${safe(p.name)}” repeats the source word for word: “${safe(run)}”`);
      }
    }
    if (miss.size) look.push(`“${safe(p.name)}”: could not find ${[...miss].join(', ')} in the source. Check by eye.`);
  }
  // The chart and the two introductions draw on several pages, so they are checked against all of their sources together.
  const wide = (name: string, texts: Text[], from: string[]): void => {
    const got = from.map((u) => pages.get(u)!);
    const all = got.map((g) => (g.ok ? g.text : '')).join(' ');
    const have = numbersIn(all);
    const miss = [...new Set(texts.flatMap((t) => [...numbersIn(t.ru)]))].filter((n) => Number(n) > 9 && !have.has(n));
    if (miss.length) look.push(`${name}: could not find ${miss.join(', ')} in its sources. Check by eye.`);
  };
  // A story can turn on something the reader has to see, and its source often shows the post itself.
  for (const s of long) {
    if (s.full.blocks.some((b) => b.k === 'post' || b.k === 'photo') || paragraphs(s.full).every((t) => known.has(t))) continue;
    const posts = [...new Set(s.full.sources.flatMap((x) => { const p = pages.get(x.url)!; return p.ok ? p.posts : []; }))];
    if (posts.length) look.push(`“${safe(s.title.en)}” shows no post, but its sources do: ${posts.slice(0, 6).join(' ')}. Open them. If the story is about how something looks, or about the post itself, add a post card.`);
  }
  for (const s of long) {
    const { facts, all } = fullTexts(s.full);
    const from = s.full.sources.map((x) => x.url);
    wide(`The full article “${safe(s.title.en)}”`, facts, from);
    for (const u of from) {
      const page = pages.get(u)!;
      if (!page.ok) continue;
      for (const t of all) for (const l of [t.en, t.ru, t.kk ?? '']) {
        const run = copied(l, page.text);
        if (run) fix.push(`The full article “${safe(s.title.en)}” repeats a source word for word: “${safe(run)}”`);
      }
    }
  }
  wide('The number', [ed.number.title, ed.number.sub, { en: '', ru: ed.number.points.map((p) => String(p.v)).join(' ; ') }], ed.number.sources.map((s) => s.url));
  wide('The developing story', [ed.thread.title, ed.thread.sub], ed.thread.steps.map((s) => s.url));
  wide('One story, many outlets', [ed.many.title, ed.many.sub], ed.many.takes.map((k) => k.url));
  if (previous && previous.edition !== ed.edition) {
    const old = new Set([...previous.brief, ...(previous.more ?? [])].map((b) => b.url));
    for (const b of [...ed.brief, ...(ed.more ?? [])]) if (old.has(b.url)) look.push(`“${safe(b.title.en)}” was already in the last edition.`);
  }

  // The same article told twice in one edition reads like padding.
  const seen = new Set<string>();
  for (const s of [...ed.brief, ...(ed.more ?? []), ...ed.places]) {
    if (seen.has(s.url)) fix.push(`“${safe(s.title.en)}” uses an article that is already in this edition.`);
    seen.add(s.url);
  }

  const item = (s: Story): string => `**${safe(s.title.ru)}**\n${s.text.map((t) => safe(t.ru)).join(' ')}\n_${safe(s.title.en)}_\n[${safe(s.by)}](${s.url}), ${s.day}\n`;
  const article = (s: (typeof long)[number]): string => {
    const lines = s.full.blocks.map((b) => {
      if (b.k === 'p') return safe(b.text.ru);
      const head = `**[${b.k}] ${safe(b.title.ru)}**`;
      if (b.k === 'chart') return `${head}\n${b.points.map((p) => `- ${safe(p.at.ru)}: ${p.v} ${safe(b.unit.ru)}. ${safe(p.say.ru)}`).join('\n')}`;
      if (b.k === 'compare') return `${head}\n${[b.from, b.to].map((x) => `- ${safe(x.tag.ru)}: ${safe(x.fig.ru)} ${safe(x.line.ru)}`).join('\n')}`;
      if (b.k === 'calc') return `${head}\n${safe(b.src.ru)}`;
      const extra = b.k === 'guess' ? [`${b.answer} ${safe(b.unit?.ru ?? '')}`] : b.k === 'live' ? [`${b.perMinute} ${safe(b.unit.ru)} / мин`, safe(b.note.ru)] : [];
      return `${head}\n${[...extra, ...widgetTexts(b).slice(1).map((x) => safe(x.ru))].map((x) => `- ${x}`).join('\n')}\n_${safe(b.src.ru)}_`;
    });
    const terms = (s.full.terms ?? []).map((t) => `- _${safe(t.word.ru)}_: ${safe(t.means.ru)}`).join('\n');
    return [`#### ${safe(s.title.ru)}`, ...lines, terms, s.full.sources.map((x) => `[${safe(x.by)}](${x.url})`).join(', ')].filter(Boolean).join('\n\n');
  };
  const report = [
    `## ${fix.length ? 'Not ready' : 'Passed'}: edition of ${ed.edition}`,
    fix.length ? `### Must fix\n${fix.map((f) => `- ${f}`).join('\n')}` : '',
    look.length ? `### Please look at\n${look.map((f) => `- ${f}`).join('\n')}` : '',
    `### The Brief\n${ed.brief.map((b) => `${safe(b.fig.ru)} ${safe(b.unit.ru)}\n${item(b)}`).join('\n')}`,
    long.length ? `### Full articles\n${long.map(article).join('\n\n')}` : '',
    ed.more ? `### More stories\n${ed.more.map((m) => `- **${safe(m.title.ru)}** ${safe(m.line.ru)} _${safe(m.title.en)}_ [${safe(m.by)}](${m.url})`).join('\n')}` : '',
    reads.length ? `### Not news\n${reads.map((r) => `- ${r.day} **${safe(r.title.ru)}** ${safe(r.line.ru)}`).join('\n')}` : '',
    `### ${safe(ed.number.title.ru)}\n${safe(ed.number.sub.ru)}`,
    `### ${safe(ed.thread.title.ru)}\n${ed.thread.steps.map((s) => `- ${s.day}: **${safe(s.head.ru)}** ${safe(s.text.ru)} [${safe(s.by)}](${s.url})`).join('\n')}`,
    `### ${safe(ed.many.title.ru)}\n${safe(ed.many.sub.ru)}\n${ed.many.takes.map((k) => `- ${k.t} [${safe(k.by)}](${k.url}): ${safe(k.angle.ru)}`).join('\n')}`,
    `### Near you\n${ed.places.map((p) => `${safe(p.at.ru)}: ${item(p)}`).join('\n')}`,
  ].filter(Boolean).join('\n\n');
  return { fix, look, report: `${report}\n` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const load = (p: string): unknown => {
    try {
      return JSON.parse(readFileSync(p, 'utf8'));
    } catch {
      return null;
    }
  };
  const [file = 'edition.json', prev] = process.argv.slice(2);
  // Editions are dated by the clock in Astana.
  const today = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
  const r = await review(load(file), prev ? (load(prev) as Edition | null) : null, today);
  console.log(r.report);
  process.exitCode = r.fix.length ? 1 : 0;
}
