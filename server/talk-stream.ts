// Ovozli savolga bitta so'rovda javob: model avval eshitganini (`heard`), keyin tuyg'u (`cue`) va javobni (`text`) yozadi.
// JSON hali oqib kelayotganda tayyor bo'lgan qismlar darhol ilovaga uzatiladi — birinchi gap butun javobni kutmaydi.
import { stripLegacyTutorMarkers } from './tutor.ts';
import { validateViviCue } from './vivi-cues.ts';

export class TalkReplyError extends Error {
  readonly code = 'empty_tutor_reply';
}

const MAX_HEARD = 4000;
const HEARD = /"heard"\s*:\s*"((?:[^"\\]|\\.)*)"/;
const CUE = /"cue"\s*:\s*(\{[^{}]*\})/;
const TEXT = /"text"\s*:\s*"/;
const SENTENCE = /[.!?…。！？]+["'»”’)\]]*(?:\s+|$)|\n+/g;

const frame = (value: unknown): string => `data: ${JSON.stringify(value)}\n\n`;

/** Tugamagan JSON satrning xavfsiz qismi: yarim qolgan `\` ketma-ketligi keyingi bo'lakni kutadi. */
function openString(raw: string): { value: string; closed: boolean } {
  let i = 0;
  let closed = false;
  while (i < raw.length) {
    if (raw[i] === '"') { closed = true; break; }
    if (raw[i] !== '\\') { i++; continue; }
    const size = raw[i + 1] === 'u' ? 6 : 2;
    if (i + size > raw.length) break;
    i += size;
  }
  try {
    // Model ba'zan satr ichida haqiqiy yangi qator qoldiradi — JSON'da u belgilangan bo'lishi kerak.
    return { value: JSON.parse(`"${raw.slice(0, i).replace(/\n/g, '\\n').replace(/\r/g, '').replace(/\t/g, ' ')}"`) as string, closed };
  } catch {
    return { value: '', closed };
  }
}

const count = (text: string, re: RegExp): number => (text.match(re) ?? []).length;
/** Til belgisi yoki buyruq belgisi o'rtasidan kesilmaydi. */
const whole = (text: string): boolean => count(text, /\[fr\]/gi) === count(text, /\[\/fr\]/gi) && text.lastIndexOf('[[') <= text.lastIndexOf(']]');

export interface TalkStream {
  push(delta: string): void;
  /** Model tugadi: hali uzatilmagan qismlar. Gap eshitilmagan bo'lsa — faqat bo'sh `heard`. */
  finish(): readonly string[];
}

export function createTalkStream(emit: (event: string) => void): TalkStream {
  let raw = '';
  let heard: string | null = null;
  let cueSent = false;
  let said = 0;
  let spoken = false;

  const answer = () => {
    const start = TEXT.exec(raw);
    return start ? openString(raw.slice(start.index + start[0].length)) : { value: '', closed: false };
  };
  const cueFrame = () => {
    cueSent = true;
    let cue: unknown;
    try { cue = JSON.parse(CUE.exec(raw)?.[1] ?? 'null'); } catch { cue = null; }
    return frame({ cue: validateViviCue(cue) });
  };
  const textFrame = (part: string): string | null => {
    const clean = stripLegacyTutorMarkers(part);
    if (!clean) return null;
    spoken = true;
    return frame({ t: `${clean} ` });
  };

  return {
    push(delta) {
      raw += delta;
      if (heard === null) {
        const m = HEARD.exec(raw);
        if (!m) return;
        heard = openString(`${m[1]}"`).value.trim().slice(0, MAX_HEARD);
        emit(frame({ heard }));
      }
      if (!heard) return; // shovqinga javob aytilmaydi
      if (!cueSent) {
        if (!CUE.test(raw)) return;
        emit(cueFrame());
      }
      const { value } = answer();
      SENTENCE.lastIndex = said;
      for (let m = SENTENCE.exec(value); m; m = SENTENCE.exec(value)) {
        const end = m.index + m[0].length;
        // Oxiridagi nuqta hali davom etishi mumkin («...», «3.5») — keyingi belgini kutamiz.
        if (end === value.length && !/\s$/.test(m[0])) break;
        const part = value.slice(said, end);
        if (!whole(part) || !/[\p{L}\p{N}]/u.test(part)) continue;
        said = end;
        const out = textFrame(part);
        if (out) emit(out);
      }
    },
    finish() {
      const rest: string[] = [];
      if (heard === null) {
        // Bo'laklarga ajralmagan (yoki `heard`siz) javob — butunligicha o'qiladi.
        const m = HEARD.exec(raw);
        if (!m) throw new TalkReplyError('Ovozli savol o‘qilmadi.');
        heard = openString(`${m[1]}"`).value.trim().slice(0, MAX_HEARD);
        rest.push(frame({ heard }));
      }
      if (heard) {
        if (!cueSent) rest.push(cueFrame());
        const out = textFrame(answer().value.slice(said));
        if (out) rest.push(out);
        if (!spoken) throw new TalkReplyError('Javob bo‘sh keldi.');
      }
      rest.push(frame({ done: true }));
      return rest;
    },
  };
}
