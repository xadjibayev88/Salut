# Baza zaxirasi

Har kecha 03:00 (Toshkent) dan keyin server bazadan nusxa oladi, butunligini tekshiradi, shifrlaydi va Telegram'dagi birinchi admin chatiga `voila-YYYY-MM-DD.vlbk` nomi bilan yuboradi. Fayl 45 MB dan oshsa `.01`, `.02` … bo'laklarga bo'linadi. Yuborilmasa, chatga ogohlantirish keladi va server har soatda qayta urinadi.

**Parol:** Railway → Voilà → Variables → `BACKUP_PASSWORD`. Uni Railway'dan tashqarida ham saqlang: parolsiz zaxirani hech kim ocha olmaydi. Parol almashtirilsa, eski fayllar eski parol bilan ochiladi.

## Tiklash

1. Telegram'dan faylni (bo'lak bo'lsa, hammasini) yuklab oling.
2. Loyiha papkasida:
   ```
   BACKUP_PASSWORD='parol' node server/restore-backup.ts tiklangan.db voila-2026-12-22.vlbk
   ```
   Buyruq foydalanuvchilar sonini va baza butunligini ko'rsatadi, mavjud faylni ustidan yozmaydi.
3. Server to'xtatilgan holatda faylni diskka `/data/salut.db` qilib qo'ying, eski `salut.db-wal` va `salut.db-shm` ni olib tashlang (avval eskisidan nusxa saqlang), so'ng serverni ishga tushiring.

Ovoz keshi (`/data/say`) zaxiraga kirmaydi: u o'zi qayta yaratiladi.
