import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ViviCue } from '../shared/vivi-cue.ts';
import { KruaLive } from './KruaLive.tsx';

const render = (cue: unknown, level = 0) => renderToStaticMarkup(createElement(KruaLive, { cue: cue as ViviCue, level, size: 200 }));

describe('Vivi semantic mascot renderer', () => {
  it('renders the validated state and maps the cue to one 3D emotion', () => {
    const html = render({ state: 'listening', face: 'curious', action: 'ear_perk', ornament: 'thought_dots' });
    expect(html).toContain('vivi-cue-state-listening');
    expect(html).toContain('data-emotion="listening"');
    expect(html).not.toContain('krua-morph');
    expect(html).not.toContain('vivi-flip');
    expect(html).not.toContain('krua-flame');
  });

  it('maps malformed or unsafe cue data to the resting mascot', () => {
    const html = render({ state: 'speaking', face: 'angry', action: 'flip', shape: 'heart', soundEffect: 'slap' });
    expect(html).toContain('vivi-cue-state-idle');
    expect(html).toContain('data-emotion="idle"');
    expect(html).not.toContain('flip');
    expect(html).not.toContain('slap');
  });

  it.each([
    ['happy', 'happy'],
    ['proud', 'proud'],
    ['amused', 'laughing'],
    ['supportive', 'encouraging'],
  ])('maps the %s face to its approved emotion', (face, emotion) => {
    expect(render({ state: 'idle', face })).toContain(`data-emotion="${emotion}"`);
  });

  it('clamps the audio level that drives the speaking mouth', () => {
    expect(render({ state: 'speaking', face: 'happy' }, 5)).toContain('--vivi-level:1;');
    expect(render({ state: 'speaking', face: 'happy' }, 0.2)).toContain('--vivi-level:0.2;');
    expect(render({ state: 'speaking', face: 'happy' }, Number.NaN)).toContain('--vivi-level:0;');
  });

  it('closes the mouth during silence instead of flapping on a timer', () => {
    const silent = render({ state: 'speaking', face: 'happy' }, 0);
    expect(silent).toContain('data-emotion="speaking"');
    expect(silent).toContain('--vivi-level:0;');
    // Og'iz ochilishi klipdan emas, ovoz balandligidan olinadi.
    const engine = readFileSync(new URL('../mascot3d/engine.ts', import.meta.url), 'utf8');
    expect(engine).toContain('if (p.level !== null) for (const j of this.jaws) j.list[j.i] = p.level;');
  });

  it('keeps the animated cue layer still when reduced motion is requested', () => {
    const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
    const reducedMotionStart = css.lastIndexOf('@media (prefers-reduced-motion: reduce)');
    const reducedMotionBlock = css.slice(reducedMotionStart);
    expect(reducedMotionStart).toBeGreaterThanOrEqual(0);
    expect(reducedMotionBlock).toContain('animation: none');
    expect(reducedMotionBlock).toContain('transition: none');
        // Joyni qotiradigan qoida «muhim» qatlamida: eski uslublardan doim ustun.
    const strong = readFileSync(new URL('../ui/muhim.css', import.meta.url), 'utf8');
    expect(strong).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^\n]*\.vivi-cue-motion \.vivi-cue-head[^\n]*transform: none/);
    expect(reducedMotionBlock).toContain('.vivi-cue-motion .krua-glow');
  });
});
