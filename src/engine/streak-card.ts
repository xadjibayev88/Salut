// Seriya bosqichi rasmi (1080×1350): Vivi, kunlar soni va ilova nomi. Ulashish oynasi (engine/share.ts) shu rasmni yuboradi.
import { openShare } from './share';

const W = 1080, H = 1350;
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = no;
  i.src = src;
});

export async function streakCard(days: number, label: string, still: string): Promise<Blob> {
  await Promise.all([document.fonts?.load('800 260px Unbounded'), document.fonts?.load('700 54px Onest')]);
  const img = await load(still);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#0D0923';
  c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, H * 0.35, W, H);
  g.addColorStop(0, '#6A45F5');
  g.addColorStop(1, '#2A62F2');
  c.fillStyle = g;
  c.beginPath();
  if (c.roundRect) c.roundRect(60, 560, W - 120, H - 620, 80);
  else c.rect(60, 560, W - 120, H - 620); // eski WebView
  c.fill();
  c.textAlign = 'center';
  c.fillStyle = '#FFC53D';
  c.font = '800 260px Unbounded, sans-serif';
  c.fillText(String(days), W / 2, 360, W - 160);
  c.fillStyle = '#F5F3FF';
  c.font = '700 54px Onest, sans-serif';
  c.fillText(label, W / 2, 460, W - 160);
  const k = Math.min(760 / img.width, 760 / img.height);
  c.drawImage(img, (W - img.width * k) / 2, 490, img.width * k, img.height * k);
  c.fillStyle = '#FFFFFF';
  c.font = '800 46px Unbounded, sans-serif';
  c.fillText('Voilà', W / 2, H - 100);
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('rasm'))), 'image/jpeg', 0.92));
}

/** Ulashish oynasini shu rasm bilan ochadi. */
export const shareStreak = (days: number, label: string, still: string, text: string): void =>
  openShare({ draw: () => streakCard(days, label, still), width: W, height: H, name: `voila-${days}.jpg`, text });
