// Maskotning yagona boshqaruvchisi: turg'un holat (context) va voqeaga javob (reaction), ustuvorlik, gap.
import { useSyncExternalStore } from 'react';
import { gestureSeconds, priorityOf, type Emotion } from './emotions';
import { RULES, type MascotEvent } from './events';

export type MascotState = { readonly emotion: Emotion; readonly reacting: boolean; readonly say: string | null; readonly sayId: number; readonly turn: number };
type Reaction = { readonly priority: number; readonly then?: MascotEvent };
export type EmitOptions = { quiet?: boolean; say?: string };

const REST: Emotion = 'idle';
const readMs = (text: string): number => Math.min(6500, Math.max(2600, text.length * 75));

export class MascotController {
  private state: MascotState = { emotion: REST, reacting: false, say: null, sayId: 0, turn: 0 };
  private context: Emotion = REST;
  private reaction: Reaction | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private sayTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly subs = new Set<() => void>();

  get = (): MascotState => this.state;
  current = (): Emotion => this.context;
  subscribe = (f: () => void): (() => void) => {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  };

  private put(p: Partial<MascotState>): void {
    const keys = Object.keys(p) as (keyof MascotState)[];
    if (keys.every((k) => this.state[k] === p[k])) return;
    this.state = { ...this.state, ...p };
    this.subs.forEach((f) => f());
  }

  setContext(e: Emotion): void {
    this.context = e;
    if (!this.reaction) this.put({ emotion: e, reacting: false });
  }

  /** false — undan muhimroq reaksiya o'ynayapti, hech narsa o'zgarmadi. */
  play(e: Emotion, then?: MascotEvent): boolean {
    const priority = priorityOf(e);
    if (this.reaction && priority < this.reaction.priority) return false;
    clearTimeout(this.timer);
    this.reaction = { priority, then };
    this.timer = setTimeout(() => this.finish(), gestureSeconds(e) * 1000);
    this.put({ emotion: e, reacting: true, turn: this.state.turn + 1 });
    return true;
  }

  private finish(): void {
    const next = this.reaction?.then;
    this.reaction = null;
    if (next) this.emit(next);
    if (!this.reaction) this.put({ emotion: this.context, reacting: false });
  }

  emit(event: MascotEvent, { quiet, say }: EmitOptions = {}): boolean {
    const r = RULES[event];
    const text = quiet ? undefined : say ?? r.say;
    if (r.as === 'context') this.setContext(r.emotion);
    else if (!this.play(r.emotion, r.then)) return false;
    if (text) this.speak(text);
    return true;
  }

  speak(text: string | null, ms?: number): void {
    clearTimeout(this.sayTimer);
    if (!text) return this.put({ say: null });
    this.put({ say: text, sayId: this.state.sayId + 1 });
    this.sayTimer = setTimeout(() => this.put({ say: null }), ms ?? readMs(text));
  }

  reset(): void {
    clearTimeout(this.timer);
    this.reaction = null;
    this.context = REST;
    this.speak(null);
    this.put({ emotion: REST, reacting: false });
  }
}

export const mascot = new MascotController();
export const useMascot = (): MascotState => useSyncExternalStore(mascot.subscribe, mascot.get, mascot.get);
