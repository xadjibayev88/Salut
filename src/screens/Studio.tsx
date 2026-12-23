// Animatsiya studiyasi (ichki ko'rik sahifasi, #/studio): har emotsiya, libos, fon, tezlik, o'tish va GLB ichidagi kliplar.
import { useEffect, useRef, useState } from 'react';
import { EMOTIONS, isEmotion, mascot, Mascot3D, meta, OUTFITS, useMascot, WHO, type Emotion, type MascotEvent, type OutfitId } from '../mascot3d';
import { frameCost } from '../mascot3d/player';
import { RULES } from '../mascot3d/events';

const SPEEDS = [0.5, 1, 1.5] as const;
const BACKS = [['app', 'Ilova'], ['light', 'Oq'], ['dark', 'Tun'], ['grid', 'Katak']] as const;
const SIZES = [72, 140, 280] as const;
const EVENTS = Object.keys(RULES) as MascotEvent[];
const TOUR_MS = 2600;

type Glb = { clips: { name: string; seconds: number }[]; meshes: number; materials: number; morphs: number; bones: number; kb: number };
async function inspect(): Promise<Glb> {
  const buf = await (await fetch(WHO.modelUrl)).arrayBuffer();
  const size = new DataView(buf).getUint32(12, true);
  const g = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, size))) as {
    animations?: { name?: string; samplers: { input: number }[] }[]; accessors: { max?: number[] }[];
    meshes?: { primitives: { targets?: unknown[] }[] }[]; materials?: unknown[]; skins?: { joints: number[] }[];
  };
  return {
    clips: (g.animations ?? []).map((a) => ({ name: a.name ?? '?', seconds: Math.max(0, ...a.samplers.map((s) => g.accessors[s.input].max?.[0] ?? 0)) })),
    meshes: g.meshes?.length ?? 0,
    materials: g.materials?.length ?? 0,
    morphs: Math.max(0, ...(g.meshes ?? []).flatMap((m) => m.primitives.map((p) => p.targets?.length ?? 0))),
    bones: Math.max(0, ...(g.skins ?? []).map((s) => s.joints.length)),
    kb: Math.round(buf.byteLength / 1024),
  };
}

export function Studio() {
  const [emotion, setEmotion] = useState<Emotion | 'auto'>('greeting');
  const [turn, setTurn] = useState(0);
  const [speed, setSpeed] = useState<number>(1);
  const [loop, setLoop] = useState(false);
  const [back, setBack] = useState<string>('app');
  const [size, setSize] = useState<number>(280);
  const [dress, setDress] = useState<OutfitId | null>(null);
  const [tour, setTour] = useState(false);
  const [q, setQ] = useState('');
  const [glb, setGlb] = useState<Glb | null>(null);
  const [bad, setBad] = useState(false);
  const [cost, setCost] = useState(0);
  const now = useMascot();
  const at = useRef(0);

  useEffect(() => {
    if (!tour) return;
    const t = window.setInterval(() => {
      at.current = (at.current + 1) % EMOTIONS.length;
      setEmotion(EMOTIONS[at.current]);
    }, TOUR_MS);
    return () => clearInterval(t);
  }, [tour]);
  useEffect(() => {
    const t = window.setInterval(() => setCost(frameCost()), 1000);
    return () => clearInterval(t);
  }, []);
  const play = (e: Emotion) => { setTour(false); setEmotion(e); setTurn((n) => n + 1); };
  const shown = EMOTIONS.filter((e) => `${e} ${meta(e).name}`.toLowerCase().includes(q.toLowerCase()));
  const label = emotion === 'auto' ? now.emotion : emotion;

  return (
    <div className="page studio">
      <h1 className="page-title">Animatsiya studiyasi</h1>
      <section className={`st-stage st-${back}`}>
        <Mascot3D emotion={emotion} size={size} turn={turn} speed={speed} loop={loop} dress={dress} interactive talks={emotion === 'auto' ? 'left' : false} />
        <p><b>{meta(label).name}</b> <code>{label}</code> {meta(label).seconds.toFixed(2)} s{cost > 0 && <span> · {cost.toFixed(1)} ms/kadr</span>}</p>
      </section>
      <div className="st-tools">
        <button type="button" className="btn btn-primary small" onClick={() => setTurn((n) => n + 1)}>Qaytarish</button>
        <button type="button" className="btn btn-ghost small" aria-pressed={loop} onClick={() => setLoop(!loop)}>{loop ? 'Aylanma: yoqiq' : 'Aylanma: o‘chiq'}</button>
        <button type="button" className="btn btn-ghost small" aria-pressed={tour} onClick={() => setTour(!tour)}>{tour ? 'To‘xtatish' : 'O‘tishlarni ko‘rish'}</button>
      </div>
      <Pick label="Tezlik" value={speed} onPick={setSpeed} items={SPEEDS.map((s) => [s, `${s}×`])} />
      <Pick label="O‘lcham" value={size} onPick={setSize} items={SIZES.map((s) => [s, `${s}px`])} />
      <Pick label="Fon" value={back} onPick={setBack} items={BACKS} />
      <Pick label="Libos" value={dress} onPick={setDress} items={[[null, 'Yo‘q'], ...OUTFITS.map((o) => [o.id, o.name] as const)]} />
      <h2 className="section-title">Emotsiyalar ({EMOTIONS.length})</h2>
      <input className="text-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Emotsiyani qidirish" aria-label="Emotsiyani qidirish" />
      <div className="st-grid">{shown.map((e) => <button key={e} type="button" className={label === e ? 'on' : ''} onClick={() => play(e)}>{meta(e).name}</button>)}</div>
      <h2 className="section-title">Ilova voqealari</h2>
      <div className="st-grid">{EVENTS.map((e) => <button key={e} type="button" onClick={() => { setTour(false); setEmotion('auto'); mascot.emit(e); }}>{e}</button>)}</div>
      <h2 className="section-title">Model fayli</h2>
      {glb ? (
        <div className="st-glb">
          <p>{glb.kb} KB · {glb.bones} suyak · {glb.morphs} morf · {glb.meshes} mesh · {glb.materials} material · {glb.clips.length} klip</p>
          <ul>{glb.clips.map((c) => <li key={c.name}><button type="button" disabled={!isEmotion(c.name)} onClick={() => isEmotion(c.name) && play(c.name)}><code>{c.name}</code><span>{c.seconds.toFixed(2)} s</span></button></li>)}</ul>
        </div>
      ) : (
        <button type="button" className="btn btn-ghost" onClick={() => { setBad(false); inspect().then(setGlb, () => setBad(true)); }}>{bad ? 'Ochilmadi, qayta urinish' : 'GLB ichini ko‘rish'}</button>
      )}
    </div>
  );
}

function Pick<T extends string | number | null>({ label, value, items, onPick }: { label: string; value: T; items: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <div className="st-pick" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div>{items.map(([v, name]) => <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onPick(v)}>{name}</button>)}</div>
    </div>
  );
}
