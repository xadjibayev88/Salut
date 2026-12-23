// Vivi javobining tuzilishi: sarlavha, ro'yxat, paragraf. Ichki belgilar (qalin, [fr]) parseRich'da.
export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] };

/** [fr]…[/fr] bir necha qatorga cho'zilsa, bitta qator bo'lib qoladi. */
const joinTags = (text: string): string => text.replace(/\[([a-z]{2})\]([\s\S]*?)\[\/\1\]/gi, (m) => m.replace(/\s*\n\s*/g, ' '));

export function toBlocks(input: string): Block[] {
  const out: Block[] = [];
  let open = false;
  for (const raw of joinTags(input).split('\n')) {
    const line = raw.trim();
    if (!line) { open = false; continue; }
    const last = out[out.length - 1];
    const h = /^#{1,6}\s+(.+)$/.exec(line);
    const li = /^(?:[-*•]|(\d{1,3})[.)])\s+(.+)$/.exec(line);
    if (h) {
      out.push({ kind: 'h', text: h[1] });
      open = false;
    } else if (li) {
      const ordered = li[1] !== undefined;
      if (last?.kind === 'list' && last.ordered === ordered) last.items.push(li[2]);
      else out.push({ kind: 'list', ordered, start: ordered ? Number(li[1]) : 1, items: [li[2]] });
      open = false;
    } else if (open && last?.kind === 'p') last.text += `\n${line}`;
    else {
      out.push({ kind: 'p', text: line });
      open = true;
    }
  }
  return out;
}
