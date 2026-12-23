import { describe, expect, it } from 'vitest';
import { perfTier, webviewFromUa } from './perf';

describe('qurilma darajasi', () => {
  it("Telegram Android WebView'da o'tishlar o'chmaydi (lite, weak emas)", () => {
    expect(perfTier({ memory: 4, cores: 8, webview: true, saved: null })).toBe('lite');
  });
  it('juda kuchsiz qurilma — weak', () => {
    expect(perfTier({ memory: 2, cores: 8, webview: true, saved: null })).toBe('weak');
    expect(perfTier({ memory: 4, cores: 2, webview: false, saved: null })).toBe('weak');
  });
  it('oddiy brauzer — full; foydalanuvchi tanlovi hurmat qilinadi', () => {
    expect(perfTier({ memory: 8, cores: 8, webview: false, saved: null })).toBe('full');
    expect(perfTier({ memory: 8, cores: 8, webview: false, saved: '1' })).toBe('lite');
    expect(perfTier({ memory: 2, cores: 2, webview: false, saved: '0' })).toBe('full');
  });
  it('Telegram Android belgisi va kuchsiz qurilma UA oxiridan olinadi', () => {
    const ua = (cls: string) => `Mozilla/5.0 (Linux; Android 11; K) Chrome/159.0 Mobile Safari/537.36 Telegram-Android/13.4.6 (Samsung SM-A107F; Android 11; SDK 30; ${cls})`;
    expect(webviewFromUa(ua('LOW'))).toEqual({ webview: true, low: true });
    expect(webviewFromUa(ua('HIGH'))).toEqual({ webview: true, low: false });
    expect(webviewFromUa('Mozilla/5.0 (Linux; Android 11; SM; wv) Chrome/159')).toEqual({ webview: true, low: false });
    expect(webviewFromUa('Mozilla/5.0 (iPhone) Safari')).toEqual({ webview: false, low: false });
  });
});
