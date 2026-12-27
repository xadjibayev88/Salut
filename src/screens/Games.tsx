// O'yinlar sahifasi. O'yinlarning o'zi src/arcade/ da.
import { Art3D } from '../nx/Art3D';
import { Hub } from '../arcade/Hub';
import { gameXpLeft, GAME_XP_DAILY_CAP } from '../engine/gamexp';
import { useStore } from '../state/store';

export function Games() {
  const { state } = useStore();
  return (
    <div className="page">
      <Hub
        head={
          <header className="ar-head with-art">
            <Art3D kind="rocket" size={104} />
            <h1>O'yinlar</h1>
            <p>O'ynang va tilingizni mashq qiling.</p>
            <span className="ar-xp">Bugungi o'yin XP'si: <b>{GAME_XP_DAILY_CAP - gameXpLeft(state)}/{GAME_XP_DAILY_CAP}</b></span>
          </header>
        }
      />
    </div>
  );
}
