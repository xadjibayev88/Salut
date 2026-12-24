// Suhbat tahlili: ravonlik (ovozdan o'lchangan), baholar, aniq tuzatishlar, yangi so'zlar va keyingi savollar.
import { useEffect, useState } from 'react';
import { Ic } from '../../components/Icons';
import { SaveMark } from '../../components/Micro';
import { compareStats, loadHistory, saveSession, type Feedback, type SessionRecord } from '../../engine/voice/prefs';
import { aiSpeak } from '../../engine/voice/aiSpeak';
import { useStore } from '../../state/store';
import { fluencyScore, speechReport } from '../../engine/voice/fluency';
import { KruaLive } from '../../components/KruaLive';
import type { ExplainLang } from '../../data/characters';

const mmss = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} daq ${s % 60} s`;
};

export function FeedbackView({ record, lang, onRemember, onBack, onAgain, onExam }: { record: SessionRecord; lang: ExplainLang; onRemember?: () => void; onBack: () => void; onAgain: () => void; onExam: () => void }) {
  const { state, update } = useStore();
  const tooShort = record.turns.filter((t) => t.role === 'user').length < 2 || record.stats.words < 6;
  const [fb, setFb] = useState<Feedback | null | undefined>(record.feedback ?? undefined);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const cmp = compareStats(record, loadHistory(), record.id);

  useEffect(() => {
    if (tooShort || fb) {
      saveSession({ ...record, feedback: fb ?? null });
      return;
    }
    const ac = new AbortController();
    setFailed(false);
    (async () => {
      try {
        const res = await fetch('./api/tutor/feedback', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ turns: record.turns, lang, known: Object.keys(state.words).slice(0, 150) }),
          signal: ac.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as Feedback;
        setFb(data);
        saveSession({ ...record, feedback: data });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') {
          setFailed(true);
          saveSession({ ...record, feedback: null });
        }
      }
    })();
    return () => ac.abort();
  }, [attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const added = new Set(state.customWords.map((w) => w.fr.toLowerCase()));
  const addWord = (w: { fr: string; uz: string }) =>
    update((s) => (s.customWords.some((x) => x.fr.toLowerCase() === w.fr.toLowerCase()) ? s : { ...s, customWords: [...s.customWords, { ...w, addedAt: Date.now() }].slice(-300) }));
  const removeWord = (fr: string) => update((s) => ({ ...s, customWords: s.customWords.filter((x) => x.fr.toLowerCase() !== fr.toLowerCase()) }));

  const said = record.turns.filter((t) => t.role === 'user').map((t) => t.text);
  // Ovozdan o'lchov bo'lmasa (eski yozuv), tezlik va pauzalar umuman ko'rsatilmaydi.
  const speech = record.numbers ? speechReport(said, record.numbers, lang) : null;
  const fluency = speech && !tooShort ? fluencyScore(speech, said.length) : null;
  const marks = [
    { l: 'Ravonlik', v: fluency },
    { l: 'Grammatika', v: fb?.scores?.grammar ?? null },
    { l: "So'z boyligi", v: fb?.scores?.vocabulary ?? null },
    { l: 'Muloqot', v: fb?.scores?.interaction ?? null },
  ].filter((m): m is { l: string; v: number } => m.v !== null);
  const facts = [
    { v: mmss(speech?.talkMs || record.speakingMs), l: 'gapirish vaqti', c: cmp.speaking },
    { v: String(record.stats.words), l: "aytilgan so'z", c: cmp.words },
    ...(speech?.pace ? [{ v: String(speech.pace), l: "so'z daqiqasiga" }] : [{ v: String(record.stats.sentences), l: 'aytilgan gap', c: cmp.sentences }]),
    ...(speech ? [{ v: String(speech.pauses), l: 'uzun pauza' }, { v: String(speech.fillers), l: "«eee» kabi so'z" }, { v: mmss(speech.streakMs), l: "to'xtamay gapirish" }] : [{ v: String(record.stats.unique), l: "turli so'zlar", c: cmp.unique }]),
  ] as { v: string; l: string; c?: { record: boolean; up: boolean } }[];

  return (
    <div className="page feedback-page">
      <div className="fb-hero">
        <KruaLive
          cue={{
            state: fb === undefined && !tooShort && !failed ? 'thinking' : 'idle',
            face: tooShort ? 'supportive' : fb ? 'proud' : failed ? 'confused' : 'curious',
            ...(fb === undefined && !tooShort && !failed ? { ornament: 'thought_dots' as const } : {}),
          }}
          size={108}
        />
        <div>
          <h1 className="page-title">Suhbat tahlili</h1>
          <p className="muted">Suhbatimizda sezganlarim</p>
        </div>
      </div>

      {marks.length > 0 && (
        <section className="fv-marks">
          <div className="fv-marks-h"><h3>Baholar</h3>{fb?.level && <span>≈ {fb.level}</span>}</div>
          {marks.map((m) => (
            <div key={m.l} className="fv-mark">
              <span>{m.l}</span><b>{m.v}</b>
              <i role="progressbar" aria-valuenow={m.v} aria-valuemin={0} aria-valuemax={100} aria-label={m.l}><u style={{ transform: `scaleX(${m.v / 100})` }} /></i>
            </div>
          ))}
          <small>{fb?.scores ? "Ravonlik ovozingizdan o'lchangan. Qolgan baholar va daraja — suhbat matni bo'yicha taxminiy." : "Ravonlik ovozingizdan o'lchangan: pauza, to'ldiruvchi so'z va uzluksiz gapirish."}</small>
        </section>
      )}
      <div className="fv-facts">
        {facts.map((c) => (
          <div key={c.l}>
            <b>{c.v}</b>
            <small>{c.l}</small>
            {c.c?.record ? <em>Rekord!</em> : c.c?.up ? <em className="up">Yaxshiroq</em> : null}
          </div>
        ))}
      </div>

      {tooShort ? (
        <div className="fb-card">
          <h3>Keyingi safar ko'proq gapiring!</h3>
          <p className="muted">Suhbat tahlil qilish uchun juda qisqa bo'ldi. Keyingi safar kamida bir nechta gap ayting.</p>
        </div>
      ) : failed ? (
        <div className="fb-card">
          <h3>Tahlil yaratib bo'lmadi</h3>
          <button type="button" className="btn btn-primary" onClick={() => setAttempt((a) => a + 1)}>
            Qayta urinish
          </button>
        </div>
      ) : !fb ? (
        <div className="fb-card loading">
          <span className="dots">
            <i />
            <i />
            <i />
          </span>{' '}
          Tahlil tayyorlanmoqda…
        </div>
      ) : (
        <>
          {fb.summary && <p className="fb-summary">{fb.summary}</p>}
          {fb.strengths.length > 0 && (
            <div className="fb-card good">
              <h3><Ic name="check" size={20} /> Yaxshi chiqdi</h3>
              <ul>
                {fb.strengths.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {fb.growth.length > 0 && (
            <div className="fb-card grow">
              <h3><Ic name="target" size={20} /> Tuzatishlar</h3>
              <ol className="fv-fixes">
                {fb.growth.map((g) => (
                  <li key={g.text}>
                    {g.example && <s data-no-i18n>{g.example}</s>}
                    {g.better && (
                      <button type="button" onClick={() => aiSpeak([g.better])} aria-label="Eshitish">
                        <span data-no-i18n>{g.better}</span> <Ic name="speaker" size={16} />
                      </button>
                    )}
                    <p>{g.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {fb.words.length > 0 && (
            <div className="fb-card">
              <h3><Ic name="book" size={20} /> Suhbatingizdagi so'zlar</h3>
              <div className="fb-words">
                {fb.words.map((w) => (
                  <div key={w.fr} className="fb-word">
                    <button type="button" className="fb-word-fr" onClick={() => aiSpeak([w.fr])}>
                      <Ic name="speaker" size={14} /> {w.fr}
                    </button>
                    <span className="muted">{w.uz}</span>
                    <SaveMark saved={added.has(w.fr.toLowerCase())} count={state.customWords.length} onToggle={() => (added.has(w.fr.toLowerCase()) ? removeWord(w.fr) : addWord(w))} />
                  </div>
                ))}
              </div>
            </div>
          )}
          {!!fb.next?.length && (
            <div className="fb-card">
              <h3><Ic name="chat" size={20} /> Endi shularga javob bering</h3>
              <div className="fv-next">
                {fb.next.map((q) => (
                  <button key={q.fr} type="button" onClick={() => aiSpeak([q.fr])}>
                    <Ic name="speaker" size={18} /><span><b data-no-i18n>{q.fr}</b><small>{q.uz}</small></span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {onRemember && (
        <button type="button" className="exam-nudge" onClick={onRemember}>
          <Ic name="brain" size={22} /> <span>Vivi shu suhbatni eslab qolsinmi? Nimani saqlashini o'zingiz tasdiqlaysiz</span> <Ic name="arrow" size={18} />
        </button>
      )}
      <button type="button" className="exam-nudge" onClick={onExam}>
        <Ic name="medal" size={22} /> <span>Aniq bahoni bilmoqchimisiz? DELF og'zaki mashqini sinab ko'ring</span> <Ic name="arrow" size={18} />
      </button>
      <div className="fb-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onAgain}>
          Yana gaplashish
        </button>
        <button type="button" className="btn btn-text" onClick={onBack}>
          Vivi sahifasiga qaytish
        </button>
      </div>
    </div>
  );
}
