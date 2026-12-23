// Vivi bilan matnli suhbat: bir nechta suhbat, oqimli javob, to'xtatish, qayta yozdirish, nusxalash, baho, ovoz.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ic, type IconName } from '../../components/Icons';
import { KruaLive } from '../../components/KruaLive';
import { Mascot } from '../../components/Mascot';
import { MemoryReviewDialog, type MemoryReviewTurn } from '../../components/MemoryReviewDialog';
import { RichText } from '../../components/RichText';
import { UndoStrip } from '../../components/SwipeRow';
import { playSfx } from '../../engine/audio';
import { createChat, loadChats, newId, patchMessages, renameChat, saveChats, sortChats, type Chat, type StoredMessage, type Vote } from '../../engine/chats';
import { applyChatTurn } from '../../engine/game';
import { askTutor, frenchParts, learnerContext, plainText, SCENARIOS, TutorError, tutorFailureMessage, updateMemory, type ChatMessage, type Scenario } from '../../engine/tutor';
import type { TutorHandoff } from '../../engine/tutor-handoff';
import { aiSpeak, stopAiSpeak } from '../../engine/voice/aiSpeak';
import { answerLang } from '../../engine/voice/markers';
import { loadPrefs } from '../../engine/voice/prefs';
import { greetIn } from '../../data/greet';
import { mascot } from '../../mascot3d';
import { NEUTRAL_VIVI_CUE, validateViviCue, type ViviCue } from '../../shared/vivi-cue';
import { useStore } from '../../state/store';
import { ChatList } from './ChatList';
import { useMic } from './useMic';

const HISTORY = 12;
const MEMORY_EVERY = 6;
const TOPIC_ICON: Record<Scenario, IconName> = { free: 'chat', cafe: 'heart', meet: 'user', grammar: 'book', mistakes: 'target' };

