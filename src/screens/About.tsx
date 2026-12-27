// "Biz haqimizda": ilova haqida, ijtimoiy tarmoqlar va do'stlarga ulashish.
import { VideoShelf } from '../components/VideoShelf';
import { useState } from 'react';
import { appLink, shareInTelegram, shareText } from '../engine/share';
import { translateText } from '../i18n';
import { Ic, type IconName } from '../components/Icons';
import { Mascot } from '../components/Mascot';

declare const __BUILD__: string;
declare global {
  interface Window {
    VOILA_SITE?: { telegram?: string; telegramChat?: string; instagram?: string; youtube?: string; email?: string; shareUrl?: string };
  }
}

const SHARE_TEXT = "Voilà! — fransuz tilini o'zbek tilida o'rganish ilovasi. AI ustoz Vivi bilan jonli gaplashib o'rganaman, sen ham qo'shil! 🐱🇫🇷";

export function About() {
  const cfg = window.VOILA_SITE ?? {};
  const url = cfg.shareUrl?.trim() || `${location.origin}${location.pathname}`;
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const r = await shareText(translateText(SHARE_TEXT) ?? SHARE_TEXT, await appLink());
    if (r === 'failed') window.prompt('Havolani nusxalang:', url);
    if (r !== 'copied') return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const links = [
    cfg.telegram && { href: cfg.telegram, icon: 'send', title: 'Telegram kanal', sub: 'Yangiliklar, foydali iboralar, chegirmalar', cls: 'tg' },
    cfg.telegramChat && { href: cfg.telegramChat, icon: 'chat', title: 'Telegram guruh', sub: "Savol-javob va qo'llab-quvvatlash", cls: 'tg' },
    cfg.instagram && { href: cfg.instagram, icon: 'sun', title: 'Instagram', sub: 'Reels, hazillar va darslar', cls: 'ig' },
    cfg.youtube && { href: cfg.youtube, icon: 'play', title: 'YouTube', sub: 'Video darslar', cls: 'yt' },
  ].filter(Boolean) as { href: string; icon: IconName; title: string; sub: string; cls: string }[];

  return (
    <div className="page about ui-stagger">
      <div className="about-hero">
        <span data-mascot-hero=""><Mascot mood="cheer" size={150} /></span>
        <h1>Voilà!</h1>
        <p className="muted">Fransuz tilini o'zbek tilida — qiziqarli, tez va samarali.</p>
      </div>

      <VideoShelf title="Ilova haqida videolar" />

      <section className="about-card">
        <h2>Biz haqimizda</h2>
        <p>
          Voilà! — fransuz tilini o'zbek tilida o'rgatadigan birinchi ilova. A1 dan C2 gacha 50 ta bo'lim, mingdan ortiq so'z va gaplar, tinglash, diktant va
          tarjima mashqlari. Eng asosiysi — AI ustoz <b>Vivi</b>: u siz bilan jonli ovozda gaplashadi, xatolaringizni tuzatadi, hazil qiladi va o'tgan
          suhbatlaringizni eslab qoladi.
        </p>
        <p className="muted small">Maqsadimiz — har bir o'zbek yoshiga Parijda, Lionda yoki Monrealda bemalol gaplasha olish imkonini berish.</p>
      </section>

      <button type="button" className="btn btn-primary btn-lg share-btn" onClick={share}>
        <Ic name={copied ? 'check' : 'share'} size={20} /> {copied ? 'Havola nusxalandi' : "Ilovani do'stlarga ulashish"}
      </button>
      <button type="button" className="btn btn-ghost btn-lg share-tg" onClick={() => void appLink().then((l) => shareInTelegram(translateText(SHARE_TEXT) ?? SHARE_TEXT, l))}>
        <Ic name="send" size={20} /> Telegram'da ulashish
      </button>

      {links.length > 0 && (
        <section className="about-links">
          <h2>Biz ijtimoiy tarmoqlarda</h2>
          {links.map((l) => (
            <a key={l.href} className={`social ${l.cls}`} href={l.href} target="_blank" rel="noreferrer">
              <span className="social-icon"><Ic name={l.icon} size={24} /></span>
              <span className="social-text">
                <b>{l.title}</b>
                <small>{l.sub}</small>
              </span>
              <span className="social-go">›</span>
            </a>
          ))}
        </section>
      )}

      <section className="about-card small-card">
        {cfg.email && (
          <p>
            <Ic name="mail" size={18} /> Aloqa: <a href={`mailto:${cfg.email}`}>{cfg.email}</a>
          </p>
        )}
        <p className="legal-links">
          <a href="./privacy.html" target="_blank" rel="noreferrer">
            Maxfiylik siyosati
          </a>{' '}
          ·{' '}
          <a href="./terms.html" target="_blank" rel="noreferrer">
            Foydalanish shartlari
          </a>
        </p>
        <p className="muted small" data-no-i18n>
          O'zbekcha ovoz: <a href="https://gapi.uz" target="_blank" rel="noreferrer">Gapiring by Gapi</a>, an adaptation of{' '}
          <a href="https://huggingface.co/kyutai/pocket-tts" target="_blank" rel="noreferrer">Kyutai Pocket TTS</a>,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
        </p>
        <p className="muted small">Versiya {typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'}</p>
      </section>
    </div>
  );
}
