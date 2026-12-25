// Voilà!dagi «Voilà» yordamchi — Xojibayev Islomjon ilovalarining yagona maskoti (umumiy modul src/shared/ziyo),
// ilovada nomi ilovaga mos (egasi 2026-12-18), ko'rinishi Voilà! logosidek. Ekran burchagidagi maskot → istalgan savolga javob,
// ovozli mashq, Vivi bilan dars, darslar va mashqlar. Suhbat qurilmada saqlanadi va har savolda tarix bo'lib boradi.
import { ZiyoCard, type ZiyoApi, type ZiyoAsk, type ZiyoSfx } from '../shared/ziyo/ZiyoCard';
import { handTutor } from '../engine/tutor-handoff';
import { askTutor, learnerContext, parseRich, TutorError } from '../engine/tutor';
import { loadPrefs } from '../engine/voice/prefs';
import { playSfx } from '../engine/audio';
import { useStore } from '../state/store';
import { courseContent } from '../data/course-content';
import { Ic } from './Icons';

const goTab = (tab: string) => {
  if (location.hash !== `#/${tab}`) location.hash = `#/${tab}`;
};

export function VoilaAssistant({ hidden }: { hidden?: boolean }) {
  const { state } = useStore();
  const ask: ZiyoAsk = async (q, history, onDelta, signal) => {
    try {
      await courseContent().catch(() => undefined); // o'rganilgan so'zlar tarjimasi kontekstga kiradi
      await askTutor(
        {
          scenario: 'assistant',
          message: q,
          history: history.map((t) => ({ role: t.role === 'user' ? ('user' as const) : ('tutor' as const), text: t.text })),
          context: learnerContext(state),
          lang: loadPrefs().lang,
        },
        onDelta,
        signal,
      );
    } catch (e) {
      if (e instanceof TutorError && e.code === 'ai_consent_required') {
        window.dispatchEvent(new CustomEvent('ai-consent-needed'));
        throw new Error('Javob berishim uchun AI’dan foydalanishga rozilik kerak. Ochilgan oynada ruxsat bering va savolni qayta yuboring.');
      }
      throw e;
    }
  };
  const go = (fn: () => void) => (api: ZiyoApi) => {
    api.close();
    fn();
  };
  const sfx = (k: ZiyoSfx) => {
    if (k === 'open') playSfx('pop', state.settings.sound);
    else if (k === 'tap') playSfx('tap', state.settings.sound);
    else if (k === 'error') playSfx('wrong', state.settings.sound);
  };
  return (
    <ZiyoCard
      name="Vivi"
      variant="voila"
      theme="zy-theme-voila"
      storageKey="voila.ziyo"
      hidden={hidden}
      tagline="Fransuz tili bo'yicha yordamchingiz"
      cta="Boshladik"
      question="Bugun nima qilamiz?"
      placeholder="Vivi'dan istalgan narsani so'rang…"
      sfx={sfx}
      ask={ask}
      actions={{
        speak: { label: 'Gapirib mashq qilish', run: go(() => handTutor({ mode: 'voice' })) },
        tutor: { label: 'Vivi bilan dars', run: go(() => handTutor({ mode: 'text', scenario: 'free' })) },
        learn: { label: 'Darslar', run: go(() => goTab('learn')) },
        practice: { label: 'Mashqlar', run: go(() => goTab('practice')) },
      }}
      renderText={(t) =>
        parseRich(t).map((s, i) =>
          s.kind === 'fr' ? (
            <span key={i} className="zy-fr">
              {s.text}
            </span>
          ) : s.kind === 'bold' ? (
            <b key={i}>{s.text}</b>
          ) : (
            <span key={i}>{s.text}</span>
          ),
        )
      }
      chips={[
        { id: 'speak', label: 'Gapirib mashq qilay', icon: <Ic name="mic" size={16} /> },
        { id: 'translate', label: 'Iborani tarjima qil', icon: <Ic name="globe" size={16} /> },
        { id: 'grammar', label: 'Grammatikani tushuntir', icon: <Ic name="book" size={16} /> },
        { id: 'learn', label: 'Darsni davom ettiray', icon: <Ic name="target" size={16} /> },
      ]}
      onChip={(id, api) => {
        if (id === 'speak') {
          api.close();
          handTutor({ mode: 'voice' });
        } else if (id === 'translate') {
          api.say('Iborani yozing — fransuzchaga o\'girib, talaffuzini ham aytaman.');
          api.setText('Tarjima qil: ');
          api.focus();
        } else if (id === 'grammar') {
          api.close();
          handTutor({ mode: 'text', scenario: 'grammar' });
        } else if (id === 'learn') {
          go(() => goTab('learn'))(api);
        }
      }}
      onSubmit={(text, api) => {
        // «ask» berilgani uchun yozilgan savollar karta ichida javob oladi; bu faqat zaxira yo'l.
        api.close();
        handTutor({ mode: 'text', scenario: 'free', text });
      }}
      onMic={(api) => {
        api.close();
        handTutor({ mode: 'voice' });
      }}
    />
  );
}
