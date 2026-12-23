# Voilà!: yangi ko'rinish va 3D Vivi

Branch: `feature/premium-voila`. Serverga chiqarilmagan.

## Audit (ishdan oldin)

- **Nima qiladi:** o'zbek tilida so'zlashuvchilarga fransuz tilini o'rgatadi (A1 dan C2 gacha 50 bo'lim), AI ustoz Vivi, turnir, Super obuna, Android qobiq, Telegram Mini App.
- **Tuzilma:** Vite + React 18 + TypeScript (`src/`), Node 22 server va SQLite (`server/`), PWA, Railway.
- **Topilgan kamchiliklar:** ko'rinish 9 ta ustma-ust CSS faylda va `!important` larda; maskot 2D SVG; suhbatlar tarixi bitta oqimda; parolni tiklash va ma'lumotni yuklab olish yo'q; Super taklifida narx kodga yozib qo'yilgan (49 000) va serverdagi narxdan farq qilgan; kutilmagan xatoda oq ekran.
- **Saqlandi:** hisoblar, baza, darslar, to'lov, reklama, Telegram, PIN va biometriya, 12 til.

## Nima qo'shildi

| Soha | O'zgarish |
|---|---|
| Ko'rinish | `src/design/`: bitta ranglar tizimi, kunduzgi va tungi rejim, metro xaritasidek dars yo'li, suzuvchi pastki panel, barcha sahifalar |
| 3D Vivi | `src/mascot3d/`: 55 emotsiya, 7 libos, 1,7 MB GLB, suyak va yuz morflari, ko'z kuzatishi, ovozga mos og'iz |
| AI chat | bir nechta suhbat, qidirish, nomlash, o'chirish, Markdown, nusxalash, qayta javob, to'xtatish, baho, ovoz bilan yozish |
| Qidiruv | darslar, so'zlar va bo'limlar bo'yicha bitta oyna |
| Hisob | parol almashtirish va tiklash, boshqa qurilmalardan chiqish, ma'lumotni JSON qilib olish, bugungi AI hisobi |
| Mukofot | Vivi garderobi: liboslar faqat o'quv natijasi bilan ochiladi |
| Barqarorlik | xato sahifasi, ochilish ekrani, kuchsiz telefon darajalari (`src/engine/perf.ts`) |
| Studiya | `#/studio`: barcha emotsiya, libos, tezlik, fon, o'tish va GLB ichini ko'rish |

## Baza

Ikki yangi jadval, eskilariga tegilmagan: `password_resets` (kod faqat xesh ko'rinishida, 15 daqiqa) va `reply_votes` (matnsiz, faqat ovoz).

## Sozlamalar

Yangi, ixtiyoriy: `RESEND_API_KEY`, `MAIL_FROM`. Berilmasa parolni tiklash tugmasi ko'rinmaydi. Qolganlari `.env.example` da, o'zgarmagan. AI kaliti bo'lmasa chat buni ochiq aytadi, soxta javob bermaydi.

## Vivi'ni ishlatish

```tsx
import { mascot, Mascot3D } from './mascot3d';
mascot.emit('correct');                 // haqiqiy voqea → emotsiya va gap (events.ts)
<Mascot3D emotion="auto" size={160} />  // umumiy holatni ko'rsatadi
<Mascot3D emotion="proud" size={96} />  // aniq emotsiya
```

- Voqea → emotsiya faqat `events.ts` da. Tasodifiy tanlov yo'q.
- Ishora bir marta o'ynaydi va Vivi tinchlanadi; faqat o'ylash, tinglash, gapirish kabi holatlar davom etadi.
- 56 px dan kichik joyda, sekin internetda, «kamroq harakat» da va kuchsiz telefonda rasm (webp) ko'rinadi.
- Bitta sahifada bitta WebGL oynasi ishlaydi; ekrandan chiqqan Vivi chizilmaydi.

## Chiqarish

`npm ci && npm run build && npm test`, keyin PR `main` ga qo'shiladi, Railway o'zi quradi. Baza ko'chirish shart emas: jadvallar ishga tushganda yaratiladi. Orqaga qaytarish: oldingi deploy.

## Cheklovlar

- Model kod bilan yaratilgan, Blender loyihasi yo'q. Rasmda ko'rinmagan orqa tomoni taxminiy, shuning uchun to'liq aylantirilmaydi. Kino darajasidagi mo'yna uchun Blender'da: orqa ko'rinishli referens, retopologiya, mo'yna kartalari, og'iz ichi va til kerak.
- Parolni tiklash xati Resend kaliti berilgandan keyin ishlaydi; haqiqiy xat bilan sinalmagan.
- Haqiqiy iPhone va arzon Android'da sinalmagan, faqat Chromium'da.
- Ilova haqidagi videolarda hali eski 2D Vivi.

## Ko'rinish

![Kunduzgi](premium/kunduzgi.jpg)
![Tungi](premium/tungi.jpg)
![55 emotsiya](premium/emotsiyalar.jpg)
