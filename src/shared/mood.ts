// Gapning tuyg'usi matnning o'zidan: AI yuz tanlamagan yoki «neutral» qoldirgan paytda ishlatiladi, shuning uchun maskot hech qachon
// ma'nosiz bir xil turib qolmaydi. Tasodif yo'q — bir xil gap har doim bir xil tuyg'u beradi. Uch ilovada bir xil fayl.
import type { ViviCueFace } from './vivi-cue';

/**
 * Tuyg'u → uni bildiradigan so'zlar (ilovadagi 12 til + o'rgatiladigan tillar). Tartib muhim: birinchi topilgani olinadi.
 * Birinchi satr — butun so'zlar (`*` — davomi bo'lishi mumkin), ikkinchisi — bo'sh joysiz yoziladigan tillar va emoji.
 */
const WORDS: readonly (readonly [ViviCueFace, string, string])[] = [
  ['amused', "ha-?ha*|xa-?xa*|he-?he*|xe-?xe*|а?ха-?ха*|hazil*|kulgili*|шучу|шутк*|смешн*|joke*|joking|kidding|funny|hilarious|komik*|espri*|әзіл*|күлкілі*|тамаша*|хандовар*|мазоқ*|lucu*|bercanda|wkwk*|drôle*|blague*|mdr|divertido|gracios*|broma*|witzig*|scherz*|divertent*", '😂|🤣|😆|😹|ㅋㅋ|ㅎㅎ|哈哈|開玩笑|开玩笑|농담|웃기|웃겨|冗談|面白い|मज़ाक|हाहा'],
  ['fired_up', "jahlim*|jahl qil*|sabrim tugadi|yetar endi|bahona*|хватит|терпение лопнуло|в ярости|никаких отговорок|furious|enough excuses|no excuses|fed up|yeter artık|sinirlendim|bahane*|ашуландым|жетер|баҳона*|cukup sudah|marah|ça suffit|en colère|pas d'excuses*|basta|furios*|sin excusas|es reicht|wütend|keine ausreden", '😡|🤬|🔥🔥|💢|화났|변명|够了|生气|借口|怒った|いい加減|言い訳|गुस्सा|बहाना'],
  ['proud', "barakalla*|ofarin*|qoyil*|a'lo|zo'r natija*|faxrlan*|molodes*|молодец|молодчин*|браво|горжусь|отлично|великолепно|great job|good job|well done|proud of|excellent*|perfect|nailed it|brilliant|aferin*|harika iş*|gurur*|жарайсың|керемет*|азаматсың|офарин*|азамат|hebat*|bagus sekali|bangga*|bravo*|bravissim*|parfait*|muy bien|excelente*|perfecto*|sehr gut|ausgezeichnet*|ottimo", '🏆|🥇|👏|잘했|훌륭|자랑스|완벽|太棒|做得好|骄傲|完美|よくできました|素晴らしい|完璧|शाबाश|बहुत बढ़िया|गर्व'],
  ['excited', "ajoyib|zo'r|ura+|vau|voo+|yashasin|ура+|вау|круто|супер|wo+w|awesome|amazing|yay+|let's go|fantastic|harika|süper|vay|алақай|ғажап|зӯр|asyik|keren|mantap|génial*|trop bien|increíble*|genial*|qué bien|toll|wahnsinn|fantastico|evviva", '🎉|🥳|🤩|🚀|신난|신나|최고|太好了|耶|やった|最高|वाह|शानदार'],
  ['supportive', "hechqisi yo'q|hech qisi yo'q|xavotir olma*|tashvishlanma*|qo'rqma*|uddalay*|uddalaysi*|yoningda*|birga aytamiz|ничего страшного|не переживай*|не волнуй*|справишься|справимся|я рядом|no worries|don't worry|you can do|you've got this|you got this|it's okay|that's okay|that's ok|keep going|merak etme*|sorun değil|yaparsın|ештеңе етпейді|қорықпа*|қам жеме*|эч нерсе эмес|ҳеҷ гап не|хавотир нашав*|tidak apa*|jangan khawatir|semangat|ce n'est pas grave|t'inquiète*|tu vas y arriver|no te preocupes|tú puedes|keine sorge|das schaffst*|non ti preoccupare|ce la fai", '💪|🤗|❤️|💜|괜찮|걱정|할 수 있|파이팅|화이팅|没关系|别担心|加油|大丈夫|心配|頑張|कोई बात नहीं|चिंता मत'],
  ['calm', "nafas ol*|bemalol*|shoshilma*|sekin-?sekin|xotirjam*|спокойно|не спеши*|дыши*|не торопись|breathe*|relax*|slowly|no rush|take your time|calm down|sakin ol*|yavaşça|асықпа*|жайлап|шашпа*|шитоб накун*|pelan-pelan|tenang*|respire*|doucement|tranquil*|despacio|ganz ruhig|langsam|con calma", '😌|🧘|천천히|심호흡|慢慢|放松|ゆっくり|落ち着|आराम से|धीरे'],
  ['nervous', "voy-?voy*|voydod*|vaqt oz*|vaqtimiz oz*|shoshil|shoshiling*|ой-?ой*|срочно|времени мало|oh no|uh-?oh|yikes|hurry*|running out of time|eyvah*|acele*|ойбай*|тез бол*|аттаң*|waduh|gawat|cepat*|oh là là|dépêche*|ay no|date prisa|oh nein|beeil*|sbrigati", '😬|😰|😅|어떡해|서둘러|큰일|糟糕|快点|やばい|急いで|अरे नहीं|जल्दी'],
  ['sad', "afsus*|achinarli*|xafa*|kechir|kechiring*|uzr*|жаль|грустн*|извини*|прости*|к сожалению|sorry|too bad|unfortunately|that's sad|üzgün*|maalesef|yazık|өкінішті*|кешір*|тилекке каршы|кечир*|мутаассифона|бубахш*|sayang sekali|maaf*|sedih*|dommage|désolé*|triste*|lástima|lo siento|schade|leider|traurig*|peccato|mi dispiace", '😢|😭|😞|💔|미안|아쉽|슬프|슬퍼|可惜|抱歉|难过|残念|ごめん|悲しい|अफ़सोस|दुख|माफ़'],
  ['skeptical', "rostdan ham\\?|rostdanmi|rostmi|ishonmayman|ishonqiramay*|shubha*|aniqmi|правда\\?|серь[её]зно\\?|не верю|сомнева*|сомнительно|really\\?|seriously\\?|are you sure|i doubt*|suspicious|not convinced|emin misin|inanmıyorum|gerçekten mi|шын ба|сенбеймін|чынбы|ишенбейм|рост\\?|боварам намешавад|masa sih|serius\\?|yakin\\?|vraiment ?\\?|tu es sûr|j'en doute|de verdad\\?|seguro\\?|no te creo|wirklich\\?|bist du sicher|davvero\\?", '🤨|🙄|정말\\?|진짜\\?|수상|의심|真的吗|不信|怀疑|本当に[?？]|怪しい|सच में|यकीन नहीं'],
  ['unimpressed', "xo'sh, va\\?|shu xolosmi|shumi|bo'ldimi|zerikarli*|и вс[её]\\?|и что\\?|скучн*|that's it\\?|is that all|boring|meh|hepsi bu mu|sıkıcı*|осы ғана ма|ушул элеби|ҳамин халос|cuma itu|bosan*|c'est tout ?\\?|ennuyeu*|eso es todo\\?|aburrid*|ist das alles|langweilig*|tutto qui|noios*", '😑|😐|😒|그게 다|지루|就这|无聊|それだけ|つまらない|बस इतना'],
  ['sly', "garov*|bas boylash*|bas o'ynay*|tuzoq*|sirli*|ayyor*|спорим|слабо\\?|подвох*|хитр*|i bet|dare you|challenge accepted|sneaky|bahse var mısın|iddia*|бәстесеміз|мелдеш*|гарав*|taruhan*|berani|chiche|je parie|apuesto|te reto|wetten|scommett*", '😏|😈|😉|내기|몰래|비밀|打赌|敢不敢|賭け|挑戦|शर्त'],
  ['surprised', "yo'g'-?e|nahotki*|kutilmagan*|obbo*|неужели|ничего себе|ого|неожиданн*|no way|oh my|unexpected*|whoa+|what a surprise|inanılmaz*|aman tanrım|сұмдық*|қойшы*|наход|астағфируллоҳ|astaga*|kaget*|pas possible|incroyable*|no me digas|sorpresa|unglaublich*|incredibile", '😮|😲|😱|🤯|!\\?|\\?!|헐|세상에|깜짝|天哪|居然|まさか|びっくり|अरे!'],
  ['happy', "yaxshi|to'g'ri|xursand*|rahmat*|salom*|хорошо|верно|правильно|рад|рада|привет*|good|nice|correct|right|glad|happy|welcome|hi|hello|güzel|doğru|merhaba|sevindim|жақсы|дұрыс|қуаныш*|сәлем*|жакшы|туура|салам|хуб|дуруст|салом|bagus|benar|senang|halo|bonjour|salut|bien|correcto|hola|gut|richtig|hallo|freut|bene|giusto|ciao", '😊|😄|😃|🙂|☺|👍|🌟|✨|좋아|맞아|반가|안녕|기뻐|很好|对了|你好|高兴|いいね|正解|嬉しい|こんにちは|अच्छा|सही|नमस्ते|खुश'],
];
// Orqaga qarash (lookbehind) ishlatilmaydi: eski Safari butun faylni ocholmay qoladi.
const RULES = WORDS.map(([face, words, marks]) => [face, new RegExp(`(?:^|[^\\p{L}])(?:${words.replace(/(^|\|)([^|]+?)\*(?=\||$)/g, '$1$2\\p{L}*')})(?!\\p{L})|${marks}`, 'iu')] as const);
const ASKS = /[?？؟]\s*["»”)]*\s*$/u;

/** Matndan tuyg'u. Hech narsa topilmasa: savol — qiziqish, qolgani — neytral. */
export function moodFromText(text: string): ViviCueFace {
  const t = text.normalize('NFC').replace(/[ʻʼ’‘`´]/g, "'").replace(/\[\/?\w+\]/g, ' ').trim();
  if (!t) return 'neutral';
  for (const [face, re] of RULES) if (re.test(t)) return face;
  return ASKS.test(t) ? 'curious' : 'neutral';
}

/** AI tanlagan yuz ustun; u neytral bo'lsa — matnning o'zi aytib turadi. */
export const moodOf = (face: ViviCueFace, text: string): ViviCueFace => (face === 'neutral' ? moodFromText(text) : face);
