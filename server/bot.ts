// Voilà Telegram to'lov boti: tariflar → karta raqami → chek (rasm/PDF) → admin ✅/❌ → Super faollashadi.
// Long polling (webhook shart emas). Faqat TELEGRAM_BOT_TOKEN bo'lsa ishga tushadi.
// Hisob bog'lash: ilovadagi «Telegram orqali to'lash» → t.me/<bot>?start=pay_<kod> (kod 30 daqiqa amal qiladi).
// Kodsiz kirgan foydalanuvchi uchun Telegram hisobi ochiladi (ilovaga «Telegram bilan kirish» orqali shu hisob bilan kiradi).
import { randomBytes } from 'node:crypto';
import { backupDue, backupPassword, sendBackup } from './backup.ts';
import { db } from './db.ts';
import { decideReview } from './social.ts';
import { collectStats, dashOf, dayOf, fetchPeerStats, saveDash, statsText } from './stats.ts';
import { confirmTgLogin, tgLoginStatus } from './tglogin.ts';
import { getUser, upsertSocialUser } from './accounts.ts';
import { cardBrand, groupCardNumber } from '../src/shared/card.ts';
import { broadcastOpen, broadcastTargets, hikeBroadcasts, leftText, markBroadcast, markBroadcastBlocked } from './hike.ts';
import { cleanCode } from './friends.ts';
import { dueFriendHelp, dueReminders, markBlocked, markSent, markTold, reachable, setReminderOptOut } from './retention.ts';
import { callText } from './saver.ts';
import { PLANS, hikeAt, hikeActive, activePlan, toUsd, usdRate, createCardOrder, createOrder, decideOrder, oldPriceUzs, onGrant, plansPayload, priceUzs, providers, visiblePlans, type PlanId } from './billing.ts';
import { sendCard } from './wordcard.ts';

type Tg = (method: string, body: Record<string, unknown>) => Promise<any>;
type From = { id: number; first_name?: string; last_name?: string; username?: string };

const env = (k: string) => (process.env[k] ?? '').trim();
const som = (n: number) => n.toLocaleString('ru-RU').replace(/ /g, ' ');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const BRAND = 'Voilà!';
const appUrl = () => env('PUBLIC_URL') || 'https://voila-fr.up.railway.app';

// ---------- Hisob bog'lash ----------

/** Ilova uchun bir martalik bog'lash kodi. */
export function createLinkCode(userId: string): string {
  const code = randomBytes(9).toString('base64url');
  db().prepare('DELETE FROM tg_links WHERE expires_at < ?').run(Date.now());
  db().prepare('INSERT INTO tg_links (code, user_id, expires_at) VALUES (?, ?, ?)').run(code, userId, Date.now() + 30 * 60_000);
  return code;
}

function linkByCode(code: string, tgId: string): string | null {
  const r = db().prepare('SELECT user_id FROM tg_links WHERE code = ? AND expires_at > ?').get(code, Date.now()) as { user_id: string } | undefined;
  if (!r || !getUser(r.user_id)) return null;
  db().prepare('DELETE FROM tg_links WHERE code = ?').run(code);
  db().prepare('INSERT OR REPLACE INTO identities (provider, subject, user_id) VALUES (?, ?, ?)').run('telegram', tgId, r.user_id);
  return r.user_id;
}

function userOf(from: From): string {
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || 'Telegram';
  return upsertSocialUser('telegram', String(from.id), null, name, null).id;
}

function chatOfUser(userId: string): string | null {
  const r = db().prepare("SELECT subject FROM identities WHERE provider = 'telegram' AND user_id = ?").get(userId) as { subject: string } | undefined;
  return r?.subject ?? null;
}

/** Cheklar yuboriladigan admin chatlari: ADMIN_TELEGRAM_CHAT_ID + ADMIN_EMAILS hisobiga bog'langan Telegramlar. */
/**
 * Cheklar, izohlar va «Tasdiqlash/Rad etish» huquqi kimga boradi.
 * ADMIN_TELEGRAM_CHAT_ID berilgan bo'lsa — FAQAT o'sha ID'lar. Admin hisobiga bog'langan boshqa Telegram
 * akkauntlar hisobga olinmaydi: kimdir admin qurilmasida o'z Telegrami bilan kirsa yoki admin hisobining
 * bog'lash havolasini ochsa, u cheklarni (shaxsiy ma'lumot) olib, ularni tasdiqlay olardi.
 * O'zgaruvchi bo'sh bo'lsa — faqat Google'da tasdiqlangan admin email hisobiga bog'langan Telegram.
 */
export function adminChats(): string[] {
  const explicit = env('ADMIN_TELEGRAM_CHAT_ID').split(',').map((s) => s.trim()).filter(Boolean);
  if (explicit.length) return [...new Set(explicit)];
  const emails = env('ADMIN_EMAILS').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!emails.length) return [];
  const rows = db()
    .prepare("SELECT i.subject, u.email, u.google_sub FROM identities i JOIN users u ON u.id = i.user_id WHERE i.provider = 'telegram'")
    .all() as { subject: string; email: string | null; google_sub: string | null }[];
  return [...new Set(rows.filter((r) => r.google_sub && r.email && emails.includes(r.email.toLowerCase())).map((r) => r.subject))];
}

type Kind = 'card' | 'visa';
const setPlan = (chat: string, plan: `${PlanId}:${Kind}` | null) =>
  db().prepare('INSERT INTO tg_state (chat_id, plan, updated_at) VALUES (?, ?, ?) ON CONFLICT(chat_id) DO UPDATE SET plan = excluded.plan, updated_at = excluded.updated_at').run(chat, plan, Date.now());
function planOf(chat: string): { plan: PlanId; kind: Kind } | null {
  const v = (db().prepare('SELECT plan FROM tg_state WHERE chat_id = ?').get(chat) as { plan: string | null } | undefined)?.plan;
  if (!v) return null;
  const [plan, kind] = v.split(':') as [PlanId, Kind | undefined];
  return plan in PLANS ? { plan, kind: kind === 'visa' ? 'visa' : 'card' } : null;
}

