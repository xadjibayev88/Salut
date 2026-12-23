// Ekran klaviaturasi ochiq bo'lsa html.kb-open: pastki menyu yashirinadi, chat yozuv maydoni klaviatura ustiga tushadi
// (aks holda menyu klaviatura ustida qolib, kichik telefonda matnni to'sadi).
const TYPING = 'textarea, input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="password"], input[type="tel"], input[type="number"]';

export function installKeyboardFlag(): void {
  if (typeof window === 'undefined' || !matchMedia('(pointer: coarse)').matches) return;
  const vv = window.visualViewport;
  let tallest = vv?.height ?? window.innerHeight;
  const check = () => {
    const h = vv?.height ?? window.innerHeight;
    tallest = Math.max(tallest, h);
    const typing = !!document.activeElement?.matches(TYPING);
    document.documentElement.classList.toggle('kb-open', typing && h < tallest - 140);
  };
  (vv ?? window).addEventListener('resize', check);
  // Ekran aylantirilganda eng baland o'lcham qaytadan o'lchanadi.
  window.addEventListener('orientationchange', () => { tallest = 0; });
  document.addEventListener('focusin', check);
  document.addEventListener('focusout', () => window.setTimeout(check, 60));
}
