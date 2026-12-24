# Vivi 3D: modelni qayta yaratish

`src/mascot3d/models/vivi.glb` shu papkadagi kod bilan yaratilgan (Blender loyihasi yo'q). Yuz va mo'yna egasi bergan rasmdan olingan, shuning uchun old va yon ko'rinish rasmga mos; orqa tomoni rasmda yo'q, ilova maskotni orqaga burmaydi.

| Fayl | Vazifasi |
|---|---|
| `manba/vivi.py`, `kit.py`, `arms.py` | tana, quloq, dum, qo'l va suyaklar |
| `manba/n/feat.py` | ko'z, og'iz, qosh va yuz morflari |
| `manba/n/emo.py` | 62 emotsiya (so‘nggi 6 tasi — suhbatdagi tuyg‘ular): har kadr uchun suyak va yuz qiymatlari |
| `manba/n/buyum.py` | buyumlar va liboslar |
| `manba/n/glb2.py` | GLB yozuvchi |
| `manba/n/gt/pack.mjs` | siqish (meshopt, webp) |
| `posters.cjs`, `icon.cjs` | zaxira rasmlar va ilova belgisi |

```bash
cd tools/mascot3d/manba
pip install numpy scipy pillow
python3 n/glb2.py v                      # → n/vivi.raw.glb (bitta klip: --faqat happy)
npm i --prefix n/gt @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
node n/gt/pack.mjs n/vivi.raw.glb ../../../src/mascot3d/models/vivi.glb .34 1536 v
# posterlar: npx vite --port 5199, keyin node tools/mascot3d/posters.cjs va node tools/mascot3d/icon.cjs
```

Yangi emotsiya qo'shilsa: `emo.py` ga klip, `src/mascot3d/emotions.json` ga qator, poster. `src/mascot3d/mascot3d.test.ts` uchalasi mosligini tekshiradi.

## Kuchsiz telefon uchun lablar (`lips.cjs`)

Jonli model ishlamaydigan telefonda afisha ustiga og'iz shakllari chiziladi: `node tools/mascot3d/lips.cjs` → `src/mascot3d/lips.webp` + `lips.json`. Ko'rsatish: `src/mascot3d/lips.ts` (ovozga qarab).
