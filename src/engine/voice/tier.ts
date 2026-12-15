// Ovoz darajasi: Super — Gemini'ning tabiiy ovozi, bepul — telefon ovozi.
// Server /api/voice/config javobidagi ttsTier bo'yicha aniqlanadi va keshlanadi.
let premium: boolean | null = null;
let loading: Promise<boolean> | null = null;

export function setPremiumVoice(v: boolean): void {
  premium = v;
}

/** Ma'lum bo'lsa — darhol; hali so'ralmagan bo'lsa — false (telefon ovozi) va fonda so'raladi. */
export function premiumVoiceNow(): boolean {
  if (premium === null) void loadPremiumVoice();
  return premium === true;
}

export function loadPremiumVoice(): Promise<boolean> {
  if (premium !== null) return Promise.resolve(premium);
  loading ??= fetch('./api/voice/config')
    .then((r) => (r.ok ? r.json() : null))
    .then((c: { ttsTier?: string } | null) => (premium = c?.ttsTier === 'gemini'))
    .catch(() => false)
    .finally(() => {
      loading = null;
    });
  return loading;
}
