import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkEdition, outletOk } from './schema.ts';
import type { Edition } from './schema.ts';
import { copied, numbersIn, pageText, review } from './check.ts';

const good = (): Edition => JSON.parse(readFileSync(new URL('./edition.json', import.meta.url), 'utf8')) as Edition;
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
    assert.ok(r.look.some((l) => /could not find/.test(l)));
    assert.match(r.report, /^## Not ready/);
  } finally {
    globalThis.fetch = real;
  }
});
console.log(`${n} news desk tests passed`);
