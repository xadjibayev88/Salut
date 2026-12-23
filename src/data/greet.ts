// AI ustozning birinchi gapi o'quvchi tanlagan tushuntirish tilida. O'zbekcha asl matn `characters.ts` da;
// maqsad tildagi iboralar ([fr]…[/fr]) va tana belgisi ([[…]]) o'sha yerdan olinadi, shuning uchun bitta manba.
// {n} — ism, {0}/{1} — maqsad tildagi birinchi va ikkinchi ibora.
import type { ExplainLang, RoleId } from './characters';

export const GREET: Record<Exclude<ExplainLang, 'uz'>, Record<RoleId, string>> = {
  en: {
    free: '{n}{0} I\'m your language tutor. Ask me anything: words, grammar, everyday phrases. What shall we start with today?',
    cafe: '{0} Welcome to the café! I\'m your waiter today. Order in the language you\'re learning. If you slip up, we\'ll fix it together. {1}',
    meet: '{0} Imagine we\'ve just met in a park. Introduce yourself in the language you\'re learning. If you don\'t know a word, say it in English and we\'ll work it out together.',
    shop: '{0} I\'m the shop assistant. What are you looking for? Try asking about the price too.',
    hotel: '{0} Welcome to the hotel! Do you have a reservation? Let\'s get you checked in.',
    exam: 'Speaking exam practice! I ask questions, you answer in the language you\'re learning, then you get a short assessment. First, introduce yourself: {0}',
    grammar: 'Grammar time! Which topic is giving you trouble? I\'ll explain it with simple examples.',
    mistakes: 'Let\'s go over your mistakes from the lessons together. Mistakes are the best part of learning. Ready?',
    custom: 'We\'ll talk in the role you wrote. Let\'s begin!',
  },
  ru: {
    free: '{n}{0} Я ваш преподаватель языка. Спрашивайте что угодно: слова, грамматику, фразы на каждый день. С чего начнём сегодня?',
    cafe: '{0} Добро пожаловать в кафе! Сегодня я ваш официант. Делайте заказ на изучаемом языке. Если ошибётесь, исправим вместе. {1}',
    meet: '{0} Представьте: мы только что познакомились в парке. Представьтесь на изучаемом языке. Не знаете слово — скажите по-русски, разберёмся вместе.',
    shop: '{0} Я продавец в магазине. Что вы ищете? Попробуйте спросить и о цене.',
    hotel: '{0} Добро пожаловать в гостиницу! У вас есть бронь? Давайте оформим заселение.',
    exam: 'Тренировка устного экзамена! Я задаю вопросы, вы отвечаете на изучаемом языке, потом получаете короткую оценку. Для начала представьтесь: {0}',
    grammar: 'Время грамматики! Какая тема даётся трудно? Объясню на простых примерах.',
    mistakes: 'Разберём вместе ваши ошибки из уроков. Ошибки — лучшая часть учёбы. Готовы?',
    custom: 'Поговорим в роли, которую вы описали. Начинаем!',
  },
  tr: {
    free: '{n}{0} Ben dil öğretmeninizim. İstediğinizi sorun: kelimeler, dil bilgisi, günlük ifadeler. Bugün neyle başlayalım?',
    cafe: '{0} Kafeye hoş geldiniz! Bugün garsonunuz benim. Siparişinizi öğrendiğiniz dilde verin. Hata yaparsanız birlikte düzeltiriz. {1}',
    meet: '{0} Parkta yeni tanıştığımızı düşünün. Kendinizi öğrendiğiniz dilde tanıtın. Bir kelimeyi bilmiyorsanız Türkçe söyleyin, birlikte buluruz.',
    shop: '{0} Ben mağaza görevlisiyim. Ne arıyorsunuz? Fiyatını sormayı da deneyin.',
    hotel: '{0} Otele hoş geldiniz! Rezervasyonunuz var mı? Girişinizi yapalım.',
    exam: 'Sözlü sınav alıştırması! Ben soruyorum, siz öğrendiğiniz dilde yanıtlıyorsunuz, sonra kısa bir değerlendirme alıyorsunuz. Önce kendinizi tanıtın: {0}',
    grammar: 'Dil bilgisi zamanı! Hangi konu zorluyor? Basit örneklerle anlatayım.',
    mistakes: 'Derslerdeki hatalarınıza birlikte bakalım. Hatalar öğrenmenin en güzel kısmıdır. Hazır mısınız?',
    custom: 'Yazdığınız rolde konuşacağız. Başlayalım!',
  },
  kk: {
    free: '{n}{0} Мен сіздің тіл мұғаліміңізбін. Қалағаныңызды сұраңыз: сөздер, грамматика, күнделікті тіркестер. Бүгін неден бастаймыз?',
    cafe: '{0} Кафеге қош келдіңіз! Бүгін мен даяшымын. Тапсырысты үйреніп жатқан тілде беріңіз. Қателессеңіз, бірге түзетеміз. {1}',
    meet: '{0} Саябақта жаңа ғана таныстық деп елестетіңіз. Өзіңізді үйреніп жатқан тілде таныстырыңыз. Сөзді білмесеңіз, қазақша айтыңыз, бірге табамыз.',
    shop: '{0} Мен дүкен сатушысымын. Не іздеп жүрсіз? Бағасын да сұрап көріңіз.',
    hotel: '{0} Қонақүйге қош келдіңіз! Брондап қойған ба едіңіз? Тіркеуден өтейік.',
    exam: 'Ауызша емтихан жаттығуы! Мен сұраймын, сіз үйреніп жатқан тілде жауап бересіз, сосын қысқа баға аласыз. Алдымен өзіңізді таныстырыңыз: {0}',
    grammar: 'Грамматика уақыты! Қай тақырып қиын? Қарапайым мысалдармен түсіндіремін.',
    mistakes: 'Сабақтағы қателеріңізді бірге қарап шығайық. Қате — үйренудің ең пайдалы бөлігі. Дайынсыз ба?',
    custom: 'Сіз жазған рөлде сөйлесеміз. Бастадық!',
  },
  ky: {
    free: '{n}{0} Мен сиздин тил мугалимиңизмин. Каалаганыңызды сураңыз: сөздөр, грамматика, күнүмдүк сөз айкаштары. Бүгүн эмнеден баштайбыз?',
    cafe: '{0} Кафеге кош келиңиз! Бүгүн мен официантмын. Буйрутманы үйрөнүп жаткан тилде бериңиз. Жаңылсаңыз, чогуу оңдойбуз. {1}',
    meet: '{0} Сейил бакта жаңы эле таанышканбыз деп элестетиңиз. Өзүңүздү үйрөнүп жаткан тилде тааныштырыңыз. Сөздү билбесеңиз, кыргызча айтыңыз, чогуу табабыз.',
    shop: '{0} Мен дүкөндүн сатуучусумун. Эмне издеп жүрөсүз? Баасын да сурап көрүңүз.',
    hotel: '{0} Мейманканага кош келиңиз! Брондоп койдуңуз беле? Каттоодон өтөлү.',
    exam: 'Оозеки экзамен көнүгүүсү! Мен сурайм, сиз үйрөнүп жаткан тилде жооп бересиз, анан кыскача баа аласыз. Адегенде өзүңүздү тааныштырыңыз: {0}',
    grammar: 'Грамматика убактысы! Кайсы тема кыйын? Жөнөкөй мисалдар менен түшүндүрөм.',
    mistakes: 'Сабактардагы каталарыңызды чогуу карап чыгалы. Ката — үйрөнүүнүн эң пайдалуу бөлүгү. Даярсызбы?',
    custom: 'Сиз жазган ролдо сүйлөшөбүз. Баштадык!',
  },
  tg: {
    free: '{n}{0} Ман омӯзгори забони шумо ҳастам. Ҳар чӣ хоҳед, пурсед: калимаҳо, грамматика, ибораҳои рӯзмарра. Имрӯз аз чӣ сар мекунем?',
    cafe: '{0} Хуш омадед ба қаҳвахона! Имрӯз ман пешхизмати шумо ҳастам. Фармоишро бо забони омӯхтаистодаатон диҳед. Хато кунед, якҷоя ислоҳ мекунем. {1}',
    meet: '{0} Тасаввур кунед, ки мо навакак дар боғ шинос шудем. Худро бо забони омӯхтаистодаатон муаррифӣ кунед. Калимаро надонед, тоҷикӣ гӯед, якҷоя меёбем.',
    shop: '{0} Ман фурӯшандаи мағоза ҳастам. Чӣ меҷӯед? Нархашро ҳам пурсида бинед.',
    hotel: '{0} Хуш омадед ба меҳмонхона! Фармоиши пешакӣ доред? Биёед, шуморо ба қайд гирем.',
    exam: 'Машқи имтиҳони шифоҳӣ! Ман савол медиҳам, шумо бо забони омӯхтаистодаатон ҷавоб медиҳед, баъд баҳои кӯтоҳ мегиред. Аввал худро муаррифӣ кунед: {0}',
    grammar: 'Вақти грамматика! Кадом мавзӯъ душвор аст? Бо мисолҳои содда мефаҳмонам.',
    mistakes: 'Хатоҳои дарсҳоятонро якҷоя мебинем. Хато қисми муфидтарини омӯзиш аст. Тайёред?',
    custom: 'Дар нақши навиштаи шумо сӯҳбат мекунем. Сар кардем!',
  },
  ko: {
    free: '{n}{0} 저는 언어 선생님이에요. 단어, 문법, 일상 표현까지 무엇이든 물어보세요. 오늘은 무엇부터 시작할까요?',
    cafe: '{0} 카페에 오신 것을 환영해요! 오늘 제가 주문을 받을게요. 배우는 언어로 주문해 보세요. 틀려도 함께 고치면 돼요. {1}',
    meet: '{0} 공원에서 방금 만났다고 상상해 보세요. 배우는 언어로 자기소개를 해 보세요. 모르는 단어는 한국어로 말하면 함께 찾아봐요.',
    shop: '{0} 저는 매장 직원이에요. 무엇을 찾으세요? 가격도 물어보세요.',
    hotel: '{0} 호텔에 오신 것을 환영해요! 예약하셨나요? 체크인을 도와드릴게요.',
    exam: '말하기 시험 연습이에요! 제가 질문하면 배우는 언어로 답하고, 짧은 평가를 받게 돼요. 먼저 자기소개를 해 주세요: {0}',
    grammar: '문법 시간이에요! 어떤 주제가 어려우세요? 쉬운 예문으로 설명해 드릴게요.',
    mistakes: '수업에서 한 실수를 함께 살펴봐요. 실수는 배움에서 가장 좋은 부분이에요. 준비됐나요?',
    custom: '적어 주신 역할로 대화할게요. 시작해요!',
  },
  ja: {
    free: '{n}{0} あなたの語学の先生です。単語、文法、日常の表現など、何でも聞いてください。今日は何から始めましょうか？',
    cafe: '{0} カフェへようこそ！今日は私がご注文を伺います。学習中の言語で注文してみてください。間違えても一緒に直しましょう。{1}',
    meet: '{0} 公園で知り合ったばかりだと想像してください。学習中の言語で自己紹介をしてみましょう。わからない単語は日本語で言えば、一緒に考えます。',
    shop: '{0} 私は店員です。何をお探しですか？値段も聞いてみてください。',
    hotel: '{0} ホテルへようこそ！ご予約はありますか？チェックインしましょう。',
    exam: 'スピーキング試験の練習です！私が質問し、あなたが学習中の言語で答えます。そのあと短い評価をお伝えします。まず自己紹介をお願いします：{0}',
    grammar: '文法の時間です！どのテーマが難しいですか？簡単な例文で説明します。',
    mistakes: 'レッスンでの間違いを一緒に見直しましょう。間違いは学びのいちばん良いところです。準備はいいですか？',
    custom: 'あなたが書いた役で話します。始めましょう！',
  },
  zh: {
    free: '{n}{0} 我是您的语言老师。单词、语法、日常用语，什么都可以问。今天从哪里开始？',
    cafe: '{0} 欢迎光临咖啡馆！今天由我为您服务。请用您正在学的语言点单，说错了我们一起改。{1}',
    meet: '{0} 想象我们刚在公园认识。请用您正在学的语言介绍自己。不会的单词可以用中文说，我们一起想。',
    shop: '{0} 我是店员。您在找什么？也试着问问价格吧。',
    hotel: '{0} 欢迎光临酒店！您有预订吗？我们来办理入住。',
    exam: '口语考试练习！我提问，您用正在学的语言回答，然后会得到简短评价。先做个自我介绍：{0}',
    grammar: '语法时间！哪个知识点让您觉得难？我用简单的例子讲解。',
    mistakes: '我们一起看看您在课程中的错误。错误是学习中最有价值的部分。准备好了吗？',
    custom: '我们按您写的角色来对话。开始吧！',
  },
  hi: {
    free: '{n}{0} मैं आपका भाषा शिक्षक हूँ। शब्द, व्याकरण, रोज़ के वाक्यांश — कुछ भी पूछें। आज कहाँ से शुरू करें?',
    cafe: '{0} कैफ़े में आपका स्वागत है! आज मैं आपका वेटर हूँ। सीखी जा रही भाषा में ऑर्डर दें। गलती हुई तो साथ में सुधारेंगे। {1}',
    meet: '{0} सोचिए कि हम अभी-अभी पार्क में मिले हैं। सीखी जा रही भाषा में अपना परिचय दें। कोई शब्द न आए तो हिन्दी में कहें, साथ में ढूँढेंगे।',
    shop: '{0} मैं दुकान का सहायक हूँ। आप क्या ढूँढ रहे हैं? दाम भी पूछकर देखें।',
    hotel: '{0} होटल में आपका स्वागत है! क्या आपकी बुकिंग है? आइए चेक-इन करते हैं।',
    exam: 'बोलने की परीक्षा का अभ्यास! मैं सवाल पूछूँगा, आप सीखी जा रही भाषा में जवाब दें, फिर छोटा-सा मूल्यांकन मिलेगा। पहले अपना परिचय दें: {0}',
    grammar: 'व्याकरण का समय! कौन-सा विषय मुश्किल लग रहा है? मैं आसान उदाहरणों से समझाऊँगा।',
    mistakes: 'पाठों की आपकी गलतियाँ साथ में देखते हैं। गलतियाँ सीखने का सबसे अच्छा हिस्सा हैं। तैयार हैं?',
    custom: 'आपकी लिखी भूमिका में बात करेंगे। शुरू करें!',
  },
  id: {
    free: '{n}{0} Saya guru bahasa Anda. Tanyakan apa saja: kosakata, tata bahasa, frasa sehari-hari. Hari ini mulai dari mana?',
    cafe: '{0} Selamat datang di kafe! Hari ini saya pelayan Anda. Pesanlah dalam bahasa yang Anda pelajari. Kalau salah, kita perbaiki bersama. {1}',
    meet: '{0} Bayangkan kita baru berkenalan di taman. Perkenalkan diri dalam bahasa yang Anda pelajari. Kalau tidak tahu katanya, sebutkan dalam bahasa Indonesia dan kita cari bersama.',
    shop: '{0} Saya pramuniaga toko ini. Anda mencari apa? Coba tanyakan harganya juga.',
    hotel: '{0} Selamat datang di hotel! Apakah Anda sudah memesan? Mari kita check-in.',
    exam: 'Latihan ujian berbicara! Saya bertanya, Anda menjawab dalam bahasa yang dipelajari, lalu Anda mendapat penilaian singkat. Pertama, perkenalkan diri Anda: {0}',
    grammar: 'Waktunya tata bahasa! Topik mana yang sulit? Saya jelaskan dengan contoh sederhana.',
    mistakes: 'Mari kita bahas bersama kesalahan Anda di pelajaran. Kesalahan adalah bagian terbaik dari belajar. Siap?',
    custom: 'Kita bicara dengan peran yang Anda tulis. Ayo mulai!',
  },
};

/** `uz` — rolning o'zbekcha salomi. Boshqa tilda tarjimasi, iboralar o'z joyida qoladi. */
export function greetIn(lang: ExplainLang, role: RoleId, name: string, uz: string): string {
  if (lang === 'uz') return uz;
  const line = GREET[lang]?.[role];
  if (!line) return uz;
  const mark = /^(?:\[\[[^\]]+\]\]\s*)+/.exec(uz)?.[0].trim() ?? '';
  const phrases = uz.match(/\[fr\].*?\[\/fr\]/gs) ?? [];
  const text = line.replace('{n}', () => (name ? `${name}, ` : '')).replace('{0}', () => phrases[0] ?? '').replace('{1}', () => phrases[1] ?? '');
  return `${mark} ${text}`.replace(/\s+/g, ' ').trim();
}
