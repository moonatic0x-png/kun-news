import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkEdition, outletOk } from './schema.ts';
import type { Edition, Full, Text } from './schema.ts';
import { copied, hiddenOutlets, numbersIn, pageText, review, postsIn } from './check.ts';
import { articleProblems, postMentions, styleProblems } from './style.ts';
import { mediaProblems } from './media.ts';
import { LICENCE, postOf } from './schema.ts';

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
await test('only plain addresses of single posts are accepted', () => {
  for (const u of ['https://www.instagram.com/p/CUbHfhpswxt/', 'https://www.instagram.com/reel/CUbHfhpswxt/', 'https://www.tiktok.com/@scout2015/video/6718335390845095173', 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'https://youtu.be/aqz-KE-bpKQ', 'https://www.youtube.com/shorts/aqz-KE-bpKQ', 'https://www.threads.com/@salta._9009/post/DhOGGPOpNTk', 'https://x.com/SpaceX/status/2135491927021932996']) assert.ok(postOf(u), u);
  for (const u of ['http://www.instagram.com/p/CUbHfhpswxt/', 'https://www.instagram.com/nasa/', 'https://www.threads.com/@a', 'https://x.com/SpaceX', 'https://x.com/a/status/2135491927021932996?s=20', 'https://instagram.com.evil.kz/p/CUbHfhpswxt/', 'https://www.tiktok.com/@a/video/1"onload=x', 'https://www.youtube.com/watch?v=aqz-KE-bpKQ&list=x', 'javascript:alert(1)', 5]) assert.equal(postOf(u), null, String(u));
});
await test('only free licences are accepted', () => {
  for (const l of ['Public domain', 'CC0', 'CC BY 4.0', 'CC BY-SA 3.0', 'CC BY-SA 2.0 de']) assert.ok(LICENCE.test(l), l);
  for (const l of ['CC BY-NC 4.0', 'CC BY-ND 4.0', 'Fair use', '© Reuters', 'All rights reserved']) assert.ok(!LICENCE.test(l), l);
});
await test('posts and photos are checked with their sites', async () => {
  const T = { en: 'a', ru: 'а' };
  const say = (status: number, json: unknown) => async () => ({ status, json });
  const post = { k: 'post', d: 0, title: T, url: 'https://youtu.be/aqz-KE-bpKQ', who: 'Blender', what: T, src: T } as const;
  assert.deepEqual(await mediaProblems(post, say(200, { author_name: 'Blender' })), { fix: [], look: [] });
  assert.equal((await mediaProblems(post, say(200, { author_name: 'Somebody' }))).fix.length, 1);
  assert.equal((await mediaProblems(post, say(404, null))).fix.length, 1);
  assert.equal((await mediaProblems(post, say(503, null))).look.length, 1);
  const tik = { ...post, url: 'https://www.tiktok.com/@scout2015/video/6718335390845095173', who: '@scout2015' } as const;
  const same = say(200, { embed_product_id: '6718335390845095173' });
  assert.deepEqual([(await mediaProblems(tik, same)).fix.length, (await mediaProblems(tik, same)).look.length], [0, 1]);
  assert.equal((await mediaProblems({ ...tik, who: 'Somebody' }, same)).fix.length, 1);
  assert.equal((await mediaProblems(tik, say(400, null))).fix.length, 1);
  const tweet = { ...post, url: 'https://x.com/SpaceX/status/2135491927021932996', who: '@SpaceX' } as const;
  assert.deepEqual(await mediaProblems(tweet, say(200, { author_name: 'Space Exploration', author_url: 'https://x.com/SpaceX' })), { fix: [], look: [] });
  assert.equal((await mediaProblems(tweet, say(200, { author_name: 'Fan', author_url: 'https://x.com/fan' }))).fix.length, 1);
  const thread = { ...post, url: 'https://www.threads.com/@abc/post/DhOGGPOpNTk', who: '@abc' } as const;
  assert.deepEqual([(await mediaProblems(thread, say(200, null))).fix.length, (await mediaProblems({ ...thread, who: 'Nobody' }, say(200, null))).fix.length], [0, 1]);
  const photo = { k: 'photo', d: 0, title: T, file: 'A.jpg', w: 1500, h: 1000, alt: T, author: 'Jane Doe', licence: 'CC BY 4.0', src: T } as const;
  const wiki = (l: string, a: string, w = 3000) => say(200, { query: { pages: [{ imageinfo: [{ width: w, height: 2000, extmetadata: { LicenseShortName: { value: l }, Artist: { value: `<a href="x">${a}</a>` } } }] }] } });
  assert.deepEqual(await mediaProblems(photo, wiki('CC BY 4.0', 'Jane Doe')), { fix: [], look: [] });
  assert.equal((await mediaProblems(photo, wiki('CC BY-NC 4.0', 'Jane Doe'))).fix.length, 1);
  assert.equal((await mediaProblems(photo, wiki('CC BY 4.0', 'John Roe'))).fix.length, 1);
  assert.equal((await mediaProblems(photo, wiki('CC BY 4.0', 'Jane Doe', 2000))).fix.length, 1);
  assert.equal((await mediaProblems(photo, say(200, { query: { pages: [{ missing: true }] } }))).fix.length, 1);
});
await test('posts shown by a source are found', () => {
  assert.deepEqual(postsIn('<a href="https://www.threads.net/@a.b/post/DhOGGPOpNTk?x=1"> "https:\\/\\/twitter.com\\/SpaceX\\/status\\/2135491927021932996" <iframe src="https://www.youtube.com/embed/nij2SeF120M?rel=0"> https://www.instagram.com/nasa/'), ['https://www.threads.com/@a.b/post/DhOGGPOpNTk', 'https://x.com/SpaceX/status/2135491927021932996', 'https://www.youtube.com/watch?v=nij2SeF120M']);
});