export function TextChat({ handoff }: { handoff?: TutorHandoff | null }) {
  const { state, update } = useStore();
  const [chats, setChats] = useState<Chat[]>(loadChats);
  const [draft, setDraft] = useState<Chat>(() => createChat(handoff?.scenario ?? 'free'));
  const [openId, setOpenId] = useState<string>(() => (handoff ? draft.id : sortChats(chats)[0]?.id ?? draft.id));
  const chat = chats.find((c) => c.id === openId) ?? draft;
  const { scenario, messages } = chat;
  const [listOpen, setListOpen] = useState(false);
  const [removed, setRemoved] = useState<Chat | null>(null);
  const [input, setInput] = useState('');
  const [streamText, setStreamText] = useState<string | null>(null);
  const [streamCue, setStreamCue] = useState<ViviCue | undefined>();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [memoryReview, setMemoryReview] = useState<{ memory: string; turns: MemoryReviewTurn[]; name: string } | null>(null);
  const [memoryUpdating, setMemoryUpdating] = useState(false);
  const [xpToast, setXpToast] = useState<number | null>(null);
  const [voiceOut, setVoiceOut] = useState(false);
  const pendingText = useRef<string | null>(handoff?.text ?? null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const info = SCENARIOS.find((s) => s.id === scenario)!;
  const greeting: ChatMessage = useMemo(() => ({ id: `greet-${scenario}`, role: 'tutor', text: greetIn(loadPrefs().lang, scenario, state.name, info.greet(state.name)), ts: 0 }), [scenario, info, state.name]);
  const all: StoredMessage[] = [greeting, ...messages];
  const lastTutor = [...messages].reverse().find((m) => m.role === 'tutor' && !m.error);
  const mic = useMic({ input, setInput, focus: () => inputRef.current?.focus(), context: () => (lastTutor ?? greeting).text });
  // Bugungi AI ovoz limiti tugasa telefon ovoziga o'tilmaydi, faqat ogohlantiriladi.
  const voiceQuota = () => {
    setVoiceOut(true);
    window.setTimeout(() => setVoiceOut(false), 4000);
  };

  useEffect(() => saveChats(chats), [chats]);
  const start = (s: Scenario) => {
    const fresh = createChat(s);
    setDraft(fresh);
    setOpenId(fresh.id);
    setListOpen(false);
    window.setTimeout(() => inputRef.current?.focus(), 80);
  };
  const seenHandoff = useRef(handoff);
  useEffect(() => {
    if (!handoff || handoff === seenHandoff.current) return;
    seenHandoff.current = handoff;
    pendingText.current = handoff.text ?? null;
    start(handoff.scenario ?? 'free');
  }, [handoff]);
  useEffect(() => {
    const t = pendingText.current;
    if (!t || busy) return;
    pendingText.current = null;
    void send(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, handoff, busy]);
  useEffect(() => {
    // Faqat salom bo'lsa — boshi ko'rinib tursin.
    if (all.length <= 1 && !streamText) {
      endRef.current?.parentElement?.scrollTo({ top: 0 });
      return;
    }
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [all.length, streamText, openId]);
  useEffect(() => () => {
    abortRef.current?.abort();
    stopAiSpeak();
    mascot.setContext('idle');
  }, []);

  /** Javob kelguncha boshqa suhbat ochilsa ham, xabar o'z suhbatiga yoziladi. */
  const write = (base: Chat, fn: (m: StoredMessage[]) => StoredMessage[]) =>
    setChats((list) => {
      const had = list.find((c) => c.id === base.id);
      return had ? list.map((c) => (c.id === base.id ? patchMessages(c, fn) : c)) : [patchMessages(base, fn), ...list];
    });

  async function send(textRaw: string, before: StoredMessage[] = messages) {
    const text = textRaw.trim();
    if (!text || busy || memoryReview) return;
    const home = chat;
    mic.stop();
    stopAiSpeak();
    const userMsg: ChatMessage = { id: newId(), role: 'user', text, ts: Date.now() };
    const history = [greeting, ...before].filter((m) => !m.error).slice(-HISTORY).map((m) => ({ role: m.role, text: m.text }));
    write(home, () => [...before, userMsg]);
    setInput('');
    setBusy(true);
    setStreamText('');
    setStreamCue(undefined);
    mascot.emit('question');
    playSfx('tap', state.settings.sound);
    const ac = new AbortController();
    abortRef.current = ac;
    let acc = '';
    let replyCue: ViviCue | undefined;
    try {
      const vp = loadPrefs();
      await askTutor({ scenario, message: text, history, context: learnerContext(state), character: vp.character, lang: vp.lang, explicit: vp.explicit && vp.adultConfirmed }, (d) => {
        if (!acc) mascot.emit('answering');
        acc += d;
        setStreamText(acc);
      }, ac.signal, (cue) => {
        replyCue = cue;
        setStreamCue(cue);
      });
      const replyText = acc.trim();
      if (!replyText) throw new TutorError('empty_response', 'Vivi javobi bo‘sh keldi. Qayta urinib ko‘ring.');
      const reply: ChatMessage = { id: newId(), role: 'tutor', text: replyText, cue: replyCue, ts: Date.now() };
      write(home, (m) => [...m, reply]);
      mascot.emit('answered');
      const userCount = before.filter((m) => m.role === 'user').length + 1;
      if (userCount % MEMORY_EVERY === 0) {
        const recent = [...before, userMsg, reply].filter((m) => !m.error).slice(-20).map((m) => ({ role: m.role, text: m.text }));
        setMemoryReview({ memory: state.memory ?? '', turns: recent, name: state.name });
      }
      const want = answerLang(reply.text);
      if (want) mic.setLang(want === 'fr' ? 'fr-FR' : 'uz-UZ');
      if (state.settings.tutorVoice) aiSpeak(frenchParts(reply.text), voiceQuota);
      const r = applyChatTurn(state);
      update(() => r.state);
      if (r.xp) {
        setXpToast(r.xp);
        setTimeout(() => setXpToast(null), 1400);
      }
    } catch (e) {
      mascot.emit('browse');
      const failure = tutorFailureMessage(e);
      if (failure) {
        mascot.emit('failed');
        write(home, (m) => [...m, { ...failure, id: newId(), ts: Date.now() }]);
      } else if (acc.trim()) write(home, (m) => [...m, { id: newId(), role: 'tutor', text: acc.trim(), ts: Date.now() }]);
    } finally {
      setBusy(false);
      setStreamText(null);
      setStreamCue(undefined);
      abortRef.current = null;
    }
  }

  async function confirmMemoryUpdate() {
    const review = memoryReview;
    if (!review || memoryUpdating) return;
    setMemoryUpdating(true);
    try {
      const memory = await updateMemory(review.memory, review.turns, review.name, true);
      if (memory) update((s) => ({ ...s, memory }));
    } finally {
      setMemoryReview(null);
      setMemoryUpdating(false);
    }
  }

  /** Oxirgi savolga yangi javob: eski javob (yoki xato) o'rniga yoziladi. */
  const again = () => {
    const at = messages.map((m) => m.role).lastIndexOf('user');
    if (at >= 0) void send(messages[at].text, messages.slice(0, at));
  };
  const copy = async (m: StoredMessage) => {
    try {
      await navigator.clipboard.writeText(plainText(m.text));
      setCopied(m.id);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };
  const rate = (m: StoredMessage, vote: Vote) => {
    if (m.vote === vote) return;
    write(chat, (list) => list.map((x) => (x.id === m.id ? { ...x, vote } : x)));
    if (vote === 'up') mascot.emit('correct', { quiet: true });
    // Serverga faqat baho va mavzu ketadi, matn emas.
    void fetch('./api/tutor/rate', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vote, scenario }) }).catch(() => undefined);
  };
  const remove = (id: string) => {
    const gone = chats.find((c) => c.id === id);
    if (!gone) return;
    setChats((list) => list.filter((c) => c.id !== id));
    setRemoved(gone);
    if (id === openId) start(gone.scenario);
  };

  // Faqat alohida kelgan, tekshirilgan belgi ko'rsatiladi; matndan harakat olinmaydi.
  const live = useMemo<ViviCue>(() => (busy && !streamText
    ? { state: 'thinking', face: 'curious', ornament: 'thought_dots' }
    : busy ? { state: 'speaking', face: 'happy' } : validateViviCue(streamCue ?? lastTutor?.cue ?? NEUTRAL_VIVI_CUE)),
  [busy, streamText, lastTutor?.cue, streamCue]);
  const last = messages[messages.length - 1];
  const showSuggestions = !busy && messages.length < 2 && !last?.error;

  return (
    <div className="tutor-chat">
      <div className="tutor-head">
        <div className="tutor-live"><KruaLive cue={live} size={72} /></div>
        <div className="tutor-title">
          <b data-no-i18n={chat.title ? true : undefined}>{chat.title || 'Vivi ustoz'}</b>
          <small className={busy ? 'typing-label' : ''}>{busy ? (streamText ? 'yozmoqda…' : 'o‘ylayapti…') : 'Sun’iy intellekt ustozi'}</small>
        </div>
        <button type="button" className={`icon-btn ${state.settings.tutorVoice ? 'on' : ''}`} aria-pressed={state.settings.tutorVoice} aria-label="Fransuzcha qismlarni o‘qib berish" onClick={() => update((s) => ({ ...s, settings: { ...s.settings, tutorVoice: !s.settings.tutorVoice } }))}>
          <Ic name={state.settings.tutorVoice ? 'speaker' : 'mute'} size={20} />
        </button>
        <button type="button" className="icon-btn" aria-label="Suhbatlar" disabled={busy} onClick={() => setListOpen(true)}><Ic name="menu" size={20} /></button>
        <button type="button" className="icon-btn" aria-label="Yangi suhbat" disabled={busy || !messages.length} onClick={() => start(scenario)}><Ic name="plus" size={20} /></button>
      </div>

      <div className="scenario-row">
        {SCENARIOS.map((s) => (
          <button key={s.id} type="button" className={`scenario ${s.id === scenario ? 'on' : ''}`} aria-pressed={s.id === scenario} disabled={busy} onClick={() => (messages.length ? start(s.id) : setDraft((d) => ({ ...d, scenario: s.id })))}>
            <Ic name={TOPIC_ICON[s.id]} size={18} /> {s.title}
          </button>
        ))}
      </div>

      <div className="chat" aria-live="polite">
        {all.map((m) => (
          <div key={m.id} className={`msg msg-${m.role} ${m.error ? 'error' : ''}`}>
            {m.role === 'tutor' && <div className="msg-avatar"><Mascot size={34} emotion={m.error ? 'concerned' : 'smiling'} /></div>}
            <div className="msg-col">
              <div className="msg-bubble">
                {m.role === 'tutor' ? <RichText text={m.text} /> : m.text}
                {m.upsell && (
                  <button type="button" className="btn btn-primary msg-upsell" onClick={() => (location.hash = '#/shop')}><Ic name="crown" size={16} /> Super: cheksiz suhbat</button>
                )}
              </div>
              {m.role === 'tutor' && m.ts > 0 && (
                <div className="msg-tools">
                  {!m.error && frenchParts(m.text).length > 0 && <Tool icon="speaker" label="Tinglash" onClick={() => aiSpeak(frenchParts(m.text), voiceQuota)} />}
                  {!m.error && <Tool icon={copied === m.id ? 'check' : 'copy'} label={copied === m.id ? 'Nusxalandi' : 'Nusxalash'} onClick={() => void copy(m)} />}
                  {m === last && !m.upsell && !busy && <Tool icon="refresh" label={m.error ? 'Qayta urinish' : 'Boshqacha javob'} text={m.error} onClick={again} />}
                  {!m.error && <Tool icon="thumbUp" label="Foydali" on={m.vote === 'up'} onClick={() => rate(m, 'up')} />}
                  {!m.error && <Tool icon="thumbDown" label="Foydasiz" on={m.vote === 'down'} onClick={() => rate(m, 'down')} />}
                </div>
              )}
            </div>
          </div>
        ))}
        {streamText !== null && (
          <div className="msg msg-tutor">
            <div className="msg-avatar"><Mascot size={34} emotion={streamText ? 'speaking' : 'thinking'} /></div>
            <div className="msg-col"><div className="msg-bubble">{streamText ? <RichText text={streamText} streaming /> : <span className="dots" aria-label="Vivi o‘ylayapti"><i /><i /><i /></span>}</div></div>
          </div>
        )}
        {showSuggestions && (
          <div className="suggestions">
            {info.suggestions.map((s) => <button key={s} type="button" className="suggestion" onClick={() => void send(s)}>{s}</button>)}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
        {mic.supported && (
          <div className="mic-group">
            <button type="button" className={`mic ${mic.listening ? 'live' : ''} ${mic.busy ? 'busy' : ''}`} onClick={mic.toggle} aria-label={mic.listening ? 'To‘xtatish va matnga aylantirish' : 'Ovoz bilan yozish'} disabled={busy || mic.busy}>
              <Ic name={mic.listening ? 'stop' : 'mic'} size={22} />
            </button>
            {!mic.cloud && <button type="button" className="mic-lang" aria-label="Mikrofon tili" onClick={() => mic.setLang(mic.lang === 'uz-UZ' ? 'fr-FR' : 'uz-UZ')}>{mic.lang === 'uz-UZ' ? 'UZ' : 'FR'}</button>}
          </div>
        )}
        <textarea
          ref={inputRef}
          value={input}
          rows={1}
          maxLength={800}
          aria-label="Xabar"
          placeholder={mic.busy ? 'Matnga aylantirilmoqda…' : mic.listening ? 'Gapiring, tugatgach to‘xtating' : "Xabar yozing"}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        {busy ? (
          <button type="button" className="send stop" onClick={() => abortRef.current?.abort()} aria-label="Javobni to‘xtatish"><Ic name="stop" size={20} /></button>
        ) : (
          <button type="submit" className="send" disabled={!input.trim()} aria-label="Yuborish"><Ic name="send" size={22} /></button>
        )}
      </form>
      {xpToast && <div className="xp-toast">+{xpToast} XP</div>}
      {voiceOut && <p className="mic-error" role="status" onClick={() => setVoiceOut(false)}>Bugungi ovoz limiti tugadi. Vivi javobi matn ko'rinishida qoladi.</p>}
      {mic.error && <p className="mic-error" role="alert" onClick={mic.clearError}>{mic.error}</p>}
      <p className="tutor-note">Vivi sun'iy intellekt, ba'zan xato qilishi mumkin. Muhim narsani darslardan tekshiring.</p>
      {removed && <UndoStrip key={removed.id} label={removed.title} onUndo={() => { setChats((l) => [removed, ...l]); setOpenId(removed.id); setRemoved(null); }} onExpire={() => setRemoved(null)} />}
      {listOpen && <ChatList chats={chats} current={openId} onClose={() => setListOpen(false)} onNew={() => start('free')} onOpen={(id) => { setOpenId(id); setListOpen(false); }} onRename={(id, t) => setChats((l) => l.map((c) => (c.id === id ? renameChat(c, t) : c)))} onDelete={remove} />}
      {memoryReview && <MemoryReviewDialog turns={memoryReview.turns} busy={memoryUpdating} onConfirm={() => void confirmMemoryUpdate()} onCancel={() => setMemoryReview(null)} />}
    </div>
  );
}

function Tool({ icon, label, on, text, onClick }: { icon: IconName; label: string; on?: boolean; text?: boolean; onClick: () => void }) {
  return <button type="button" className={on ? 'on' : ''} aria-pressed={on} aria-label={label} title={label} onClick={onClick}><Ic name={icon} size={17} />{text && label}</button>;
}
