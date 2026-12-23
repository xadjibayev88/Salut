// Ilovaning haqiqiy voqealari → emotsiya, gap va davomi. Yagona xarita: ekranlar emotsiyani o'zi tanlamaydi, voqeani aytadi.
import type { Emotion } from './emotions';
import { SAY } from './who';

export type MascotEvent =
  | 'appOpen' | 'welcomeBack' | 'loggedIn' | 'loggedOut' | 'inactive' | 'wake' | 'tap'
  | 'browse' | 'question' | 'answering' | 'answered' | 'listen' | 'search' | 'load'
  | 'correct' | 'combo' | 'wrong' | 'cheerUp' | 'lessonDone' | 'perfect' | 'practiceDone'
  | 'achievement' | 'levelUp' | 'reward' | 'goalReached' | 'streakRisk' | 'heartsEmpty'
  | 'offline' | 'online' | 'failed' | 'saved' | 'premium' | 'dressed';

export type Rule = {
  emotion: Emotion;
  /** context — holat almashguncha turadi; reaction — bir marta o'ynab holatga qaytadi. */
  as: 'context' | 'reaction';
  say?: string;
  then?: MascotEvent;
};

export const RULES: Record<MascotEvent, Rule> = {
  appOpen: { emotion: 'greeting', as: 'reaction', say: SAY.hello },
  welcomeBack: { emotion: 'heart', as: 'reaction', say: SAY.back },
  loggedIn: { emotion: 'happy', as: 'reaction', say: SAY.login },
  loggedOut: { emotion: 'goodbye', as: 'reaction', say: SAY.bye },
  inactive: { emotion: 'sleeping', as: 'context' },
  wake: { emotion: 'wakingUp', as: 'reaction' },
  tap: { emotion: 'winking', as: 'reaction' },
  browse: { emotion: 'idle', as: 'context' },
  question: { emotion: 'thinking', as: 'context' },
  answering: { emotion: 'speaking', as: 'context' },
  answered: { emotion: 'smiling', as: 'reaction', then: 'browse' },
  listen: { emotion: 'listening', as: 'context' },
  search: { emotion: 'searching', as: 'context' },
  load: { emotion: 'loading', as: 'context' },
  correct: { emotion: 'thumbsUp', as: 'reaction' },
  combo: { emotion: 'excited', as: 'reaction' },
  wrong: { emotion: 'concerned', as: 'reaction', then: 'cheerUp' },
  cheerUp: { emotion: 'encouraging', as: 'reaction' },
  lessonDone: { emotion: 'celebrating', as: 'reaction', say: SAY.lesson },
  perfect: { emotion: 'victory', as: 'reaction', say: SAY.perfect },
  practiceDone: { emotion: 'clapping', as: 'reaction', say: SAY.practice },
  achievement: { emotion: 'achievement', as: 'reaction', say: SAY.achievement },
  levelUp: { emotion: 'levelUp', as: 'reaction', say: SAY.level },
  reward: { emotion: 'gift', as: 'reaction' },
  goalReached: { emotion: 'trophy', as: 'reaction', say: SAY.goal },
  streakRisk: { emotion: 'motivating', as: 'reaction' },
  heartsEmpty: { emotion: 'sad', as: 'reaction', then: 'cheerUp' },
  offline: { emotion: 'concerned', as: 'reaction', say: SAY.offline },
  online: { emotion: 'success', as: 'reaction', say: SAY.online },
  failed: { emotion: 'error', as: 'reaction' },
  saved: { emotion: 'success', as: 'reaction' },
  premium: { emotion: 'proud', as: 'reaction', say: SAY.premium },
  dressed: { emotion: 'confident', as: 'reaction' },
};
