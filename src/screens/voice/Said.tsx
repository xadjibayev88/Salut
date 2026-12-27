// Vivining gapi katta yozuvda: har yangi so'z kelgan zahoti yumshoq ochiladi, fransuzcha so'zlar rangda ajralib turadi.
import { useMemo } from 'react';
import { parseRich } from '../../engine/tutor';
import { french } from '../../engine/voice/foreign';
import { displayText } from '../../engine/voice/markers';

/** Uzun javob kichikroq yozuvda: ekrandan chiqib ketmaydi. */
export const sizeOf = (n: number): '' | 'mid' | 'long' => (n > 230 ? 'long' : n > 120 ? 'mid' : '');

export function saidWords(text: string, streaming = false): { w: string; fr: boolean }[] {
  const words = parseRich(displayText(text), streaming).flatMap((s) => (s.text.match(/\S+/g) ?? []).map((w) => ({ w, fr: s.kind === 'fr' })));
  if (words.some((x) => x.fr)) return words; // ustoz o'zi belgilab yuborgan
  const on = french(words.map((x) => x.w));
  return words.map((x, i) => ({ w: x.w, fr: on[i] }));
}

export function Said({ text, streaming }: { text: string; streaming: boolean }) {
  const words = useMemo(() => saidWords(text, streaming), [text, streaming]);
  return <p className={`hv-ai ${sizeOf(text.length)}`} data-no-i18n>{words.map((x, i) => <span key={i} className={x.fr ? 'w ko' : 'w'}>{x.w} </span>)}</p>;
}
