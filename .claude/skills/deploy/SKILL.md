---
name: deploy
description: Voilà'ni serverga (Railway) chiqarish tartibi. Kod o'zgarishi tayyor bo'lganda, «chiqar», «deploy» deyilganda ishlatiladi.
---
# Voilà'ni chiqarish

1. Tekshiruv: `npm run typecheck && npm run build`. Sinov fayllari repoda qolmasin.
2. Commit, `git push origin main` (repo `xadjibayev88/Salut`).
3. **Avtomatik yangilanish (webhook) 2026-12-18 dan beri ishlamaydi.** Push'dan keyin Railway 2-akkauntida qo'lda ishga tushiring:
   `mcp__Railway_603e9939__connect-service-source` — project `593b1ee4-6375-44de-ba6f-ca401c3b4dc2`, service `aac7ec70-dfa6-46e6-9d61-d72cfe473540`, repo `xadjibayev88/Salut`, branch `main`.
4. 2–3 daqiqadan keyin `mcp__Railway_603e9939__list-deployments` (limit 1) bilan holat `SUCCESS` ni tekshiring. Jonli sayt: voila-fr.up.railway.app.
