// Vivi AI — ovozli suhbat oynasi (egasi 2026-12-27: «umuman boshqacha, yangicha premium»). Ekranda faqat gap: o'quvchi aytayotgan so'zlar va
// Vivining javobi katta yozuvda, fransuzcha qismi rangda. Chetda ovozga qarab yorug'lik oqadi (voice/aura.ts), pastda jonli tomchi:
// bosilsa gap darhol yuboriladi yoki Vivi to'xtaydi, bosib turilsa — gapirish. Qalam shu oynaning o'zida yozish qatorini ochadi.
// Rejim, xarakter, ovoz, mavzu, balandlik — sozlamalarda. Jonli (Gemini Live) va oddiy rejim uchun bitta ekran. Uslub — ui/hori.css.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from 'react';
import { createPortal } from 'react-dom';
import { ImagePop } from '../../components/ImagePop';
import { Ic, type IconName } from '../../components/Icons';
import { RevengeHud, RevengeOverlay, useRevenge } from '../../components/RevengeGame';
import { RichText } from '../../components/RichText';
import { TalkMascot } from '../../components/TalkMascot';
import { CHARACTERS, ROLES, type CharacterId } from '../../data/characters';
import { setImmersive } from '../../engine/ads';
import { reducedMotion } from '../../engine/reduce-motion';
import { haptic } from '../../engine/tgui';
import { uiSound } from '../../engine/uisound';
import { voiceLevel } from '../../engine/voice/level';
import { displayText } from '../../engine/voice/markers';
import type { VoicePrefs } from '../../engine/voice/prefs';
import type { SttReviewReason } from '../../engine/voice/stt';
import { Talk, type TalkOptions, type TalkSnap } from '../../engine/voice/talk';
import { translateText } from '../../i18n';
import { Art3D } from '../../nx/Art3D';
import { useSkin } from '../../nx/useSkin';
import { LiveDrop } from '../../ui/Drop';
import { freeDrop, popDrop, pullDrop } from '../../ui/dropLive';
import '../../ui/hori.css';
import { Aura, type Phase } from '../../voice/aura';
import { dropAway, liftDrop } from '../../voice/fold';
import { Said } from './Said';
import { consentNeeded, consentPrefs, ConsentSheet, liveReopens, TalkSettings, type LiveState } from './TalkSettings';

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const MIC_ERRORS: Record<string, string> = {
  denied: "Mikrofonga ruxsat berilmadi. Brauzer sozlamalarida shu sayt uchun mikrofonni yoqing va qayta urinib ko'ring.",
  blocked: 'Mikrofonga ruxsat bloklangan. Brauzer sozlamalarida ruxsat bering va sahifani yangilang.',
  notfound: "Mikrofon topilmadi. Mikrofonni ulang va qayta urinib ko'ring.",
  busy: "Mikrofon boshqa ilova tomonidan band. Qo'ng'iroq yoki yozuvni yoping va qayta urinib ko'ring.",
  unsupported: "Bu brauzer mikrofon yoki audio bilan ishlashni qo'llamaydi. Chrome, Edge yoki Safari'ning yangi versiyasini sinab ko'ring.",
  consent: 'Vivi gapirishi uchun AI roziligi kerak. Ochilgan oynada ruxsat bering va suhbatni qayta boshlang.',
  ai: 'AI ustoz serveri sozlanmagan — administratorga yozing. Darslar ishlayveradi.',
  stt: 'Cloud nutqni aniqlash hozir mavjud emas. Matnli ustozdan foydalaning yoki keyinroq qayta urinib ko‘ring.',
};

