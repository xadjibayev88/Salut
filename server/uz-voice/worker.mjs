// O'zbekcha ovoz — alohida jarayon: xotirasi (~240 MB) faqat suhbat paytida band, yiqilsa ham asosiy server ishlayveradi.
import { writeFileSync } from 'node:fs';
import { setPriority } from 'node:os';
import { Gapiring, wav } from './engine.mjs';

try { writeFileSync('/proc/self/oom_score_adj', '1000'); } catch { /* xotira yetmasa birinchi shu to'xtasin */ }
try { setPriority(10); } catch { /* ruxsat yo'q */ } // ovoz navbati ko'p bo'lsa ham sayt qotmasin

const tts = await Gapiring.load({ base: process.env.UZ_VOICE_DIR, threads: 1 });
const queue = [];
let busy = false;
// Javobi endi boshlanayotganlar oldin; keyingi gaplar esa 3 soniyadan ortiq kutmaydi.
function take() {
  const now = Date.now(), i = queue.findIndex((j) => !j.later || now - j.at > 3000);
  return queue.splice(Math.max(0, i), 1)[0];
}
async function pump() {
  if (busy) return;
  busy = true;
  for (let job; (job = take()); ) {
    try {
      const audio = await tts.speak(job.text, { voice: job.voice, role: 'assistant', manner: job.manner });
      process.send({ id: job.id, wav: wav(audio) });
    } catch (e) {
      process.send({ id: job.id, error: String(e?.message ?? e).slice(0, 200) });
    }
  }
  busy = false;
}
process.on('message', (m) => {
  if (m.cancel) { const i = queue.findIndex((j) => j.id === m.cancel); if (i >= 0) queue.splice(i, 1); return; }
  queue.push({ ...m, at: Date.now() });
  void pump();
});
process.on('disconnect', () => process.exit(0));
process.send({ ready: true });
