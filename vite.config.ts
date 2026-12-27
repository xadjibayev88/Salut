import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { outline, parseExt } from './src/data/course-split.mjs';

// Har bir build'ning o'z versiyasi: ilova yangi versiyani o'zi aniqlab, yangilanadi.
const BUILD = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);

// Build'da course-ext.ts o'rniga skelet qo'yiladi, to'liq matn alohida faylga chiqadi (data/course-content.ts yuklaydi).
const FULL = 'virtual:course-full';
const json = (v: unknown) => `JSON.parse(${JSON.stringify(JSON.stringify(v))})`;
let building = false;
const courseSplit = {
  name: 'voila-course-split',
  enforce: 'pre' as const,
  config(_: unknown, env: { command: string; mode: string }) { building = env.command === 'build'; },
  resolveId(id: string) { return id === FULL ? `\0${FULL}` : undefined; },
  load(id: string) {
    const units = () => parseExt(readFileSync(new URL('./src/data/course-ext.ts', import.meta.url), 'utf8'));
    if (id === `\0${FULL}`) return `export default ${building ? json(units()) : 'null'}`;
    if (building && id.endsWith('/src/data/course-ext.ts')) return `export const COURSE_EXT = ${json(outline(units()))};`;
    return undefined;
  },
};

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [
    courseSplit,
    react(),
    {
      name: 'voila-version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) });
      },
    },
    {
      // Birinchi ekranga kerak til fayli va shrift HTML'ning o'zidan yuklana boshlaydi; nomlari faqat build'da ma'lum (index.html dagi FIRST)
      name: 'gotopic-first-files',
      transformIndexHtml: {
        order: 'post' as const,
        handler(html: string, ctx: { bundle?: Record<string, { type: string; fileName: string; facadeModuleId?: string | null }> }) {
          const lang: Record<string, string> = {};
          const font: Record<string, string> = {};
          for (const f of Object.values(ctx.bundle ?? {})) {
            const l = /locales\/(\w+)\.json$/.exec(f.facadeModuleId ?? '');
            const w = /onest-(latin|cyrillic)-wght-normal-[\w-]+\.woff2$/.exec(f.fileName);
            if (l) lang[l[1]] = `./${f.fileName}`;
            if (w) font[w[1]] = `./${f.fileName}`;
          }
          // Uslub fayli kirish sahnasidan (#boot) KEYIN turadi: tomchi uni kutmaydi va darhol tushadi, ilova esa uslub kelgach chiziladi
          const css = html.match(/[ \t]*<link rel="stylesheet"[^>]*>\n?/g) ?? [];
          const late = css.reduce((h, l) => h.replace(l, ''), html).replace('<!--USLUB-->', () => css.map((l) => l.trim()).join(''));
          return late.replace('/*FIRST*/ {}', () => JSON.stringify({ lang, font }));
        },
      },
    },
  ],
  server: { proxy: { '/api': 'http://localhost:8787' } },
  test: { environment: 'node' },
} as any);
