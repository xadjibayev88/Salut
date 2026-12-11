// Safar AI — Nemis tili (A1), o'zbek tilida so'zlashuvchilar uchun. Mavzular Germaniyada ishlash va yashashga
// yo'naltirilgan: tanishuv, o'zi haqida, raqamlar va vaqt, ish joyi, idora va hujjatlar, shifokor.
// Maqsad tildagi matn `fr` maydonida saqlanadi (kurs sxemasi barcha tillar uchun bir xil).
import type { Unit } from './course.ts';

export const DE_COURSE: Unit[] = [
  {
    id: 'u1',
    title: 'Salomlashish',
    description: 'Salom bering va xayrlashing',
    color: '#818CF8',
    guide: [
      {
        title: 'Hallo va Guten Tag',
        text: "«Hallo» — har kimga aytsa bo'ladigan oddiy salom. «Guten Tag» — rasmiyroq: idorada, ish joyida, notanish odamga. Ertalab «Guten Morgen», kechqurun «Guten Abend».",
        examples: [
          ['Guten Morgen!', 'Xayrli tong!'],
          ['Guten Tag, Frau Weber!', 'Assalomu alaykum, Veber xonim!'],
        ],
      },
      {
        title: 'Du va Sie',
        text: "Nemis tilida ikki xil «siz» bor: «du» — do'st, oila, tengdoshga (sen), «Sie» — ish beruvchi, shifokor, idora xodimiga (Siz, har doim katta harf bilan). Ish joyida avval doim «Sie» deng.",
        examples: [
          ['Wie geht es Ihnen?', 'Ahvolingiz qalay? (rasmiy)'],
          ['Wie geht es dir?', 'Ahvoling qalay? (norasmiy)'],
        ],
      },
    ],
    lessons: [
      {
        id: 'u1l1',
        title: 'Salom!',
        words: [
          { fr: 'Hallo', uz: 'salom', emoji: '👋', alt: ['assalomu alaykum'] },
          { fr: 'Tschüss', uz: 'xayr', emoji: '🚪', alt: ["ko'rishguncha"] },
          { fr: 'danke', uz: 'rahmat', emoji: '🙏' },
          { fr: 'bitte', uz: 'iltimos', emoji: '🤲', alt: ['marhamat', 'arzimaydi'] },
          { fr: 'ja', uz: 'ha', emoji: '✅' },
          { fr: 'nein', uz: "yo'q", emoji: '❌' },
        ],
        sentences: [
          { fr: 'Ja, danke.', uz: 'Ha, rahmat.' },
          { fr: 'Nein, danke.', uz: "Yo'q, rahmat." },
          { fr: 'Hallo und danke!', uz: 'Salom va rahmat!' },
          { fr: 'Danke und tschüss!', uz: 'Rahmat va xayr!' },
        ],
      },
      {
        id: 'u1l2',
        title: 'Xayrli kun',
        words: [
          { fr: 'Guten Morgen', uz: 'xayrli tong', emoji: '🌅' },
          { fr: 'Guten Tag', uz: 'xayrli kun', emoji: '☀️', alt: ['assalomu alaykum', 'salom'] },
          { fr: 'Guten Abend', uz: 'xayrli kech', emoji: '🌆' },
          { fr: 'Auf Wiedersehen', uz: 'xayr (rasmiy)', emoji: '🤝', alt: ['xayr', "ko'rishguncha"] },
          { fr: 'Entschuldigung', uz: 'kechirasiz', emoji: '🙇', alt: ['uzr'] },
          { fr: 'gut', uz: 'yaxshi', emoji: '👍' },
        ],
        sentences: [
          { fr: 'Guten Morgen, Herr Müller!', uz: 'Xayrli tong, Myuller janoblari!', uzAlt: ['Xayrli tong, Myuller janob!'] },
          { fr: 'Wie geht es Ihnen?', uz: 'Ahvolingiz qalay?', uzAlt: ['Qalaysiz?', 'Yaxshimisiz?'] },
          { fr: 'Gut, danke.', uz: 'Yaxshi, rahmat.' },
          { fr: 'Entschuldigung, auf Wiedersehen!', uz: 'Kechirasiz, xayr!' },
        ],
      },
    ],
  },
  {
    id: 'u2',
    title: "O'zim haqimda",
    description: 'Ismingiz, qayerdansiz va qayerda yashaysiz',
    color: '#34D399',
    guide: [
      {
        title: 'Ich bin / Ich komme aus',
        text: "«sein» (bo'lmoq): ich bin (men ...man), du bist (sen ...san), er/sie ist (u ...dir), Sie sind (Siz ...siz). Qayerdanligini aytish: «Ich komme aus Usbekistan» — Men O'zbekistondanman.",
        examples: [
          ['Ich bin Aziz.', 'Men Azizman.'],
          ['Ich komme aus Usbekistan.', "Men O'zbekistondanman."],
        ],
      },
      {
        title: "Fe'l doim ikkinchi o'rinda",
        text: "Nemis gapida fe'l ikkinchi o'rinda turadi: «Ich wohne in Berlin» (Men Berlinda yashayman). O'zbek tilidan farqli — fe'l gap oxirida emas!",
        examples: [['Ich wohne in München.', 'Men Myunxenda yashayman.']],
      },
    ],
    lessons: [
      {
        id: 'u2l1',
        title: 'Tanishuv',
        words: [
          { fr: 'ich', uz: 'men', emoji: '🙋' },
          { fr: 'ich heiße', uz: 'mening ismim', emoji: '🪪', alt: ['ismim'] },
          { fr: 'ich bin', uz: 'men ...man', emoji: '🧍' },
          { fr: 'Sie', uz: 'Siz', emoji: '👉', alt: ['siz'] },
          { fr: 'wie', uz: 'qanday', emoji: '❓', alt: ['qanaqa'] },
          { fr: 'der Name', uz: 'ism', emoji: '📛', alt: ['nom'] },
        ],
        sentences: [
          { fr: 'Ich heiße Aziz.', uz: 'Mening ismim Aziz.', uzAlt: ['Ismim Aziz.', 'Men Azizman.'] },
          { fr: 'Wie heißen Sie?', uz: 'Ismingiz nima?', uzAlt: ['Sizning ismingiz nima?'] },
          { fr: 'Ich bin Dilnoza.', uz: 'Men Dilnozaman.', uzAlt: ['Mening ismim Dilnoza.'] },
          { fr: 'Mein Name ist Bekzod.', uz: 'Mening ismim Bekzod.', uzAlt: ['Ismim Bekzod.'] },
        ],
      },
      {
        id: 'u2l2',
        title: 'Qayerdansiz?',
        words: [
          { fr: 'Usbekistan', uz: "O'zbekiston", emoji: '🇺🇿' },
          { fr: 'Deutschland', uz: 'Germaniya', emoji: '🇩🇪' },
          { fr: 'ich komme aus', uz: 'men ...danman', emoji: '🧳' },
          { fr: 'ich wohne in', uz: 'men ...da yashayman', emoji: '🏠' },
          { fr: 'woher', uz: 'qayerdan', emoji: '🧭' },
          { fr: 'wo', uz: 'qayerda', emoji: '📍' },
        ],
        sentences: [
          { fr: 'Ich komme aus Usbekistan.', uz: "Men O'zbekistondanman." },
          { fr: 'Woher kommen Sie?', uz: 'Siz qayerdansiz?', uzAlt: ['Qayerdansiz?'] },
          { fr: 'Ich wohne in Deutschland.', uz: 'Men Germaniyada yashayman.' },
          { fr: 'Wo wohnen Sie?', uz: 'Siz qayerda yashaysiz?', uzAlt: ['Qayerda yashaysiz?'] },
        ],
      },
    ],
  },
  {
    id: 'u3',
    title: 'Raqamlar va vaqt',
    description: 'Sanash, soat va ish kunlari',
    color: '#FBBF24',
    guide: [
      {
        title: '1 dan 10 gacha',
        text: 'eins, zwei, drei, vier, fünf, sechs, sieben, acht, neun, zehn. Telefon raqami va manzilni aytishda kerak bo\'ladi.',
        examples: [['Ich bin zwanzig Jahre alt.', 'Men yigirma yoshdaman.']],
      },
      {
        title: 'Soat necha?',
        text: "«Wie spät ist es?» — Soat necha? Javob: «Es ist acht Uhr» — Soat sakkiz. Ish boshlanish vaqtini aytish: «um sieben Uhr» — soat yettida.",
        examples: [['Die Arbeit beginnt um sieben Uhr.', 'Ish soat yettida boshlanadi.']],
      },
    ],
    lessons: [
      {
        id: 'u3l1',
        title: 'Raqamlar',
        words: [
          { fr: 'eins', uz: 'bir', emoji: '1️⃣' },
          { fr: 'zwei', uz: 'ikki', emoji: '2️⃣' },
          { fr: 'drei', uz: 'uch', emoji: '3️⃣' },
          { fr: 'vier', uz: "to'rt", emoji: '4️⃣' },
          { fr: 'fünf', uz: 'besh', emoji: '5️⃣' },
          { fr: 'zehn', uz: "o'n", emoji: '🔟' },
        ],
        sentences: [
          { fr: 'Ich habe zwei Kinder.', uz: 'Mening ikkita farzandim bor.', uzAlt: ['Ikkita farzandim bor.', 'Ikki bolam bor.'] },
          { fr: 'Das kostet fünf Euro.', uz: 'Bu besh yevro turadi.', uzAlt: ['Bu besh yevro.'] },
          { fr: 'Ich arbeite drei Tage.', uz: 'Men uch kun ishlayman.' },
          { fr: 'Zimmer zehn, bitte.', uz: "O'ninchi xona, iltimos.", uzAlt: ["O'n raqamli xona, iltimos."] },
        ],
      },
      {
        id: 'u3l2',
        title: 'Soat va kunlar',
        words: [
          { fr: 'die Uhr', uz: 'soat', emoji: '⏰' },
          { fr: 'heute', uz: 'bugun', emoji: '📅' },
          { fr: 'morgen', uz: 'ertaga', emoji: '➡️' },
          { fr: 'Montag', uz: 'dushanba', emoji: '1️⃣' },
          { fr: 'Freitag', uz: 'juma', emoji: '5️⃣' },
          { fr: 'die Woche', uz: 'hafta', emoji: '🗓️' },
        ],
        sentences: [
          { fr: 'Wie spät ist es?', uz: 'Soat necha?', uzAlt: ['Soat nechchi?'] },
          { fr: 'Es ist acht Uhr.', uz: 'Soat sakkiz.' },
          { fr: 'Ich arbeite heute.', uz: 'Men bugun ishlayman.', uzAlt: ['Bugun ishlayman.'] },
          { fr: 'Morgen ist Freitag.', uz: 'Ertaga juma.' },
        ],
      },
    ],
  },
  {
    id: 'u4',
    title: 'Ish joyida',
    description: 'Hamkasblar, vazifalar va xavfsizlik',
    color: '#F472B6',
    guide: [
      {
        title: "Ich arbeite als…",
        text: "Kasbingizni aytish: «Ich arbeite als Koch» — Men oshpaz bo'lib ishlayman. Nemis tilida kasbdan oldin artikl qo'yilmaydi: «Ich bin Fahrer» — Men haydovchiman.",
        examples: [['Ich arbeite als Pflegekraft.', "Men hamshira bo'lib ishlayman."]],
      },
      {
        title: 'Xavfsizlik so\'zlari',
        text: "Ish joyida bu so'zlarni albatta biling: «Achtung!» — Diqqat!, «Vorsicht!» — Ehtiyot bo'ling!, «Hilfe!» — Yordam bering!, «Halt!» — To'xtang!",
        examples: [['Vorsicht, heiß!', "Ehtiyot bo'ling, issiq!"]],
      },
    ],
    lessons: [
      {
        id: 'u4l1',
        title: 'Kasbim',
        words: [
          { fr: 'die Arbeit', uz: 'ish', emoji: '💼' },
          { fr: 'ich arbeite', uz: 'men ishlayman', emoji: '🛠️' },
          { fr: 'der Chef', uz: 'boshliq', emoji: '👔', alt: ['rahbar', 'xo\'jayin'] },
          { fr: 'der Kollege', uz: 'hamkasb', emoji: '🧑‍🤝‍🧑' },
          { fr: 'der Fahrer', uz: 'haydovchi', emoji: '🚚' },
          { fr: 'der Koch', uz: 'oshpaz', emoji: '👨‍🍳' },
        ],
        sentences: [
          { fr: 'Ich arbeite als Fahrer.', uz: "Men haydovchi bo'lib ishlayman.", uzAlt: ['Men haydovchiman.'] },
          { fr: 'Das ist mein Chef.', uz: 'Bu mening boshlig\'im.', uzAlt: ['Bu boshlig\'im.'] },
          { fr: 'Mein Kollege kommt aus Polen.', uz: 'Mening hamkasbim Polshadan.', uzAlt: ['Hamkasbim Polshadan.'] },
          { fr: 'Ich arbeite gern.', uz: 'Men ishlashni yaxshi ko\'raman.', uzAlt: ['Ishlashni yoqtiraman.'] },
        ],
      },
      {
        id: 'u4l2',
        title: 'Diqqat!',
        words: [
          { fr: 'Achtung', uz: 'diqqat', emoji: '⚠️' },
          { fr: 'Vorsicht', uz: "ehtiyot bo'ling", emoji: '🦺', alt: ['ehtiyot'] },
          { fr: 'Hilfe', uz: 'yordam', emoji: '🆘' },
          { fr: 'heiß', uz: 'issiq', emoji: '🔥' },
          { fr: 'die Pause', uz: 'tanaffus', emoji: '☕' },
          { fr: 'ich verstehe nicht', uz: 'men tushunmayapman', emoji: '🤷', alt: ['tushunmadim', 'tushunmayapman'] },
        ],
        sentences: [
          { fr: 'Vorsicht, heiß!', uz: "Ehtiyot bo'ling, issiq!" },
          { fr: 'Ich brauche Hilfe.', uz: 'Menga yordam kerak.' },
          { fr: 'Wann ist die Pause?', uz: 'Tanaffus qachon?' },
          { fr: 'Entschuldigung, ich verstehe nicht.', uz: 'Kechirasiz, men tushunmayapman.', uzAlt: ['Kechirasiz, tushunmadim.'] },
        ],
      },
    ],
  },
  {
    id: 'u5',
    title: 'Idora va hujjatlar',
    description: "Pasport, viza, ro'yxatdan o'tish va uchrashuv vaqti",
    color: '#60A5FA',
    guide: [
      {
        title: 'Termin — oldindan belgilangan vaqt',
        text: "Germaniyada idora, shifokor va bankka deyarli doim oldindan yoziladi: «Ich habe einen Termin» — Mening uchrashuvim (navbatim) bor. Kelgach, yangi manzilda 14 kun ichida ro'yxatdan o'tish kerak (die Anmeldung).",
        examples: [['Ich brauche einen Termin.', 'Menga uchrashuv vaqti kerak.']],
      },
      {
        title: 'Ich habe / Ich brauche',
        text: "«haben» (ega bo'lmoq): ich habe — menda bor. «brauchen» (kerak bo'lmoq): ich brauche — menga kerak. Ikkalasi ham hujjat so'rashda juda ko'p ishlatiladi.",
        examples: [['Haben Sie Ihren Pass?', 'Pasportingiz bormi?']],
      },
    ],
    lessons: [
      {
        id: 'u5l1',
        title: 'Hujjatlar',
        words: [
          { fr: 'der Pass', uz: 'pasport', emoji: '🛂' },
          { fr: 'das Visum', uz: 'viza', emoji: '📄' },
          { fr: 'der Vertrag', uz: 'shartnoma', emoji: '📝', alt: ['kontrakt'] },
          { fr: 'die Adresse', uz: 'manzil', emoji: '📮' },
          { fr: 'ich habe', uz: 'menda bor', emoji: '✋' },
          { fr: 'ich brauche', uz: 'menga kerak', emoji: '🙏' },
        ],
        sentences: [
          { fr: 'Hier ist mein Pass.', uz: 'Mana mening pasportim.', uzAlt: ['Mana pasportim.'] },
          { fr: 'Ich habe ein Visum.', uz: 'Menda viza bor.', uzAlt: ['Vizam bor.'] },
          { fr: 'Ich brauche den Vertrag.', uz: 'Menga shartnoma kerak.' },
          { fr: 'Wie ist Ihre Adresse?', uz: 'Manzilingiz qanday?', uzAlt: ['Manzilingiz qayer?'] },
        ],
      },
      {
        id: 'u5l2',
        title: 'Idorada',
        words: [
          { fr: 'der Termin', uz: 'uchrashuv vaqti', emoji: '📆', alt: ['navbat', 'uchrashuv'] },
          { fr: 'das Amt', uz: 'idora', emoji: '🏛️', alt: ['davlat idorasi'] },
          { fr: 'das Formular', uz: 'anketa', emoji: '🗂️', alt: ['blanka', 'shakl'] },
          { fr: 'unterschreiben', uz: 'imzolamoq', emoji: '✍️', alt: ['imzo qo\'ymoq'] },
          { fr: 'warten', uz: 'kutmoq', emoji: '⏳' },
          { fr: 'langsam', uz: 'sekin', emoji: '🐢' },
        ],
        sentences: [
          { fr: 'Ich habe einen Termin.', uz: 'Mening uchrashuvim bor.', uzAlt: ['Uchrashuvim bor.', 'Mening navbatim bor.'] },
          { fr: 'Bitte hier unterschreiben.', uz: "Iltimos, shu yerga imzo qo'ying.", uzAlt: ['Iltimos, shu yerda imzolang.'] },
          { fr: 'Bitte warten Sie.', uz: 'Iltimos, kuting.', uzAlt: ['Iltimos, kutib turing.'] },
          { fr: 'Bitte langsam!', uz: 'Iltimos, sekinroq!', uzAlt: ['Iltimos, sekin!'] },
        ],
      },
    ],
  },
  {
    id: 'u6',
    title: 'Shifokorda',
    description: "Qayeringiz og'riyapti — tushuntirib bering",
    color: '#F87171',
    guide: [
      {
        title: "… tut weh — og'riyapti",
        text: "Og'riqni aytish: «Mein Kopf tut weh» — Boshim og'riyapti. «Ich habe Fieber» — Isitmam bor. Ishga bora olmasangiz, shifokordan kasallik varaqasi so'raysiz: «die Krankmeldung».",
        examples: [['Mein Rücken tut weh.', "Belim og'riyapti."]],
      },
      {
        title: 'Shoshilinch raqam — 112',
        text: "Germaniyada tez yordam va o't o'chiruvchilar raqami — 112, politsiya — 110. Qo'ng'iroqda avval manzilingizni ayting.",
        examples: [['Ich brauche einen Arzt.', 'Menga shifokor kerak.']],
      },
    ],
    lessons: [
      {
        id: 'u6l1',
        title: "Og'riq",
        words: [
          { fr: 'der Arzt', uz: 'shifokor', emoji: '🩺', alt: ['vrach', 'doktor'] },
          { fr: 'krank', uz: 'kasal', emoji: '🤒' },
          { fr: 'der Kopf', uz: 'bosh', emoji: '🧠' },
          { fr: 'der Bauch', uz: 'qorin', emoji: '🫃' },
          { fr: 'tut weh', uz: "og'riyapti", emoji: '😣' },
          { fr: 'das Fieber', uz: 'isitma', emoji: '🌡️', alt: ['harorat'] },
        ],
        sentences: [
          { fr: 'Ich bin krank.', uz: 'Men kasalman.' },
          { fr: 'Mein Kopf tut weh.', uz: "Boshim og'riyapti.", uzAlt: ["Mening boshim og'riyapti."] },
          { fr: 'Ich habe Fieber.', uz: 'Isitmam bor.', uzAlt: ['Mening isitmam bor.', 'Haroratim bor.'] },
          { fr: 'Ich brauche einen Arzt.', uz: 'Menga shifokor kerak.' },
        ],
      },
      {
        id: 'u6l2',
        title: 'Dorixona',
        words: [
          { fr: 'die Apotheke', uz: 'dorixona', emoji: '💊' },
          { fr: 'das Medikament', uz: 'dori', emoji: '💉', alt: ['dori-darmon'] },
          { fr: 'die Versicherung', uz: "sug'urta", emoji: '🛡️' },
          { fr: 'die Krankmeldung', uz: 'kasallik varaqasi', emoji: '📋', alt: ['kasallik qog\'ozi', 'bolnichniy'] },
          { fr: 'dreimal', uz: 'uch marta', emoji: '3️⃣' },
          { fr: 'jeden Tag', uz: 'har kuni', emoji: '🔁' },
        ],
        sentences: [
          { fr: 'Wo ist die Apotheke?', uz: 'Dorixona qayerda?' },
          { fr: 'Dreimal am Tag, bitte.', uz: 'Kuniga uch marta, iltimos.' },
          { fr: 'Hier ist meine Versicherung.', uz: "Mana mening sug'urtam.", uzAlt: ["Mana sug'urtam."] },
          { fr: 'Ich brauche eine Krankmeldung.', uz: 'Menga kasallik varaqasi kerak.' },
        ],
      },
    ],
  },
];
