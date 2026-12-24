// O'yinlardagi so'zlarning ma'nosi 11 tilda. Kurs tarjimalari faqat o'zbekcha, ilovaning standart tili esa English —
// shusiz yangi foydalanuvchi o'yindagi ma'noni tushunmasdi. Faqat aniq va ko'p uchraydigan so'zlar.
// Ustunlar: o'zbekcha|en|ru|tr|kk|ky|tg|zh|hi|ko|ja|id
const RAW = `
rahmat|thank you|спасибо|teşekkürler|рақмет|рахмат|раҳмат|谢谢|धन्यवाद|고마워요|ありがとう|terima kasih
ha|yes|да|evet|иә|ооба|ҳа|是|हाँ|네|はい|ya
yo'q|no|нет|hayır|жоқ|жок|не|不|नहीं|아니요|いいえ|tidak
salom|hello|привет|merhaba|сәлем|салам|салом|你好|नमस्ते|안녕하세요|こんにちは|halo
xayr|goodbye|пока|hoşça kal|сау бол|кош бол|хайр|再见|अलविदा|안녕히 가세요|さようなら|selamat tinggal
oila|family|семья|aile|отбасы|үй-бүлө|оила|家庭|परिवार|가족|家族|keluarga
ona|mother|мама|anne|ана|апа|модар|妈妈|माँ|어머니|お母さん|ibu
ota|father|папа|baba|әке|ата|падар|爸爸|पिता|아버지|お父さん|ayah
ota-ona|parents|родители|anne baba|ата-ана|ата-эне|падару модар|父母|माता-पिता|부모님|両親|orang tua
bola|child|ребёнок|çocuk|бала|бала|кӯдак|孩子|बच्चा|아이|子ども|anak
erkak|man|мужчина|erkek|ер адам|эркек|мард|男人|आदमी|남자|男の人|pria
ayol|woman|женщина|kadın|әйел|аял|зан|女人|औरत|여자|女の人|wanita
do'st|friend|друг|arkadaş|дос|дос|дӯст|朋友|दोस्त|친구|友達|teman
qo'shni|neighbour|сосед|komşu|көрші|коңшу|ҳамсоя|邻居|पड़ोसी|이웃|隣人|tetangga
non|bread|хлеб|ekmek|нан|нан|нон|面包|रोटी|빵|パン|roti
suv|water|вода|su|су|суу|об|水|पानी|물|水|air
sut|milk|молоко|süt|сүт|сүт|шир|牛奶|दूध|우유|牛乳|susu
choy|tea|чай|çay|шай|чай|чой|茶|चाय|차|お茶|teh
qahva|coffee|кофе|kahve|кофе|кофе|қаҳва|咖啡|कॉफ़ी|커피|コーヒー|kopi
go'sht|meat|мясо|et|ет|эт|гӯшт|肉|मांस|고기|肉|daging
olma|apple|яблоко|elma|алма|алма|себ|苹果|सेब|사과|りんご|apel
meva|fruit|фрукт|meyve|жеміс|жемиш|мева|水果|फल|과일|果物|buah
sabzavot|vegetable|овощ|sebze|көкөніс|жашылча|сабзавот|蔬菜|सब्ज़ी|채소|野菜|sayuran
banan|banana|банан|muz|банан|банан|банан|香蕉|केला|바나나|バナナ|pisang
kartoshka|potato|картошка|patates|картоп|картошка|картошка|土豆|आलू|감자|じゃがいも|kentang
piyoz|onion|лук|soğan|пияз|пияз|пиёз|洋葱|प्याज़|양파|玉ねぎ|bawang bombai
sabzi|carrot|морковь|havuç|сәбіз|сабиз|сабзӣ|胡萝卜|गाजर|당근|にんじん|wortel
pomidor|tomato|помидор|domates|қызанақ|помидор|помидор|西红柿|टमाटर|토마토|トマト|tomat
bodring|cucumber|огурец|salatalık|қияр|бадыраң|бодиринг|黄瓜|खीरा|오이|きゅうり|mentimun
sarimsoq|garlic|чеснок|sarımsak|сарымсақ|сарымсак|сирпиёз|大蒜|लहसुन|마늘|にんにく|bawang putih
tushlik|lunch|обед|öğle yemeği|түскі ас|түшкү тамак|хӯроки нисфирӯзӣ|午饭|दोपहर का खाना|점심|昼ご飯|makan siang
bugun|today|сегодня|bugün|бүгін|бүгүн|имрӯз|今天|आज|오늘|今日|hari ini
ertaga|tomorrow|завтра|yarın|ертең|эртең|фардо|明天|आने वाला कल|내일|明日|besok
kecha|yesterday|вчера|dün|кеше|кечээ|дирӯз|昨天|बीता हुआ कल|어제|昨日|kemarin
ertalab|morning|утро|sabah|таңертең|эртең менен|субҳ|早上|सुबह|아침|朝|pagi
kechqurun|evening|вечер|akşam|кешке|кечинде|бегоҳ|晚上|शाम|저녁|夕方|sore
tun|night|ночь|gece|түн|түн|шаб|夜|रात|밤|夜|malam
daqiqa|minute|минута|dakika|минут|мүнөт|дақиқа|分钟|मिनट|분|分|menit
vaqt|time|время|zaman|уақыт|убакыт|вақт|时间|समय|시간|時間|waktu
dushanba|Monday|понедельник|pazartesi|дүйсенбі|дүйшөмбү|душанбе|星期一|सोमवार|월요일|月曜日|Senin
seshanba|Tuesday|вторник|salı|сейсенбі|шейшемби|сешанбе|星期二|मंगलवार|화요일|火曜日|Selasa
chorshanba|Wednesday|среда|çarşamba|сәрсенбі|шаршемби|чоршанбе|星期三|बुधवार|수요일|水曜日|Rabu
payshanba|Thursday|четверг|perşembe|бейсенбі|бейшемби|панҷшанбе|星期四|गुरुवार|목요일|木曜日|Kamis
juma|Friday|пятница|cuma|жұма|жума|ҷумъа|星期五|शुक्रवार|금요일|金曜日|Jumat
shanba|Saturday|суббота|cumartesi|сенбі|ишемби|шанбе|星期六|शनिवार|토요일|土曜日|Sabtu
yakshanba|Sunday|воскресенье|pazar|жексенбі|жекшемби|якшанбе|星期日|रविवार|일요일|日曜日|Minggu
bahor|spring|весна|ilkbahar|көктем|жаз|баҳор|春天|वसंत|봄|春|musim semi
yoz|summer|лето|yaz|жаз|жай|тобистон|夏天|गर्मी|여름|夏|musim panas
kuz|autumn|осень|sonbahar|күз|күз|тирамоҳ|秋天|पतझड़|가을|秋|musim gugur
qish|winter|зима|kış|қыс|кыш|зимистон|冬天|सर्दी|겨울|冬|musim dingin
ob-havo|weather|погода|hava durumu|ауа райы|аба ырайы|обу ҳаво|天气|मौसम|날씨|天気|cuaca
shamol|wind|ветер|rüzgâr|жел|шамал|шамол|风|हवा|바람|風|angin
quyosh|sun|солнце|güneş|күн|күн|офтоб|太阳|सूरज|태양|太陽|matahari
bulut|cloud|облако|bulut|бұлт|булут|абр|云|बादल|구름|雲|awan
osmon|sky|небо|gökyüzü|аспан|асман|осмон|天空|आसमान|하늘|空|langit
tog'|mountain|гора|dağ|тау|тоо|кӯҳ|山|पहाड़|산|山|gunung
dengiz|sea|море|deniz|теңіз|деңиз|баҳр|大海|समुद्र|바다|海|laut
daryo|river|река|nehir|өзен|дарыя|дарё|河|नदी|강|川|sungai
daraxt|tree|дерево|ağaç|ағаш|дарак|дарахт|树|पेड़|나무|木|pohon
it|dog|собака|köpek|ит|ит|саг|狗|कुत्ता|개|犬|anjing
mushuk|cat|кошка|kedi|мысық|мышык|гурба|猫|बिल्ली|고양이|猫|kucing
maktab|school|школа|okul|мектеп|мектеп|мактаб|学校|स्कूल|학교|学校|sekolah
universitet|university|университет|üniversite|университет|университет|донишгоҳ|大学|विश्वविद्यालय|대학교|大学|universitas
kutubxona|library|библиотека|kütüphane|кітапхана|китепкана|китобхона|图书馆|पुस्तकालय|도서관|図書館|perpustakaan
kitob|book|книга|kitap|кітап|китеп|китоб|书|किताब|책|本|buku
daftar|notebook|тетрадь|defter|дәптер|дептер|дафтар|本子|कॉपी|공책|ノート|buku tulis
dars|lesson|урок|ders|сабақ|сабак|дарс|课|पाठ|수업|授業|pelajaran
savol|question|вопрос|soru|сұрақ|суроо|савол|问题|सवाल|질문|質問|pertanyaan
javob|answer|ответ|cevap|жауап|жооп|ҷавоб|回答|जवाब|대답|答え|jawaban
uy vazifasi|homework|домашнее задание|ev ödevi|үй тапсырмасы|үй тапшырма|вазифаи хонагӣ|作业|गृहकार्य|숙제|宿題|tugas rumah
rasm|picture|картинка|resim|сурет|сүрөт|расм|图片|तस्वीर|그림|絵|gambar
bosh|head|голова|baş|бас|баш|сар|头|सिर|머리|頭|kepala
ko'z|eye|глаз|göz|көз|көз|чашм|眼睛|आँख|눈|目|mata
burun|nose|нос|burun|мұрын|мурун|бинӣ|鼻子|नाक|코|鼻|hidung
og'iz|mouth|рот|ağız|ауыз|ооз|даҳон|嘴|मुँह|입|口|mulut
quloq|ear|ухо|kulak|құлақ|кулак|гӯш|耳朵|कान|귀|耳|telinga
bo'yin|neck|шея|boyun|мойын|моюн|гардан|脖子|गर्दन|목|首|leher
qorin|belly|живот|karın|іш|курсак|шикам|肚子|पेट|배|お腹|perut
uy|house|дом|ev|үй|үй|хона|房子|घर|집|家|rumah
xona|room|комната|oda|бөлме|бөлмө|утоқ|房间|कमरा|방|部屋|kamar
kvartira|apartment|квартира|daire|пәтер|батир|квартира|公寓|फ़्लैट|아파트|アパート|apartemen
eshik|door|дверь|kapı|есік|эшик|дар|门|दरवाज़ा|문|ドア|pintu
deraza|window|окно|pencere|терезе|терезе|тиреза|窗户|खिड़की|창문|窓|jendela
kalit|key|ключ|anahtar|кілт|ачкыч|калид|钥匙|चाबी|열쇠|鍵|kunci
karavot|bed|кровать|yatak|кереует|керебет|кат|床|बिस्तर|침대|ベッド|tempat tidur
stul|chair|стул|sandalye|орындық|отургуч|курсӣ|椅子|कुर्सी|의자|椅子|kursi
chiroq|lamp|лампа|lamba|шам|чырак|чароғ|灯|बत्ती|전등|電気|lampu
ko'zgu|mirror|зеркало|ayna|айна|күзгү|оина|镜子|आईना|거울|鏡|cermin
televizor|television|телевизор|televizyon|теледидар|телевизор|телевизор|电视|टीवी|텔레비전|テレビ|televisi
muzlatgich|fridge|холодильник|buzdolabı|тоңазытқыш|муздаткыч|яхдон|冰箱|फ़्रिज|냉장고|冷蔵庫|kulkas
telefon|phone|телефон|telefon|телефон|телефон|телефон|电话|फ़ोन|전화|電話|telepon
avtobus|bus|автобус|otobüs|автобус|автобус|автобус|公交车|बस|버스|バス|bus
poyezd|train|поезд|tren|пойыз|поезд|қатора|火车|रेलगाड़ी|기차|電車|kereta
metro|metro|метро|metro|метро|метро|метро|地铁|मेट्रो|지하철|地下鉄|metro
taksi|taxi|такси|taksi|такси|такси|такси|出租车|टैक्सी|택시|タクシー|taksi
samolyot|plane|самолёт|uçak|ұшақ|учак|ҳавопаймо|飞机|हवाई जहाज़|비행기|飛行機|pesawat
velosiped|bicycle|велосипед|bisiklet|велосипед|велосипед|велосипед|自行车|साइकिल|자전거|自転車|sepeda
vokzal|train station|вокзал|gar|вокзал|вокзал|вокзал|火车站|रेलवे स्टेशन|기차역|駅|stasiun
aeroport|airport|аэропорт|havalimanı|әуежай|аэропорт|фурудгоҳ|机场|हवाई अड्डा|공항|空港|bandara
chipta|ticket|билет|bilet|билет|билет|чипта|票|टिकट|표|切符|tiket
xarita|map|карта (местности)|harita|карта|карта|харита|地图|नक्शा|지도|地図|peta
ko'cha|street|улица|sokak|көше|көчө|кӯча|街道|सड़क|거리|通り|jalan
shahar|city|город|şehir|қала|шаар|шаҳр|城市|शहर|도시|町|kota
mamlakat|country|страна|ülke|ел|өлкө|кишвар|国家|देश|나라|国|negara
do'kon|shop|магазин|mağaza|дүкен|дүкөн|мағоза|商店|दुकान|가게|店|toko
bozor|market|рынок|pazar yeri|базар|базар|бозор|市场|बाज़ार|시장|市場|pasar
dorixona|pharmacy|аптека|eczane|дәріхана|дарыкана|дорухона|药店|दवा की दुकान|약국|薬局|apotek
pochta|post office|почта|postane|пошта|почта|почта|邮局|डाकघर|우체국|郵便局|kantor pos
bank|bank|банк|banka|банк|банк|бонк|银行|बैंक|은행|銀行|bank
restoran|restaurant|ресторан|restoran|мейрамхана|ресторан|тарабхона|餐厅|रेस्तराँ|식당|レストラン|restoran
mehmonxona|hotel|гостиница|otel|қонақүй|мейманкана|меҳмонхона|酒店|होटल|호텔|ホテル|hotel
kasalxona|hospital|больница|hastane|аурухана|оорукана|беморхона|医院|अस्पताल|병원|病院|rumah sakit
o'qituvchi|teacher|учитель|öğretmen|мұғалім|мугалим|омӯзгор|老师|शिक्षक|선생님|先生|guru
shifokor|doctor|врач|doktor|дәрігер|дарыгер|духтур|医生|डॉक्टर|의사|医者|dokter
hamshira|nurse|медсестра|hemşire|медбике|медайым|ҳамшираи тиббӣ|护士|नर्स|간호사|看護師|perawat
politsiyachi|police officer|полицейский|polis|полицей|полиция кызматкери|полис|警察|पुलिसकर्मी|경찰관|警察官|polisi
oshpaz|cook|повар|aşçı|аспаз|ашпозчу|ошпаз|厨师|रसोइया|요리사|料理人|koki
haydovchi|driver|водитель|şoför|жүргізуші|айдоочу|ронанда|司机|ड्राइवर|운전사|運転手|sopir
aktyor|actor|актёр|oyuncu|актёр|актёр|ҳунарманд|演员|अभिनेता|배우|俳優|aktor
boshliq|boss|начальник|patron|бастық|жетекчи|сардор|老板|बॉस|상사|上司|atasan
hamkasb|colleague|коллега|iş arkadaşı|әріптес|кесиптеш|ҳамкор|同事|सहकर्मी|동료|同僚|rekan kerja
palto|coat|пальто|palto|пальто|пальто|палто|大衣|कोट|코트|コート|mantel
shim|trousers|брюки|pantolon|шалбар|шым|шим|裤子|पतलून|바지|ズボン|celana
yubka|skirt|юбка|etek|юбка|юбка|юбка|裙子|स्कर्ट|치마|スカート|rok
poyabzal|shoes|обувь|ayakkabı|аяқ киім|бут кийим|пойафзол|鞋|जूते|신발|靴|sepatu
paypoq|socks|носки|çorap|шұлық|байпак|ҷӯроб|袜子|मोज़े|양말|靴下|kaus kaki
qo'lqop|gloves|перчатки|eldiven|қолғап|колкап|дастпӯшак|手套|दस्ताने|장갑|手袋|sarung tangan
sumka|bag|сумка|çanta|сөмке|сумка|сумка|包|थैला|가방|かばん|tas
qizil|red|красный|kırmızı|қызыл|кызыл|сурх|红色|लाल|빨간색|赤|merah
ko'k|blue|синий|mavi|көк|көк|кабуд|蓝色|नीला|파란색|青|biru
sariq|yellow|жёлтый|sarı|сары|сары|зард|黄色|पीला|노란색|黄色|kuning
yashil|green|зелёный|yeşil|жасыл|жашыл|сабз|绿色|हरा|초록색|緑|hijau
qora|black|чёрный|siyah|қара|кара|сиёҳ|黑色|काला|검은색|黒|hitam
oq|white|белый|beyaz|ақ|ак|сафед|白色|सफ़ेद|흰색|白|putih
kulrang|grey|серый|gri|сұр|боз|хокистарӣ|灰色|स्लेटी|회색|灰色|abu-abu
jigarrang|brown|коричневый|kahverengi|қоңыр|күрөң|қаҳваранг|棕色|भूरा|갈색|茶色|cokelat
arzon|cheap|дешёвый|ucuz|арзан|арзан|арзон|便宜|सस्ता|싸다|安い|murah
qimmat|expensive|дорогой|pahalı|қымбат|кымбат|қимат|贵|महँगा|비싸다|高い|mahal
mazali|tasty|вкусный|lezzetli|дәмді|даамдуу|бомазза|好吃|स्वादिष्ट|맛있다|おいしい|enak
chiroyli|beautiful|красивый|güzel|әдемі|сулуу|зебо|漂亮|सुंदर|예쁘다|きれい|cantik
yaxshi|good|хороший|iyi|жақсы|жакшы|хуб|好|अच्छा|좋다|良い|baik
ko'p|many|много|çok|көп|көп|бисёр|多|बहुत|많다|多い|banyak
charchagan|tired|усталый|yorgun|шаршаған|чарчаган|монда|累|थका हुआ|피곤하다|疲れた|lelah
kasal|ill|больной|hasta|ауру|оорулуу|бемор|生病的|बीमार|아프다|病気|sakit
dori|medicine|лекарство|ilaç|дәрі|дары|дору|药|दवा|약|薬|obat
isitma|fever|температура|ateş (hastalık)|қызу|дене табы|таб|发烧|बुखार|열|熱|demam
yo'tal|cough|кашель|öksürük|жөтел|жөтөл|сулфа|咳嗽|खाँसी|기침|咳|batuk
pasport|passport|паспорт|pasaport|паспорт|паспорт|шиноснома|护照|पासपोर्ट|여권|パスポート|paspor
narx|price|цена|fiyat|баға|баа|нарх|价格|दाम|가격|値段|harga
parol|password|пароль|şifre|құпиясөз|сырсөз|рамз|密码|पासवर्ड|비밀번호|パスワード|kata sandi
xat|letter|письмо|mektup|хат|кат|мактуб|信|पत्र|편지|手紙|surat
ish|work|работа|iş|жұмыс|жумуш|кор|工作|काम|일|仕事|pekerjaan
maosh|salary|зарплата|maaş|жалақы|айлык|маош|工资|वेतन|월급|給料|gaji
reja|plan|план|plan|жоспар|план|нақша|计划|योजना|계획|計画|rencana
muammo|problem|проблема|sorun|мәселе|көйгөй|мушкилӣ|难题|समस्या|문제|問題|masalah
bayram|holiday|праздник|bayram|мереке|майрам|ид|节日|त्योहार|명절|祝日|hari raya
bir|one|один|bir|бір|бир|як|一|एक|하나|一|satu
ikki|two|два|iki|екі|эки|ду|二|दो|둘|二|dua
uch|three|три|üç|үш|үч|се|三|तीन|셋|三|tiga
to'rt|four|четыре|dört|төрт|төрт|чор|四|चार|넷|四|empat
besh|five|пять|beş|бес|беш|панҷ|五|पाँच|다섯|五|lima
o'n|ten|десять|on|он|он|даҳ|十|दस|열|十|sepuluh
gapirmoq|to speak|говорить|konuşmak|сөйлеу|сүйлөө|гап задан|说|बोलना|말하다|話す|berbicara
tinglamoq|to listen|слушать|dinlemek|тыңдау|угуу|гӯш кардан|听|सुनना|듣다|聞く|mendengarkan
ko'rmoq|to see|видеть|görmek|көру|көрүү|дидан|看见|देखना|보다|見る|melihat
bilmoq|to know|знать|bilmek|білу|билүү|донистан|知道|जानना|알다|知る|mengetahui
bermoq|to give|давать|vermek|беру|берүү|додан|给|देना|주다|あげる|memberi
kiymoq|to put on|надевать|giymek|кию|кийүү|пӯшидан|穿|पहनना|입다|着る|memakai
sotib olmoq|to buy|покупать|satın almak|сатып алу|сатып алуу|харидан|买|ख़रीदना|사다|買う|membeli
yashamoq|to live|жить|yaşamak|тұру|жашоо|зистан|居住|रहना|살다|住む|tinggal
ishlamoq|to work|работать|çalışmak|жұмыс істеу|иштөө|кор кардан|上班|काम करना|일하다|働く|bekerja
`;
export const GLOSS_LANGS = ['en', 'ru', 'tr', 'kk', 'ky', 'tg', 'zh', 'hi', 'ko', 'ja', 'id'] as const;

const MAP = new Map(RAW.trim().split('\n').map((l) => { const [uz, ...rest] = l.split('|'); return [uz, rest] as const; }));
export const GLOSS_KEYS: readonly string[] = [...MAP.keys()];
const key = (uz: string) => uz.toLowerCase().replace(/[‘’ʻʼ`]/g, "'").trim();

/** So'zning ma'nosi foydalanuvchi tilida. Lug'atda bo'lmasa — null (bunday so'z o'yinga kirmaydi). */
export function gloss(uz: string, lang: string): string | null {
  if (lang === 'uz') return uz;
  const i = (GLOSS_LANGS as readonly string[]).indexOf(lang);
  return i < 0 ? null : MAP.get(key(uz))?.[i] ?? null;
}

/** Ovozli o'yinga kirmaydi: aniqlagich sonni raqam qilib yozadi. */
export const NUMBERS = new Set(['bir', 'ikki', 'uch', "to'rt", 'besh', "o'n"]);
