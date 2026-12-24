// Ovozli suhbat ekrani — jonli (Gemini Live) va oddiy rejim uchun bitta. Rejim, xarakter, ovoz va mavzu shu yerning o'zida almashadi.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePop } from '../../components/ImagePop';
import { Ic, type IconName } from '../../components/Icons';
import { RevengeHud, RevengeOverlay, useRevenge } from '../../components/RevengeGame';
import { RichText } from '../../components/RichText';
import { Seg } from '../../components/ui';
import { TalkMascot } from '../../components/TalkMascot';
import { CHARACTERS, ROLES, type CharacterId } from '../../data/characters';
import { setImmersive } from '../../engine/ads';
import { displayText } from '../../engine/voice/markers';
import type { VoicePrefs } from '../../engine/voice/prefs';
import type { SttReviewReason } from '../../engine/voice/stt';
import { Talk, type TalkOptions, type TalkSnap } from '../../engine/voice/talk';
import { translateText } from '../../i18n';
import { consentNeeded, consentPrefs, ConsentSheet, TalkSettings, type LiveState } from './TalkSettings';
import { VolumeKey } from './VolumeKey';

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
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

/** Gapirmasdan yuboriladigan tayyor so'rovlar. */
const ASKS: { icon: IconName; label: string; text: string; again?: 'same' | 'slow' }[] = [
  { icon: 'refresh', label: 'Takrorlang', text: 'Oxirgi gapingizni yana bir marta ayting.', again: 'same' },
  { icon: 'clock', label: 'Sekinroq', text: 'Oxirgi gapingizni sekinroq va soddaroq ayting.', again: 'slow' },
  { icon: 'globe', label: 'Tarjima', text: 'Oxirgi gapingiz nima degani? Tushuntirish tilida ayting.' },
  { icon: 'sparkle', label: 'Misol', text: 'Shu iboraga bitta oddiy misol keltiring va menga takrorlating.' },
  { icon: 'help', label: 'Yordam', text: 'Javob bera olmayapman. Nima deyishim mumkinligini ayting.' },
];
/** Shundan qisqa bosish — «bir marta bosib yoqish»; uzun bosish — qo'yib yuborilganda to'xtaydi. */
const TAP_MS = 320;

