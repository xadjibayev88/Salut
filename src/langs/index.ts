// Safar AI: o'rganiladigan tillar ro'yxati (maqsad til). Interfeys tili alohida — src/i18n.
// Kurs ma'lumotida maqsad tildagi matn tarixiy sabab bilan `fr` maydonida saqlanadi (har qanday til uchun).

export type TargetLang = 'de' | 'en' | 'fr' | 'ru' | 'ja' | 'pl';

export interface TargetMeta {
  code: TargetLang;
  /** O'zbekcha nomi. */
  name: string;
  /** O'z tilidagi nomi. */
  native: string;
  flag: string;
  /** Nutq (TTS/STT) uchun BCP-47 kodi. */
  locale: string;
  /** Qaysi davlatlarda ishlash uchun. */
  where: string;
  /** Yozishda kerak bo'ladigan maxsus harflar (ekran klaviaturasi). */
  chars: string[];
  /** Salom so'zi (tanlash ekranida). */
  hello: string;
  /** Kurs tayyormi (aks holda «tez kunda»). */
  ready: boolean;
  /** Bir nechta tanish so'z (daraja so'rovida). */
  sample: string;
  /** Xush kelibsiz iborasi (talaffuz qilinadi). */
  welcome: string;
}

export const TARGETS: Record<TargetLang, TargetMeta> = {
  de: { code: 'de', name: 'Nemis tili', native: 'Deutsch', flag: '🇩🇪', locale: 'de-DE', where: 'Germaniya, Avstriya, Shveytsariya', chars: ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'], hello: 'Hallo!', ready: true, sample: 'Hallo, danke, tschüss…', welcome: 'Hallo! Willkommen!' },
  en: { code: 'en', name: 'Ingliz tili', native: 'English', flag: '🇬🇧', locale: 'en-GB', where: 'Buyuk Britaniya va butun dunyo', chars: [], hello: 'Hello!', ready: false, sample: 'Hello, thank you, goodbye…', welcome: 'Hello! Welcome!' },
  fr: { code: 'fr', name: 'Fransuz tili', native: 'Français', flag: '🇫🇷', locale: 'fr-FR', where: 'Fransiya, Belgiya, Kanada', chars: ['é', 'è', 'ê', 'à', 'ç', 'ù', 'â', 'î', 'ô', 'û', 'ë', 'ï', 'œ'], hello: 'Bonjour !', ready: true, sample: 'Bonjour, merci, au revoir…', welcome: 'Salut ! Bienvenue !' },
  ru: { code: 'ru', name: 'Rus tili', native: 'Русский', flag: '🇷🇺', locale: 'ru-RU', where: 'Rossiya, Qozog\'iston va MDH', chars: [], hello: 'Привет!', ready: false, sample: 'Привет, спасибо, пока…', welcome: 'Привет! Добро пожаловать!' },
  ja: { code: 'ja', name: 'Yapon tili', native: '日本語', flag: '🇯🇵', locale: 'ja-JP', where: 'Yaponiya (TITP, SSW dasturlari)', chars: [], hello: 'こんにちは', ready: false, sample: 'こんにちは, ありがとう…', welcome: 'こんにちは！ようこそ！' },
  pl: { code: 'pl', name: 'Polyak tili', native: 'Polski', flag: '🇵🇱', locale: 'pl-PL', where: 'Polsha va Yevropa Ittifoqi', chars: ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'], hello: 'Cześć!', ready: false, sample: 'Cześć, dziękuję, do widzenia…', welcome: 'Cześć! Witaj!' },
};

/** «nemis tilini» kabi tushum kelishigi. */
export const targetAcc = (t: TargetMeta = targetMeta()): string => `${t.name.toLowerCase()}ni`;

export const TARGET_ORDER: TargetLang[] = ['de', 'en', 'fr', 'ru', 'ja', 'pl'];

const KEY = 'safar.target';

/** Joriy o'rganilayotgan til. Eski Voilà foydalanuvchilari uchun standart — fransuz. */
export function targetLang(): TargetLang {
  try {
    const v = localStorage.getItem(KEY) as TargetLang | null;
    if (v && v in TARGETS) return v;
  } catch {
    /* localStorage yo'q */
  }
  return 'fr';
}

export function targetMeta(): TargetMeta {
  return TARGETS[targetLang()];
}

/** Tilni almashtiradi. Kurs modul yuklanganda tanlanadi, shuning uchun ilova qayta yuklanadi. */
export function setTargetLang(code: TargetLang, reload = true): void {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* saqlab bo'lmadi */
  }
  if (reload && typeof location !== 'undefined') location.reload();
}

/** Tanlov hali qilinmaganmi (yangi foydalanuvchi). */
export function targetChosen(): boolean {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return true;
  }
}
