// Har xarakterning birinchi gapi: suhbat ichida xarakter almashganda va «Ovozini eshitish» bosilganda o'quvchi tilida aytiladi.
// Tayyor matn — AI so'rovi ketmaydi. Murojaat xarakterga mos (server/personas.ts bilan bir xil).
import type { CharacterId, ExplainLang } from './characters';

const TARGET: Record<CharacterId, string> = {
  classic: 'Allez, on y va ensemble !',
  strict: 'Bien, commençons.',
  kind: 'Prends ton temps, mon cœur.',
  witty: "Alors, c'est parti ?",
  adult: 'Allez, on se bouge !',
};

const LINES: Record<CharacterId, Record<ExplainLang, string>> = {
  classic: {
    uz: 'Men klassik Viviman. Bemalol gapiring, xatoni birga tuzatamiz.',
    en: "I'm Classic Vivi. Speak freely, we'll fix mistakes together.",
    ru: 'Я классическая Vivi. Говорите свободно, ошибки исправим вместе.',
    tr: 'Ben Klasik Vivi. Rahatça konuşun, hataları birlikte düzeltiriz.',
    kk: 'Мен классикалық Vivi. Еркін сөйлеңіз, қатені бірге түзетеміз.',
    ky: 'Мен классикалык Vivi. Эркин сүйлөңүз, катаны чогуу оңдойбуз.',
    tg: 'Ман Vivi-и классикӣ ҳастам. Озод гап занед, хаторо якҷоя ислоҳ мекунем.',
    ko: '저는 클래식 Vivi예요. 편하게 말해요, 틀린 건 같이 고쳐요.',
    ja: 'クラシックなViviです。気楽に話してください。間違いは一緒に直しましょう。',
    zh: '我是经典版 Vivi。放心说，错了我们一起改。',
    hi: 'मैं क्लासिक Vivi हूँ। खुलकर बोलिए, ग़लतियाँ हम साथ में ठीक करेंगे।',
    id: 'Saya Vivi Klasik. Bicara saja dengan santai, kesalahan kita perbaiki bersama.',
  },
  strict: {
    uz: "Professor Vivi. Javoblaringiz to'liq gap bilan bo'lsin.",
    en: 'Professor Vivi here. Full sentences only, please.',
    ru: 'Профессор Vivi. Отвечайте полными предложениями.',
    tr: 'Profesör Vivi. Lütfen tam cümlelerle cevap verin.',
    kk: 'Профессор Vivi. Толық сөйлеммен жауап беріңіз.',
    ky: 'Профессор Vivi. Толук сүйлөм менен жооп бериңиз.',
    tg: 'Профессор Vivi. Бо ҷумлаи пурра ҷавоб диҳед.',
    ko: 'Vivi 교수입니다. 완전한 문장으로 대답하세요.',
    ja: 'Vivi教授です。完全な文で答えてください。',
    zh: '我是 Vivi 教授。请用完整的句子回答。',
    hi: 'मैं प्रोफ़ेसर Vivi हूँ। कृपया पूरे वाक्य में उत्तर दीजिए।',
    id: 'Saya Profesor Vivi. Jawab dengan kalimat lengkap.',
  },
  kind: {
    uz: "Jonim, men shu yerdaman. Shoshilma, har so'zing men uchun qadrli.",
    en: "I'm right here, dear. Take your time, every word you say makes me happy.",
    ru: 'Я рядом, дорогой человек. Не спеши, меня радует каждое твоё слово.',
    tr: 'Canım, buradayım. Acele etme, her sözün beni mutlu ediyor.',
    kk: 'Жаным, мен қасыңдамын. Асықпа, әр сөзің мені қуантады.',
    ky: 'Жаным, мен жаныңдамын. Шашылба, ар бир сөзүң мени кубантат.',
    tg: 'Ҷонам, ман дар паҳлӯятам. Шитоб накун, ҳар сухани ту маро шод мекунад.',
    ko: '나 여기 있어. 서두르지 마, 네 말 한마디 한마디가 좋아.',
    ja: 'そばにいるよ。ゆっくりでいいよ、君のひと言ひと言がうれしいな。',
    zh: '亲爱的，我就在这儿。慢慢来，你说的每句话我都喜欢。',
    hi: 'मैं यहीं हूँ, प्यारे दोस्त। आराम से बोलो, तुम्हारा हर शब्द मुझे ख़ुश करता है।',
    id: 'Aku di sini, Sayang. Pelan-pelan saja, setiap katamu membuatku senang.',
  },
  witty: {
    uz: "Zerikish tugadi, men keldim! Qani, meni kuldiring — faqat fransuzcha.",
    en: "Boredom is over, I'm here! Go on, make me laugh, but in French.",
    ru: 'Скука отменяется, я пришла! Ну-ка, рассмешите меня, только по-французски.',
    tr: 'Sıkıntı bitti, ben geldim! Hadi güldürün beni, ama Fransızca.',
    kk: 'Зерігу бітті, мен келдім! Кәне, мені күлдіріңіз, бірақ французша.',
    ky: 'Зеригүү бүттү, мен келдим! Кана, мени күлдүрүңүз, бирок французча.',
    tg: 'Дилтангӣ тамом, ман омадам! Канӣ, маро хандонед, аммо ба фаронсавӣ.',
    ko: '지루함은 끝, 제가 왔어요! 자, 저를 웃겨 보세요. 프랑스어로요!',
    ja: '退屈はおしまい、私が来ました！さあ、笑わせてください。フランス語でね。',
    zh: '无聊结束了，我来啦！来，逗我笑，不过要用法语。',
    hi: 'बोरियत ख़त्म, मैं आ गई! चलिए, मुझे हँसाइए, लेकिन फ़्रेंच में।',
    id: 'Bosan sudah tamat, saya datang! Ayo buat saya tertawa, tapi pakai bahasa Prancis.',
  },
  adult: {
    uz: "Bo'ldi, darslik tugadi. Endi ko'chada qanday gaplashsa, shunday gaplashamiz.",
    en: "Alright, textbook's closed. Now we talk the way people talk on the street.",
    ru: 'Всё, учебник закрыт. Теперь говорим так, как говорят на улице.',
    tr: 'Tamam, kitap kapandı. Artık sokakta nasıl konuşuluyorsa öyle konuşuyoruz.',
    kk: 'Болды, оқулық жабылды. Енді көшеде қалай сөйлесе, солай сөйлесеміз.',
    ky: 'Болду, окуу китеби жабылды. Эми көчөдө кандай сүйлөсө, ошондой сүйлөшөбүз.',
    tg: 'Шуд, китоби дарсӣ пӯшида шуд. Акнун чунон гап мезанем, ки дар кӯча мезананд.',
    ko: '됐어, 교과서는 덮어. 이제 길거리에서 진짜 쓰는 말로 가자.',
    ja: 'はい、教科書はおしまい。ここからは街で本当に使う話し方でいくぞ。',
    zh: '行了，课本合上。现在开始说街上真正用的话。',
    hi: 'बस, किताब बंद। अब वैसे बात करेंगे जैसे लोग सड़क पर करते हैं।',
    id: 'Oke, buku ditutup. Sekarang kita ngobrol seperti orang di jalanan.',
  },
};

/** Xarakterning birinchi gapi: tushuntirish tilida + shu xarakterga mos fransuzcha ibora. */
export const personaLine = (c: CharacterId, lang: ExplainLang): string => `${LINES[c][lang]} [fr]${TARGET[c]}[/fr]`;
