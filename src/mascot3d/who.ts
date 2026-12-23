// Shu ilovaning maskoti: Vivi. Model, kamera (rasm bilan bir xil burchak), kesim va gaplar.
import modelUrl from './models/vivi.glb?url';

export const WHO = {
  name: 'Vivi',
  modelUrl,
  camera: { pos: [-1.0397, -0.8194, 4.1632], at: [-0.0159, 0.054, 0.0074], fov: 39.46 },
  /** Bosh kesimi: [x, y, tomon] — to'liq kadr ulushida. */
  bust: [0.345, 0.1, 0.53],
  /** Rasmda ko'rinmagan orqa tomon ko'rsatilmaydi: burilish chegarasi (radian). */
  yaw: [-0.12, 0.5],
  ground: true,
} as const;

export const SAY = {
  hello: 'Bonjour ! Bugun nimani o‘rganamiz?',
  back: 'Qaytganingizdan xursandman!',
  login: 'Xush kelibsiz! Natijalaringiz joyida.',
  bye: 'À bientôt ! Ko‘rishguncha.',
  lesson: 'Bravo ! Dars tugadi.',
  perfect: 'Parfait ! Birorta ham xato yo‘q.',
  practice: 'Zo‘r mashq bo‘ldi!',
  achievement: 'Yangi yutuq ochildi!',
  level: 'Yangi darajaga chiqdingiz!',
  goal: 'Bugungi maqsad bajarildi!',
  offline: 'Internet uzildi. Ochilgan darslar ishlayveradi.',
  online: 'Internet qaytdi, davom etamiz.',
  premium: 'Rahmat! Endi cheklov yo‘q.',
} as const;
