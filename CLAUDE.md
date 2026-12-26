
## Video va animatsiya

Before designing, generating or animating anything, read MOTION.md in full.

Every colour, font, timing and motion value comes from that file.

The file sets the look, not the ambition. When I say go all out, go all out.

If something I ask for is not covered there, ask me rather than choosing for yourself.

When you have finished, check your own frames against MOTION.md, fix what fails, and only then show me.
- **Dizayn — «Vivi metrosi» (egasi 2026-12-23)**: `src/design/` (`tokens` → `base` → `shell` → sahifalar → `scenes` → `mascot` → `motion`), eski CSS past qatlamda (`@layer eski.*`), unga yangi qoida yozilmaydi. Rang va vaqt faqat `tokens.css` dan. Batafsil: `docs/PREMIUM-VOILA.md`.
- **3D Vivi**: `src/mascot3d/`. Voqea → emotsiya faqat `events.ts` da (`mascot.emit('correct')`), tasodifiy tanlov yo'q; ishora tugagach tinch turadi; bir ekranda bitta katta Vivi (`data-mascot-hero`). Model manbasi: `tools/mascot3d/README.md`.
- **Yil yakuni va reytingda ko'tarilish (2026-12-23, naqsh: 21ar/open-ui)**: `components/YearStory.tsx` + `engine/year.ts` (10-dekabr – 15-yanvar, faqat foydalanuvchining o'z yozuvlari; 3 kundan kam bo'lsa chiqmaydi), `engine/climb.ts` (`useClimb`: o'z qatori ko'ringanda eski o'rindan yangisiga siljiydi). Ko'rinish: `design/year.css`.
- **3D buyumlar va sovg'a qutisi (2026-12-23)**: hammasi `tools/hud3d/scene.js` da chiziladi → `public/hud/`. Sahifada faqat `Item3D` (`components/Item3D.tsx`) va `GiftStill`/`GiftOpen` (`components/GiftBox.tsx`); ko'rinish `design/gift.css`. Quti bir marta ochiladi va tinch turadi.
- **Tugma harakati va interfeys ovozi (2026-12-23)**: hammasi ikki faylda — `src/engine/press.ts` (bosish, to'lqin, tebranish) va `src/engine/uisound.ts` (qaysi element → qaysi ovoz, `public/sfx/ui/`). CSS'da `:active { transform }` yozilmaydi; jim turishi kerak bo'lgan joyga `data-sfx="off"`. Sozlama qatorlari faqat `components/Setting.tsx` + `design/settings.css`.
- **Seriyani saqlash (2026-12-23)**: do'stlar va umumiy seriya — `server/friends.ts` + `friend-routes.ts`, `src/engine/friends.ts`, `components/Friends.tsx` (do'stga faqat ism, avatar va seriya ko'rinadi); soyabon, tiklash, klub va qaytish sahnalari — `components/StreakScenes.tsx`, hisob `engine/game.ts`. Kechki bot eslatmasi — `server/retention.ts`, `server/saver.ts` (matnlar almashib turadi); o'chirish Profilda (`ReminderSetting`).
- **Standart til — English (2026-12-23)**: yangi foydalanuvchiga ingliz tili (`src/i18n/choose.ts`), eski foydalanuvchi tili o'zgarmaydi. Yangi matndan keyin `node scripts/i18n-extract.mjs` va 11 tilga tarjima; AI ustozning birinchi gapi — `src/data/greet.ts`.
- **Ovozli suhbat (2026-12-24)**: `screens/voice/TalkScreen.tsx` + `engine/voice/` + `design/call.css`; maskot — `components/TalkMascot.tsx` (og'iz ovozdan: `engine/voice/level.ts`), xarakterlar ovozi va uslubi — `server/personas.ts`, tahlil — `FeedbackView.tsx`. Balandlik — `engine/voice/volume.ts` + `VolumeKey.tsx` (Android'da mikrofon ochiqligida telefon tugmasi ustoz ovoziga ta'sir qilmaydi, sozlagichni olib tashlamang); suhbat doim ovozli salom bilan boshlanadi.
- **Ulashish (2026-12-24)**: faqat `engine/share.ts` (`openShare`, `shareText`) + `components/ShareSheet.tsx` + `server/share.ts`; Telegram ichida `navigator.share` ishlamaydi, shuning uchun rasm serverga vaqtincha qo'yilib, tayyor xabar/hikoya/yuklab olish ishlatiladi.
- **Profil sozlamalari**: hammasi bitta `Folder.set-all` ichida; yangi sozlama ham shu yerga.
- **O'yinlar (2026-12-24)**: `src/arcade/` — 5 o'yin (Yo'lak poygasi, So'z yomg'iri, Mavzu charxi, Uyqu buluti, Bahs ringi) va `Hub.tsx`; qoidalar `core.ts`, so'z ma'nolari 11 tilda `gloss.ts`, ilovaga xos hamma narsa faqat `host.tsx` da (qolgan fayllar uch ilovada bir xil). Ko'rinish `design/games.css`, 3D rasmlar `tools/arcade3d/` → `public/arcade/` (kartadagi maskot: `buddy.cjs`). XP va kunlik chegara `engine/gamexp.ts`. Ovoz saqlanmaydi, rekord faqat haqiqiy natijadan.
- **Suhbatdagi tuyg'u (2026-12-24)**: har javobning tuyg'usi `ViviCue.face` (16 ta, `shared/vivi-cue.ts`) — maskot yuzi, orqadagi shakl (`components/MoodAura.tsx`), fon rangi (`design/call.css` `[data-mood]`) va ovoz ohangi shundan olinadi; tinglayotganda ham keyingi javobgacha saqlanadi. Qachon qaysi tuyg'u, tushunish va javob qoidalari — faqat `server/talk-guide.ts` (chat, ovozli va jonli rejim uchun bitta). Model tuyg'u bermasa — `shared/mood.ts`. Yuzlar: `events.ts` dagi `TALK_MOOD` (62 klip GLB). Aloqa uzilsa javobsiz savol o'zi qayta yuboriladi (`live.ts` `resend`).
- **Xotira — FSRS (2026-12-25)**: `engine/memory.ts` (ts-fsrs) — har so'zning barqarorligi `WordStat.st/df/due`, `strength` faqat daraja (0–5). «Aqlli takrorlash» avval muddati kelgan so'zlarni oladi; 7 kunlik reja — `components/MemoryPlan.tsx`.
- **Bot kartasi (2026-12-25)**: kechki eslatma «Kun so'zi» rasmi bilan boradi — `server/wordcard.ts` (resvg) + `server/card/`; so'z yoki shrift o'zgarsa `node scripts/cards/words.cjs`, keyin `python3 scripts/cards/fonts.py <shriftlar>`. O'chirish: `WORD_CARDS=0`.
- **Yangi versiya chiqqanda**: ochiq ilova eski sahifa faylini topolmasa `engine/chunk.ts` uni bir marta o'zi yangilaydi (`PaneGuard`).
- **Birinchi ekran tezligi (2026-12-25)**: og'ir narsa (3D dvigatel, belgi lentalari, tantana ovozlari, boshqa sahifalar kodi) faqat `whenCalm()` (`engine/calm.ts`) orqali yuklanadi; trafik tejash rejimi — `thrifty()`.
- **Maskot maqtovi (2026-12-25)**: dars tugaganda o'rganilayotgan tilda ovoz bilan aytadi — so'zlar va vaqti `engine/praise.ts` da, ovoz sozlamasi o'chiq bo'lsa jim.
- **Kurs matni alohida faylda (2026-12-25)**: `data/course-split.mjs` + `vite.config.ts` dagi `voila-course-split` — birinchi bo'limlar asosiy faylda, qolgani keyin yuklanadi. Dars matnini doim `courseContent`/`useCourseContent` (`data/course-content.ts`) orqali oling.