// ---------- Matnlar ----------

const mainKb = () => ({
  inline_keyboard: [
    [{ text: '🚀 Ilovaga kirish (Bepul)', web_app: { url: appUrl() } }],
    [{ text: `💎 Super obuna olish (${som(priceUzs('month'))} so'm)`, callback_data: 'plans' }],
    [{ text: '👤 Mening obunam', callback_data: 'me' }],
  ],
});

/** Kutib olish xabari: og'riqli nuqtalar → yechim → narx → ikki tugma. */
function welcomeText(name: string): string {
  return [
    `Assalomu alaykum, <b>${esc(name)}</b>! 👋`,
    "",
    "Fransuz tilini oylab o'rgansangiz ham, nega hali erkin gapira olmaysiz? 🤔",
    "",
    "Ko'pchilik til o'rganishda eng qimmatli narsasi — <b>VAQTINI</b> yo'qotadi:",
    "❌ Grammatika jadvallarini quruq yodlash bilan soatlab vaqt ketadi;",
    "❌ Yodlangan so'zlar 3 kunda unutiladi, chunki amaliyotda ishlatilmaydi;",
    "❌ Gapirishga kelganda esa sherik yo'q yoki xato qilishdan qo'rquv to'sqinlik qiladi.",
    "",
    "Bizning maqsadimiz — <b>fransuz tilini qiziqarli va vaqtingizni tejaydigan qilish!</b> 🚀",
    "",
    "<b>Voilà!</b> da hammasi yangicha ishlaydi:",
    "",
    "🗺 <b>1. O'yin tariqasidagi darslar — bepul</b>",
    "A1 dan C2 gacha 50 ta liniya: pastdan tepaga boriladigan xarita, yulduzlar, Sirli qutilar, mashq va diktant — so'zlar o'zi yodda qoladi.",
    "",
    "🏆 <b>2. Haftalik turnir</b>",
    "20 kishilik guruhlarda XP yig'ing: Kurtak ligasidan Afsonagacha ko'tariling, kunlik seriyani uzmang 🔥",
    "",
    "🐱 <b>3. Vivi AI — jonli ustoz (Super)</b>",
    "Vivi bilan istalgan mavzuda ovozli va matnli gaplashasiz, Gemini Live'da real vaqtda. U xatolaringizni hazil bilan (ba'zan qattiq 😼) to'g'rilaydi.",
    "",
    "🎭 <b>4. Har xil xarakterlar</b>",
    "Romantik Vivi 💘, qattiqqo'l Professor, hazilkash yoki 18+ «bezori» Vivi — kim bilan o'rganishni o'zingiz tanlaysiz.",
    "",
    "🌐 Ilova 12 tilda: o'zbek, rus, ingliz, qozoq, qirg'iz, tojik, turk va boshqalar.",
    "",
    "Vaqtingizni qadrlang va tilni zamonaviy texnologiyalar bilan oson o'rganing! 💡",
    "",
    `💎 <b>1 oylik to'liq Super imkoniyat</b> — atigi <b>${som(priceUzs('month'))} so'm</b> (bitta kitob narxida).`,
    "",
    "Hoziroq birinchi darsni bepul sinab ko'ring: 👇",
  ].join('\n');
}

function plansText(): string {
  const anchor = plansPayload().anchor;
  const lines = visiblePlans().map((id) => {
    const now = priceUzs(id);
    const old = oldPriceUzs(id);
    const off = old > now ? ` <b>−${Math.round((1 - now / old) * 100)}%</b>` : '';
    const perDay = Math.round(now / PLANS[id].days / 100) * 100;
    return `${id === 'month' ? '🔥' : '▫️'} <b>${PLANS[id].label}</b> — ${old > now ? `<s>${som(old)}</s> ` : ''}<b>${som(now)} so'm</b>${off}\n     ≈ kuniga ${som(perDay)} so'm${id === 'month' ? ' · <i>eng ommabop</i>' : ''}`;
  });
  return [
    '💎 <b>Voilà Super</b> — fransuz tilini Vivi bilan cheksiz o\'rgan!',
    '',
    '🐱 Vivi AI — faqat Super\'da: ovozli va matnli suhbat, xatolar tahlili',
    '⚡ Gemini Live — jonli suhbat, 30 daqiqalik sessiyalar',
    '💬 Cheksiz xabarlar',
    '🐟 Cheksiz baliqcha — xato qilsangiz ham darsdan chiqmaysiz',
    '🚫 Reklamasiz',
    '🔥 Uzilgan seriyani bepul tiklash',
    '',
    `💸 ${esc(anchor.label)}: <s>${som(anchor.uzs)} so'm</s>`,
    '👇 Bizda esa:',
    '',
    ...lines,
    '',
    ...(!hikeActive() && hikeAt() > Date.now() ? [`⏳ <b>18-dekabrdan narxlar 2 barobar oshadi!</b> Hozirgi narxda ulgurib qoling — qoldi: <b>${leftText(hikeAt() - Date.now())}</b>`, ''] : []),
    'Tarifni tanlang:',
  ].join('\n');
}

function plansKb() {
  return { inline_keyboard: [...visiblePlans().map((id) => [{ text: `${id === 'month' ? '🔥 ' : ''}${PLANS[id].label} — ${som(priceUzs(id))} so'm`, callback_data: `plan:${id}` }]), [{ text: '⬅️ Orqaga', callback_data: 'home' }]] };
}

function methodsText(plan: PlanId): string {
  return [`🧾 <b>${PLANS[plan].name}</b>`, `To'lov summasi: <b>${som(priceUzs(plan))} so'm</b>`, '', "To'lov usulini tanlang 👇"].join('\n');
}

