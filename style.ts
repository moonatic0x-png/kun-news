/** The rules in STYLE.md that a program can recognise. Everything else in it is the editor's job. */
const W = (s: string): RegExp => new RegExp(`(?<!\\p{L})(?:${s})(?!\\p{L})`, 'iu');
const NEVER: [RegExp, string][] = [
  [W('данн(?:ый|ого|ому|ая|ое|ую)|данным (?:законом|решением|образом)'), 'officialese: say «этот»'],
  [W('явля(?:ется|ются|лся|лась|лось|лись)'), 'officialese: drop «является» or use a real verb'],
  [W('осуществл\\p{L}*'), 'officialese: use the plain verb'],
  [W('в рамках|в целях|в связи с тем,? что|на сегодняшний день|в настоящее время'), 'officialese'],
  [W('(?:стоит|следует|необходимо|важно) отметить|как известно|не секрет,? что|в современном мире|в наше время'), 'says nothing: cut it'],
  [W('(?:сообщает|передаёт|передает|пишет) (?:издание|корреспондент|агентство|портал)|передаёт tengrinews|передает tengrinews|сообщает tengrinews'), 'an agency phrase'],
  [W('вы|вас|вам|вами|ваш|ваша|ваше|ваши|вашего|вашей|вашу|ваших|вашим'), 'speak to one reader as «ты»'],
];
/** «Quoted» words are somebody else's and may break the rules of voice. */
const unquoted = (s: string): string => s.replace(/«[^»]*»/g, '«»');

/** What is wrong with one passage of Russian, whatever its length. */
export function styleProblems(ru: string): string[] {
  const bad: string[] = [];
  const own = unquoted(ru);
  for (const [re, why] of NEVER) {
    const m = own.match(re);
    if (m) bad.push(`“${m[0]}”: ${why}`);
  }
  const twice = ru.match(/(?<!\p{L})(\p{L}{3,}) \1(?!\p{L})/iu);
  if (twice) bad.push(`“${twice[0]}”: the word is doubled`);
  const mixed = ru.match(/\p{Script=Cyrillic}[a-z]|[a-z]\p{Script=Cyrillic}/iu);
  if (mixed) bad.push(`“${mixed[0]}”: a Latin letter inside a Russian word`);
  const stray = ru.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Arabic}\uFFFD]/u);
  if (stray) bad.push(`“${stray[0]}”: a stray character`);
  if (/["“”]/.test(ru)) bad.push('straight or English quotation marks: use «»');
  if ((ru.match(/«/g) ?? []).length !== (ru.match(/»/g) ?? []).length) bad.push('a quotation mark is not closed');
  if (/\p{L} - \p{L}/u.test(ru)) bad.push('a hyphen in place of a dash');
  if (/ {2,}/.test(ru)) bad.push('two spaces');
  if (/\p{L} [,.;:!?](?!\p{L})/u.test(ru)) bad.push('a space before a punctuation mark');
  for (const s of ru.split(/(?<=[.!?…])\s+/)) {
    const n = (s.match(/[\p{L}\p{N}]+/gu) ?? []).length;
    if (n > 30) bad.push(`a sentence of ${n} words, the limit is 30: “${s.slice(0, 50)}…”`);
  }
  return bad;
}

const SITE = '(?:соцсет\\p{L}*|социальн\\p{L}* сет\\p{L}*|instagram|инстаграм\\p{L}*|threads|tiktok|тикток\\p{L}*|youtube|ютуб\\p{L}*|twitter|твиттер\\p{L}*|telegram(?:-канал\\p{L}*)?|телеграм\\p{L}*|facebook|фейсбук\\p{L}*|[xх])';
const AT = W(`(?:в|во|на|по|из|через) (?:сво\\p{L}+ |соцсет\\p{L}+ )?${SITE}`);
const SHOWN = W('(?:на|о)писал\\p{L}*|пишет|опубликова\\p{L}*|выложи\\p{L}*|запости\\p{L}*|подели\\p{L}*|заяви\\p{L}*|сообщи\\p{L}*|пожаловал\\p{L}*|жалоб\\p{L}*|разош\\p{L}*|разлете\\p{L}*|появи\\p{L}*|ходил\\p{L}*|пост(?:а|е|ы|ом|ов|ах)?|публикаци\\p{L}*|твит\\p{L}*|сторис|роли(?:к|ч)\\p{L}*|видео\\p{L}*|кадр\\p{L}*|сним\\p{L}*|фото\\p{L}*');
const POSTED = W('(?:опубликовал|выложил|запостил)\\p{L}* (?:[^\\s.]+ ){0,2}(?:пост|видео|ролик|фото|снимок|снимки|фотографи\\p{L}*)');
/** The sentences that speak of a post. `named` ones say where it is, so the reader expects to open that very post. */
export function postMentions(ru: string): { said: string; named: boolean }[] {
  return ru.split(/(?<=[.!?…])\s+/).flatMap((s) => {
    const at = s.match(AT);
    if (!(at && SHOWN.test(s)) && !POSTED.test(s)) return [];
    return [{ said: s, named: !at || !/соц/i.test(at[0]) || /соцсет\p{L}+ [xх](?!\p{L})/iu.test(at[0]) }];
  });
}

/** What is wrong with an article as a whole, from its paragraphs. */
export function articleProblems(paragraphs: string[]): string[] {
  const bad: string[] = [];
  const all = unquoted(paragraphs.join(' '));
  const count = (re: RegExp): number => (all.match(re) ?? []).length;
  const sentences = Math.max(1, count(/[.!?…](?=\s|$)/g));
  if (count(/!/g) > 1) bad.push(`${count(/!/g)} exclamation marks, the limit is 1`);
  if (count(/\?/g) > 3) bad.push(`${count(/\?/g)} questions, the limit is 3`);
  if (sentences >= 8 && count(/ — |: /g) / sentences > 0.5) bad.push('a dash or a colon in every other sentence');
  return bad;
}
