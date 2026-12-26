---
name: deploy
description: Voilà'ni serverga (Railway) chiqarish tartibi. Kod o'zgarishi tayyor bo'lganda, «chiqar», «deploy» deyilganda ishlatiladi.
---
# Voilà'ni chiqarish

1. Tekshiruv: `npm run typecheck && npm run build`. Sinov fayllari repoda qolmasin.
2. Commit, `git push origin main` (repo `xadjibayev88/Salut`).
3. Server (2026-12-25 dan) tayyor rasmni ishlatadi: push'dan keyin GitHub Actions'dagi «Voilà image» (`image.yml`) `ghcr.io/xadjibayev88/voila:latest` ni yig'adi. U tugagach Railway'da `set-variables` bilan `DEPLOY_REV=<commit>` qo'ying (skipDeploys'siz) — project `464af756-b50f-4b9d-85e8-855a4f8b128b`, service `734a2845-ed81-48fe-bd97-43b1f4d4eacb`, environment `20ea8ed0-2195-49ce-aa27-deaf63de2149`. Faqat push yoki `redeploy` yetmaydi.
4. 1–3 daqiqadan keyin `list-deployments` (limit 1) bilan holat `SUCCESS` ni tekshiring. Jonli sayt: voila-fr.up.railway.app.
