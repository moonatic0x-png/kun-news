/** Checks the posts and photographs in an article with the sites they come from. */
import { photoPage, postOf } from './schema.ts';
import type { Block } from './schema.ts';

type Get = (url: string) => Promise<{ status: number; json: unknown }>;
const get: Get = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': 'NewsDeskCheck/1.0', accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
  return { status: r.status, json: r.ok ? await r.json().catch(() => null) : null };
};
const plain = (s: string): string => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
const alike = (a: string, b: string): boolean => { const [x, y] = [plain(a), plain(b)]; return x !== '' && y !== '' && (x.includes(y) || y.includes(x)); };

/** `link` is for a post that is only linked: it has to exist, and nobody has said whose it is. */
export async function mediaProblems(b: Block, ask: Get = get, link = false): Promise<{ fix: string[]; look: string[] }> {
  const fix: string[] = [];
  const look: string[] = [];
  try {
    if (b.k === 'post') {
      const p = postOf(b.url)!;
      if (link && (p.site === 'Instagram' || p.site === 'Threads')) return { fix, look };
      if (p.site === 'Instagram') look.push(`Instagram can't be checked automatically: open ${b.url} and make sure that it is public and that ${b.who} posted it`);
      else if (p.site === 'Threads') {
        if (!alike(b.url.split('@')[1]!.split('/')[0]!, b.who)) fix.push(`the address ${b.url} does not name ${b.who}`);
        look.push(`Threads can't be checked automatically: open ${b.url} and make sure that it is public and shows what the card says`);
      } else {
        const r = await ask(`${{ YouTube: 'https://www.youtube.com/oembed?format=json&', TikTok: 'https://www.tiktok.com/oembed?', X: 'https://publish.twitter.com/oembed?omit_script=1&' }[p.site]}url=${encodeURIComponent(b.url)}`);
        const o = r.json as { author_name?: string; author_url?: string; embed_product_id?: string } | null;
        if (r.status === 429 || r.status >= 500) look.push(`${p.site} did not answer about ${b.url}`);
        else if (link && (o?.author_name || o?.embed_product_id === p.id)) return { fix, look };
        else if (p.site === 'TikTok' && o?.embed_product_id === p.id && !o.author_name) {
          // TikTok confirms that the video exists but may leave out whose it is, and it ignores a wrong name in the address.
          if (!alike(b.url.split('@')[1]!.split('/')[0]!, b.who)) fix.push(`the address ${b.url} does not name ${b.who}`);
          look.push(`TikTok did not say who posted ${b.url}: open it and make sure that it was ${b.who}`);
        } else if (!o?.author_name) fix.push(`the post ${b.url} is private, deleted or can't be shown elsewhere`);
        else if (!alike(o.author_name, b.who) && !alike(o.author_url?.split(/[@/]/).pop() ?? '', b.who)) fix.push(`the post ${b.url} is by ${o.author_name}, not by ${b.who}`);
      }
    }
    if (b.k === 'photo') {
      const r = await ask(`https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=extmetadata%7Csize&titles=${encodeURIComponent(`File:${b.file}`)}`);
      const page = (r.json as { query?: { pages?: { missing?: boolean; imageinfo?: { width: number; height: number; extmetadata: Record<string, { value: string } | undefined> }[] }[] } } | null)?.query?.pages?.[0];
      const i = page?.imageinfo?.[0];
      if (!r.json) look.push(`Wikimedia did not answer about ${photoPage(b.file)}`);
      else if (!i) fix.push(`there is no picture called ${b.file} on Wikimedia Commons`);
      else {
        const licence = i.extmetadata.LicenseShortName?.value ?? 'no licence';
        if (licence.toLowerCase() !== b.licence.toLowerCase()) fix.push(`the picture ${b.file} is under “${licence}”, not “${b.licence}”`);
        const artist = i.extmetadata.Artist?.value ?? '';
        if (!alike(artist, b.author)) fix.push(`the author of ${b.file} is given as “${plain(artist) || 'unknown'}”, not “${b.author}”`);
        if (Math.abs(i.width / i.height - b.w / b.h) > 0.03) fix.push(`the size of ${b.file} is ${i.width} by ${i.height}`);
        const limits = i.extmetadata.Restrictions?.value;
        if (limits) look.push(`the picture ${b.file} has other limits: ${plain(limits)}. A living person's portrait may only illustrate news about that person`);
      }
    }
  } catch {
    look.push(`could not check ${b.k === 'post' ? b.url : b.k === 'photo' ? photoPage(b.file) : ''}: the site did not answer`);
  }
  return { fix, look };
}
