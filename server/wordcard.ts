// «Kun so'zi» rasm-kartasi: SVG shu yerda yig'iladi, PNG'ni resvg chizadi (github.com/yisibl/resvg-js, MPL-2.0).
// Shrift, belgi va ranglar — server/card/. Kutubxona yoki shrift bo'lmasa null qaytadi: bot oddiy matn yuboradi.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface CardWord { w: string; r?: string; m: string; s?: string; t?: string; tag?: string; /** Boshqa yozuv (kirill, kana) uchun shrift. */ font?: string }
interface Look { bg: string; glow: [string, string]; ink: string; soft: string; hot: string; panel: string; edge: string; ghost: string; grad?: [string, string] }
interface Theme { name: string; handle: string; looks: Look[]; word: string; line: string; icon: string }

const DIR = fileURLToPath(new URL('./card/', import.meta.url));
const W = 1080, PAD = 84, BODY = 'CardB', BOLD = 'CardC', HEAVY = 'CardD';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];

type Rs = new (svg: string, o: object) => { render(): { asPng(): Uint8Array }; getBBox(): { width: number } | undefined };
let kit: Promise<{ Resvg: Rs; theme: Theme; font: object; icon: string } | null> | null = null;
const load = () => (kit ??= (async () => {
  try {
    const { Resvg } = (await import('@resvg/resvg-js')) as unknown as { Resvg: Rs };
    const theme = JSON.parse(readFileSync(`${DIR}theme.json`, 'utf8')) as Theme;
    const font = { fontDirs: [DIR], loadSystemFonts: false, defaultFontFamily: BODY };
    return { Resvg, theme, font, icon: `data:image/png;base64,${readFileSync(`${DIR}${theme.icon}`).toString('base64')}` };
  } catch (e) {
    console.warn("So'z kartasi o'chiq:", (e as Error).message);
    return null;
  }
})());

/** Kurs so'zlari (server/card/words.json). Fayl bo'lmasa — bo'sh ro'yxat. */
export const cardWords: CardWord[] = (() => { try { return JSON.parse(readFileSync(`${DIR}words.json`, 'utf8')) as CardWord[]; } catch { return []; } })();
export interface DayCard { key: string; n: number; word: CardWord }
/** `n`-xabarning so'zi: hamma uchun bir xil, shunda rasm Telegram'ga bir marta yuklanadi. */
export const cardAt = (n: number): DayCard | null => (cardWords.length ? { key: `w${n}`, n, word: cardWords[((n % cardWords.length) + cardWords.length) % cardWords.length] } : null);

