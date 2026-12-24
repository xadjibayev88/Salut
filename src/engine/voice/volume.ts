// Ustoz ovozining balandligi — ilovaning o'zida.
// Android'da mikrofon ochiq tursa brauzer ovozni «qo'ng'iroq» kanalidan chiqaradi: telefonning ovoz tugmasi esa media kanalini
// o'zgartiradi, shuning uchun ustoz ovozi u bilan pasaymaydi. Sozlagich ikkala rejimda ham shu yerdan o'tadi.
export const MIN_VOLUME = 0.1;

/** Qo'ng'iroq kanali balandroq eshitiladi — Android'da pastroqdan boshlanadi. */
export const defaultVolume = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): number => (/Android/i.test(ua) ? 0.6 : 0.85);

export const clampVolume = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(MIN_VOLUME, v)) : defaultVolume());

/** Quloq balandlikni logarifmik eshitadi: kvadrat egri chiziqda sozlagichning har qadami bir xil seziladi. */
export const gainOf = (v: unknown): number => clampVolume(v) ** 2;