export const VOICE_CALL_NOTICES: Record<string, string> = {
  weak: 'Aloqa zaif — Vivi biroz kechikib javob berishi mumkin.',
  reconnecting: "Aloqa uzildi — qayta ulanmoqdamiz. Vivi to'xtagan joyidan davom etadi.",
  turnFailed: 'Vivi eshitmadi — yana bir bor ayting.',
  nudgeSilence: "Ovozingiz eshitilmayaptimi? «Bosib gapirish» rejimini sinab ko'ring.",
  nudgeNoise: "Atrofingiz shovqinlimi? «Bosib gapirish» rejimini sinab ko'ring.",
  tooLong: "Replika bir daqiqagacha bo'lsin — qisqaroq gapiring.",
  ttsQuota: 'Bugungi ovoz limiti tugadi — Vivi javobi matn ko‘rinishida qoladi.',
  sttFailed: "Nutqni aniqlab bo'lmadi — qayta urinib ko'ring.",
  upstream: "Vivi vaqtincha javob bera olmadi. Birozdan so'ng qayta urinib ko'ring.",
  rateLimited: "Juda ko'p so'rov — bir daqiqadan keyin urinib ko'ring.",
};

const STT_REVIEW_TEXT: Record<SttReviewReason, string> = {
  confidence_missing: 'Nutq aniqligi haqida ishonch ko‘rsatkichi kelmadi — matnni o‘zingiz tekshiring.',
  alternatives_conflict: 'Nutqni aniqlashda boshqa matn varianti ham bor — matnni solishtiring.',
  language_unknown: 'Gapirilgan til aniq aniqlanmadi.',
  code_switch: 'Til metadata’sida bir nechta kod ko‘rsatildi — aralash nutq bo‘lishi mumkin.',
  language_mismatch: 'Aniqlangan til tanlangan nutq tilidan farq qiladi.',
  possible_noise: 'Ovozda shovqin bo‘lishi mumkin — transcriptni tekshiring.',
  target_phrase_mismatch: 'Matn kutilgan iboradan farq qilishi mumkin; to‘g‘ri bo‘lsa, o‘zgartirmang.',
  empty_transcript: 'Matn aniqlanmadi — qayta gapirib ko‘ring.',
};

/** Javobdan keyin bir bosishda so'raladigan narsalar. */
const ASKS: { icon: IconName; label: string; text: string; again?: 'same' | 'slow' }[] = [
  { icon: 'refresh', label: 'Takrorlang', text: 'Oxirgi gapingizni yana bir marta ayting.', again: 'same' },
  { icon: 'clock', label: 'Sekinroq', text: 'Oxirgi gapingizni sekinroq va soddaroq ayting.', again: 'slow' },
  { icon: 'globe', label: 'Tarjima', text: 'Oxirgi gapingiz nima degani? Tushuntirish tilida ayting.' },
  { icon: 'sparkle', label: 'Misol', text: 'Shu iboraga bitta oddiy misol keltiring va menga takrorlating.' },
  { icon: 'help', label: 'Yordam', text: 'Javob bera olmayapman. Nima deyishim mumkinligini ayting.' },
];
/** Hali gapirilmagan: nimadan boshlash mumkin. */
const STARTS = ["O'zimni fransuzcha tanishtirishni o'rgating", 'Kafeda buyurtma berishni mashq qilamiz', 'Talaffuzimni tekshiring', "Bugungi so'zlarimni so'rang"];
/** Shundan uzoq bosilsa — bosib turib gapirish, qisqasi — bir marta bosish. */
const HOLD_MS = 280;
const DROP = 108;

const GLOW: Record<TalkSnap['phase'], Phase> = { connecting: 'think', ready: 'idle', listening: 'listen', thinking: 'think', speaking: 'speak', review: 'idle', ended: 'idle' };
const loud = (p: TalkSnap['phase']): number => (p === 'speaking' ? voiceLevel.out() : voiceLevel.mic());
const drops = (): number => Math.max(voiceLevel.out(), voiceLevel.mic());

function hintOf(s: TalkSnap, ptt: boolean): string {
  if (s.phase === 'connecting') return 'Ulanmoqda…';
  if (s.phase === 'listening') return 'Eshityapman…';
  if (s.phase === 'thinking') return "O'ylayapman…";
  if (s.phase === 'speaking') return "Bo'lish uchun bosing";
  if (s.phase === 'ended') return 'Suhbat tugadi';
  if (s.muted) return "Mikrofon o'chiq. Yoqish uchun bosing";
  return ptt ? 'Bosib turib gapiring' : 'Gapiring, tinglayapman';
}

