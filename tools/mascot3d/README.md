# Vivi va Safar — 3D maskotlar

Etalon: `manba/ref.png`. Modellar shu rasmdan qurilgan, dizayn o'zgartirilmagan.

- `vivi.glb`, `safar.glb` — to'liq; `*-lite.glb` — ilova va brauzer uchun yengilroq.
- Har birida bitta skelet va 12 klip (klip nomi = emotsiya nomi, masalan `salom`, `galaba`).
- `manba/` — quvur: etalon kesmasi -> Hunyuan3D shakli -> kameraga moslash (`reg.py`, `fit.py`) -> tekstura (`vtex.py`, `stex.py`) -> yuzlar (`vface.py`, `sface.py`) -> skelet va pozalar (`vivi.py`, `safar.py`, `arms.py`) -> Blender render (`vanim.py`, `sanim.py`) -> eksport (`glb.py`).

Cheklovlar: rasmda orqa tomon ko'rinmaydi, u taxminan to'ldirilgan. Shakl Hunyuan3D bilan olingan: uning
litsenziyasi Yevropa Ittifoqi, Buyuk Britaniya va Janubiy Koreyada amal qilmaydi.