/** Karta PNG'si. `n` — kun raqami: rang va joylashuv har kuni almashadi. */
export async function wordCard(c: CardWord, n: number, day = new Date(Date.now() + 5 * 3600_000)): Promise<Buffer | null> {
  const k = await load();
  if (!k) return null;
  try {
    const { Resvg, theme, font, icon } = k, L = theme.looks[n % theme.looks.length], middle = n % 2 === 1;
    const wordFont = c.font ?? theme.word, lineFont = c.font ?? theme.line;
    const measure = (t: string, f: string, size: number) => new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="400"><text x="0" y="250" font-family="${f}" font-size="${size}">${esc(t)}</text></svg>`, { font }).getBBox()?.width ?? 0;
    /** Matnni ko'pi bilan `max` qatorga bo'ladi, sig'maguncha shriftni kichraytiradi. */
    const fit = (t: string, f: string, size: number, room: number, max: number, min: number): { lines: string[]; size: number } => {
      for (let s = size; ; s -= 4) {
        const words = t.split(' '), lines: string[] = [];
        for (const w of words) {
          const last = lines.at(-1);
          if (last !== undefined && measure(`${last} ${w}`, f, s) <= room) lines[lines.length - 1] = `${last} ${w}`; else lines.push(w);
        }
        if ((lines.length <= max && lines.every((l) => measure(l, f, s) <= room)) || s <= min) return { lines: lines.slice(0, max), size: s };
      }
    };
    const room = W - PAD * 2, x = middle ? W / 2 : PAD, anchor = middle ? ' text-anchor="middle"' : '';
    const text = (t: string, y: number, f: string, size: number, fill: string, more = anchor, at = x) => `<text x="${at}" y="${Math.round(y)}" font-family="${f}" font-size="${size}" fill="${fill}"${more}>${t}</text>`;
    const word = fit(c.w, wordFont, 236, room, 1, 84), mean = fit(c.m, HEAVY, 62, room, 2, 40);
    const line = c.s ? fit(c.s, lineFont, 46, room - 88, 2, 32) : null, tr = c.t ? fit(c.t, BODY, 36, room - 88, 2, 28) : null;

    // Pastki panel: misol gap va tarjimasi, asosiy so'z ajratilgan.
    const core = c.w.replace(/^(l'|l’|le |la |les |un |une |des |du |de la |d'|d’)/i, '');
    const mark = (s: string) => { const i = s.toLowerCase().indexOf(core.toLowerCase()); return i < 0 ? esc(s) : `${esc(s.slice(0, i))}<tspan fill="${L.hot}">${esc(s.slice(i, i + core.length))}</tspan>${esc(s.slice(i + core.length))}`; };
    let panel = '', top = W - PAD;
    if (line && tr) {
      const h = 60 + line.lines.length * line.size * 1.3 + 12 + tr.lines.length * tr.size * 1.34;
      top = W - PAD - h;
      let y = top + 34 + line.size;
      const px = middle ? W / 2 : PAD + 44;
      panel = `<rect x="${PAD}" y="${top}" width="${room}" height="${h}" rx="44" fill="${L.panel}" stroke="${L.edge}" stroke-width="2"/>`;
      for (const l of line.lines) { panel += text(mark(l), y, lineFont, line.size, L.ink, anchor, px); y += line.size * 1.3; }
      y += 12 + tr.size - line.size;
      for (const l of tr.lines) { panel += text(esc(l), y, BODY, tr.size, L.soft, anchor, px); y += tr.size * 1.34; }
    } else if (c.tag) {
      top = W - PAD - 76;
      const w = measure(c.tag, BOLD, 34) + 64;
      panel = `<rect x="${middle ? (W - w) / 2 : PAD}" y="${top}" width="${w}" height="76" rx="38" fill="${L.panel}" stroke="${L.edge}" stroke-width="2"/>${text(esc(c.tag), top + 50, BOLD, 34, L.ink, anchor, middle ? W / 2 : PAD + 32)}`;
    }

    // O'rta blok: so'z, o'qilishi, ma'nosi — tepa va panel orasida o'rtada turadi.
    const block = word.size * 0.92 + (c.r ? 62 : 0) + 26 + mean.lines.length * mean.size * 1.2;
    let y = 190 + (top - 190 - block) / 2 + word.size * 0.8;
    let body = text(esc(word.lines[0]), y, wordFont, word.size, L.ink);
    y += word.size * 0.12;
    if (c.r) { y += 58; body += text(esc(c.r), y, BOLD, 44, L.hot); }
    y += 22 + mean.size;
    for (const l of mean.lines) { body += text(esc(l), y, HEAVY, mean.size, L.ink); y += mean.size * 1.2; }

    const glyph = [...core][0].toUpperCase(), date = `${day.getUTCDate()}-${MONTHS[day.getUTCMonth()]}`, dw = measure(date, BOLD, 32) + 56;
    const deco = middle
      ? `<circle cx="${W / 2}" cy="${190 + (top - 190) / 2}" r="386" fill="none" stroke="${L.ghost}" stroke-width="3"/><circle cx="${W / 2 + 273}" cy="${190 + (top - 190) / 2 - 273}" r="15" fill="${L.hot}"/>`
      : `<text x="${W + 40}" y="${W * 0.72}" text-anchor="end" font-family="${wordFont}" font-size="880" fill="${L.ghost}">${esc(glyph)}</text>`;
    const back = L.grad
      ? `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${L.grad[0]}"/><stop offset="1" stop-color="${L.grad[1]}"/></linearGradient>`
      : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}"><defs>${back}
<radialGradient id="a"><stop offset="0" stop-color="${L.glow[0]}"/><stop offset="1" stop-color="${L.glow[0]}" stop-opacity="0"/></radialGradient>
<radialGradient id="b"><stop offset="0" stop-color="${L.glow[1]}"/><stop offset="1" stop-color="${L.glow[1]}" stop-opacity="0"/></radialGradient>
<clipPath id="i"><rect x="${PAD}" y="70" width="76" height="76" rx="22"/></clipPath></defs>
<rect width="${W}" height="${W}" fill="${L.grad ? 'url(#g)' : L.bg}"/>
<circle cx="${W * 0.92}" cy="${W * 0.1}" r="620" fill="url(#a)" opacity=".62"/><circle cx="${W * 0.05}" cy="${W * 0.98}" r="560" fill="url(#b)" opacity=".5"/>
${deco}
<image x="${PAD}" y="70" width="76" height="76" clip-path="url(#i)" xlink:href="${icon}"/>
${text(esc(theme.name), 106, HEAVY, 34, L.ink, '', PAD + 98)}${text("Kun so'zi", 143, BODY, 29, L.soft, '', PAD + 98)}
<rect x="${W - PAD - dw}" y="78" width="${dw}" height="60" rx="30" fill="${L.panel}" stroke="${L.edge}" stroke-width="2"/>${text(date, 119, BOLD, 32, L.ink, ' text-anchor="middle"', W - PAD - dw / 2)}
${body}${panel}</svg>`;
    return Buffer.from(new Resvg(svg, { font }).render().asPng());
  } catch (e) {
    console.warn("So'z kartasi chizilmadi:", (e as Error).message);
    return null;
  }
}

/** Rasm Telegram'ga bir marta yuklanadi, keyingi odamlarga tayyor `file_id` bilan ketadi. Rasm chiqmasa — oddiy matn. */
type Tg = (method: string, body: Record<string, unknown>) => Promise<unknown>;
const sent = new Map<string, string>();
export async function sendCard(tg: Tg, chat: string | number, card: DayCard | null | undefined, caption: string, reply_markup?: unknown, draw = wordCard): Promise<unknown> {
  const plain = () => tg('sendMessage', { chat_id: chat, text: caption, parse_mode: 'HTML', ...(reply_markup ? { reply_markup } : {}) });
  if (!card || (process.env.WORD_CARDS ?? '1') === '0' || caption.length > 1000) return plain();
  const { key } = card, id = sent.get(key);
  const png = id ? null : await draw(card.word, card.n);
  if (!id && !png) return plain();
  try {
    if (id) return await tg('sendPhoto', { chat_id: chat, photo: id, caption, parse_mode: 'HTML', ...(reply_markup ? { reply_markup } : {}) });
    const form = new FormData();
    form.set('chat_id', String(chat));
    form.set('caption', caption);
    form.set('parse_mode', 'HTML');
    if (reply_markup) form.set('reply_markup', JSON.stringify(reply_markup));
    form.set('photo', new Blob([new Uint8Array(png!)], { type: 'image/png' }), 'kun-sozi.png');
    const r = (await tg('sendPhoto', { __form: form })) as { photo?: { file_id: string }[] } | null;
    const got = r?.photo?.at(-1)?.file_id;
    if (got) { if (sent.size > 60) sent.clear(); sent.set(key, got); }
    return r;
  } catch (e) {
    if ((e as { code?: number }).code === 403) throw e; // botni bloklagan
    sent.delete(key);
    return plain();
  }
}
