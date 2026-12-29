/**
 * Files an edition away so its stories stay readable after the next one replaces it.
 *   node --experimental-strip-types archive.ts edition.json out/
 * writes out/index.json (the days), out/days/<date>.json (each day's headlines), out/reads.json (the
 * articles that aren't news, newest first), out/times.json (when each story was published) and
 * out/articles/<key>.json (one article each, fetched only when someone opens it).
 * A story is listed once, under the first day it appeared. Nothing is ever removed.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { checkEdition, keyOf, realDay } from './schema.ts';
import type { Edition } from './schema.ts';

const [from, out] = process.argv.slice(2);
if (!from || !out) throw new Error('usage: archive.ts edition.json out/');
const ed = JSON.parse(readFileSync(from, 'utf8')) as Edition;
const wrong = checkEdition(ed);
if (wrong.length || !realDay(ed.edition)) throw new Error(`not a readable edition: ${wrong[0]}`);

mkdirSync(`${out}/days`, { recursive: true });
mkdirSync(`${out}/articles`, { recursive: true });
const read = (path: string): any => JSON.parse(readFileSync(path, 'utf8'));
const write = (path: string, data: unknown): void => writeFileSync(path, `${JSON.stringify(data)}\n`);

const days = new Map<string, any[]>(readdirSync(`${out}/days`).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), read(`${out}/days/${f}`)]));
const reads: any[] = existsSync(`${out}/reads.json`) ? read(`${out}/reads.json`) : [];
// Kün shows readers when a story came out. It runs a minute after publishing, so now is that moment.
const times: Record<string, string> = existsSync(`${out}/times.json`) ? read(`${out}/times.json`) : {};
const now = `${new Date().toISOString().slice(0, 16)}Z`;
const listed = new Set([...days.values(), reads].flat().map((x) => x.key));

const fresh: unknown[] = [];
const freshReads: unknown[] = [];
let written = 0;
for (const s of [...ed.brief, ...(ed.more ?? []), ...ed.places, ...(ed.reads ?? [])] as any[]) {
  if (!s.full) continue;
  const key = keyOf(s);
  const article = { key, title: s.title, full: s.full, day: s.day, url: s.url, id: s.id, series: s.series, art: s.art, by: s.by, topic: s.topic };
  // A corrected story overwrites its article, so old links show the correction.
  const path = `${out}/articles/${key}.json`;
  const text = `${JSON.stringify(article)}\n`;
  if (!existsSync(path) || readFileSync(path, 'utf8') !== text) { writeFileSync(path, text); written++; }
  const old = reads.findIndex((x) => x.key === key);
  if (old >= 0) reads[old] = { ...reads[old], title: s.title, line: s.line, series: s.series, art: s.art };
  // What a list needs to sort and to draw a story. Those filed before this existed get it while they are still in the edition.
  const more = { topic: s.topic, tags: s.full.tags, art: s.art };
  for (const items of days.values()) { const at = items.findIndex((x) => x.key === key); if (at >= 0) items[at] = { ...items[at], ...more }; }
  if (old >= 0) reads[old] = { ...reads[old], tags: s.full.tags };
  if (listed.has(key)) continue;
  listed.add(key);
  times[key] = now;
  if (s.series) freshReads.push({ key, title: s.title, line: s.line, day: s.day, series: s.series, art: s.art, tags: s.full.tags });
  else fresh.push({ key, title: s.title, line: s.line ?? s.text[0], by: s.by, day: s.day, ...more });
}
// Promises: one list, growing. A story may add its own, or say what became of an earlier one.
const first = new URL('vows-first.json', import.meta.url);
const vows: any[] = existsSync(`${out}/vows.json`) ? read(`${out}/vows.json`) : existsSync(first) ? read(first as any) : [];
for (const s of [...ed.brief, ...(ed.more ?? []), ...ed.places] as any[]) {
  const key = keyOf(s);
  const from = { story: s.title.ru, day: s.day, by: s.by, src: s.url };
  if (s.vow) {
    const { plan, ...v } = s.vow;
    const state = v.due === null ? 'nodate' : plan ? 'plan' : 'wait';
    const at = vows.findIndex((x) => x.id === key);
    // A corrected story corrects its promise, unless something has since become of it.
    if (at < 0) vows.push({ id: key, key, ...v, state, ...from });
    else if (!vows[at].news) vows[at] = { ...vows[at], ...v, state, ...from };
  }
  if (s.settles) {
    const { id, state, note, when, due } = s.settles;
    const v = vows.find((x) => x.id === id);
    if (!v) { console.warn(`no promise called ${id}: ${s.title.ru}`); continue; }
    Object.assign(v, { state, note, ...(when ? { when } : {}), ...(due ? { due } : {}), news: { key, ...from } });
  }
}
write(`${out}/vows.json`, vows);
if (fresh.length) days.set(ed.edition, [...fresh, ...(days.get(ed.edition) ?? [])]);
for (const [day, items] of days) write(`${out}/days/${day}.json`, items);
write(`${out}/times.json`, times);
write(`${out}/reads.json`, [...freshReads, ...reads].sort((a: any, b: any) => b.day.localeCompare(a.day)));
write(`${out}/index.json`, { days: [...days].sort(([a], [b]) => b.localeCompare(a)).map(([day, items]) => ({ day, n: items.length })) });
console.log(`${ed.edition}: ${fresh.length} new stories and ${freshReads.length} articles filed, ${written} articles written`);