await test('a mention of a post is noticed, other uses of the names are not', () => {
  for (const [t, named] of [['Илон Маск написал в X, что полёт удался.', true], ['Глава SpaceX написал во вторник в соцсети X об этом.', true], ['В Threads разошлись фото волков.', true], ['Певица выложила видео с репетиции.', true], ['В соцсетях появились кадры дыма.', false], ['Жители пожаловались в Telegram-канале города.', true]] as const) assert.deepEqual(postMentions(t).map((m) => m.named), [named], t);
  for (const t of ['Еврокомиссия оштрафовала TikTok на 1,91 млрд евро.', 'Продавал он их через WhatsApp и Threads.', 'Самолёт Су-57 показали в Дубае.', 'Он занял пост министра.', 'SpaceX посадила ракету.']) assert.deepEqual(postMentions(t), [], t);
});
await test('words can link to a post or to an outlet, and only to those', () => {
  const ed = good();
  const one = ed.brief[0]!;
  const p = one.full!.blocks.find((b) => b.k === 'p')!;
  const same = { word: { ru: p.text.ru.slice(0, 12), en: p.text.en.slice(0, 12) } };
  const said = (url: string): number => { one.full!.links = [{ ...same, url }]; return checkEdition(ed).length; };
  for (const u of ['https://x.com/elonmusk/status/2135465970013499459', 'https://t.me/kun_kz/12', one.url]) assert.equal(said(u), 0, u);
  for (const u of ['https://x.com/elonmusk', 'https://evil.example/a', 'javascript:alert(1)', 'https://t.me/kun_kz']) assert.equal(said(u), 1, u);
  one.full!.links = [{ word: { ru: 'таких слов нет', en: 'no such words' }, url: one.url }];
  assert.equal(checkEdition(ed).length, 2);
});
await test('tags are few, short and never doubled', () => {
  const ed = good();
  const f = ed.brief[0]!.full!;
  const g = (ru: string): Text => ({ ru, en: ru });
  for (const [tags, bad] of [[[g('Цены'), g('Жильё')], 0], [[], 1], [[g('Цены'), g('цены')], 1], [['a', 'b', 'c', 'd', 'e', 'f'].map(g), 1], [[g('х'.repeat(29))], 2]] as const) { f.tags = tags as Text[]; assert.equal(checkEdition(ed).length, bad, JSON.stringify(tags)); }
});
await test('words about a post open the post, or name the outlet they open', () => {
  const page = 'https://tengrinews.kz/a';
  const f = (ru: string, word: string, url = page): Full => ({ sources: [{ by: 'Tengrinews', url: page }], links: [{ word: { ru: word, en: word }, url }], blocks: [{ k: 'p', d: 0, text: { ru, en: ru } }] });
  const said = 'Пассажирка написала в Threads, что её не пустили в самолёт.';
  assert.deepEqual(hiddenOutlets(f(said, 'написала в Threads')), ['написала в Threads']);
  assert.deepEqual(hiddenOutlets(f(said, 'написала в Threads', 'https://www.threads.com/@someone/post/DhTF2ydCK_L')), []);
  assert.deepEqual(hiddenOutlets(f('Пост в Threads удалили, скриншот показал Tengrinews.', 'скриншот показал Tengrinews')), []);
  assert.deepEqual(hiddenOutlets(f('Учёные описали находку в журнале.', 'описали находку')), []);
  assert.deepEqual(hiddenOutlets(f(said, 'написала в Threads'), new Set([said])), []);
});
console.log(`${n} news desk tests passed`);

test('a promise on a story is checked, and so is what became of one', () => {
  const ed = JSON.parse(readFileSync(new URL('edition.json', import.meta.url), 'utf8'));
  ed.more[0].vow = { title: 'Открыть мост', who: 'Акимат', when: 'весной 2027', due: '2027-05-31', plan: false };
  ed.more[1].settles = { id: 's-abc', state: 'kept', note: 'Мост открыт.' };
  assert.deepEqual(checkEdition(ed), []);
  ed.more[0].vow = { title: '', who: 'x', when: 'y', due: 'скоро' };
  ed.more[1].settles = { id: 'bridge', state: 'broken', note: 'z' };
  const wrong = checkEdition(ed).join(' ');
  for (const part of ['vow.title', 'vow.due', 'vow.plan', 'settles.id', 'settles.state']) assert.match(wrong, new RegExp(part.replace('.', '\\.')));
});