/** Payme/Click — tayyor to'lov havolasi (to'lansa Super avtomatik yoqiladi); karta/Visa — chek orqali. */
function methodsKb(plan: PlanId, userId: string) {
  const on = providers();
  const rows: Record<string, unknown>[][] = [];
  for (const p of ['payme', 'click'] as const) {
    if (!on.includes(p)) continue;
    const r = createOrder(userId, plan, p, appUrl());
    if ('payUrl' in r && r.payUrl) rows.push([{ text: p === 'payme' ? '🟦 Payme orqali to\'lash' : '🔵 Click orqali to\'lash', url: r.payUrl }]);
  }
  if (on.includes('card')) rows.push([{ text: '💳 Uzcard / Humo karta', callback_data: `pay:card:${plan}` }]);
  if (on.includes('visa')) rows.push([{ text: '🌍 Visa / Mastercard', callback_data: `pay:visa:${plan}` }]);
  rows.push([{ text: '⬅️ Boshqa tarif', callback_data: 'plans' }]);
  return { inline_keyboard: rows };
}

/** Karta ma'lumoti ilovadagi shisha karta bilan bir xil: 4 talik guruhlar, karta turi, bank, egasi. */
function payText(plan: PlanId, kind: Kind = 'card'): string {
  const c = kind === 'visa' ? plansPayload().visa : plansPayload().card;
  const num = c?.number ? groupCardNumber(c.number) : '—';
  return [
    `🧾 <b>${PLANS[plan].name}</b>`,
    kind === 'visa' ? `To'lov summasi: <b>${'$'}${toUsd(priceUzs(plan))}</b> (${som(priceUzs(plan))} so'm)` : `To'lov summasi: <b>${som(priceUzs(plan))} so'm</b>`,
    ...(kind === 'visa' ? [`<i>Kurs: 1$ = ${som(usdRate())} so'm</i>`] : []),
    '',
    kind === 'visa' ? '🌍 Quyidagi Visa kartaga o\'tkazing:' : '💳 Quyidagi kartaga o\'tkazing:',
    '',
    `<b>${c?.number ? cardBrand(c.number, kind) : 'KARTA'}</b>${c?.bank ? ` · ${esc(c.bank)}` : ''}`,
    `<code>${esc(num)}</code>`,
    ...(c?.owner ? [`👤 ${esc(c.owner)}`] : []),
    '',
    '📋 Raqamni pastdagi tugma bilan nusxalang.',
    '📸 To\'lovdan so\'ng <b>chek rasmini (skrinshot yoki PDF)</b> shu yerga yuboring.',
    '⏱ Admin 5–30 daqiqada tekshiradi va Super avtomatik yoqiladi.',
  ].join('\n');
}

/** «Nusxalash» tugmasi (Telegram copy_text) — raqam bo'sh joysiz nusxalanadi. */
function payKb(plan: PlanId, kind: Kind) {
  const c = kind === 'visa' ? plansPayload().visa : plansPayload().card;
  const digits = (c?.number ?? '').replace(/\D/g, '');
  return {
    inline_keyboard: [
      ...(digits ? [[{ text: `📋 Karta raqamini nusxalash`, copy_text: { text: digits } }]] : []),
      [{ text: '⬅️ Boshqa usul', callback_data: `plan:${plan}` }],
    ],
  };
}

/** Matnli «progress» chizig'i: ▰▰▱ */
const bar = (step: number, of = 3) => '▰'.repeat(step) + '▱'.repeat(of - step);

/** Super yoqilganda Telegram'ning o'rnatilgan 🎉 konfetti effekti (faqat shaxsiy chatlarda). */
export const CONFETTI_EFFECT_ID = '5046509860389126442';

function meText(userId: string): string {
  const p = activePlan(userId);
  const u = getUser(userId);
  if (p.plan === 'free') return `👤 ${esc(u?.name || 'Foydalanuvchi')}\nObuna: <b>bepul</b>\n\nSuper olish uchun «💎 Super tariflari» ni bosing.`;
  return `👤 ${esc(u?.name || 'Foydalanuvchi')}\nObuna: <b>💎 Super</b>\nAmal qiladi: <b>${new Date(p.expiresAt!).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' })}</b> gacha`;
}

/** Faqat admin chatida ko'rinadigan doimiy pastki tugma. */
export const ADMIN_STATS_BUTTON = '📊 Statistika';
export const ADMIN_DASH_BUTTON = '📈 Dashboard';
/** Admin paneli bot ichida Mini App bo'lib ochiladi (faqat admin chatlariga yuboriladi; ma'lumot initData bilan tekshiriladi). */
export const dashboardKb = () => ({ inline_keyboard: [[{ text: '📊 Dashboard ochish', web_app: { url: `${appUrl()}/admin-dashboard.html` } }]] });
/** Pastki doimiy menyu tugmalari (matni bo'yicha ushlanadi). */
export const MENU = {
  app: '🚀 Ilovani ochish',
  plans: '💎 Super tariflar',
  me: '👤 Mening obunam',
  dict: "📖 Lug'at",
  help: '❓ Yordam',
} as const;
const HAS_DICT = false;
/**
 * Pastki doimiy menyu — barcha foydalanuvchilarga bir xil; admin chatida qo'shimcha «📊 Statistika» qatori.
 * «Ilovani ochish» — Mini App tugmasi (web_app), bosilganda ilova Telegram ichida ochiladi.
 */
function menuKb(admin: boolean) {
  const rows: { text: string; web_app?: { url: string } }[][] = [
    [{ text: MENU.app, web_app: { url: appUrl() } }],
    [{ text: MENU.plans }, { text: MENU.me }],
    [{ text: MENU.dict, web_app: { url: `${appUrl()}/#/dict` } }],
  ];
  // GoTopic'dagidek (egasi 2026-12-19): Lug'at ilovada ochiladi, adminga faqat «Dashboard»; «Yordam» va «Statistika» tugmalari yo'q (/help va /stats buyruqlari qoladi).
  if (admin) rows.push([{ text: ADMIN_DASH_BUTTON }]);
  return { keyboard: rows, resize_keyboard: true, is_persistent: true, input_field_placeholder: HAS_DICT ? "So'z yozing yoki menyudan tanlang" : 'Menyudan tanlang' };
}

