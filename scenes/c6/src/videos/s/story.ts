// "The Camera Caught Him". Voice clock (Ethan v4, lines.json, 77.93 s) and one camera per shot.
// House A at the origin (front door z = 5): living room with the TV (front right) and a dining table (front left),
// my room upstairs front right (shelf with the spy camera on the x = 0 wall), parents' room upstairs front left.
import type { LName } from "./lights";
export const FPS = 30;
export const TOTAL = 2338;
export const NEW_TOTAL = TOTAL;
export const warpF = (f: number) => f;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
export const G0 = 0.2, FL1 = 3.2;
export const SPYCAM: V3 = [0.32, FL1 + 1.215, 2.0];
export const BAG: V3 = [1.95, FL1, 0.75];
export const BUS_Z = 15.2;
/** the "spy camera footage" overlay (REC + timestamp) */
export const recAt = (t: number) => t >= 53.08 && t < 58.92;
/** the bus: x of its centre along the street; pulls up to x = 6, waits, drives off */
export const busX = (t: number) => t < 68.4 ? -60 : t < 70.8 ? 1.5 - 61.5 * (1 - (t - 68.4) / 2.4) ** 2 : t < 74.3 ? 1.5 : 1.5 + 6 * (t - 74.3) ** 2;

export type Light = LName;
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type ShotDef = { id: number; a: number; b: number; light: Light; cInf: number; cam: (t: number, u: number) => Cam; sunAz?: number; sunEl?: number; fog?: number; inside?: boolean };
const F = (s: number) => Math.round(s * FPS);
const C = (pos: V3, look: V3, fov = 42, roll = 0): Cam => ({ pos, look, fov, roll });
const mv = (a: Cam, b: Cam, k: number): Cam => ({ pos: lerp3(a.pos, b.pos, k), look: lerp3(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k) });
const seg = (t: number, a: number, b: number) => glide((t - a) / (b - a));
const Y1 = FL1;
/** camera keyframes: hold before the first, glide between consecutive keys */
const kf = (t: number, keys: [number, Cam][]): Cam => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) if (t < keys[i + 1][0]) return mv(keys[i][1], keys[i + 1][1], glide((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
  return keys[keys.length - 1][1];
};
export const SHOTS: ShotDef[] = [
  // 1 my point of view: Dad and Mum glaring, Jake behind them pointing at me
  { id: 1, a: 0, b: F(4.8), light: "day", cInf: 8, inside: true, cam: (t) => mv(C([-0.2, 1.25, 0.8], [0.6, 1.35, 3.6], 50), C([-0.15, 1.25, 1.15], [0.6, 1.35, 3.6], 46), seg(t, 0, 4.8)) },
  // 2 Jake throws the ball, the TV cracks, he points at me; Dad takes my phone
  { id: 2, a: F(4.8), b: F(9.95), light: "day", cInf: 0, inside: true, cam: (t) => t < 7.6
      ? mv(C([0.85, 1.25, 1.9], [2.45, 1.2, 4.4], 48), C([0.95, 1.25, 2.15], [2.45, 1.2, 4.4], 44), seg(t, 4.8, 7.0))
      : mv(C([-2.0, 1.25, 1.2], [0.0, 1.35, 3.6], 44), C([-1.92, 1.25, 1.32], [0.0, 1.35, 3.6], 42), seg(t, 7.6, 9.95)) },
  // 3 the drive: tracking Jake along Dad's car, then my bike, then Dad walking off
  { id: 3, a: F(9.95), b: F(15.42), light: "day", cInf: 0, cam: (t) => { if (t < 11.55) { const jx = 9.45 - 4.1 * (t - 9.95) / 1.6; return C([jx + 0.45, 1.0, 12.0], [jx - 0.15, 0.8, 9.3], 44); }
      return kf(t, [[11.55, C([5.8, 1.0, 12.0], [5.2, 0.8, 9.3], 44)], [12.5, C([4.5, 1.3, 15.0], [4.3, 0.9, 9.6], 44)], [13.3, C([3.9, 1.3, 15.0], [3.6, 0.9, 9.6], 44)],
        [15.42, C([3.7, 1.3, 15.0], [3.3, 0.9, 9.5], 44)]]); } },
  // 4 dinner: Mum and "my boy", then the empty end of the table
  { id: 4, a: F(15.42), b: F(20.12), light: "golden", cInf: 8, inside: true, cam: (t) => kf(t, [
      [15.42, C([-2.75, 1.45, 0.75], [-3.1, 1.15, 4.0], 46)], [17.9, C([-2.65, 1.42, 0.95], [-3.0, 1.15, 4.0], 44)],
      [19.0, C([-1.35, 1.3, 1.25], [-1.75, 1.0, 3.3], 44)], [20.12, C([-1.4, 1.28, 1.5], [-1.75, 1.0, 3.3], 40)]]) },
  // 5 my birthday: the one candle; Jake's present
  { id: 5, a: F(20.12), b: F(27.28), light: "day", cInf: 8, inside: true, cam: (t) => t < 22.4
      ? mv(C([1.5, Y1 + 1.3, 2.25], [3.6, Y1 + 1.0, 2.25], 46), C([1.95, Y1 + 1.22, 2.25], [3.6, Y1 + 1.0, 2.25], 40), seg(t, 20.12, 22.4))
      : kf(t, [[22.4, C([2.75, Y1 + 1.25, 2.9], [1.45, Y1 + 0.9, 0.0], 46)], [23.5, C([2.72, Y1 + 1.22, 2.85], [1.45, Y1 + 0.9, 0.0], 46)],
          [24.2, C([2.55, Y1 + 1.0, 2.5], [2.25, Y1 + 0.15, 1.85], 44)], [25.6, C([2.42, Y1 + 0.6, 2.25], [2.25, Y1 + 0.25, 1.85], 38)],
          [26.4, C([2.75, Y1 + 1.2, 2.85], [1.45, Y1 + 0.95, 0.0], 44)], [27.28, C([2.7, Y1 + 1.2, 2.75], [1.4, Y1 + 0.95, 0.0], 42)]]) },
  // 6 on the shelf, forgotten
  { id: 6, a: F(27.28), b: F(30.06), light: "day", cInf: 6, inside: true, cam: (t) => kf(t, [
      [27.28, C([2.6, Y1 + 1.45, 3.4], [0.6, Y1 + 1.15, 2.0], 48)], [29.0, C([2.45, Y1 + 1.42, 3.25], [0.5, Y1 + 1.15, 2.0], 46)],
      [30.06, C([1.0, Y1 + 1.26, 2.3], [0.32, Y1 + 1.22, 2.0], 36)]]) },
  // 7 Mum's ring is gone
  { id: 7, a: F(30.06), b: F(32.73), light: "day", cInf: 8, inside: true, cam: (t) => mv(C([-1.75, Y1 + 1.45, 0.28], [-3.95, Y1 + 1.0, 1.38], 46), C([-2.2, Y1 + 1.4, 0.5], [-3.97, Y1 + 0.98, 1.35], 42), seg(t, 30.06, 32.73)) },
  // 8 the search; my school bag
  { id: 8, a: F(32.73), b: F(36.55), light: "day", cInf: 0, inside: true, cam: (t) => t < 34.4
      ? (t < 33.55 ? mv(C([1.5, 1.4, 4.2], [2.6, 0.95, 2.0], 50), C([1.6, 1.4, 4.05], [2.6, 0.95, 2.0], 48), seg(t, 32.73, 33.55))
        : mv(C([1.3, 1.6, 2.95], [3.8, 0.85, 2.95], 52), C([1.45, 1.58, 2.95], [3.8, 0.85, 2.95], 50), seg(t, 33.55, 34.4)))
      : mv(C([2.9, Y1 + 1.35, 2.5], [1.9, Y1 + 0.7, 0.85], 46), C([2.75, Y1 + 1.35, 2.25], [1.85, Y1 + 0.85, 0.7], 42), seg(t, 34.4, 36.55)) },
  // 9 boarding school; the bus comes Monday
  { id: 9, a: F(36.55), b: F(41.41), light: "day", cInf: 8, inside: true, cam: (t) => mv(C([1.9, 1.3, 1.0], [-0.2, 1.4, 3.6], 48), C([1.75, 1.3, 1.35], [-0.2, 1.4, 3.6], 44), seg(t, 36.55, 41.41)) },
  // 10 that night: awake; the tiny red light
  { id: 10, a: F(41.41), b: F(49.03), light: "room", cInf: 0, inside: true, cam: (t) => t < 44.3
      ? mv(C([1.2, Y1 + 1.45, 1.3], [2.9, Y1 + 0.95, 3.7], 46), C([1.45, Y1 + 1.4, 1.75], [2.9, Y1 + 0.95, 3.7], 42), seg(t, 41.41, 44.3))
      : kf(t, [[44.3, C([1.75, Y1 + 1.28, 2.25], [0.32, Y1 + 1.22, 2.0], 40)], [47.0, C([1.15, Y1 + 1.26, 2.1], [0.32, Y1 + 1.22, 2.0], 36)],
          [49.03, C([0.62, Y1 + 1.235, 2.02], [0.32, Y1 + 1.225, 2.0], 30)]]) },
  // 11 Monday morning: bags at the door; I plug it into the TV, push into the screen
  { id: 11, a: F(49.03), b: F(53.08), light: "day", cInf: 0, inside: true, cam: (t) => t < 51.2
      ? mv(C([-2.6, 1.25, 2.2], [-1.0, 0.95, 4.2], 46), C([-2.4, 1.25, 2.4], [-1.0, 0.95, 4.2], 44), seg(t, 49.03, 51.2))
      : kf(t, [[51.2, C([0.3, 1.15, 2.9], [2.3, 0.95, 4.45], 46)], [52.2, C([0.4, 1.15, 3.0], [2.3, 0.98, 4.45], 46)],
          [52.7, C([1.9, 1.2, 3.15], [2.6, 1.15, 4.49], 44)], [53.08, C([2.5, 1.21, 3.8], [2.6, 1.2, 4.49], 40)]]) },
  // 12 the footage, from the shelf
  { id: 12, a: F(53.08), b: F(58.92), light: "day", cInf: 0, inside: true, cam: (t) => mv(C([0.42, Y1 + 1.25, 2.0], [1.9, Y1 + 0.35, 0.55], 70), C([0.42, Y1 + 1.25, 2.0], [2.1, Y1 + 0.6, 0.62], 52), seg(t, 57.4, 58.4)) },
  // 13 Mum goes white; Dad turns around very, very slowly (from the TV's point of view)
  { id: 13, a: F(58.92), b: F(64.02), light: "day", cInf: 8, inside: true, cam: (t) => t < 60.2
      ? mv(C([3.1, 1.25, 3.95], [3.15, 1.2, 1.95], 46), C([3.12, 1.22, 3.75], [3.15, 1.2, 1.95], 42), seg(t, 58.92, 60.2))
      : mv(C([2.45, 1.55, 4.25], [2.3, 1.5, 2.6], 44), C([2.4, 1.6, 3.95], [2.33, 1.62, 2.9], 32), seg(t, 60.2, 64.02)) },
  // 14 Jake's face drops
  { id: 14, a: F(64.02), b: F(68.42), light: "day", cInf: 8, inside: true, cam: (t) => mv(C([1.6, 1.2, 3.95], [1.5, 1.1, 2.7], 42), C([1.58, 1.15, 3.8], [1.45, 1.1, 2.6], 32), seg(t, 64.02, 68.42)) },
  // 15 the bus pulls up; Jake on the porch with Mum and Dad
  { id: 15, a: F(68.42), b: F(72.28), light: "day", cInf: 0, sunAz: 140, cam: (t) => mv(C([-1.5, 6.5, 26], [0.5, 1.4, 8.0], 46), C([-1.2, 6.2, 25.2], [0.5, 1.4, 8.0], 44), seg(t, 68.42, 72.28)) },
  // 16 "I was." me in the bus window
  { id: 16, a: F(72.28), b: F(73.91), light: "day", cInf: 8, sunAz: 140, cam: (t) => mv(C([-0.8, 2.2, 19.8], [-0.8, 2.15, BUS_Z + 1.2], 40), C([-0.8, 2.2, 19.0], [-0.8, 2.15, BUS_Z + 1.2], 32), seg(t, 72.28, 73.91)) },
  // 17 the bus drives away; they go back inside
  { id: 17, a: F(73.91), b: TOTAL, light: "day", cInf: 0, sunAz: 140, cam: (t) => mv(C([-1.5, 6.2, 25.2], [0.5, 1.4, 7.5], 44), C([-2.2, 6.8, 26.2], [0.3, 1.6, 7.5], 46), seg(t, 73.91, 77.93)) },
];
export const lightOf = (s: ShotDef, _t: number): Light => s.light;
export const XFADE: Record<number, number> = { 10: 12, 12: 12, 13: 10 };
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export const KICKS: [number, number][] = [[F(5.58), 0.04], [F(23.05), 0.05]];
export const camAt = (id: number, f: number): Cam => {
  const s = SHOTS[id - 1], t = f / FPS, u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  let c = s.cam(t, u);
  for (const [kf, a] of KICKS) {
    const n = f - kf;
    if (n >= 0 && n < 8 && kf >= s.a && kf < s.b) { const m = a * (1 - n / 8) * (n % 2 ? -1 : 1); c = { ...c, pos: [c.pos[0] + m * 0.6, c.pos[1] + m, c.pos[2]], roll: c.roll + m * 0.08 }; }
  }
  return c;
};
export const dofAt = (f: number) => ({ cInf: shotAt(f).cInf, focus: undefined as undefined | ((f: number) => V3) });
