// Ovozli savolning javobi: so'rov darhol ketadi, kelgan qismlar navbatda turadi va o'qiy boshlanganda ketma-ket beriladi.
// Shu tufayli savolni o'quvchi jim bo'lishi bilan yuborib qo'yish mumkin: gapida davom etsa — so'rov bekor qilinadi.
import type { Clip } from './stt';

export interface ReplyEvent {
  /** Model eshitgan gap; bo'sh — nutq yo'q edi. */
  heard?: string;
  cue?: unknown;
  t?: string;
  done?: boolean;
}

export class ReplyStream {
  readonly ac = new AbortController();
  private queue: ReplyEvent[] = [];
  private over = false;
  private fault: unknown = null;
  private wake: (() => void) | null = null;

  constructor(readonly clip: Clip, body: Record<string, unknown>) {
    void this.run(body);
  }

  abort() {
    this.ac.abort();
  }

  private async run(body: Record<string, unknown>) {
    try {
      const { audio, mime, hint } = this.clip;
      const res = await fetch('./api/talk', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, audio, mime, hint }),
        signal: this.ac.signal,
      });
      if (!res.ok || !res.body || !(res.headers.get('content-type') ?? '').includes('text/event-stream')) {
        const b = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
        throw Object.assign(new Error(b.message ?? 'upstream'), { code: b.code ?? 'upstream', http: res.status });
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        buf += dec.decode(value ?? new Uint8Array(), { stream: !done });
        for (let i = buf.indexOf('\n\n'); i >= 0; i = buf.indexOf('\n\n')) {
          const line = buf.slice(0, i).replace(/^data:\s?/, '');
          buf = buf.slice(i + 2);
          if (!line) continue;
          const ev = JSON.parse(line) as ReplyEvent & { error?: string; message?: string };
          if (ev.error) throw Object.assign(new Error(ev.message ?? 'upstream'), { code: ev.error });
          this.queue.push(ev);
          this.wake?.();
        }
        if (done) break;
      }
    } catch (e) {
      this.fault = e;
    } finally {
      this.over = true;
      this.wake?.();
    }
  }

  async *events(): AsyncGenerator<ReplyEvent> {
    for (;;) {
      const ev = this.queue.shift();
      if (ev) { yield ev; continue; }
      if (this.over) {
        if (this.fault) throw this.fault;
        return;
      }
      await new Promise<void>((resolve) => { this.wake = resolve; });
      this.wake = null;
    }
  }
}
