import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkEdition, outletOk } from './schema.ts';
import type { Edition, Full } from './schema.ts';
import { copied, numbersIn, pageText, review } from './check.ts';
import { articleProblems, styleProblems } from './style.ts';

const good = (): Edition => {
  const e = JSON.parse(readFileSync(new URL('./edition.json', import.meta.url), 'utf8')) as Edition;
  // Editions from before “More stories” have none; the tests need some.
  e.more ??= e.places.slice(0, 4).map(({ by, url, lang, day, title }, i) => ({ topic: 'country', by, url: `${url}?${i}`, lang, day, title, line: title }));
  // The same for articles that are not news.
  e.reads ??= [{ id: 'r', day: e.edition, series: 'how', title: e.brief[0]!.title, line: e.brief[0]!.title, art: 'clock', full: structuredClone(e.brief[0]!.full!) }];
  return e;
};
let n = 0;
const test = async (name: string, fn: () => void | Promise<void>): Promise<void> => {
  try {
    await fn();
    n++;
  } catch (e) {
    console.error(`FAILED: ${name}`);
    throw e;
  }
};
const broken = (change: (e: Edition) => void): string => {
  const e = good();
  change(e);
  return checkEdition(e).join('\n');
};

await test('the edition in the app passes', () => assert.deepEqual(checkEdition(good()), []));
await test('junk is refused, never thrown on', () => {
  for (const x of [null, 1, 'x', [], {}, { edition: 5, brief: [null], number: [], thread: 1, many: null, places: [{}] }]) assert.ok(checkEdition(x).length > 0);
});
await test('missing Russian is refused', () => assert.match(broken((e) => (e.brief[0]!.title.ru = ' ')), /brief\[0\]\.title\.ru/));
await test('long headlines are refused', () => assert.match(broken((e) => (e.brief[1]!.title.en = 'x'.repeat(71))), /limit is 70/));
await test('impossible dates are refused', () => assert.match(broken((e) => (e.edition = '2026-02-30')), /real date/));
await test('repeated ids are refused', () => assert.match(broken((e) => (e.brief[1]!.id = e.brief[0]!.id)), /used twice/));
await test('an edition without More stories still passes', () => assert.deepEqual(checkEdition({ ...good(), more: undefined }), []));
await test('a short story needs a known topic and one line', () => {
  assert.match(broken((e) => (e.more![0]!.topic = 'gossip' as never)), /more\[0\]\.topic/);
  assert.match(broken((e) => (e.more![0]!.line.ru = '')), /more\[0\]\.line\.ru/);
  assert.match(broken((e) => (e.more![0]!.url = 'https://example.com/')), /more\[0\]\.url/);
});
const article = (): Full => ({
  blocks: [
    { k: 'p', d: 0, text: { en: 'A rare word here.', ru: 'Тут редкое слово.' } },
    { k: 'chart', d: 1, title: { en: 'c', ru: 'c' }, unit: { en: 'u', ru: 'u' }, digits: 0, points: [1, 2].map((v) => ({ at: { en: 'a', ru: 'a' }, v, say: { en: 's', ru: 's' } })), src: { en: 's', ru: 's' } },
    { k: 'calc', d: 1, title: { en: 'c', ru: 'c' }, ask: { en: 'a', ru: 'a' }, unit: { en: 'u', ru: 'u' }, min: 0, max: 5, step: 1, start: 1, outs: [{ label: { en: 'l', ru: 'l' }, unit: { en: 'u', ru: 'u' }, mul: 2, digits: 0 }], src: { en: 's', ru: 's' } },
    { k: 'p', d: 2, text: { en: 'More.', ru: 'Ещё.' } },
  ],
  terms: [{ word: { en: 'rare word', ru: 'редкое слово' }, means: { en: 'm', ru: 'm' } }],
  sources: [{ by: 'x', url: 'https://nur.kz/a' }],
});
const brokenArticle = (change: (f: Full) => void): string => broken((e) => { const f = article(); change(f); e.brief[0]!.full = f; });
await test('a full article passes, and each kind of mistake in it is refused', () => {
  assert.equal(brokenArticle(() => {}), '');
  assert.match(brokenArticle((f) => (f.terms![0]!.word.ru = 'нет такого')), /does not appear/);
  assert.match(brokenArticle((f) => (f.blocks[0]!.d = 1)), /paragraph with d 0/);
  assert.match(brokenArticle((f) => Object.assign(f.blocks[2]!, { step: 0 })), /slider needs/);
  assert.match(brokenArticle((f) => Object.assign(f.blocks[1]!, { k: 'video' })), /not a block/);
  assert.match(brokenArticle((f) => (f.sources[0]!.url = 'https://example.com')), /approved outlet/);
});
await test('each new widget is checked', () => {
  const t = { en: 'a', ru: 'a' };
  const withBlock = (b: object): string => brokenArticle((f) => (f.blocks[1] = { d: 1, title: t, src: t, ...b } as never));
  const step = (done: boolean): object => ({ head: t, text: t, done });
  assert.equal(withBlock({ k: 'guess', ask: t, unit: t, min: 0, max: 9, step: 1, digits: 0, answer: 4, reveal: t }), '');
  assert.match(withBlock({ k: 'guess', ask: t, unit: t, min: 0, max: 9, step: 1, digits: 0, answer: 12, reveal: t }), /answer between/);
  assert.equal(withBlock({ k: 'steps', steps: [step(true), step(false), step(false)] }), '');
  assert.match(withBlock({ k: 'steps', steps: [step(false), step(true), step(false)] }), /nothing can be done after/);
  assert.match(withBlock({ k: 'dots', each: t, groups: [{ fig: t, label: t, n: 601 }] }), /limit is 600/);
  assert.match(withBlock({ k: 'live', unit: t, note: t, digits: 0, beat: true, perMinute: 400 }), /150 a minute/);
  assert.match(withBlock({ k: 'sides', sides: [{ who: t, says: t }] }), /2 to 3 items/);
  assert.match(withBlock({ k: 'order', ask: t, items: [] }), /3 to 6 items/);
  assert.match(withBlock({ k: 'pick', ask: t, options: [] }), /2 to 6 items/);
  const three = [1, 2, 3].map((v) => ({ name: t, fig: t, v }));
  assert.equal(withBlock({ k: 'order', items: three }), '');
  assert.equal(withBlock({ k: 'levels', items: three }), '');
  assert.match(withBlock({ k: 'levels', items: [{ name: t, fig: t, v: 0 }, three[0]] }), /above zero/);
  assert.equal(withBlock({ k: 'share', fig: t, line: t, n: 80 }), '');
  assert.match(withBlock({ k: 'share', fig: t, line: t, n: 180 }), /0 to 100/);
  assert.equal(withBlock({ k: 'note', items: [t, t] }), '');
  assert.match(withBlock({ k: 'note', items: [t] }), /2 to 4 lines/);
});
await test('a section without a full article is refused', async () => {
  const e = good();
  delete e.number.full;
  assert.match((await review(e, null, e.edition)).fix.join('\n'), /has no full article/);
});
await test('a story without a full article is refused', async () => {
  const e = good();
  delete e.places[0]!.full;
  const real = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  try {
    assert.match((await review(e, null, e.edition)).fix.join('\n'), /has no full article/);
  } finally {
    globalThis.fetch = real;
  }
});
await test('a pin outside the country is refused', () => assert.match(broken((e) => (e.places[0]!.lon = 10)), /inside Kazakhstan/));
await test('a timeline out of order is refused', () => assert.match(broken((e) => e.thread.steps.reverse()), /oldest to newest/));
await test('only approved outlets can be linked', () => {
  assert.ok(outletOk('https://kz.kursiv.media/a'));
  for (const u of ['http://nur.kz/a', 'https://nur.kz.evil.com/', 'https://evilnur.kz/', 'https://a@nur.kz/', 'javascript:alert(1)', 'https://nur.kz:8443/', '', null]) assert.ok(!outletOk(u), String(u));
});
await test('numbers match however they are written', () => {
  assert.deepEqual([...numbersIn('15 000, 15,000 и 9,2% или 9.2; 43,3')], ['15000', '9.2', '43.3']);
});
await test('copied sentences are caught, rewritten ones are not', () => {
  const src = 'Аудиторы установили, что из 393 заданий 149 не были выполнены в полном объёме за три года.';
  assert.ok(copied('Как пишут, из 393 заданий 149 не были выполнены в полном объёме.', src));
  assert.equal(copied('Проверили 393 задания. До конца довели не все: 149 остались невыполненными.', src), null);
});
await test('page text drops scripts and tags', () => assert.equal(pageText('<p>a&nbsp;b</p><script>x</script>&laquo;c&raquo;').trim(), 'a b «c»'));
await test('an svg inside an attribute does not swallow the article', () => assert.match(pageText(`<img src="data:image/svg+xml,<svg viewBox='0 0 1 1'/>" alt=""><p>text</p><svg><path/></svg>`), /text/));
await test('15 тысяч counts as 15000', () => assert.ok(numbersIn('около 15 тысяч записей').has('15000')));
await test('a future date, a dead link and copying each block an edition', async () => {
  const real = globalThis.fetch;
  const e = good();
  const url = e.brief[0]!.url;
  e.more![0]!.url = e.brief[2]!.url;
  globalThis.fetch = (async (u: string) => {
    const body = u === e.brief[1]!.url ? e.brief[1]!.text[0]!.ru : 'x';
    return { url: u, ok: u !== url, status: u === url ? 404 : 200, text: async () => body } as Response;
  }) as typeof fetch;
  try {
    const r = await review(e, null, '2026-12-01');
    const all = r.fix.join('\n');
    assert.match(all, /in the future/);
    assert.match(all, /Dead link/);
    assert.match(all, /word for word/);
    assert.match(all, /already in this edition/);
    assert.ok(r.look.some((l) => /could not find/.test(l)));
    assert.match(r.report, /^## Not ready/);
  } finally {
    globalThis.fetch = real;
  }
});
await test('articles that are not news are optional, but checked', () => {
  assert.deepEqual(checkEdition({ ...good(), reads: undefined }), []);
  assert.match(broken((e) => (e.reads![0]!.series = 'gossip' as never)), /reads\[0\]\.series/);
  assert.match(broken((e) => (e.reads![0]!.full.sources[0]!.url = 'https://example.com/')), /OUTLETS or REFERENCE/);
});
await test('the reader’s own day can only be filled in there', () => {
  const p = { k: 'p' as const, d: 0 as const, text: { en: 'At {sunrise}', ru: 'В {sunrise}' } };
  assert.deepEqual(checkEdition((() => { const e = good(); const f = e.reads![0]!.full; f.blocks[0] = p; delete f.terms; return e; })()), []);
  assert.match(broken((e) => (e.brief[0]!.full!.blocks[0] = p)), /cannot|can fill/);
  assert.match(broken((e) => (e.reads![0]!.full.blocks[0] = { ...p, text: { en: '{moon}', ru: '{moon}' } })), /\{moon\}/);
});
await test('every story needs a known picture', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async (u: string) => ({ url: u, ok: true, status: 200, text: async () => 'x' })) as unknown as typeof fetch;
  try {
    const e = good();
    e.brief[0]!.art = 'unicorn';
    e.brief[1]!.art = e.brief[2]!.art = 'robot';
    const all = (await review(e, null, '2027-01-01')).fix.join('\n');
    assert.match(all, /needs a picture/);
    assert.match(all, /used twice in The Brief/);
  } finally {
    globalThis.fetch = real;
  }
});
await test('the written standard is enforced', async () => {
  for (const good of ['Твоей машине больше десяти лет? Налог будет меньше на 30 или 50%.', 'По данным полиции, людей вывели. Заявление «Мы являемся лидером» никто не проверял.', 'Новый iPhone 17 стоит дороже — это заметили все.', 'Автобусы ходят каждые 10–15 минут, а Wi-Fi есть в кафе.', 'Вывод простой: 3 : 1 в пользу хозяев поля.']) assert.deepEqual(styleProblems(good), [], good);
  for (const bad of ['Данный закон приняли.', 'Он является врачом.', 'Стоит отметить, что цены выросли.', 'В рамках проверки нашли долг.', 'Вы можете оплатить счёт.', 'Это это важно.', 'Кoнцерт отменили.', 'Он 看 пришёл.', 'Клуб "Кайрат" выиграл.', 'Клуб «Кайрат выиграл.', 'Завтра - выходной.', 'Цены  выросли.', 'Цены выросли , но не все.', `${'слово и '.repeat(16)}конец.`]) assert.ok(styleProblems(bad).length, bad);
  assert.equal(articleProblems(['Ура! Вот это да!']).length, 1);
  assert.equal(articleProblems(['Кто? Где? Когда? Зачем?']).length, 1);
  assert.deepEqual(articleProblems(['Цены выросли. Кто заметил? Почти все.']), []);
});
console.log(`${n} news desk tests passed`);
