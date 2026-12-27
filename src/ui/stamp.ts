// Shisha tanganing (`token`) yuziga tushadigan belgi: Hangul harfi yoki qisqa yozuv, aurora rangli doirada. Natija — 256×256.
const SIZE = 256;

/** `key` — «yozuv|» (Apexory bilan bir xil ko'rinish). */
export async function drawStamp(key: string): Promise<HTMLCanvasElement> {
  const text = key.split('|')[0], c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = SIZE;
  g.beginPath(); g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1, 0, 2 * Math.PI); g.clip();
  const f = g.createLinearGradient(0, 0, SIZE, SIZE);
  f.addColorStop(0, '#6A4BF0'); f.addColorStop(0.55, '#2F5BEA'); f.addColorStop(1, '#12A5C4');
  g.fillStyle = f; g.fillRect(0, 0, SIZE, SIZE);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${text.length > 1 ? 100 : 148}px 'Noto Sans KR', 'Noto Sans CJK KR', 'Onest V', sans-serif`;
  g.fillText(text, SIZE / 2, SIZE / 2 + 8);
  return c;
}