/** Yozish qatori: gapirish noqulay joyda savol shu yerda yoziladi, Vivi ovoz bilan javob beradi. */
function Typing({ disabled, onSend, onMic }: { disabled: boolean; onSend: (t: string) => void; onMic: () => void }) {
  const [text, setText] = useState('');
  const send = () => { const t = text.trim(); if (!t || disabled) return; haptic('light'); setText(''); onSend(t); };
  return (
    <form className="hv-type" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <textarea rows={1} autoFocus value={text} maxLength={500} placeholder="Xabar yozing…" aria-label="Xabar yozing…" onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
      {text.trim()
        ? <button type="submit" className="hv-send" disabled={disabled} onPointerDown={(e) => e.preventDefault()} aria-label="Yuborish"><Ic name="send" size={22} /></button>
        : <button type="button" className="hv-send" onClick={onMic} aria-label="Ovoz bilan gapirish"><Ic name="mic" size={22} /></button>}
    </form>
  );
}

export function TalkScreen({ options, prefs, liveState, onPrefs, onLocked, onEnded, onUserTurn, onLiveSpent, onHub }: {
  options: TalkOptions; prefs: VoicePrefs; liveState: LiveState;
  onPrefs: (p: Partial<VoicePrefs>) => void; onLocked: () => void; onEnded: (t: Talk) => void; onUserTurn: () => void; onLiveSpent: () => void;
  /** Vivi sahifasiga o'tish (xarakter, mavzu, tarix va matnli suhbat). */
  onHub?: () => void;
}) {
  const talk = useMemo(() => new Talk(options), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [s, setS] = useState<TalkSnap>(talk.snap);
  const [sheet, setSheet] = useState<null | 'settings' | 'text'>(null);
  const [typing, setTyping] = useState(false);
  const [consent, setConsent] = useState<null | { kind: 'adult' | 'strict'; id: CharacterId }>(null);
  const root = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null);
  const g = useRevenge(prefs.game, true);
  const ch = CHARACTERS.find((c) => c.id === s.character)!;
  const role = ROLES.find((r) => r.id === s.role)!;
  const ptt = s.inputMode === 'ptt';
  const busy = s.phase === 'connecting' || s.phase === 'ended';

  useEffect(() => {
    setImmersive(true);
    talk.onUpdate = setS;
    talk.onUserTurn = onUserTurn;
    talk.onLiveSpent = onLiveSpent;
    talk.start();
    if (prefs.fullscreen) void root.current?.requestFullscreen?.().catch(() => undefined);
    return () => {
      talk.dispose();
      setImmersive(false);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, [talk]); // eslint-disable-line react-hooks/exhaustive-deps

  // Suhbat tugadi: xato bo'lsa — sababi ekranda qoladi, bo'lmasa tahlilga o'tiladi.
  const done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; onEnded(talk); } };
  const failed = s.phase === 'ended' && !!s.error && !s.turns.some((t) => t.role === 'user');
  useEffect(() => {
    if (s.phase !== 'ended' || failed) return;
    const t = setTimeout(finish, s.error ? 1800 : s.endReason === 'user' ? 0 : 250);
    return () => clearTimeout(t);
  }, [s.phase, failed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tomchi: qisqa bosish — gap yuboriladi, Vivi to'xtaydi yoki mikrofon o'chib-yonadi; bosib turish — qo'yib yuborilguncha gapirish.
  const press = useRef<{ timer: number; held: boolean } | null>(null);
  const hold = useCallback((on: boolean) => { uiSound(on ? 'on' : 'off'); haptic(on ? 'medium' : 'light'); talk.hold(on); }, [talk]);
  const follow = (e: RPointer) => { // tomchi barmoqqa ergashib cho'ziladi
    if (!press.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    pullDrop(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  };
  const down = (e: RPointer) => {
    if (busy || !e.isPrimary || e.button) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sintetik hodisa */ }
    press.current = { held: false, timer: window.setTimeout(() => { if (press.current) { press.current.held = true; hold(true); } }, HOLD_MS) };
    popDrop(0.5);
    follow(e);
  };
  const up = () => {
    const p = press.current;
    press.current = null;
    freeDrop();
    if (!p) return;
    window.clearTimeout(p.timer);
    if (p.held) hold(false); else { haptic('light'); talk.poke(); }
  };
  useEffect(() => () => { if (press.current) window.clearTimeout(press.current.timer); press.current = null; }, []);
  useEffect(() => { // kompyuterda bo'sh joy tugmasi — bosib turib gapirish
    const typed = (e: KeyboardEvent) => e.code !== 'Space' || !!(e.target as HTMLElement)?.closest?.('textarea, input, button, .sheet');
    const kd = (e: KeyboardEvent) => { if (typed(e)) return; e.preventDefault(); if (!e.repeat) talk.hold(true); };
    const ku = (e: KeyboardEvent) => { if (typed(e)) return; e.preventDefault(); talk.hold(false); };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, [talk]);

  // Yozayotganda mikrofon jim turadi, qaytganda o'z holatiga keladi
  const quiet = useRef(false);
  const write = () => { quiet.current = !talk.snap.muted; if (quiet.current) talk.toggleMute(); setTyping(true); };
  const speak = () => { if (quiet.current && talk.snap.muted) talk.toggleMute(); quiet.current = false; setTyping(false); };

  const change = (p: Partial<VoicePrefs>) => {
    onPrefs(p);
    const { character, role: r, customRole, voiceId, inputMode, rate, volume } = p;
    const t = { ...(character && { character }), ...(r && { role: r }), ...(customRole !== undefined && { customRole }), ...(voiceId !== undefined && { voiceId }), ...(inputMode && { inputMode }), ...(rate && { rate }), ...(volume !== undefined && { volume }) };
    if (Object.keys(t).length) talk.tune(t);
  };
  const pick = (id: CharacterId) => {
    const need = consentNeeded(id, prefs);
    if (need) setConsent({ kind: need, id }); else if (id !== s.character) { change({ character: id }); setSheet(null); }
  };
  const setLive = (v: boolean) => { onPrefs({ live: v }); talk.setLive(v); setSheet(null); };

  // Oyna tomchidan ochiladi: menyudagi tomchi pastga — gapirish tugmasiga ko'chadi
  const light = useRef<HTMLCanvasElement>(null), skin = useSkin(), view = useRef({ phase: s.phase, day: true });
  view.current = { phase: s.phase, day: skin === 'light' };
  const [plain, setPlain] = useState(false);
  useLayoutEffect(() => {
    if (onHub) return; // tomchi va menyuni oynaning o'zi boshqaradi (voice/VoiceWindow.tsx)
    document.documentElement.dataset.over = 'ai';
    dropAway(true);
    if (root.current) liftDrop(root.current);
    return () => { dropAway(false); delete document.documentElement.dataset.over; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = light.current;
    if (!el || reducedMotion()) return setPlain(true);
    const lost = () => setPlain(true);
    const a = new Aura(el, () => ({ phase: GLOW[view.current.phase], level: loud(view.current.phase), day: view.current.day }));
    void a.ready().then((ok) => (ok ? a.run() : setPlain(true)));
    el.addEventListener('webglcontextlost', lost);
    return () => { el.removeEventListener('webglcontextlost', lost); a.free(); };
  }, []);
  // Uzun gapda oxirgi so'zlar ko'rinib tursin
  useEffect(() => { const el = box.current; if (el && el.scrollHeight - el.clientHeight > 4) el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' }); }, [s.tutorNow, s.userNow, s.turns.length]);

  const tutor = s.tutorNow || [...s.turns].reverse().find((t) => t.role === 'tutor')?.text || '';
  const lastMine = [...s.turns].reverse().find((t) => t.role === 'user')?.text ?? '';
  const mine = s.userNow || lastMine;
  /** O'quvchining gapi oldinda: so'zlari kelyapti yoki javob hali kelmagan. So'z kelmaguncha oldingi javob ekranda turadi. */
  const asking = !s.tutorNow && (!!s.userNow || s.turns.at(-1)?.role === 'user');
  const fresh = !lastMine && !s.userNow;
  const left = s.limitMs - s.elapsedMs;
  const note = s.phase === 'ended' && s.error ? s.error : s.notice ? s.noticeText || VOICE_CALL_NOTICES[s.notice] : '';
  const ask = (text: string, again?: 'same' | 'slow') => { haptic('light'); const t = translateText(text) ?? text; if (again) talk.replay(t, again === 'slow'); else talk.sendText(t); };
  const think = s.phase === 'thinking' || s.phase === 'connecting';

  return createPortal(
    <div className={`tk hv is-${s.phase} ${plain ? 'plain' : ''} ${prefs.game ? 'game' : ''}`} data-mood={s.cue.face} ref={root} role="dialog" aria-modal="true" aria-label="Vivi bilan ovozli suhbat">
      <canvas ref={light} className="tk-aura" aria-hidden="true" />
      <header className="hv-top">
        <button type="button" className="hv-ib" aria-label="Suhbat matni" onClick={() => setSheet('text')}><Ic name="chat" size={20} /></button>
        <div className="hv-who">
          <b>{s.character === 'classic' ? 'Vivi AI' : ch.name}</b>
          <span className={left < 60_000 ? 'low' : ''}>{role.title} · <time aria-label="Qolgan vaqt">{fmt(left)}</time></span>
        </div>
        <button type="button" className="hv-ib" aria-label="Sozlamalar" onClick={() => setSheet('settings')}><Ic name="gear" size={20} /></button>
      </header>

      {failed ? (
        <div className="hv-words hv-fail" role="alert">
          <h2>Suhbatni boshlab bo'lmadi</h2>
          <p>{MIC_ERRORS[s.error!] ?? s.error}</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={finish}>Orqaga</button>
        </div>
      ) : (
        <>
          {prefs.game && (
            <main className="tk-stage">
              <RevengeHud g={g} />
              <div className="tk-hero" data-sfx="off" data-no-ink data-no-press role="button" aria-label="Urish uchun Vivini bosing"
                onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); g.fire((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}>
                <TalkMascot phase={s.phase} cue={s.cue} character={s.character} size={Math.min(240, Math.round(window.innerHeight * 0.28))} game={g} />
                <RevengeOverlay g={g} />
              </div>
            </main>
          )}
          <div className="hv-words" ref={box}>
            {s.image && <ImagePop key={s.image.key} query={s.image.q} />}
            {s.phase === 'review' ? (
              <div className="tk-review" role="group" aria-label="Yuborishdan oldin matnni tekshirish">
                <label htmlFor="voice-draft">Siz aytgan matn</label>
                <textarea id="voice-draft" value={s.draft} onChange={(e) => talk.setDraft(e.target.value)} rows={3} autoFocus />
                {!!s.sttResult?.reviewReasons.length && <ul aria-label="Matnni tekshirish sabablari">{s.sttResult.reviewReasons.map((r) => <li key={r}>{STT_REVIEW_TEXT[r]}</li>)}</ul>}
                <button type="button" className="btn btn-primary" disabled={!s.draft.trim()} onClick={() => talk.submitDraft()}>{s.retryAvailable ? 'Qayta yuborish' : 'Tasdiqlash va yuborish'}</button>
                <div>
                  <button type="button" className="btn btn-text" onClick={() => talk.discardDraft()}>Qayta gapirish</button>
                  <button type="button" className="btn btn-text" onClick={() => talk.cancelDraft()}>Bekor qilish</button>
                </div>
              </div>
            ) : asking ? (
              <p className="hv-me now" key="now" data-no-i18n>{mine}{s.phase === 'listening' && <i className="hv-caret" />}</p>
            ) : (
              <>
                {lastMine && prefs.subtitles && <p className="hv-me" key={`m${s.turns.length}`} data-no-i18n>{lastMine}</p>}
                {tutor && prefs.subtitles && <Said key={`t${s.turns.filter((t) => t.role === 'user').length}`} text={tutor} streaming={!!s.tutorNow} />}
                {fresh && !busy && tutor && (
                  <div className="hv-starts">{STARTS.map((t) => <button key={t} type="button" onClick={() => ask(t)}>{t}</button>)}</div>
                )}
              </>
            )}
          </div>
          {note && <div className="tk-note" role="status">{note}</div>}
          {!fresh && !asking && !busy && s.phase !== 'review' && !typing && (
            <div className="hv-asks hv-side" aria-label="Tayyor so'rovlar">
              {ASKS.map((a) => <button key={a.label} type="button" onClick={() => ask(a.text, a.again)}><Ic name={a.icon} size={16} /> <span>{a.label}</span></button>)}
            </div>
          )}
        </>
      )}

      {s.phase !== 'review' && !failed && (
        <footer className="hv-foot">
          {typing ? (
            <div className="hv-row hv-side">
              <Typing disabled={busy} onSend={(t) => talk.sendText(t)} onMic={speak} />
              <button type="button" className="hv-round" aria-label="Suhbatni tugatish" data-sfx="close" onClick={() => talk.end('user')}><Ic name="close" size={22} /></button>
            </div>
          ) : (
            <>
              <div className="hv-bar">
                <button type="button" className="hv-round hv-side" aria-label="Yozib so'rash" disabled={busy} onClick={write}><Ic name="pencil" size={22} /></button>
                <button type="button" className={`hv-drop vs-drop ${s.muted ? 'off' : ''}`} data-no-press="" data-sfx="off" aria-pressed={s.phase === 'listening'} disabled={busy}
                  aria-label={hintOf(s, ptt)} onPointerDown={down} onPointerMove={follow} onPointerUp={up} onPointerCancel={up}
                  onClick={(e) => { if (e.detail === 0 && !busy) talk.poke(); }} onContextMenu={(e) => e.preventDefault()}>
                  <LiveDrop size={DROP} think={think} beat={s.turns.length} level={drops} />
                  {s.muted && <Ic name="mute" size={32} />}
                </button>
                <button type="button" className="hv-round hv-side" aria-label="Suhbatni tugatish" data-sfx="close" onClick={() => talk.end('user')}><Ic name="close" size={24} /></button>
              </div>
              <p className="hv-hint" aria-live="polite" key={`${s.phase}${s.muted}`}>{hintOf(s, ptt)}</p>
            </>
          )}
        </footer>
      )}

      {sheet === 'settings' && <TalkSettings prefs={prefs} config={options.config} live={s.live} liveState={liveState} onPrefs={change} onCharacter={pick} onLive={setLive} onLocked={onLocked} onHub={onHub} onClose={() => setSheet(null)} reopens={liveState === 'out' ? liveReopens(options.config) : ''} />}
      {sheet === 'text' && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="sheet tk-sheet" role="dialog" aria-label="Suhbat matni" onClick={(e) => e.stopPropagation()}>
            <div className="tk-sheet-h"><h3>Suhbat matni</h3><Art3D kind="talk" size={72} className="in-h" /><button type="button" className="icon-btn" onClick={() => setSheet(null)} aria-label="Yopish"><Ic name="close" size={18} /></button></div>
            {!s.turns.length && <p className="muted">Suhbat matni shu yerda paydo bo'ladi.</p>}
            <div className="tk-lines">
              {s.turns.map((t, i) => <p key={i} className={t.role === 'user' ? 'me' : ''} data-no-i18n>{t.role === 'tutor' ? <RichText text={displayText(t.text)} /> : t.text}</p>)}
            </div>
          </div>
        </div>
      )}
      {consent && (
        <ConsentSheet kind={consent.kind} prefs={prefs} onPrefs={onPrefs} onClose={() => setConsent(null)}
          onAccept={() => { change(consentPrefs(consent.kind, consent.id)); setConsent(null); setSheet(null); }} />
      )}
    </div>,
    document.body,
  );
}
