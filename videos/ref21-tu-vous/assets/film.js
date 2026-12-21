// Voilà! — «Tu yoki Vous?» · ref-21 (Shazam × lyric) uslubi · FORMULA-8 tartibi · seek-safe GSAP timeline.
(function () {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
  const fx = (n, t, g = 1) => OM.sfx(n, Math.max(0, t), { gain: g });
  OM.music({ src: 'assets/city-groove.mp3', start: 0 });

  const B = [0, 2.4, 9, 15, 17, 23, 25, 31, 36.5]; // 8 blok chegaralari
  const END = B[8];
  const S = ['#s1', '#s2', '#s3', '#s4', '#s5', '#s6', '#s7', '#s8', '#s9'];
  const AT = [0, 2.4, 5.0, 9, 15, 17, 23, 25, 31, END];

  // fon nurlari doim suzadi
  tl.fromTo('#g1', { x: 0, y: 0 }, { x: 380, y: 700, duration: END, ease: 'sine.inOut' }, 0)
    .fromTo('#g2', { x: 0, y: 0 }, { x: -420, y: -600, duration: END, ease: 'sine.inOut' }, 0)
    .fromTo('#g3', { x: 0, y: 0 }, { x: 300, y: -400, duration: END, ease: 'sine.inOut' }, 0);

  // 8 bo'lakli progress
  const bar = $('#bar');
  for (let i = 0; i < 8; i++) { const e = document.createElement('i'); e.innerHTML = '<b></b>'; bar.appendChild(e); }
  $$('#bar b').forEach((b, i) => tl.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: B[i + 1] - B[i], ease: 'none' }, B[i]));

  // sahnalar: zarbda kesish + kamera kirishi (crossfade yo'q)
  S.forEach((id, i) => {
    tl.set(id, { opacity: 1 }, AT[i]);
    if (i < S.length - 1) tl.set(id, { opacity: 0 }, AT[i + 1]);
    if (i) tl.fromTo(id, { scale: 1.12, filter: 'blur(14px)' }, { scale: 1, filter: 'blur(0px)', duration: .55 }, AT[i]);
    if (i) fx(i % 2 ? 'whip' : 'whoosh', AT[i] - .05, .55);
  });

  // subtitr tabletkasi (2–3 so'z)
  const pill = $('#pill');
  const caps = [[.3, 'Tu yoki <u>Vous?</u>'], [2.6, '<u>Vivi</u> yordam beradi'], [5.2, '«sen» va <u>«Siz»</u>'], [9.2, '<u>Tu</u> — yaqinlarga'],
    [15.1, 'Eng qizig\'i <u>oldinda</u>'], [17.2, '<u>Vous</u> — hurmat'], [23.1, 'Oxirgisi <u>nozik</u>'], [25.2, '<u>«sen»</u>ga o\'tish'], ];
  tl.to(pill, { opacity: 0, y: 30, duration: .3, ease: 'power2.out' }, 31);
  tl.fromTo(pill, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .4 }, .3);
  caps.forEach(([t, h]) => tl.set(pill, { innerHTML: h }, t).fromTo(pill, { scale: .92 }, { scale: 1, duration: .35, immediateRender: false }, t));

  // 1. tomchi → savol (ref-21 ochilishi)
  tl.fromTo('#s1 .drop', { scale: .2, borderRadius: '50%', rotation: -20 }, { scale: 1, rotation: 0, duration: .6 }, 0)
    .to('#s1 .drop', { scaleX: 2.4, scaleY: .2, opacity: 0, duration: .45, ease: 'power3.in' }, .55)
    .fromTo('#s1 .w', { y: 60, opacity: 0, filter: 'blur(14px)' }, { y: 0, opacity: 1, filter: 'blur(0px)', duration: .5, stagger: .28 }, .7)
    .fromTo('#s1 .q', { scale: 1 }, { scale: 1.06, duration: 2.4, ease: 'none' }, 0)
    .fromTo('#s1 .hl', { scale: 1 }, { scale: 1.18, duration: .3, yoyo: true, repeat: 1, ease: 'power2.out', immediateRender: false }, 1.35);
  fx('pop', .05, .7); fx('pop', .98, .5); fx('click', 1.3, .6);

  // 2. dock + kursor bosadi
  const a2 = 2.4;
  tl.fromTo('#s2 .dock', { y: 320, opacity: 0 }, { y: 0, opacity: 1, duration: .55 }, a2)
    .fromTo('#s2 .ic', { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .07 }, a2 + .1)
    .fromTo('#s2 .dock', { rotationX: 0 }, { rotationX: 8, duration: 2.6, ease: 'none' }, a2)
    .fromTo('#s2 .cap', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .45 }, a2 + .5)
    .fromTo('#s2 .dock', { scale: 1 }, { scale: 1.3, duration: 2.6, ease: 'power1.in', immediateRender: false }, a2)
    .fromTo('#s2 .hills', { y: 0 }, { y: 160, duration: 2.6, ease: 'none' }, a2)
    .fromTo('#s2 .cap', { y: 0 }, { y: 80, duration: 2.6, ease: 'none', immediateRender: false }, a2 + .95)
    .fromTo('#s2 .cur', { x: 420, y: 700, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 1.2, ease: 'power2.inOut' }, a2 + .4)
    .to('#s2 .cur', { opacity: 0, duration: .2, ease: 'power2.out' }, a2 + 1.9)
    .fromTo('#s2 .vo', { scale: 1 }, { scale: .9, duration: .09, yoyo: true, repeat: 1, ease: 'power1.inOut', immediateRender: false }, a2 + 1.6)
    .to('#s2 .vo', { scale: 9, borderRadius: 0, duration: .7, ease: 'power3.in' }, a2 + 1.9)
    .to('#s2 .dock .ic:not(.vo)', { opacity: 0, duration: .3, ease: 'power3.in' }, a2 + 1.9);
  fx('click', a2 + 1.6, .9);

  // 3. tinglash halqalari + natija kartasi
  const a3 = 5.0;
  $$('#s3 .rings i').forEach((r, i) => tl.fromTo(r, { scale: .7, opacity: .9 }, { scale: 2.6, opacity: 0, duration: 1.6, ease: 'power1.out', repeat: 1, immediateRender: false }, a3 + i * .4));
  tl.fromTo('#s3 .orb', { scale: .6 }, { scale: 1, duration: .6 }, a3)
    .fromTo('#s3 .orb', { y: 0 }, { y: -26, duration: .9, yoyo: true, repeat: 3, ease: 'sine.inOut', immediateRender: false }, a3 + .6)
    .fromTo('#s3 .lis', { opacity: 0 }, { opacity: 1, duration: .4 }, a3 + .3);
  $$('#s3 .eq b').forEach((b, i) => tl.fromTo(b, { scaleY: .3 }, { scaleY: 1, duration: .22, yoyo: true, repeat: 11, ease: 'sine.inOut', immediateRender: false }, a3 + .3 + i * .08));
  tl.fromTo('#s3 .card', { y: 300, opacity: 0, rotationX: 30 }, { y: 0, opacity: 1, rotationX: 0, duration: .7 }, a3 + 2.1)
    .fromTo('#s3 .card .fr', { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: .5 }, a3 + 2.4)
    .fromTo('#s3 .card .tr', { opacity: 0 }, { opacity: 1, duration: .4 }, a3 + 2.8);
  fx('chime', a3 + .2, .5); fx('ding', a3 + 2.1, .6);

  // 4/6. lyric: 3D egilgan, so'zma-so'z faollashadi, doim suzadi
  const lyric = (id, a, dur) => {
    const ps = $$(id + ' p');
    tl.fromTo(id + ' .lines', { y: 220 }, { y: -ps.length * 90 + 160, duration: dur, ease: 'none' }, a)
      .fromTo(id + ' .blurbg span', { scale: 1.1, x: -60 }, { scale: 1.25, x: 60, duration: dur, ease: 'none' }, a);
    ps.forEach((p, i) => {
      const t = a + .25 + i * ((dur - .9) / ps.length);
      tl.fromTo(p, { opacity: .22, x: -50, filter: 'blur(10px)' }, { opacity: 1, x: 0, filter: 'blur(0px)', duration: .45 }, t)
        .to(p, { opacity: .32, duration: .4, ease: 'power2.out' }, t + (dur - .9) / ps.length + .2);
      fx(i ? 'pop' : 'click', t, .35);
    });
  };
  lyric('#s4', 9, 6);
  lyric('#s6', 17, 6);

  // 5/7. harf aralashuvi (ref-21 glitch so'zi o'rniga — shovqinsiz)
  const GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&?';
  const scramble = (id, a) => {
    const el = $(id + ' .scr'); const target = el.dataset.text; const o = { p: 0 };
    tl.fromTo(o, { p: 0 }, { p: 1, duration: 1.1, ease: 'none', onUpdate() {
      const n = Math.floor(o.p * target.length); const f = Math.floor(tl.time() * 30);
      el.textContent = [...target].map((c, i) => (i < n || c === ' ' || c === '…') ? c : GL[(i * 7 + f * 13) % GL.length]).join('');
    } }, a + .05);
    tl.fromTo(id + ' .scr', { scale: 1.1, letterSpacing: '.12em' }, { scale: 1, letterSpacing: '.02em', duration: 1.2 }, a)
      .fromTo(id + ' .scr', { y: 0 }, { y: -40, duration: 2, ease: 'none', immediateRender: false }, a)
      .fromTo(id + ' .sub', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .45 }, a + .9);
    fx('type', a + .1, .5);
  };
  scramble('#s5', 15); scramble('#s7', 23);

  // 8. chat
  const a8 = 25;
  tl.fromTo('#s8 .num, #s8 .ttl', { y: -60, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .1 }, a8 + .1)
    .fromTo('#s8 .bub.l', { scale: .5, opacity: 0, transformOrigin: '0% 100%' }, { scale: 1, opacity: 1, duration: .5 }, a8 + .7)
    .fromTo('#s8 .tpill', { x: -80, opacity: 0 }, { x: 0, opacity: 1, duration: .45 }, a8 + 1.6)
    .fromTo('#s8 .bub.r', { scale: .5, opacity: 0, transformOrigin: '100% 100%' }, { scale: 1, opacity: 1, duration: .5 }, a8 + 2.6)
    .fromTo('#s8 .note', { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: .5 }, a8 + 3.6)
    .fromTo('#s8 .bub, #s8 .tpill, #s8 .note', { y: 0 }, { y: -70, duration: 6, ease: 'none', immediateRender: false }, a8);
  fx('pop', a8 + .7, .7); fx('click', a8 + 1.6, .5); fx('pop', a8 + 2.6, .7); fx('chime', a8 + 3.6, .4);

  // 9. yakun: halqalar logoga yig'iladi, kursor obuna → layk → saqlash
  const a9 = 31; const cur = '#s9 .cur';
  $$('#s9 .rings i').forEach((r, i) => tl.fromTo(r, { scale: 2.8, opacity: 0 }, { scale: .9, opacity: .8, duration: .7, ease: 'power3.out' }, a9 + i * .1)
    .to(r, { scale: 2.2, opacity: 0, duration: 1.6, ease: 'power1.out', repeat: 2 }, a9 + .9 + i * .3));
  tl.fromTo('#s9 .logo', { scale: .3, rotation: -30, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: .7 }, a9 + .35)
    .fromTo('#s9 .logo', { y: 0 }, { y: -20, duration: .9, yoyo: true, repeat: 5, ease: 'sine.inOut', immediateRender: false }, a9 + 1)
    .fromTo('#s9 .name', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .5 }, a9 + .6)
    .fromTo('#s9 .btn, #s9 .tg', { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: .45, stagger: .12 }, a9 + .9)
    .fromTo(cur, { x: 300, y: 500, opacity: 0 }, { x: 0, y: -170, opacity: 1, duration: .6, ease: 'power3.out' }, a9 + 1.5)
    .fromTo('#s9 .sub', { scale: 1 }, { scale: .95, duration: .08, yoyo: true, repeat: 1, ease: 'power1.inOut', immediateRender: false }, a9 + 2.15)
    .set('#s9 .sub', { textContent: "Obuna bo'ldingiz ✓" }, a9 + 2.25)
    .to(cur, { y: -20, duration: .4, ease: 'power3.inOut' }, a9 + 2.45)
    .fromTo('#s9 .like svg', { scale: 1 }, { scale: 1.4, duration: .16, yoyo: true, repeat: 1, ease: 'power2.out', immediateRender: false }, a9 + 2.9)
    .to(cur, { y: 230, duration: .45, ease: 'power3.inOut' }, a9 + 3.2)
    .fromTo('#s9 .save', { scale: 1 }, { scale: .95, duration: .08, yoyo: true, repeat: 1, ease: 'power1.inOut', immediateRender: false }, a9 + 3.7)
    .set('#s9 .save', { textContent: 'Saqlandi ✓' }, a9 + 3.8)
    .fromTo('#s9 .save', { boxShadow: '0 0 0 0 rgba(255,143,208,.6)' }, { boxShadow: '0 0 0 40px rgba(255,143,208,0)', duration: .7, ease: 'power2.out' }, a9 + 3.8)
    .to({}, { duration: .01 }, END);
  fx('chime', a9 + .3, .7); fx('click', a9 + 2.15, .8); fx('pop', a9 + 2.9, .8); fx('click', a9 + 3.7, .8); fx('ding', a9 + 3.8, .6);

  window.__timelines['film'] = tl;
})();
