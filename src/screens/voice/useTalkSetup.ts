// Suhbat sozlamasi — bitta joyda: Vivi sahifasi (VoiceHub) ham, menyudagi tomchidan ochiladigan oyna (voice/VoiceWindow) ham shundan oladi.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CUSTOM_ROLE_MIN, EXPLAIN_LANGS, ROLES } from '../../data/characters';
import { applyChatTurn, type GameState } from '../../engine/game';
import { learnerContext } from '../../engine/tutor';
import type { CallOptions, VoiceConfig } from '../../engine/voice/call';
import { loadPrefs, restUntil, savePrefs, setRestUntil, type VoicePrefs } from '../../engine/voice/prefs';
import { cloudSttSupported } from '../../engine/voice/stt';
import type { Talk } from '../../engine/voice/talk';
import { setPremiumVoice } from '../../engine/voice/tier';
import { useStore } from '../../state/store';
import type { Finished } from '../../voice/open';
import { liveStateOf } from './TalkSettings';

const FALLBACK_CONFIG: VoiceConfig = { ai: false, stt: false, tts: 'text', ttsTier: 'text', audioTags: false, voices: [], sessionMinutes: 10, cooldownMinutes: 20 };
/** Oxirgi sozlama: oyna qayta ochilganda server javobi kutilmaydi, yangisi orqada olinadi. */
let known: VoiceConfig | null = null;

export async function loadVoiceConfig(): Promise<VoiceConfig> {
  const c: VoiceConfig = await fetch('./api/voice/config').then((r) => (r.ok ? r.json() : FALLBACK_CONFIG)).catch(() => FALLBACK_CONFIG);
  setPremiumVoice(c.ttsTier === 'gemini');
  known = { ...c, liveResetAt: c.liveResetInMs ? Date.now() + c.liveResetInMs : undefined };
  return known;
}

function useVoiceConfig(refresh: number): VoiceConfig | null {
  const [cfg, setCfg] = useState<VoiceConfig | null>(known?.ai ? known : null);
  useEffect(() => {
    let alive = true;
    void loadVoiceConfig().then((c) => { if (alive) setCfg(c); });
    return () => { alive = false; };
  }, [refresh]);
  return cfg;
}

export function useTalkSetup() {
  const { state, update } = useStore();
  const [n, setN] = useState(0);
  const refresh = useCallback(() => setN((x) => x + 1), []);
  const config = useVoiceConfig(n);
  const [prefs, setPrefsState] = useState<VoicePrefs>(loadPrefs);
  const [now, setNow] = useState(Date.now());
  const rest = restUntil();
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  // Soat aylandi: jonli daqiqalar serverdan qayta o'qiladi.
  const liveResetAt = config?.liveResetAt;
  useEffect(() => { if (liveResetAt && now > liveResetAt) refresh(); }, [now, liveResetAt, refresh]);

  const setPrefs = useCallback((p: Partial<VoicePrefs>) => setPrefsState(() => {
    const next = { ...loadPrefs(), ...p }; // ikki joyda ochiq bo'lsa ham bir-birining tanlovini o'chirmaydi
    savePrefs(next);
    return next;
  }), []);

  const role = ROLES.find((r) => r.id === prefs.role) ?? ROLES[0];
  const micLang = prefs.micLang !== 'auto' ? prefs.micLang : prefs.lang === 'uz' ? role.micLang : role.micLang === 'fr-FR' ? 'fr-FR' : EXPLAIN_LANGS.find((l) => l.id === prefs.lang)!.mic;
  const customOk = prefs.role !== 'custom' || prefs.customRole.trim().length >= CUSTOM_ROLE_MIN;
  const liveState = liveStateOf(config);
  // Shu soatdagi jonli vaqt tugagan bo'lsa — vaqt yangilanguncha oddiy rejim ishlaydi.
  const liveMode = prefs.live && liveState === 'ready';
  const liveOut = prefs.live && liveState === 'out';
  // Super (yoki admin) dam olishni kutmaydi; jonli rejimda dam olish taymeri emas, jonli daqiqalar qoldig'i hal qiladi.
  const resting = rest > now && !config?.premium && !liveMode;
  const canTalk = !!config?.ai && !!config.stt && cloudSttSupported();

  const options: CallOptions | null = useMemo(
    () =>
      config
        ? {
            character: prefs.character,
            role: prefs.role,
            customRole: prefs.customRole.trim(),
            explicit: prefs.explicit && prefs.adultConfirmed,
            lang: prefs.lang,
            voiceId: prefs.voiceId,
            inputMode: prefs.inputMode,
            stt: prefs.stt,
            micLang,
            autoMic: prefs.micLang === 'auto',
            rate: prefs.rate,
            volume: prefs.volume,
            name: state.name,
            context: () => learnerContext(state),
            config,
          }
        : null,
    [config, prefs, micLang, state],
  );
  const onUserTurn = useCallback(() => update((s) => applyChatTurn(s).state), [update]);
  return { config, prefs, setPrefs, options, liveState, liveMode, liveOut, resting, rest, now, setNow, canTalk, customOk, isFree: !!config && config.premium === false, refresh, onUserTurn };
}

/** Suhbat tugadi: yozuvi saqlanadi, bepul rejimning dam olish vaqti belgilanadi. Gap bo'lmagan bo'lsa — null. */
export function finishTalk(t: Talk, config: VoiceConfig | null, state: GameState): Finished | null {
  const record = t.record();
  const talked = record.turns.some((x) => x.role === 'user');
  const limit = t.snap.endReason === 'limit';
  // Bepul: kunlik oddiy sessiya ishlatildi (keyingisi ertaga). Super: faqat limitda.
  // Jonli rejimning o'z daqiqalari bor (server hisoblaydi) — u oddiy rejimni bloklamaydi.
  if (t.used.call && config && config.cooldownMinutes > 0 && ((limit && !t.snap.live) || (talked && !config.premium))) setRestUntil(Date.now() + config.cooldownMinutes * 60_000);
  // Xotiraga yuborishdan oldin foydalanuvchi aynan shu turnlarni ko'rib tasdiqlaydi.
  return talked ? { record, limit, offer: { memory: state.memory ?? '', turns: record.turns.map((x) => ({ role: x.role, text: x.text })).slice(-40), name: state.name } } : null;
}
