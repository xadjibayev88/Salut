// Seriya eslatmasi matnlari. Har kuni boshqa gap: bir odamga ketma-ket ikki kun bir xil matn bormaydi.
// Ohang: iliq va qisqa. Ayblash, qo'rqitish va uyaltirish yo'q.
export interface SaverInput { uid: string; first: string; streak: number; day: number; friend?: { name: string; together: number } | null; mascot: string; morning?: boolean }

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Ism matnga qo'yishdan oldin: birinchi so'z, 20 belgi, HTML belgilarsiz. */
export const firstName = (raw: string | null | undefined, fallback = "do'stim") => esc(String(raw ?? '').trim().split(/\s+/)[0].slice(0, 20) || fallback);

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

type Line = (i: SaverInput) => string;
/** Ertalabki va kechki ro'yxatlar alohida — bir kunda ham gap takrorlanmaydi. */
const MORNING: Line[] = [
  (i) => `☀️ <b>Xayrli tong, ${i.first}!</b>\n\n${i.streak} kunlik seriyangiz bor. Bugungi kunni bitta dars bilan boshlaymizmi?`,
  (i) => `☕ <b>${i.first}, 3 daqiqangiz bormi?</b>\n\nShuncha vaqtda bitta mashq tugaydi va ${i.streak} kunlik seriya davom etadi.`,
  (i) => `📖 <b>${i.first}, bugungi birinchi so'z kutyapti.</b>\n\nDarsni hozir qilsangiz, ${i.streak} kunlik seriya uchun kechqurun shoshilmaysiz.`,
  (i) => `💬 <b>${i.mascot} bugungi darsni tayyorlab qo'ydi, ${i.first}.</b>\n\nOching va ${i.streak} kunlik seriyani davom ettiring.`,
];
const EVENING: Line[] = [
  (i) => `🔥 <b>${i.first}, ${i.streak} kunlik seriyangiz bugun ham davom etsinmi?</b>\n\nBitta dars yetadi, 3–5 daqiqa.`,
  (i) => `🌙 <b>${i.first}, uxlashdan oldin bitta dars?</b>\n\n${i.streak} kunlik seriya joyida turibdi. Bugungi kun ham qo'shilsa, ${i.streak + 1} bo'ladi.`,
  (i) => `⏳ <b>Bugungi kun hali tugamadi, ${i.first}.</b>\n\n${i.streak} kunlik seriyangizni saqlashga ulgurasiz. Eng qisqa mashq ham hisobga o'tadi.`,
  (i) => `✨ <b>${i.streak} kun ketma-ket — bu sizning mehnatingiz, ${i.first}.</b>\n\nBugun bitta mashq qiling, u uzilmasin.`,
  (i) => `🪔 <b>${i.first}, olov hali yonib turibdi.</b>\n\n${i.streak} kunlik seriyaga bugungi kunni ham qo'shamizmi? 5 daqiqa yetadi.`,
  (i) => `🎧 <b>Bugun charchadingizmi, ${i.first}?</b>\n\nUnda faqat takrorlash mashqini qiling. ${i.streak} kunlik seriya shuning o'zi bilan saqlanadi.`,
  (i) => `🗓 <b>${i.first}, taqvimda bugungi kun bo'sh turibdi.</b>\n\nBitta dars uni to'ldiradi va ${i.streak} kunlik seriya davom etadi.`,
];

export function saverText(i: SaverInput): string {
  const n = i.day + (hash(i.uid) % 1000);
  // Har uchinchi kechqurun, agar do'sti bugun dars qilib bo'lgan bo'lsa — birgalikdagi seriya haqida.
  if (!i.morning && i.friend && n % 3 === 0) {
    const f = i.friend;
    return `👋 <b>${esc(f.name)} bugun dars qilib bo'ldi, ${i.first}.</b>\n\nSiz ham qo'shilsangiz, birgalikdagi seriyangiz ${f.together} kundan ${f.together + 1} kunga o'tadi.`;
  }
  const lines = i.morning ? MORNING : EVENING;
  return lines[n % lines.length](i);
}

/** Do'stining soyaboni tugagan va bugun hali dars qilmagan: bugun o'zi dars qilgan odamga aytiladi. */
export const helpText = (first: string, friend: string, streak: number) =>
  `☂️ <b>${esc(friend)}ning ${streak} kunlik seriyasiga yordam kerak.</b>\n\n${first}, do'stingizda soyabon qolmagan va u bugun hali dars qilmadi. Unga soyabon sovg'a qilsangiz, seriyasi saqlanadi.`;

export const callText = (from: string) => `👋 <b>${esc(from)} sizni bugungi darsga chaqiryapti!</b>\n\nBirga o'qisangiz, birgalikdagi seriyangiz ham o'sadi.`;
