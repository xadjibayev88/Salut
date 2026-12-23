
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