export function TalkScreen({ options, prefs, liveState, onPrefs, onLocked, onEnded, onUserTurn }: {
  options: TalkOptions; prefs: VoicePrefs; liveState: LiveState;
  onPrefs: (p: Partial<VoicePrefs>) => void; onLocked: () => void; onEnded: (t: Talk) => void; onUserTurn: () => void;
}) {
  const talk = useMemo(() => new Talk(options), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [s, setS] = useState<TalkSnap>(talk.snap);
  const [sheet, setSheet] = useState<null | 'settings' | 'text'>(null);
  const [consent, setConsent] = useState<null | { kind: 'adult' | 'strict'; id: CharacterId }>(null);
  const root = useRef<HTMLDivElement>(null), cap = useRef<HTMLDivElement>(null);
  const g = useRevenge(prefs.game, true);
  const ch = CHARACTERS.find((c) => c.id === s.character)!;
  const role = ROLES.find((r) => r.id === s.role)!;
  const ptt = s.inputMode === 'ptt';
  const busy = s.phase === 'connecting' || s.phase === 'ended';

  useEffect(() => {
    setImmersive(true);
    talk.onUpdate = setS;
    talk.onUserTurn = onUserTurn;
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
    const t = setTimeout(finish, s.error ? 1800 : 250);
    return () => clearTimeout(t);
  }, [s.phase, failed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bosib turish (qo'yib yuborganda to'xtaydi) yoki bir marta bosish (yana bosguncha tinglaydi).
  const press = useRef({ at: 0, on: false });
  const down = () => {
    if (busy) return;
    const talking = s.phase === 'listening';
    press.current = { at: performance.now(), on: !talking };
    if (talking) talk.talkStop(); else talk.talkStart();
  };
  const up = () => { if (press.current.on && performance.now() - press.current.at > TAP_MS) talk.talkStop(); press.current.on = false; };
  useEffect(() => {
    if (!ptt) return;
    const typing = (e: KeyboardEvent) => e.code !== 'Space' || !!(e.target as HTMLElement)?.closest?.('textarea, input, .sheet');
    const kd = (e: KeyboardEvent) => { if (typing(e)) return; e.preventDefault(); if (!e.repeat) talk.talkStart(); };
    const ku = (e: KeyboardEvent) => { if (typing(e)) return; e.preventDefault(); talk.talkStop(); };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, [talk, ptt]);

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

  // Maskot bo'sh joyga qarab kattalashadi: ostidagi holat yozuvi va subtitrga doim joy qoladi.
  const stage = useRef<HTMLElement>(null);
  const [room, setRoom] = useState(300);
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setRoom(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [failed]);
  const under = s.phase === 'review' ? 290 : prefs.subtitles ? 200 : 52;
  const size = Math.round(Math.max(110, Math.min(330, window.innerWidth * 0.75, room - under)));
  // Uzun gapda oxirgi so'zlar ko'rinib tursin.
  useEffect(() => { const el = cap.current; if (el) el.scrollTop = el.scrollHeight; }, [s.tutorNow, s.userNow, s.turns.length]);

  if (failed)
    return (
      <div className="tk tk-fail" ref={root}>
        <TalkMascot phase="review" cue={{ state: 'idle', face: 'supportive' }} character={s.character} size={220} />
        <h2>Suhbatni boshlab bo'lmadi</h2>
        <p>{MIC_ERRORS[s.error!] ?? s.error}</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={finish}>Orqaga</button>
      </div>
    );

  const tutor = s.tutorNow || displayText([...s.turns].reverse().find((t) => t.role === 'tutor')?.text ?? '');
  const mine = s.userNow || (s.tutorNow || s.phase === 'listening' ? '' : [...s.turns].reverse().find((t) => t.role === 'user')?.text ?? '');
  // Suhbat tartibi: javob berilgan gap tepada (bir qator), hozir aytilayotgani pastda.
  const meLast = !s.tutorNow && (!!s.userNow || s.turns.at(-1)?.role === 'user');
  const left = s.limitMs - s.elapsedMs;
  const label = s.phase === 'connecting' ? 'Ulanmoqda…' : s.phase === 'listening' ? 'Eshityapman…' : s.phase === 'thinking' ? "O'ylayapman…" : s.phase === 'speaking' ? 'Vivi gapirmoqda' : s.phase === 'review' ? 'Yuborishdan oldin tekshiring'
    : s.phase === 'ended' ? 'Suhbat tugadi' : s.muted ? "Mikrofon o'chiq" : ptt ? 'Bosib turing yoki bir marta bosing' : 'Gapiring, tinglayapman';

  return (
    <div className={`tk is-${s.phase} ${s.live ? 'live' : ''} ${prefs.game ? 'game' : ''}`} data-mood={s.cue.face} ref={root}>
      <header className="tk-top">
        <button type="button" className="tk-ib" aria-label="Suhbat matni" onClick={() => setSheet('text')}><Ic name="chat" size={20} /></button>
        <div className="tk-who">
          <b>{ch.name}</b>
          <span className={left < 60_000 ? 'low' : ''}><time aria-label="Suhbat vaqti">{fmt(s.elapsedMs)} / {fmt(s.limitMs)}</time> · {role.title}</span>
        </div>
        <button type="button" className="tk-ib" aria-label="Sozlamalar" onClick={() => setSheet('settings')}><Ic name="gear" size={20} /></button>
      </header>
      <Seg at={s.live ? 0 : 1} className="tk-mode" role="group" aria-label="Suhbat rejimi">
        <button type="button" className={s.live ? 'on' : ''} aria-pressed={s.live} disabled={liveState === 'off'} onClick={() => (liveState === 'ready' ? !s.live && setLive(true) : onLocked())}><Ic name={liveState === 'ready' || s.live ? 'bolt' : 'lock'} size={16} /> Jonli</button>
        <button type="button" className={!s.live ? 'on' : ''} aria-pressed={!s.live} disabled={!options.callOk} onClick={() => s.live && setLive(false)}><Ic name="mic" size={16} /> Oddiy</button>
      </Seg>

      {prefs.game && <RevengeHud g={g} />}

      <main className="tk-stage" ref={stage}>
        <VolumeKey value={prefs.volume} onChange={(volume) => change({ volume })} />
        {s.image && <ImagePop key={s.image.key} query={s.image.q} />}
        <div className="tk-hero" data-sfx="off" data-no-ink data-no-press role={prefs.game ? 'button' : undefined} aria-label={prefs.game ? 'Urish uchun Vivini bosing' : undefined}
          onPointerDown={(e) => { if (!prefs.game) return; const r = e.currentTarget.getBoundingClientRect(); g.fire((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}>
          <TalkMascot phase={s.phase} cue={s.cue} character={s.character} size={size} game={prefs.game ? g : null} />
          {prefs.game && <RevengeOverlay g={g} />}
        </div>
        <p className="tk-label" aria-live="polite">{label}</p>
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
        ) : prefs.subtitles && (tutor || mine) ? (
          <div className="tk-cap" ref={cap}>
            {mine && !meLast && <p className="tk-cap-me" data-no-i18n>{mine}</p>}
            {tutor && <p className="tk-cap-vivi"><RichText text={tutor} streaming={!!s.tutorNow} /></p>}
            {mine && meLast && <p className="tk-cap-me now" data-no-i18n>{mine}</p>}
          </div>
        ) : null}
      </main>

      {(s.notice || (s.phase === 'ended' && s.error)) && <div className="tk-note" role="status">{s.phase === 'ended' && s.error ? s.error : s.noticeText || VOICE_CALL_NOTICES[s.notice!]}</div>}

      {s.phase !== 'review' && (
        <footer className="tk-foot">
          <div className="tk-asks" aria-label="Tayyor so'rovlar">
            {ASKS.map((a) => <button key={a.label} type="button" disabled={busy || s.phase === 'thinking' || !s.turns.length} onClick={() => { const text = translateText(a.text) ?? a.text; if (a.again) talk.replay(text, a.again === 'slow'); else talk.sendText(text); }}><Ic name={a.icon} size={16} /> {a.label}</button>)}
          </div>
          <div className="tk-dock">
            <button type="button" className={`tk-round ${prefs.subtitles ? 'on' : ''}`} aria-pressed={prefs.subtitles} aria-label={prefs.subtitles ? 'Subtitrlarni yashirish' : "Subtitrlarni ko'rsatish"} onClick={() => onPrefs({ subtitles: !prefs.subtitles })}><b>CC</b></button>
            {ptt ? (
              <button type="button" className={`tk-talk ${s.phase === 'listening' ? 'on' : ''}`} aria-pressed={s.phase === 'listening'} disabled={busy}
                aria-label={s.phase === 'listening' ? 'Gapirishni tugatish' : 'Gapirishni boshlash'}
                onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sintetik hodisa */ } down(); }} onPointerUp={up} onPointerCancel={up}
                onClick={(e) => { if (e.detail === 0) { if (s.phase === 'listening') talk.talkStop(); else talk.talkStart(); } }} onContextMenu={(e) => e.preventDefault()}>
                <Ic name={s.phase === 'listening' ? 'check' : 'mic'} size={34} />
              </button>
            ) : (
              <button type="button" className={`tk-talk ${s.muted ? 'off' : 'on'}`} aria-pressed={!s.muted} disabled={busy} aria-label={s.muted ? 'Mikrofonni yoqish' : "Mikrofonni o'chirish"} onClick={() => talk.toggleMute()}>
                <Ic name={s.muted ? 'mute' : 'mic'} size={34} />
              </button>
            )}
            <button type="button" className="tk-round end" aria-label="Suhbatni tugatish" onClick={() => talk.end('user')}><Ic name="close" size={24} /></button>
          </div>
          <Seg at={ptt ? 1 : 0} className="tk-way" role="group" aria-label="Gapirish usuli">
            <button type="button" className={ptt ? '' : 'on'} aria-pressed={!ptt} disabled={busy} onClick={() => ptt && change({ inputMode: 'handsfree' })}>Qo'lsiz</button>
            <button type="button" className={ptt ? 'on' : ''} aria-pressed={ptt} disabled={busy} onClick={() => !ptt && change({ inputMode: 'ptt' })}>Bosib gapirish</button>
          </Seg>
        </footer>
      )}

      {sheet === 'settings' && <TalkSettings prefs={prefs} config={options.config} live={s.live} liveState={liveState} onPrefs={change} onCharacter={pick} onLive={setLive} onLocked={onLocked} onClose={() => setSheet(null)} />}
      {sheet === 'text' && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="sheet tk-sheet" role="dialog" aria-label="Suhbat matni" onClick={(e) => e.stopPropagation()}>
            <div className="tk-sheet-h"><h3>Suhbat matni</h3><button type="button" className="icon-btn" onClick={() => setSheet(null)} aria-label="Yopish"><Ic name="close" size={18} /></button></div>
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
    </div>
  );
}
