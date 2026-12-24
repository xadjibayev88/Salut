// Bahs ringi: maskot bilan do'stona bahs. Zarba kuchi — o'quvchi shu bahsda birinchi marta ishlatgan so'zlar soni (qurilmada sanaladi).
// Maskot javobi mavjud AI ustozdan (/api/tutor): bir raundga bitta so'rov, faqat o'quvchi yuborganda.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ic } from '../components/Icons';
import { RichText } from '../components/RichText';
import { askTutor, frenchParts, learnerContext, plainText, TutorError } from '../engine/tutor';
import { loadPrefs } from '../engine/voice/prefs';
import { browserSttSupported, WebSpeechStt } from '../engine/voice/stt';
import { SPAR_HP, SPAR_ROUNDS, sparHit, targetWords, wins } from './core';
import { APP, Buddy, say, useHost } from './host';
import { DEBATES, type Debate } from './topics';
import { Intro, Result, Stage, useLater, useReact } from './ui';

const TITLE = 'Bahs ringi';
const MAX = 400;
type Turn = { role: 'user' | 'tutor'; text: string };

export function Spar({ onExit }: { onExit: () => void }) {
  const host = useHost(), later = useLater();
  const [step, setStep] = useState<'intro' | 'play' | 'end'>('intro');
  const [d, setD] = useState<Debate>(DEBATES[0]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [live, setLive] = useState('');
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [mic, setMic] = useState(false);
  const [err, setErr] = useState('');
  const [hp, setHp] = useState(SPAR_HP);
  const [hit, setHit] = useState<{ dmg: number; fresh: number; key: number } | null>(null);
  const [react, play] = useReact();
  const used = useRef(new Set<string>()), rounds = useRef(0), ctl = useRef<AbortController | null>(null), stt = useRef<WebSpeechStt | null>(null);
  const list = useRef<HTMLDivElement>(null), alive = useRef(true);
  const lang = useMemo(() => loadPrefs().lang, []);
  const left = SPAR_ROUNDS - rounds.current;

  const hush = () => { stt.current?.abort(); stt.current = null; setMic(false); };
  useEffect(() => { alive.current = true; return () => { alive.current = false; ctl.current?.abort(); stt.current?.abort(); }; }, []);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [turns, live, err]);

  const start = () => {
    ctl.current?.abort(); used.current = new Set(); rounds.current = 0;
    setTurns([]); setLive(''); setErr(''); setText(''); setHp(SPAR_HP); setHit(null); setBusy(false); setStep('play');
  };
  const send = async () => {
    const message = text.trim();
    if (!message || busy) return;
    hush();
    setErr('');
    const words = targetWords(message, APP.script());
    if (words.length < 2) { setErr("O'rganayotgan tilingizda kamida ikkita so'z yozing."); return; }
    const before = turns;
    setBusy(true); setText(''); setTurns([...before, { role: 'user', text: message }]); setLive('');
    const abort = new AbortController();
    ctl.current = abort;
    let out = '';
    try {
      await askTutor({
        scenario: 'custom', message, history: before.map((t) => ({ role: t.role, text: plainText(t.text) })), context: learnerContext(host.state), character: 'witty', lang,
        customRole: `Do'stona bahs o'yini. O'quvchi fikri: «${d.me}». Sen qarshi fikrni himoya qilasan: «${d.it}». Har javobing: 1-2 ta juda sodda ${APP.language()}cha gap (A1-A2) bilan e'tiroz, keyin qisqa tarjimasi va bitta savol. Hazil qil, lekin kamsitma va haqorat qilma. Mavzudan chiqma.`,
      }, (t) => { out += t; if (alive.current) setLive(out); }, abort.signal);
    } catch (e) {
      if (!alive.current || (e as Error).name === 'AbortError') return;
      // Javob kelmadi: raund hisoblanmaydi, yozgan gapi maydonga qaytadi.
      setBusy(false); setLive(''); setTurns(before); setText(message);
      setErr(e instanceof TutorError ? e.message : "Javob kelmadi. Qayta yuborib ko'ring.");
      return;
    }
    if (!alive.current) return;
    const { dmg, fresh } = sparHit(words, used.current);
    fresh.forEach((w) => used.current.add(w));
    rounds.current++;
    const rest = Math.max(0, hp - dmg);
    setHp(rest); setHit({ dmg, fresh: fresh.length, key: rounds.current });
    if (dmg) { host.sfx('hit'); play(rest === 0 ? 'ko' : dmg >= 24 ? 'hitHard' : 'hit'); }
    setTurns([...before, { role: 'user', text: message }, { role: 'tutor', text: out }]); setLive(''); setBusy(false);
    if (rest === 0 || rounds.current >= SPAR_ROUNDS) return later(() => setStep('end'), 2600);
    const line = frenchParts(out)[0];
    if (line) later(() => say(line), 900);
  };
  const talk = () => {
    if (mic) return hush();
    const r = new WebSpeechStt(), base = text ? `${text.trim()} ` : '';
    stt.current = r;
    r.onPartial = (t) => setText((base + t).slice(0, MAX));
    r.onFinal = (t) => { if (t) setText((base + t).slice(0, MAX)); if (stt.current === r) { stt.current = null; setMic(false); } };
    r.onError = (e) => { if (stt.current === r) { stt.current = null; setMic(false); } setErr(e === 'denied' ? "Mikrofonga ruxsat berilmadi. Matn yozib ham bahslashsa bo'ladi." : "Ovozni aniqlab bo'lmadi. Matn yozib ko'ring."); };
    r.start(APP.stt());
    setMic(true); setErr('');
  };

  if (step === 'intro')
    return (
      <Stage id="spar" title={TITLE} onExit={onExit}>
        <Intro title={TITLE} sub="Vivi bilan do'stona bahs: har yangi so'z — kuchliroq zarba." best={host.record('spar').best} unit="turli so'z" onPlay={start} label="Bahsni boshlash"
          rules={[{ icon: 'chat', text: "Yozing yoki ayting, 6 raund" }, { icon: 'bolt', text: "Takrorlangan so'z zarba bermaydi" }, { icon: 'info', text: 'AI ustoz limitidan foydalanadi' }]}
          demo={<img className="ar-art" src="./arcade/spar.webp" alt="" />}>
          <fieldset className="ar-side"><legend>Sizning fikringiz</legend>{DEBATES.map((x) => <button key={x.id} type="button" aria-pressed={x.id === d.id} className={x.id === d.id ? 'on' : ''} onClick={() => setD(x)}>{x.me}</button>)}</fieldset>
        </Intro>
      </Stage>
    );
  if (step === 'end') {
    const n = used.current.size;
    return (
      <Stage id="spar" title={TITLE} onExit={onExit}>
        <Result id="spar" host={host} unit="turli so'z" onAgain={() => setStep('intro')} onExit={onExit} out={{ score: n, right: wins('spar', { rounds: rounds.current }), title: hp === 0 ? 'Bahsda yutdingiz!' : "Zo'r bahs bo'ldi!", lines: [{ label: 'Raundlar', value: String(rounds.current) }] }} />
      </Stage>
    );
  }
  return (
    <Stage id="spar" title={TITLE} onExit={() => { ctl.current?.abort(); if (rounds.current) setStep('end'); else onExit(); }} hud={<em>{`${Math.min(SPAR_ROUNDS, SPAR_ROUNDS - left + 1)}/${SPAR_ROUNDS}`}</em>}>
      <div className="ar-ring-box">
        <div className="ar-hp" role="img" aria-label={`${APP.buddy}: ${hp}`}><i style={{ transform: `scaleX(${hp / SPAR_HP})` }} /></div>
        <div className="ar-hero"><Buddy mood={busy ? (live ? 'talk' : 'think') : mic ? 'listen' : 'rest'} react={react} size={170} />{hit && <span className="ar-hit" key={hit.key}>{hit.dmg ? <>−{hit.dmg} <small>{`${hit.fresh} ta yangi so'z`}</small></> : <small>Yangi so'z ishlating</small>}</span>}</div>
        <div className="ar-vs"><span>{d.me}</span><b>VS</b><span>{d.it}</span></div>
        <div className="ar-talks" ref={list} aria-live="polite">
          {!turns.length && <p className="ar-small">Fikringizni o'rganayotgan tilingizda ayting. Qisqa gap ham bo'ladi.</p>}
          {turns.map((t, i) => <div key={i} className={t.role === 'user' ? 'me' : 'it'}>{t.role === 'user' ? <span data-no-i18n>{t.text}</span> : <RichText text={t.text} />}</div>)}
          {live && <div className="it"><RichText text={live} streaming /></div>}
          {busy && !live && <div className="it wait" aria-label="Vivi o'ylayapti"><i /><i /><i /></div>}
          {err && <p className="ar-note" role="alert">{err}</p>}
        </div>
        <form className="ar-say" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          {browserSttSupported() && <button type="button" className={`ar-ib ${mic ? 'on' : ''}`} onClick={talk} disabled={busy} aria-label={mic ? "To'xtatish" : 'Gapirish'}><Ic name="mic" size={22} /></button>}
          <input value={text} maxLength={MAX} onChange={(e) => setText(e.target.value)} placeholder={mic ? 'Eshityapman…' : 'Fikringiz…'} aria-label="Fikringiz" enterKeyHint="send" autoComplete="off" />
          <button type="submit" className="ar-ib send" disabled={busy || !text.trim()} aria-label="Yuborish"><Ic name="send" size={22} /></button>
        </form>
      </div>
    </Stage>
  );
}
