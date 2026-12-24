// Gapirish mavzulari va bahs mavzulari. `k` — yordam so'zlari (gloss.ts kaliti); qaysi tilda ko'rinishini host.tsx hal qiladi.
export interface Topic { id: string; t: string; ask: string[]; k: string[] }
export const TOPICS: readonly Topic[] = [
  { id: 'family', t: 'Oilam', ask: ["Oilangizda kimlar bor?", 'Ular nima ish qiladi?', 'Birga nima qilishni yoqtirasiz?'], k: ['oila', 'ona', 'ota', 'bola', "do'st"] },
  { id: 'food', t: 'Sevimli taomim', ask: ['Qaysi taomni yaxshi koʻrasiz?', 'Uni kim tayyorlaydi?', 'Ertalab nima yeysiz?'], k: ['mazali', "go'sht", 'non', 'meva', 'choy', 'suv'] },
  { id: 'day', t: 'Bugungi kunim', ask: ['Ertalab nima qildingiz?', 'Hozir qayerdasiz?', 'Kechqurun nima qilasiz?'], k: ['bugun', 'ertalab', 'kechqurun', 'ish', 'uy'] },
  { id: 'weather', t: 'Ob-havo va fasllar', ask: ['Bugun havo qanday?', 'Qaysi faslni yoqtirasiz?', 'Qishda nima qilasiz?'], k: ['ob-havo', 'yoz', 'qish', 'bahor', 'shamol', 'quyosh'] },
  { id: 'home', t: 'Mening uyim', ask: ['Uyingiz qanday?', 'Xonangizda nimalar bor?', 'Qaysi xonani yoqtirasiz?'], k: ['uy', 'xona', 'eshik', 'deraza', 'stul', 'karavot'] },
  { id: 'city', t: 'Shahrim', ask: ['Qaysi shaharda yashaysiz?', 'U yerda nimalar bor?', 'Shaharda qanday yurasiz?'], k: ['shahar', "ko'cha", 'avtobus', 'metro', "do'kon", 'bozor'] },
  { id: 'study', t: "O'qish va ish", ask: ["Qayerda o'qiysiz yoki ishlaysiz?", 'Kuningiz qanday oʻtadi?', 'Nima qiyin, nima oson?'], k: ['maktab', 'universitet', 'ish', 'kitob', 'dars', "o'qituvchi"] },
  { id: 'friend', t: "Eng yaqin do'stim", ask: ["Do'stingiz kim?", 'U qanday inson?', 'Birga nima qilasiz?'], k: ["do'st", 'yaxshi', 'telefon', 'maktab', 'kechqurun'] },
  { id: 'travel', t: 'Sayohat', ask: ['Qayerga borishni xohlaysiz?', 'Nima bilan borasiz?', 'Sumkangizga nima olasiz?'], k: ['samolyot', 'poyezd', 'dengiz', "tog'", 'chipta', 'mehmonxona'] },
  { id: 'shop', t: 'Xarid', ask: ['Nima sotib olmoqchisiz?', 'U qimmatmi yoki arzonmi?', 'Qayerdan xarid qilasiz?'], k: ["do'kon", 'arzon', 'qimmat', 'narx', 'bozor', 'poyabzal'] },
  { id: 'pets', t: 'Hayvonlar', ask: ['Qaysi hayvonni yoqtirasiz?', 'Uyingizda hayvon bormi?', 'Mushukmi yoki it?'], k: ['mushuk', 'it', 'chiroyli', 'uy', 'yaxshi'] },
  { id: 'free', t: 'Dam olish kuni', ask: ['Yakshanba kuni nima qilasiz?', 'Kim bilan dam olasiz?', 'Qanday musiqa yoki kitob yoqadi?'], k: ['yakshanba', 'shanba', 'kitob', "do'st", 'ertaga'] },
];
/** Birinchi fikr — o'quvchi tomoni, ikkinchisi — maskot tomoni. */
export interface Debate { id: string; me: string; it: string }
export const DEBATES: readonly Debate[] = [
  { id: 'tea', me: 'Choy yaxshiroq', it: 'Qahva yaxshiroq' },
  { id: 'cat', me: 'Mushuk yaxshiroq', it: 'It yaxshiroq' },
  { id: 'summer', me: 'Yoz yaxshiroq', it: 'Qish yaxshiroq' },
  { id: 'city', me: 'Shaharda yashash yaxshiroq', it: "Tog'da yashash yaxshiroq" },
  { id: 'home', me: 'Uy ovqati yaxshiroq', it: 'Restoran yaxshiroq' },
  { id: 'morning', me: 'Ertalab yaxshiroq', it: 'Kechqurun yaxshiroq' },
];
