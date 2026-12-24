// 3D dvigatel (alohida yuklanadi, three.js shu yerda). Bitta WebGL kontekst va bitta model: har ko'rinish uchun
// poza hisoblanadi, chiziladi va uning 2D canvas'iga nusxalanadi. Suyak va yuz morflari silliq aralashadi,
// yuz qatlamlari, buyum va liboslar esa ustun klipdan aniq olinadi (aralashsa yuz qatlamlari uchib ketardi).
import { AnimationMixer, PerspectiveCamera, Scene, TextureLoader, Vector3, WebGLRenderer, type AnimationAction, type AnimationClip, type Interpolant, type Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt-decoder.js';
import type { MouthShape } from '../engine/voice/level';
import { WHO } from './who';

export type Pose = {
  clip: string; time: number; prev: string | null; prevTime: number; mix: number;
  dress: string | null; bust: boolean; yaw: number; gazeX: number; gazeY: number; level: number | null;
  /** Gapirish: og'iz qatlami klipdan emas, shu paytdagi ovozdan olinadi. */
  lips?: { level: number; shape: MouthShape } | null;
};
/** Bo'g'in → og'iz qatlami, jag' ochilishi va kengligi. */
const VISEME: Record<MouthShape, { layer: string; jaw: number; wide: number }> = {
  a: { layer: 'yuz_ogiz_ochiq', jaw: 1, wide: 0 },
  o: { layer: 'yuz_ogiz_o', jaw: 0.8, wide: 0 },
  e: { layer: 'yuz_ogiz_kichik', jaw: 0.75, wide: 0.6 },
};
/** Jahl, xafalik va shubhada og'iz quvnoq ochilmaydi: bo'g'inlar «o» qatlamidan, kengligi o'zgarib yasaladi. */
const VISEME_GRAVE: Record<MouthShape, { layer: string; jaw: number; wide: number }> = {
  a: { layer: 'yuz_ogiz_o', jaw: 0.95, wide: 1.1 },
  o: { layer: 'yuz_ogiz_o', jaw: 0.7, wide: 0 },
  e: { layer: 'yuz_ogiz_o', jaw: 0.05, wide: 1.5 },
};
const SHUT = 'yuz_ogiz_tabassum';
/** Klipning o'z yopiq og'zi: bo'g'inlar orasida tuyg'u yuzda qoladi (jahlda tabassum chiqib ketmaydi). */
const OWN_SHUT = new Set([SHUT, 'yuz_ogiz_tekis', 'yuz_ogiz_hm', 'yuz_ogiz_tolqin', 'yuz_ogiz_xafa', 'yuz_ogiz_tish']);
const OPEN_FROM = 0.07;
type Scale = { node: Object3D; at: Interpolant };
type Eye = { list: number[]; x: number; y: number; shut: number; base: [number, number]; last: [number, number] };
type Clip = { blend: AnimationClip; scales: Scale[]; outfits: Scale[] };

const EXACT = /^(yuz_|buyum_|libos_).*\.scale$/;
const SLOT: Record<string, string> = { kozoynak: 'face', medal: 'neck' };
const slotOf = (id: string): string => SLOT[id] ?? 'head';
const MAX_DPR_PX = 760;

export class Engine {
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(WHO.camera.fov, 1, 0.05, 50);
  private readonly mixer: AnimationMixer;
  private readonly clips = new Map<string, Clip>();
  private readonly actions = new Map<string, AnimationAction>();
  private active = new Set<string>();
  private readonly toggles: { node: Object3D; rest: number }[] = [];
  private readonly outfits = new Map<string, { node: Object3D; scale: number }>();
  private readonly eyes: Eye[] = [];
  private readonly jaws: { node: Object3D; list: number[]; i: number; wide: number }[] = [];
  private side = 0;
  /** Chizish o'lchami chegarasi: sekin telefonda kichraytiriladi. */
  limit = MAX_DPR_PX;

  static async load(canvas: HTMLCanvasElement): Promise<Engine> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder as never);
    // Rasm <img> orqali ochiladi: ImageBitmapLoader blob: manzilga fetch qiladi, CSP esa bunga ruxsat bermaydi.
    loader.register((parser) => {
      parser.textureLoader = new TextureLoader();
      return { name: 'img-textures' };
    });
    const g = await loader.loadAsync(WHO.modelUrl);
    const extras = (g.parser.json as { extras?: { liboslar?: Record<string, number> } }).extras;
    return new Engine(canvas, g.scene, g.animations, extras?.liboslar ?? {});
  }

  private constructor(canvas: HTMLCanvasElement, root: Object3D, animations: AnimationClip[], outfitScale: Record<string, number>) {
    this.gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    this.gl.setScissorTest(true);
    root.traverse((o) => {
      o.frustumCulled = false;
      if (o.name.startsWith('yuz_')) {
        o.renderOrder = /ogiz|qosh/.test(o.name) ? 3 : 2;
        this.toggles.push({ node: o, rest: o.scale.x });
      } else if (o.name.startsWith('buyum_')) this.toggles.push({ node: o, rest: 0 });
      else if (o.name.startsWith('libos_')) this.outfits.set(o.name.slice(6), { node: o, scale: outfitScale[o.name.slice(6)] ?? 1 });
      this.face(o as Mesh);
    });
    this.scene.add(root);
    this.mixer = new AnimationMixer(root);
    for (const a of animations) this.clips.set(a.name, this.split(a, root));
  }

  /** Nigoh va og'iz morflari: ko'z qatlamlari `ong`/`past`, og'iz `jag`. */
  private face(m: Mesh): void {
    const d = m.morphTargetDictionary;
    const list = m.morphTargetInfluences;
    if (!d || !list) return;
    if ('ong' in d && 'past' in d) this.eyes.push({ list, x: d.ong, y: d.past, shut: d.yopiq ?? -1, base: [0, 0], last: [NaN, NaN] });
    if ('jag' in d) this.jaws.push({ node: m.parent?.name.startsWith('yuz_ogiz') ? m.parent : m, list, i: d.jag, wide: d.keng ?? -1 });
  }

  private split(a: AnimationClip, root: Object3D): Clip {
    const blend = a.clone();
    blend.tracks = a.tracks.filter((t) => !EXACT.test(t.name));
    const scales = a.tracks.filter((t) => EXACT.test(t.name)).flatMap((t) => {
      const node = root.getObjectByName(t.name.slice(0, t.name.lastIndexOf('.')));
      const make = (t as unknown as { createInterpolant: (r: Float32Array) => Interpolant }).createInterpolant;
      return node ? [{ node, at: make.call(t, new Float32Array(3)) }] : [];
    });
    return { blend, scales: scales.filter((s) => !s.node.name.startsWith('libos_')), outfits: scales.filter((s) => s.node.name.startsWith('libos_')) };
  }

  names(): string[] {
    return [...this.clips.keys()];
  }

  private action(name: string): AnimationAction | null {
    const known = this.actions.get(name);
    if (known) return known;
    const c = this.clips.get(name);
    if (!c) return null;
    const a = this.mixer.clipAction(c.blend);
    this.actions.set(name, a);
    return a;
  }

  private pose(p: Pose): void {
    const parts: [string, number, number][] = [[p.clip, p.time, p.prev ? p.mix : 1]];
    if (p.prev && p.mix < 1 && p.prev !== p.clip) parts.push([p.prev, p.prevTime, 1 - p.mix]);
    const next = new Set(parts.map((x) => x[0]));
    for (const n of this.active) if (!next.has(n)) this.actions.get(n)?.stop();
    for (const [n, t, w] of parts) {
      const a = this.action(n);
      if (!a) continue;
      if (!this.active.has(n)) a.play();
      a.time = t;
      a.setEffectiveWeight(w);
    }
    this.active = next;
    this.mixer.update(0);
    const lead = p.prev && p.mix < 0.5 ? this.clips.get(p.prev) : this.clips.get(p.clip);
    this.exact(lead, p.prev && p.mix < 0.5 ? p.prevTime : p.time);
    this.wear(lead, p);
    this.look(p);
    if (p.lips) this.speak(p.lips);
  }

  /** Klipning o'z og'zi yashiriladi, ovozga mos og'iz ko'rsatiladi: istalgan imo-ishora bilan birga gapira oladi. */
  private speak({ level, shape }: { level: number; shape: MouthShape }): void {
    const own = this.jaws.find((j) => j.node.scale.x > 0 && OWN_SHUT.has(j.node.name))?.node.name ?? SHUT;
    const v = (own === SHUT ? VISEME : VISEME_GRAVE)[shape];
    const layer = level < OPEN_FROM ? own : v.layer;
    for (const j of this.jaws) {
      const on = j.node.name === layer;
      j.node.scale.setScalar(on ? 1 : 0);
      if (!on) continue;
      j.list[j.i] = level < OPEN_FROM ? 0 : Math.min(1, level) * v.jaw;
      if (j.wide >= 0) j.list[j.wide] = level < OPEN_FROM ? 0 : v.wide * level;
    }
  }

  private exact(c: Clip | undefined, t: number): void {
    for (const x of this.toggles) x.node.scale.setScalar(x.rest);
    if (!c) return;
    for (const s of c.scales) {
      const v = s.at.evaluate(t) as unknown as Float32Array;
      s.node.scale.set(v[0], v[1], v[2]);
    }
  }

  private wear(c: Clip | undefined, p: Pose): void {
    for (const o of this.outfits.values()) o.node.scale.setScalar(0);
    const taken = new Set<string>();
    const t = p.prev && p.mix < 0.5 ? p.prevTime : p.time;
    for (const s of c?.outfits ?? []) {
      const v = s.at.evaluate(t) as unknown as Float32Array;
      if (v[0] < 1e-3) continue;
      s.node.scale.set(v[0], v[1], v[2]);
      taken.add(slotOf(s.node.name.slice(6)));
    }
    const own = p.dress ? this.outfits.get(p.dress) : undefined;
    if (own && p.dress && !taken.has(slotOf(p.dress))) own.node.scale.setScalar(own.scale);
  }

  /** Klip nigohi ustiga foydalanuvchi barmog'i tomon qarash qo'shiladi. Mikser qiymatni faqat o'zgarganda yozadi. */
  private look(p: Pose): void {
    for (const e of this.eyes) {
      const open = e.shut < 0 ? 1 : 1 - Math.min(1, Math.max(0, e.list[e.shut]));
      const add = [p.gazeX * open, p.gazeY * open];
      [e.x, e.y].forEach((i, k) => {
        if (e.list[i] !== e.last[k]) e.base[k] = e.list[i];
        e.list[i] = e.base[k] + add[k];
        e.last[k] = e.list[i];
      });
    }
    if (p.level !== null) for (const j of this.jaws) j.list[j.i] = p.level;
  }

  private aim(yaw: number, bust: boolean): void {
    const at = new Vector3(...WHO.camera.at);
    const arm = new Vector3(...WHO.camera.pos).sub(at).applyAxisAngle(new Vector3(0, 1, 0), yaw);
    this.camera.position.copy(at).add(arm);
    this.camera.lookAt(at);
    if (bust) this.camera.setViewOffset(1, 1, WHO.bust[0], WHO.bust[1], WHO.bust[2], WHO.bust[2]);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Pozani chizib, berilgan 2D canvas'ga ko'chiradi. */
  draw(ctx: CanvasRenderingContext2D, p: Pose): void {
    const px = Math.min(this.limit, ctx.canvas.width);
    if (px > this.side) {
      this.side = px;
      this.gl.setSize(px, px, false);
    }
    this.pose(p);
    this.aim(p.yaw, p.bust);
    this.gl.setViewport(0, 0, px, px);
    this.gl.setScissor(0, 0, px, px);
    this.gl.render(this.scene, this.camera);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(this.gl.domElement, 0, this.side - px, px, px, 0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  dispose(): void {
    this.gl.dispose();
  }
}
