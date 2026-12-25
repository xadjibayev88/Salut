/** Kurs davomining to'liq matni (vite.config.ts dagi «voila-course-split»). Testda va ishlab chiqishda — null: u yerda kurs butun keladi. */
declare module 'virtual:course-full' {
  const full: import('./course').Unit[] | null;
  export default full;
}
