// "He Tied Up His Nurse" (Werner Forssmann, 1929): voice clock (Chris v4, force-aligned words, 61.16 s) and one camera
// per shot. Every set is its own box far from the others (hsets.ts); each shot has a key `k` that world.ts stages by.
import type { LName } from "./lights";
export const FPS = 30;
export const TOTAL = 1835;
export const NEW_TOTAL = TOTAL;
export const warpF = (f: number) => f;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

// ---------------- set origins (x, z) ----------------
export const OR: [number, number] = [-600, -600];
export const STAIRS: [number, number] = [-500, -600];
export const XRAY: [number, number] = [-400, -600];
export const CHIEF: [number, number] = [-1500, -1500];
export const SAUER: [number, number] = [-1500, -1300];
export const CLINIC: [number, number] = [-1500, -1100];
export const HOSP: [number, number] = [0, 0];
export const VILLAGE: [number, number] = [2000, 2000];
/** the stairwell: landing (y 2.4) for z < -3, ten steps down to the floor at z = 0 (feet follow the step noses) */
export const stairY = (z: number) => 2.4 * clamp01(-z / 3);

// ---------------- cues (force-aligned word times) ----------------
export const Q = {
  strapped: 0.38, table: 1.94, cut: 2.92, arm: 4.0, y1929: 5.62, crazy: 8.74, idea: 9.3,
  slide: 10.5, tube: 10.94, vein: 11.74, heart: 13.74, boss: 14.56, no: 15.18, way: 16.0, dangerous: 16.42,
  nurse: 18.36, instruments: 19.24, she: 20.1, condition: 21.64, her: 23.08,
  straps: 23.86, pretends: 24.86, numb: 25.52, cant: 27.04, see: 27.34, himself: 28.32,
  slides: 29.36, vein2: 30.8, unties: 31.46, walk: 32.62, xray: 33.7, hanging: 35.4, arm2: 36.04,
  pushes: 36.74, there: 38.08, screen: 38.78, tube2: 39.56, inside: 40.2, beating: 41.18, heart2: 41.56,
  get: 43.1, fired: 44.06, berlins: 45.12, throws: 46.68, out: 47.14, gives: 47.8, smalltown: 49.38,
  but: 50.66, later: 51.82, wins: 52.66, nobel: 53.06, prize: 53.48,
  surgeon: 55.12, fired2: 55.64, nominated: 56.46, fiftysix: 57.12, times: 57.86, never: 58.68, won: 59.0,
};
export const scopeAt = (_t: number) => false;