function helpText(): string {
  return [
    '🐱 <b>Voilà! bot — yordam</b>',
    '',
    '🚀 /start — asosiy menyu va ilovaga kirish',
    "💎 /plans — Super tariflari va to'lov",
    '👤 /me — obunangiz holati',
    '⌨️ /menu — pastki menyu',
    '',
    "💳 To'lov: tarifni tanlang → kartaga o'tkazing → chek rasmini shu yerga yuboring. Admin tekshirgach Super o'zi yoqiladi.",
    '',
    `📸 Instagram: <a href="https://www.instagram.com/voila_ai.uz/">@voila_ai.uz</a> — Reels, darslar va yangiliklar`,
  ].join('\n');
}

// ---------- Bot mantiqi ----------

export function createBot(tg: Tg, download: (fileId: string) => Promise<{ mime: string; data: Buffer } | null>) {
  const send = (chat: string | number, text: string, extra: Record<string, unknown> = {}) =>
    tg('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });

  /** Yangi chekni adminlarga rasm + tugmalar bilan yuboradi (ilova va bot cheklari uchun). */
  async function notifyReceipt(orderId: number, plan: PlanId, amount: number, who: string, receipt: string) {
    const caption = `🧾 <b>Yangi chek #${orderId}</b>\n${esc(PLANS[plan].name)} · <b>${som(amount)} so'm</b>\n👤 ${esc(who)}`;
    const kb = { inline_keyboard: [[{ text: '✅ Tasdiqlash', callback_data: `ok:${orderId}` }, { text: '❌ Rad etish', callback_data: `no:${orderId}` }]] };
    const m = /^data:([^;]+);base64,(.*)$/s.exec(receipt);
    for (const chat of adminChats()) {
      try {
        if (m) {
          const isPdf = m[1] === 'application/pdf';
          const form = new FormData();
          form.set('chat_id', chat);
          form.set('caption', caption);
          form.set('parse_mode', 'HTML');
          form.set('reply_markup', JSON.stringify(kb));
          form.set(isPdf ? 'document' : 'photo', new Blob([Buffer.from(m[2], 'base64')], { type: m[1] }), isPdf ? `chek-${orderId}.pdf` : `chek-${orderId}.jpg`);
          await tg(isPdf ? 'sendDocument' : 'sendPhoto', { __form: form });
        } else await send(chat, caption, { reply_markup: kb });
      } catch {
        await send(chat, caption, { reply_markup: kb }).catch(() => {});
      }
    }
  }

  /** Yangi izoh — adminlarga ✅/❌ tugmalari bilan (tasdiqlanmaguncha saytda ko'rinmaydi). */
  async function notifyReview(id: number, rating: number, text: string, name: string) {
    const kb = { inline_keyboard: [[{ text: '✅ Chiqarish', callback_data: `rvok:${id}` }, { text: '❌ Rad etish', callback_data: `rvno:${id}` }]] };
    for (const chat of adminChats()) await send(chat, `💬 <b>Yangi izoh #${id}</b> · ${'⭐'.repeat(Math.max(1, Math.min(5, rating)))}\n👤 ${esc(name || 'Foydalanuvchi')}\n\n«${esc(text)}»`, { reply_markup: kb }).catch(() => {});
  }

  /** Buyurtma hal qilinganda foydalanuvchiga xabar (ilovadagi admin sahifasidan ham chaqiriladi). */
  async function notifyDecision(userId: string, approve: boolean) {
    const chat = chatOfUser(userId);
    if (!chat) return;
    const text = approve
      ? `🎉 <b>To'lov tasdiqlandi!</b>\n💎 Super faollashdi — ${esc(meText(userId).split('\n').slice(2).join(' '))}\n\nIlovani oching: Vivi AI, Gemini Live va cheksiz baliqcha endi siz uchun ochiq!`
      : "❌ Chek tasdiqlanmadi. Summa yoki chek noto'g'ri bo'lishi mumkin. Savol bo'lsa shu yerga yozing.";
    const extra = { reply_markup: approve ? { inline_keyboard: [[{ text: '📱 Ilovani ochish', url: appUrl() }]] } : mainKb() };
    if (!approve) return void (await send(chat, text, extra).catch(() => {}));
    // Ilovadagi «Confetti → burst» ning Telegram'dagi muqobili: xabar 🎉 effekti bilan keladi.
    // Effekt qo'llab-quvvatlanmasa — oddiy xabar.
    await send(chat, text, { ...extra, message_effect_id: CONFETTI_EFFECT_ID }).catch(() => send(chat, text, extra).catch(() => {}));
  }

  async function onMessage(msg: any) {
    const chat = String(msg.chat.id);
    if (msg.chat.type !== 'private') return;
    const from: From = msg.from;
    const text: string = msg.text ?? '';

    if (text.startsWith('/start')) {
      const arg = text.split(/\s+/)[1] ?? '';
      if (arg.startsWith('login_')) {
        const code = arg.slice(6);
        if (tgLoginStatus(code) !== 'pending') return send(chat, "⌛ Kirish havolasi eskirgan. Saytda «Telegram bilan davom etish» tugmasini qayta bosing.");
        return send(chat, [
          `🔐 <b>Saytga kirish</b>`,
          '',
          `${esc(from.first_name || "Do'stim")}, saytga shu Telegram hisobingiz bilan kirasiz. Tasdiqlang 👇`,
          '',
          "<i>⚠️ Agar hozir saytda tugmani o'zingiz bosmagan bo'lsangiz — tasdiqlamang.</i>",
        ].join('\n'), { reply_markup: { inline_keyboard: [[{ text: '✅ Tasdiqlash va kirish', callback_data: `tgl:${code}` }]] } });
      }
      // Do'stlik taklifi: ilova shu kod bilan ochiladi, qo'shilishni foydalanuvchining o'zi tasdiqlaydi.
      if (arg.startsWith('do_')) {
        const code = cleanCode(arg.slice(3));
        return send(chat, "👋 <b>Do'stingiz sizni birga o'qishga chaqirdi!</b>\n\nIlovani oching va taklifni qabul qiling. Shundan keyin birgalikdagi seriyangiz boshlanadi.", { reply_markup: { inline_keyboard: [[{ text: '🤝 Taklifni ochish', web_app: { url: `${appUrl()}/?do=${code}` } }]] } });
      }
      let uid: string | null = null;
      if (arg.startsWith('pay_')) uid = linkByCode(arg.slice(4), String(from.id));
      const linked = !!uid;
      uid ??= userOf(from);
      const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || "do'stim";
      if (linked) await send(chat, "✅ Ilovadagi hisobingiz botga bog'landi.");
      if (arg.startsWith('pay_') || arg === 'plans') return send(chat, plansText(), { reply_markup: plansKb() });
      await send(chat, welcomeText(name), { reply_markup: mainKb() });
      const isAdmin = adminChats().includes(chat);
      await send(chat, isAdmin ? '⌨️ Menyu pastda. 🔐 Admin: «📈 Dashboard» — faqat sizga ko\'rinadi.' : '⌨️ Tezkor menyu pastda 👇', { reply_markup: menuKb(isAdmin) });
      return;
    }
    if (text === '/plans' || text === '/tariflar') return send(chat, plansText(), { reply_markup: plansKb() });
    if (text === '/id' || text === '/myid') return send(chat, `Sizning chat ID: <code>${chat}</code>`);
    if (text === '/stats' || text === '/statistika' || text === ADMIN_STATS_BUTTON) {
      if (!adminChats().includes(chat)) return; // faqat admin — boshqalarga hech narsa ko'rinmaydi
      void tg('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
      const stats = statsText(collectStats(), await fetchPeerStats());
      await send(chat, stats, { reply_markup: menuKb(true) });
      return;
    }
    if (text === '/dashboard' || text === '/panel' || text === ADMIN_DASH_BUTTON) {
      if (!adminChats().includes(chat)) return;
      return send(chat, "📊 Boshqaruv paneli — onlayn, ro'yxatdan o'tganlar (Google/Telegram), obunalar, dars qilganlar.", { reply_markup: dashboardKb() });
    }
    if (text === '/eslatma_off') return send(chat, setReminderOptOut(chat, true) ? "🔕 Eslatmalar o'chirildi. Qayta yoqish: /eslatma_on" : "Avval ilovaga Telegram orqali kiring.", { reply_markup: mainKb() });
    if (text === '/eslatma_on') return send(chat, setReminderOptOut(chat, false) ? '🔔 Eslatmalar yoqildi.' : "Avval ilovaga Telegram orqali kiring.", { reply_markup: mainKb() });
    if (text === '/me' || text === MENU.me) return send(chat, meText(userOf(from)), { reply_markup: mainKb() });
    if (text === MENU.plans) return send(chat, plansText(), { reply_markup: plansKb() });
    if (text === '/menu') return send(chat, '⌨️ Menyu pastda 👇', { reply_markup: menuKb(adminChats().includes(chat)) });
    if (text === '/help' || text === '/yordam' || text === MENU.help) return send(chat, helpText(), { reply_markup: mainKb() });

    const file = msg.photo?.length ? { id: msg.photo[msg.photo.length - 1].file_id, mime: 'image/jpeg' } : msg.document ? { id: msg.document.file_id, mime: msg.document.mime_type || '' } : null;
    if (file) {
      const st = planOf(chat);
      if (!st) return send(chat, '📸 Chekni yuborishdan oldin tarifni tanlang 👇', { reply_markup: plansKb() });
      if (!/^(image\/(png|jpe?g|webp|heic)|application\/pdf)$/.test(file.mime)) return send(chat, '⚠️ Chekni rasm yoki PDF ko\'rinishida yuboring.');
      // Ilovadagi yuklash zonasi kabi: bitta xabar bosqichma-bosqich yangilanadi (▰▱▱ → ▰▰▱ → ✅).
      void tg('sendChatAction', { chat_id: chat, action: 'upload_photo' }).catch(() => {});
      void tg('setMessageReaction', { chat_id: chat, message_id: msg.message_id, reaction: [{ type: 'emoji', emoji: '👀' }] }).catch(() => {});
      const progress = (await send(chat, `⏳ Chek yuklanmoqda… ${bar(1)}`).catch(() => null)) as { message_id?: number } | null;
      const update = (text: string, extra: Record<string, unknown> = {}) =>
        progress?.message_id
          ? tg('editMessageText', { chat_id: chat, message_id: progress.message_id, text, parse_mode: 'HTML', ...extra }).catch(() => send(chat, text, extra))
          : send(chat, text, extra);
      const got = await download(file.id).catch(() => null);
      if (!got || got.data.length > 2_900_000) return update('⚠️ Faylni yuklab bo\'lmadi (3 MB gacha bo\'lsin). Qayta yuboring.');
      if (progress?.message_id) await update(`⏳ Chek tekshirilmoqda… ${bar(2)}`);
      const uid = userOf(from);
      const receipt = `data:${file.mime === 'image/jpg' ? 'image/jpeg' : file.mime || got.mime};base64,${got.data.toString('base64')}`;
      const r = createCardOrder(uid, st.plan, receipt, st.kind);
      if ('error' in r) return update(`⚠️ ${esc(r.error)}`);
      setPlan(chat, null);
      void tg('setMessageReaction', { chat_id: chat, message_id: msg.message_id, reaction: [{ type: 'emoji', emoji: '👍' }] }).catch(() => {});
      await update(`✅ Chek qabul qilindi (#${r.id}) ${bar(3)}\n⏱ Admin tekshirgach, Super avtomatik yoqiladi va sizga xabar beraman.`);
      const who = [from.first_name, from.last_name].filter(Boolean).join(' ') + (from.username ? ` @${from.username}` : '') + ` (tg ${from.id})`;
      await notifyReceipt(r.id, r.plan, r.amountUzs, `${who}${st.kind === 'visa' ? ' · VISA' : ''}`, receipt);
      return;
    }
    return send(chat, 'Quyidagi tugmalardan foydalaning 👇', { reply_markup: mainKb() });
  }

  async function onCallback(q: any) {
    const chat = String(q.message?.chat?.id ?? q.from.id);
    const data: string = q.data ?? '';
    const ack = (text = '', alert = false) => tg('answerCallbackQuery', { callback_query_id: q.id, text, show_alert: alert }).catch(() => {});

    if (data === 'rem_off') return ack("🔕 Eslatmalar o'chirildi"), void setReminderOptOut(chat, true);
    if (data === 'plans') return ack(), send(chat, plansText(), { reply_markup: plansKb() });
    if (data === 'home') return ack(), send(chat, 'Asosiy menyu 👇', { reply_markup: mainKb() });
    if (data === 'me') return ack(), send(chat, meText(userOf(q.from)), { reply_markup: mainKb() });
    if (data.startsWith('tgl:')) {
      const ok = confirmTgLogin(data.slice(4), userOf(q.from));
      await ack(ok ? 'Tayyor!' : 'Havola eskirgan', !ok);
      const text = ok ? "✅ <b>Kirdingiz!</b>\n\nBrauzerga qayting — sayt o'zi ochiladi." : "⌛ Kirish havolasi eskirgan. Saytda tugmani qayta bosing.";
      if (q.message) await tg('editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text, parse_mode: 'HTML', reply_markup: { inline_keyboard: [] } }).catch(() => send(chat, text));
      return;
    }
    if (data.startsWith('plan:')) {
      const plan = data.slice(5) as PlanId;
      if (!(plan in PLANS)) return ack();
      if (!providers().length) return ack("To'lov hozircha yoqilmagan", true);
      await ack();
      return send(chat, methodsText(plan), { reply_markup: methodsKb(plan, userOf(q.from)) });
    }
    const pay = /^pay:(card|visa):(\w+)$/.exec(data);
    if (pay) {
      const kind = pay[1] as Kind;
      const plan = pay[2] as PlanId;
      if (!(plan in PLANS) || !providers().includes(kind)) return ack("Bu usul yoqilmagan", true);
      setPlan(chat, `${plan}:${kind}`);
      await ack();
      // Nusxalash tugmasi rad etilsa ham karta ma'lumoti albatta yetib boradi.
      return send(chat, payText(plan, kind), { reply_markup: payKb(plan, kind) }).catch(() =>
        send(chat, payText(plan, kind), { reply_markup: { inline_keyboard: [[{ text: '⬅️ Boshqa usul', callback_data: `plan:${plan}` }]] } }),
      );
    }
    const rv = /^rv(ok|no):(\d+)$/.exec(data);
    if (rv) {
      if (!adminChats().includes(String(q.from.id))) return ack("Ruxsat yo'q", true);
      const done = decideReview(Number(rv[2]), rv[1] === 'ok');
      await ack(done ? (rv[1] === 'ok' ? '✅ Saytga chiqdi' : '❌ Rad etildi') : 'Allaqachon hal qilingan', !done);
      if (done && q.message) await tg('editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text: `${q.message.text ?? ''}\n\n${rv[1] === 'ok' ? '✅ Saytga chiqdi' : '❌ Rad etildi'}`, reply_markup: { inline_keyboard: [] } }).catch(() => {});
      return;
    }
    const m = /^(ok|no):(\d+)$/.exec(data);
    if (m) {
      if (!adminChats().includes(String(q.from.id))) return ack("Ruxsat yo'q", true);
      const id = Number(m[2]);
      const order = db().prepare('SELECT user_id FROM orders WHERE id = ?').get(id) as { user_id: string } | undefined;
      const approve = m[1] === 'ok';
      const done = decideOrder(id, approve);
      await ack(done ? (approve ? '✅ Tasdiqlandi' : '❌ Rad etildi') : 'Bu chek allaqachon hal qilingan', !done);
      if (done && q.message) {
        const note = `\n\n${approve ? '✅ Tasdiqlandi' : '❌ Rad etildi'} — ${esc(q.from.first_name ?? 'admin')}`;
        const cap = (q.message.caption ?? q.message.text ?? '') + note;
        await tg(q.message.caption !== undefined ? 'editMessageCaption' : 'editMessageText', {
          chat_id: q.message.chat.id, message_id: q.message.message_id, [q.message.caption !== undefined ? 'caption' : 'text']: cap, reply_markup: { inline_keyboard: [] },
        }).catch(() => {});
      }
      // Tasdiqlansa — xabarni onGrant yuboradi; rad etilsa — shu yerdan.
      if (done && order && !approve) await notifyDecision(order.user_id, false);
      return;
    }
    return ack();
  }


  /** Inline rejim: istalgan chatda «@bot so'z» — natijani do'stga yuborish mumkin (BotFather'da /setinline yoqilgan bo'lsa). */
  async function onInline(q: any) {
    const query = String(q.query ?? '').trim().slice(0, 60);
    const results: Record<string, unknown>[] = [];
    void query;
    results.push({
      type: 'article', id: 'app', title: '🚀 Ilovani ulashish', description: 'Do\'stingizga ilova havolasini yuboring',
      input_message_content: { message_text: `${esc(BRAND)} — tilni o'yin tariqasida o'rganing 👇\n${appUrl()}`, parse_mode: 'HTML' },
      reply_markup: { inline_keyboard: [[{ text: '🚀 Ilovani ochish', url: appUrl() }]] },
    });
    await tg('answerInlineQuery', { inline_query_id: q.id, results, cache_time: 300, is_personal: false }).catch(() => {});
  }

  async function handle(update: any) {
    try {
      if (update.message) await onMessage(update.message);
      else if (update.callback_query) await onCallback(update.callback_query);
      else if (update.inline_query) await onInline(update.inline_query);
    } catch (e) {
      console.error('bot:', (e as Error).message);
    }
  }

  // Har qanday usulda (Payme, Click, karta, Visa) obuna yoqilsa — foydalanuvchiga xabar.
  onGrant((userId) => void notifyDecision(userId, true));

  /** Oddiy xizmat ogohlantirishi barcha admin chatlariga (masalan, AI limiti tugadi). */
  async function notifyAdmins(html: string): Promise<number> {
    let sent = 0;
    for (const chat of adminChats()) {
      try {
        await send(chat, html);
        sent++;
      } catch { /* boshqa adminlarga yuborishda davom etamiz */ }
    }
    return sent;
  }

  /**
   * Admin statistikasi: har bir admin chatida bitta qadalgan xabar — har chaqirilganda yangilanadi
   * (o'zgarmagan bo'lsa tegilmaydi). Kun oxirida (23:5x Toshkent) alohida kunlik hisobot yuboriladi.
   */
  async function refreshDashboard(now = Date.now(), force = false) {
    const chats = adminChats();
    if (!chats.length) return;
    const own = collectStats(now);
    const peer = await fetchPeerStats();
    const text = statsText(own, peer);
    const clock = new Date(now + 5 * 3600_000).toISOString().slice(11, 16);
    for (const chat of chats) {
      try {
        const d = dashOf(chat);
        let mid = d?.message_id ?? null;
        if (mid && (force || d?.text !== text)) {
          const ok = await tg('editMessageText', { chat_id: chat, message_id: mid, text, parse_mode: 'HTML' }).then(() => true, (e: Error) => /not modified/i.test(e.message));
          if (!ok) mid = null; // xabar o'chirilgan — qaytadan yuboramiz
        }
        if (!mid) {
          const m = (await send(chat, text, { disable_notification: true })) as { message_id?: number };
          mid = m?.message_id ?? null;
          if (mid) await tg('pinChatMessage', { chat_id: chat, message_id: mid, disable_notification: true }).catch(() => {});
        }
        const today = dayOf(now);
        let report = d?.report_day ?? null;
        if (clock >= '23:50' && report !== today) {
          await send(chat, statsText(own, peer, `🗓 Kunlik hisobot · ${today}`));
          report = today;
        }
        saveDash(chat, { message_id: mid, text, report_day: report });
      } catch {
        /* keyingi safar qayta urinamiz */
      }
    }
  }

  /** Do'st chaqirig'i: faqat Telegram ulangan va eslatmani o'chirmagan odamga. */
  async function notifyCall(userId: string, from: string) {
    const chat = reachable(userId);
    if (!chat) return;
    await send(chat, callText(from || "Do'stingiz"), { reply_markup: { inline_keyboard: [[{ text: '🚀 Darsni boshlash', web_app: { url: appUrl() } }], [{ text: '🔕 Eslatmasin', callback_data: 'rem_off' }]] } })
      .catch((e) => { if ((e as { code?: number }).code === 403) markBlocked(userId); });
  }

  return { handle, notifyCall, notifyReceipt, notifyDecision, notifyReview, notifyAdmins, refreshDashboard };
}

// ---------- Telegram API + polling ----------

export type Bot = ReturnType<typeof createBot>;
let active: Bot | null = null;
let username = env('TELEGRAM_BOT_USERNAME').replace(/^@/, '');
/** BotFather'da «Main Mini App» yoqilganmi: shunda t.me/<bot>?startapp ilovani hisob bilan ochadi. */
let mainApp = false;
export const botHasMainApp = () => mainApp;
/** Ishlayotgan bot (token bo'lmasa null). */
export const bot = () => active;
/** Bot username (getMe orqali aniqlanadi). */
export const botUsername = () => (active ? username || null : null);

export function startBot(token = env('TELEGRAM_BOT_TOKEN')): Bot | null {
  if (!token) return null;
  const base = `https://api.telegram.org/bot${token}`;
  const tg: Tg = async (method, body) => {
    const form = body.__form as FormData | undefined;
    const res = await fetch(`${base}/${method}`, form ? { method: 'POST', body: form, signal: AbortSignal.timeout(Number(body.__ms) || 30_000) } : {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(method === 'getUpdates' ? 65_000 : 15_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: unknown; description?: string; error_code?: number };
    if (!j.ok) throw Object.assign(new Error(j.description || `telegram ${res.status}`), { code: j.error_code ?? res.status });
    return j.result;
  };
  const download = async (fileId: string) => {
    const f = (await tg('getFile', { file_id: fileId })) as { file_path?: string; file_size?: number };
    if (!f.file_path || (f.file_size ?? 0) > 3_000_000) return null;
    const r = await fetch(`https://api.telegram.org/file/bot${token}/${f.file_path}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) return null;
    return { mime: r.headers.get('content-type') || 'image/jpeg', data: Buffer.from(await r.arrayBuffer()) };
  };
  active = createBot(tg, download);
  const b = active;

  void (async () => {
    await tg('deleteWebhook', {}).catch(() => {});
    const me = (await tg('getMe', {}).catch(() => null)) as { username?: string; has_main_web_app?: boolean } | null;
    if (me?.username) username = me.username;
    mainApp = !!me?.has_main_web_app;
    const url = appUrl();
    await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Voilà App 🚀', web_app: { url } } }).catch(() => {});
    await tg('setMyShortDescription', { short_description: "Voilà! — fransuz tilini o'yin tariqasida o'rganing 🇫🇷 A1→C2. Vivi AI ustoz — Super'da 🐱" }).catch(() => {});
    await tg('setMyDescription', { description: "🇫🇷 Voilà! — fransuz tilini o'zbek tilida o'rganing.\n\n🗺 O'yin tariqasida darslar A1→C2 — bepul\n🏆 Haftalik turnir va kunlik seriya\n🐱 Vivi AI va Gemini Live — Super obunada\n💎 Super: 1 hafta, 1 oy yoki 3 oy — Payme, Click, karta yoki Visa\n📸 Instagram: @voila_ai.uz\n\nBoshlash uchun «Start» ni bosing 👇" }).catch(() => {});
    await tg('setMyCommands', { commands: [{ command: 'start', description: '🚀 Boshlash va ilovaga kirish' }, { command: 'plans', description: '💎 Super tariflari' }, { command: 'me', description: '👤 Mening obunam' }, { command: 'menu', description: '⌨️ Menyu' }, { command: 'help', description: '❓ Yordam' }] }).catch(() => {});
    // Admin chatida qo'shimcha /stats buyrug'i va doimiy «📊 Statistika» tugmasi (boshqalar ko'rmaydi).
    for (const chat of adminChats()) {
      await tg('setMyCommands', { commands: [...[{ command: 'start', description: '🚀 Boshlash va ilovaga kirish' }, { command: 'plans', description: '💎 Super tariflari' }, { command: 'me', description: '👤 Mening obunam' }, { command: 'menu', description: '⌨️ Menyu' }, { command: 'help', description: '❓ Yordam' }], { command: 'stats', description: '📊 Statistika (admin)' }, { command: 'dashboard', description: '📈 Dashboard (admin)' }], scope: { type: 'chat', chat_id: chat } }).catch(() => {});
    }
    let offset = 0;
    for (;;) {
      try {
        const ups = (await tg('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'callback_query', 'inline_query'] })) as { update_id: number }[];
        for (const u of ups) {
          offset = u.update_id + 1;
          await b.handle(u);
        }
      } catch (e) {
        // 409: deploy paytida eski nusxa hali ishlayapti — kutamiz.
        await new Promise((r) => setTimeout(r, (e as { code?: number }).code === 409 ? 5000 : 3000));
      }
    }
  })();
  // Admin statistikasi avtomatik yuborilmaydi (egasi buyrug'i, 2026-12-11). /stats so'ralganda ishlaydi. Qayta yoqish: DASH_AUTO=1.
  if (process.env.DASH_AUTO === '1') setInterval(() => void b.refreshDashboard().catch(() => {}), 5 * 60_000).unref?.();
  // Kechki seriya eslatmasi va do'stga yordam: 18:00–21:00 (Toshkent), har odamga kuniga ko'pi bilan bitta. O'chirish: RETENTION_REMINDERS=0.
  let reminding = false;
  const remind = async () => {
    if (reminding || (process.env.RETENTION_REMINDERS ?? '1') === '0') return;
    reminding = true;
    try {
      for (const r of dueReminders()) {
        markSent(r.userId); // avval belgilanadi: xato bo'lsa ham bir kechada ikki marta yozilmaydi
        await sendCard(tg, r.chat, r.card, r.text, { inline_keyboard: [[{ text: r.kind === 'streak' ? '🔥 Seriyani saqlash' : '🚀 Darsni boshlash', web_app: { url: appUrl() } }], [{ text: '🔕 Eslatmasin', callback_data: 'rem_off' }]] })
          .catch((e) => { if ((e as { code?: number }).code === 403) markBlocked(r.userId); });
        await new Promise((ok) => setTimeout(ok, 60));
      }
      for (const r of dueFriendHelp()) {
        markTold(r.userId);
        await tg('sendMessage', { chat_id: r.chat, text: r.text, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: "☂️ Soyabon sovg'a qilish", web_app: { url: `${appUrl()}/?friends=1` } }], [{ text: '🔕 Eslatmasin', callback_data: 'rem_off' }]] } })
          .catch((e) => { if ((e as { code?: number }).code === 403) markBlocked(r.userId); });
        await new Promise((ok) => setTimeout(ok, 60));
      }
    } finally { reminding = false; }
  };
  setInterval(() => void remind().catch(() => {}), 20 * 60_000).unref?.();
  setTimeout(() => void remind().catch(() => {}), 90_000);
  // Narx oshishi e'lonlari: har foydalanuvchiga bir marta. O'chirish: HIKE_BROADCAST=0.
  let casting = false;
  const announce = async () => {
    if (casting || (process.env.HIKE_BROADCAST ?? '1') === '0') return;
    casting = true;
    try {
      for (const bc of hikeBroadcasts()) {
        if (!broadcastOpen(bc)) continue;
        for (const t of broadcastTargets(bc.id, 500)) {
          markBroadcast(bc.id, t.userId);
          try {
            await tg('sendMessage', { chat_id: t.chat, text: bc.text(Date.now()), parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '💎 Hozirgi narxda obuna bo\'lish', callback_data: 'plans' }], [{ text: '🚀 Ilovani ochish', web_app: { url: appUrl() } }]] } });
          } catch (e) {
            if ((e as { code?: number }).code === 403) markBroadcastBlocked(t.userId);
          }
          await new Promise((ok) => setTimeout(ok, 50));
        }
      }
    } finally { casting = false; }
  };
  setTimeout(() => void announce().catch(() => {}), 120_000);
  setInterval(() => void announce().catch(() => {}), 10 * 60_000).unref?.();
  // Kunlik zaxira: 03:00 (Toshkent) dan keyin shifrlangan baza nusxasi faqat birinchi admin chatiga boradi.
  let saving = false;
  let retryAt = 0;
  let warned = '';
  const backup = async () => {
    const password = backupPassword();
    const chat = adminChats()[0];
    if (saving || !password || !chat || Date.now() < retryAt) return;
    const day = backupDue();
    if (!day) return;
    saving = true;
    try {
      const r = await sendBackup(day, password, (name, data, caption) => {
        const form = new FormData();
        form.set('chat_id', chat);
        form.set('caption', caption);
        form.set('disable_notification', 'true');
        form.set('document', new Blob([data], { type: 'application/octet-stream' }), name);
        return tg('sendDocument', { __form: form, __ms: 180_000 });
      });
      console.log(`Zaxira yuborildi: ${day}, ${r.parts} fayl, ${r.bytes} bayt`);
    } catch (e) {
      retryAt = Date.now() + 3600_000; // bir soatdan keyin qayta urinadi
      console.error('Zaxira yuborilmadi:', (e as Error).message);
      if (warned !== day) {
        warned = day;
        await tg('sendMessage', { chat_id: chat, text: `⚠️ Bugungi baza zaxirasi (${day}) yuborilmadi. Server har soatda qayta urinadi.` }).catch(() => {});
      }
    } finally {
      saving = false;
    }
  };
  if (!backupPassword()) console.warn("Kunlik zaxira o'chiq: BACKUP_PASSWORD yo'q yoki 16 belgidan qisqa");
  setTimeout(() => void backup(), 45_000);
  setInterval(() => void backup(), 10 * 60_000).unref?.();
  console.log('Telegram bot ishga tushdi');
  return b;
}
