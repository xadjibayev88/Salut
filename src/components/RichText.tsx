// Vivi javobi: sarlavha, ro'yxat, qalin yozuv va bosib tinglanadigan fransuzcha bo'laklar.
import { useMemo } from 'react';
import { toBlocks } from '../engine/blocks';
import { parseRich } from '../engine/tutor';
import { useStore } from '../state/store';
import { FrChip } from './FrChip';

function Inline({ text, context, streaming, rate }: { text: string; context: string; streaming: boolean; rate: number }) {
  return (
    <>
      {parseRich(text, streaming).map((s, i) =>
        s.kind === 'fr' ? <FrChip key={i} text={s.text} context={context} rate={rate} /> : s.kind === 'bold' ? <b key={i}>{s.text}</b> : <span key={i}>{s.text}</span>)}
    </>
  );
}

const CONTEXT_MAX = 300;

export function RichText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const { state } = useStore();
  const blocks = useMemo(() => toBlocks(text), [text]);
  // Tarjima uchun kontekst: xabarning o'zbekcha qismi.
  const context = useMemo(() => parseRich(text, streaming).filter((x) => x.kind !== 'fr').map((x) => x.text).join(' ').slice(0, CONTEXT_MAX), [text, streaming]);
  const inline = (t: string) => <Inline text={t} context={context} streaming={streaming} rate={state.settings.ttsRate} />;
  if (blocks.length === 1 && blocks[0].kind === 'p') return inline(blocks[0].text);
  return (
    <div className="rich">
      {blocks.map((b, i) => {
        if (b.kind === 'h') return <h4 key={i}>{inline(b.text)}</h4>;
        if (b.kind === 'p') return <p key={i}>{inline(b.text)}</p>;
        const items = b.items.map((t, k) => <li key={k}>{inline(t)}</li>);
        return b.ordered ? <ol key={i} start={b.start}>{items}</ol> : <ul key={i}>{items}</ul>;
      })}
    </div>
  );
}