export type Light = LName;
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type ShotDef = { id: number; k: string; a: number; b: number; light: Light; cInf: number; cam: (t: number, u: number) => Cam; sunAz?: number; sunEl?: number; top?: boolean; under?: boolean };
const F = (s: number) => Math.round(s * FPS);
const C = (pos: V3, look: V3, fov = 42, roll = 0): Cam => ({ pos, look, fov, roll });
const mv = (a: Cam, b: Cam, k: number): Cam => ({ pos: lerp3(a.pos, b.pos, k), look: lerp3(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k) });
const seg = (t: number, a: number, b: number) => glide((t - a) / (b - a));
const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const kf = (t: number, keys: [number, Cam][]): Cam => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) if (t < keys[i + 1][0]) return mv(keys[i][1], keys[i + 1][1], glide((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
  return keys[keys.length - 1][1];
};
const at = (O: [number, number]) => (x: number, y: number, z: number): V3 => [O[0] + x, y, O[1] + z];
export const o = at(OR), st = at(STAIRS), xr = at(XRAY), ch = at(CHIEF), sb = at(SAUER), cl = at(CLINIC), vg = at(VILLAGE);

type Def = Omit<ShotDef, "id" | "a" | "b"> & { s: number; e: number };
const DEFS: Def[] = [
  // ---- "He strapped a nurse to an operating table," ----
  { k: "hook1", s: 0, e: 2.45, light: "day", cInf: 0, sunAz: 110, cam: (t) => mv(C(o(0.5, 2.75, 3.5), o(-0.12, 1.18, -0.8), 50), C(o(0.4, 2.62, 3.05), o(-0.12, 1.2, -0.8), 48), lin(t, 0, 2.45)) },
  // ---- "and then cut open his own arm." ----
  { k: "hook2", s: 2.45, e: 4.62, light: "day", cInf: 8, sunAz: 110, cam: (t) => mv(C(o(-1.75, 1.05, -0.2), o(-1.95, 1.5, -2.05), 46), C(o(-1.78, 1.08, -0.5), o(-1.95, 1.52, -2.05), 44), seg(t, 2.45, 4.62)) },
  // ---- "You see, it's 1929," ----
  { k: "era", s: 4.62, e: 6.75, light: "day", cInf: 0, sunAz: 130, cam: (t) => mv(C([3.4, 1.5, 24], [0, 5.9, 0], 50), C([2.8, 1.55, 21.5], [0, 6.1, 0], 48), seg(t, 4.62, 6.75)) },
  // ---- "and he's a twenty-four-year-old doctor with a crazy idea." ----
  { k: "young", s: 6.75, e: 9.84, light: "day", cInf: 6, sunAz: 100, cam: (t) => mv(C(o(2.1, 1.55, -0.3), o(2.15, 1.65, -3.2), 46), C(o(2.15, 1.6, -0.7), o(2.2, 1.72, -3.2), 44), seg(t, 6.75, 9.84)) },
  // ---- "What if you could slide a tube through a vein, all the way into a living heart?" ----
  { k: "chart", s: 9.84, e: 14.3, light: "day", cInf: 0, sunAz: 110, cam: (t) => mv(C(o(2.6, 2.1, -1.2), o(2.6, 2.1, -3.97), 42), C(o(2.6, 2.1, -1.5), o(2.6, 2.1, -3.97), 40), seg(t, 9.84, 14.3)) },
  // ---- "His boss says no. Way too dangerous." ----
  { k: "boss", s: 14.3, e: 17.3, light: "day", cInf: 6, sunAz: 150, cam: (t) => mv(C(ch(-0.2, 1.5, 2.6), ch(-0.3, 1.35, -1.0), 48), C(ch(-0.15, 1.5, 2.25), ch(-0.25, 1.38, -1.0), 46), seg(t, 14.3, 17.3)) },
  // ---- "So he goes to the nurse who guards the instruments." ----
  { k: "nurse", s: 17.3, e: 19.95, light: "day", cInf: 4, sunAz: 140, cam: (t) => mv(C(o(-0.7, 1.55, -1.05), o(3.4, 1.3, 0.6), 54), C(o(-0.5, 1.55, -1.0), o(3.4, 1.32, 0.6), 52), seg(t, 17.3, 19.95)) },
  // ---- "She agrees to help, on one condition: he tries it on her." ----
  { k: "cond", s: 19.95, e: 23.4, light: "day", cInf: 6, sunAz: 140, cam: (t) => mv(C(o(-0.1, 1.55, -0.95), o(3.3, 1.4, 0.45), 48), C(o(0.15, 1.56, -0.85), o(3.3, 1.42, 0.45), 46), seg(t, 19.95, 23.4)) },
  // ---- "So he straps her down, pretends to numb her arm," ----
  { k: "strap", s: 23.4, e: 26.45, light: "day", cInf: 4, sunAz: 110, cam: (t) => mv(C(o(-0.5, 2.25, 3.2), o(0.0, 1.25, -0.75), 48), C(o(-0.6, 2.05, 2.7), o(-0.1, 1.25, -0.75), 46), seg(t, 23.4, 26.45)) },
  // ---- "and while she can't see, does it on himself." ----
  { k: "sneak", s: 26.45, e: 29.1, light: "day", cInf: 8, sunAz: 110, cam: (t) => mv(C(o(-1.35, 1.62, 1.35), o(0.2, 1.38, -1.5), 46), C(o(-1.25, 1.6, 1.1), o(0.25, 1.4, -1.5), 44), seg(t, 26.45, 29.1)) },
  // ---- "He slides the tube into his own vein," ----
  { k: "vein", s: 29.1, e: 31.3, light: "day", cInf: 8, sunAz: 100, cam: (t) => mv(C(o(-1.55, 1.55, 0.2), o(-1.95, 1.3, -2.05), 42), C(o(-1.6, 1.5, -0.1), o(-1.95, 1.28, -2.05), 38), seg(t, 29.1, 31.3)) },
  // ---- "unties her," ----
  { k: "untie", s: 31.3, e: 32.4, light: "day", cInf: 6, sunAz: 110, cam: (t) => mv(C(o(-0.6, 1.55, 3.1), o(-0.95, 1.3, -0.45), 48), C(o(-0.62, 1.55, 2.85), o(-0.95, 1.3, -0.45), 47), lin(t, 31.3, 32.4)) },
  // ---- "and they walk downstairs to the X-ray room, with the tube still hanging out of his arm." ----
  { k: "stairs", s: 32.4, e: 36.5, light: "day", cInf: 4, sunAz: 120, cam: (t) => kf(t, [[32.4, C(st(0.4, 1.35, 4.3), st(0, 2.0, -2.5), 52)], [34.9, C(st(0.35, 1.3, 3.9), st(0, 1.6, -1.0), 50)],
      [35.9, C(st(0.25, 1.2, 3.0), st(0.1, 1.1, 0.6), 44)], [36.5, C(st(0.25, 1.2, 2.9), st(0.1, 1.1, 0.8), 43)]]) },
  // ---- "He pushes it further, and there it is on the screen." ----
  { k: "xray", s: 36.5, e: 39.25, light: "night", cInf: 6, sunAz: 120, cam: (t) => mv(C(xr(0.9, 1.55, 2.5), xr(0.35, 1.15, -1.5), 48), C(xr(0.7, 1.45, 1.8), xr(0.3, 1.1, -1.5), 46), seg(t, 36.5, 39.25)) },
  // ---- "A tube, inside his own beating heart." ----
  { k: "heart", s: 39.25, e: 42.4, light: "night", cInf: 4, sunAz: 120, cam: (t) => mv(C(xr(0, 1.0, 0.75), xr(0, 0.98, -1.55), 40), C(xr(0, 0.94, 0.4), xr(0, 0.92, -1.55), 35), seg(t, 39.25, 42.4)) },
  // ---- "And what does he get for it?" ----
  { k: "get", s: 42.4, e: 43.9, light: "day", cInf: 6, sunAz: 150, cam: (t) => mv(C(sb(-0.1, 1.55, 3.6), sb(-0.3, 1.5, -0.5), 46), C(sb(-0.15, 1.56, 3.3), sb(-0.3, 1.52, -0.5), 45), lin(t, 42.4, 43.9)) },
  // ---- "Fired." ----
  { k: "fired", s: 43.9, e: 45.0, light: "day", cInf: 8, sunAz: 150, cam: (t) => mv(C(sb(0.4, 1.62, 0.55), sb(0.1, 1.62, -1.8), 42), C(sb(0.38, 1.62, 0.35), sb(0.1, 1.63, -1.8), 40), lin(t, 43.9, 45.0)) },
  // ---- "Berlin's most famous surgeon throws him out," ----
  { k: "out", s: 45.0, e: 47.6, light: "day", cInf: 4, sunAz: 150, cam: (t) => mv(C(sb(-10.0, 1.5, 0.55), sb(-4.5, 1.35, -0.15), 46), C(sb(-9.8, 1.5, 0.5), sb(-4.8, 1.38, -0.1), 46), seg(t, 45.0, 47.6)) },
  // ---- "and he gives up on hearts and becomes a small-town doctor." ----
  { k: "village", s: 47.6, e: 50.5, light: "day", cInf: 0, sunAz: 120, cam: (t) => mv(C(vg(4.5, 1.7, 10.5), vg(0.4, 2.3, -1), 46), C(vg(3.6, 1.7, 9.0), vg(0.5, 2.2, -1), 45), seg(t, 47.6, 50.5)) },
  // ---- "But twenty-seven years later, he wins the Nobel Prize." ----
  { k: "nobel", s: 50.5, e: 54.35, light: "day", cInf: 6, sunAz: 150, cam: (t) => kf(t, [[50.5, C(cl(0.75, 1.4, 1.9), cl(0.3, 1.2, -1.5), 46)], [52.6, C(cl(0.6, 1.42, 1.4), cl(0.25, 1.3, -1.6), 44)], [53.3, C(cl(0.5, 1.45, 1.15), cl(0.2, 1.45, -1.6), 44)], [54.35, C(cl(0.48, 1.45, 1.05), cl(0.2, 1.48, -1.6), 44)]]) },
  // ---- "And the famous surgeon who fired him?" ----
  { k: "karma", s: 54.35, e: 56.3, light: "day", cInf: 6, sunAz: 150, cam: (t) => mv(C(sb(0.9, 1.6, 0.4), sb(2.3, 1.75, -3.4), 46), C(sb(1.1, 1.6, 0.0), sb(2.3, 1.75, -3.4), 45), seg(t, 54.35, 56.3)) },
  // ---- "Nominated fifty-six times." ----
  { k: "tally", s: 56.3, e: 58.5, light: "day", cInf: 0, sunAz: 150, cam: (t) => mv(C(sb(3.15, 2.1, -1.35), sb(3.3, 2.1, -3.94), 42), C(sb(3.2, 2.1, -1.6), sb(3.3, 2.1, -3.94), 40), seg(t, 56.3, 58.5)) },
  // ---- "Never won." ----
  { k: "never", s: 58.5, e: TOTAL / FPS, light: "day", cInf: 8, sunAz: 150, cam: (t) => mv(C(sb(2.25, 1.66, -1.5), sb(2.0, 1.64, -3.1), 42), C(sb(2.22, 1.66, -1.9), sb(2.0, 1.66, -3.1), 38), seg(t, 58.5, TOTAL / FPS)) },
];
export const SHOTS: ShotDef[] = DEFS.map((d, i) => {
  const { s, e, ...rest } = d;
  return { ...rest, id: i + 1, a: F(s), b: i === DEFS.length - 1 ? TOTAL : F(e) };
});
export const SHOT_ID: Record<string, number> = Object.fromEntries(SHOTS.map((s) => [s.k, s.id]));
export const lightOf = (s: ShotDef, _t: number): Light => s.light;
export const XFADE: Record<number, number> = {};
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];
export const camAt = (id: number, f: number): Cam => {
  const s = SHOTS[id - 1], t = f / FPS, u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  return s.cam(t, u);
};
export const dofAt = (f: number) => ({ cInf: shotAt(f).cInf, focus: undefined as undefined | ((f: number) => V3) });
