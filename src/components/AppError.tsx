// Ilova kutilmagan xatoda oq ekran bo'lib qolmasin: tushunarli sahifa va qayta ochish tugmasi.
import { Component, type ReactNode } from 'react';
import { poster } from '../mascot3d/posters';

export class AppError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error('[ilova] xato:', e); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app-error" role="alert">
        <img src={poster('concerned')} alt="" width={220} height={220} />
        <h1>Nimadir noto'g'ri ketdi</h1>
        <p>Natijalaringiz saqlangan. Sahifani qayta oching.</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>Qayta ochish</button>
      </main>
    );
  }
}
