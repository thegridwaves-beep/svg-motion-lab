// "The Cardiff Giant" (George Hull, 1869): voice clock (Chris v4, force-aligned words, 42.32 s) and one camera
// per shot. Every set is its own box far from the others (gsets.ts); each shot has a key `k` that world.ts stages by.
import type { LName } from "./lights";
export const FPS = 30;
export const TOTAL = 1270;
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
export const FARM: [number, number] = [0, 0];
export const STREET: [number, number] = [2000, 2000];
export const STUDIO: [number, number] = [-1500, -1500];
export const CHURCH: [number, number] = [-1500, -1300];
export const TENT: [number, number] = [-1500, -1100];
export const MUSEUM: [number, number] = [-1500, -900];
export const COURT: [number, number] = [-1500, -700];

// ---------------- cues (force-aligned word times) ----------------
export const Q = {
  carve: 1.44, giant: 2.8, buried: 3.62, farm: 4.76, lost: 6.4, argument: 6.84, preacher: 7.5, swore: 8.26, giants: 8.64, earth: 9.82,
  made: 10.88, workers: 12.78, digging: 13.16, find: 14.26, whole: 15.54, mind: 17.02, people: 17.7, fifty: 18.22, cents: 18.6, fifty2: 25.3,
  scientist: 20.24, humbug: 21.3, nobody: 22.0, barnum: 24.24, offers: 24.64, thousand: 25.78, they: 26.84, no: 27.22,
  makes: 28.52, copy: 29.24, says: 30.0, fake: 31.0, fake2: 33.3, sells: 33.66, tickets: 34.26, original: 34.86,
  sue: 36.2, judge: 37.02, judgesays: 37.3, bring: 37.98, court: 38.88, swear: 39.86, real: 40.38,
}
export const scopeAt = (_t: number) => false;

export type Light = LName;
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type ShotDef = { id: number; k: string; a: number; b: number; light: Light; cInf: number; cam: (t: number, u: number) => Cam; sunAz?: number; sunEl?: number; top?: boolean; under?: boolean };
const F = (s: number) => Math.round(s * FPS);
const C = (pos: V3, look: V3, fov = 42, roll = 0): Cam => ({ pos, look, fov, roll });
const mv = (a: Cam, b: Cam, k: number): Cam => ({ pos: lerp3(a.pos, b.pos, k), look: lerp3(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k) });
const seg = (t: number, a: number, b: number) => glide((t - a) / (b - a));
const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const at = (O: [number, number]) => (x: number, y: number, z: number): V3 => [O[0] + x, y, O[1] + z];
export const fo = at(FARM), sr = at(STREET), st = at(STUDIO), ch = at(CHURCH), tt = at(TENT), mu = at(MUSEUM), co = at(COURT);

type Def = Omit<ShotDef, "id" | "a" | "b"> & { s: number; e: number };
const IN = 150, OUT = 130;
const DEFS: Def[] = [
  // ---- "He paid sculptors to carve a ten-foot stone giant," ----
  { k: "carve", s: 0, e: 2.6, light: "day", cInf: 0, sunAz: IN, cam: (t) => mv(C(st(2.2, 2.0, 3.5), st(0.1, 0.9, -0.8), 54), C(st(1.9, 1.95, 3.0), st(0.1, 0.95, -0.8), 52), seg(t, 0, 2.6)) },
  // ---- "and buried it on his cousin's farm." ----
  { k: "bury", s: 2.6, e: 5.4, light: "night", cInf: 0, sunAz: 120, cam: (t) => mv(C(fo(1.7, 2.4, 6.0), fo(0, 0.5, -0.2), 50), C(fo(1.4, 2.2, 5.3), fo(0, 0.55, -0.2), 48), seg(t, 2.6, 5.4)) },
  // ---- "You see, he'd lost an argument with a preacher" ----
  { k: "preacher", s: 5.4, e: 8.1, light: "day", cInf: 4, sunAz: IN, cam: (t) => mv(C(ch(0.55, 1.75, 3.3), ch(-0.2, 1.6, -1.2), 50), C(ch(0.45, 1.75, 2.9), ch(-0.2, 1.62, -1.2), 48), seg(t, 5.4, 8.1)) },
  // ---- "who swore giants once walked the Earth." ----
  { k: "giants", s: 8.1, e: 10.2, light: "day", cInf: 6, sunAz: IN, cam: (t) => mv(C(ch(0.15, 1.95, 0.6), ch(0.05, 2.0, -2.7), 44), C(ch(0.15, 1.97, 0.3), ch(0.05, 2.05, -2.7), 42), seg(t, 8.1, 10.2)) },
  // ---- "So he made one." ----
  { k: "made", s: 10.2, e: 11.55, light: "day", cInf: 8, sunAz: IN, cam: (t) => mv(C(ch(-0.5, 1.62, 2.0), ch(-0.75, 1.55, 0), 40), C(ch(-0.55, 1.62, 1.75), ch(-0.75, 1.56, 0), 38), lin(t, 10.2, 11.55)) },
  // ---- "A year later, workers digging a well "find" it." ----
  { k: "find", s: 11.55, e: 15.1, light: "day", cInf: 0, sunAz: OUT, cam: (t) => mv(C(fo(-1.0, 1.8, 5.6), fo(0, 0.7, -0.3), 48), C(fo(-0.8, 1.9, 4.6), fo(0, 0.6, -0.3), 48), seg(t, 11.55, 15.1)) },
  // ---- "And the whole country loses its mind. People pay fifty cents just to see it." ----
  { k: "crowd", s: 15.1, e: 19.7, light: "day", cInf: 0, sunAz: IN, cam: (t) => mv(C(tt(0.6, 2.4, 3.7), tt(0.3, 0.85, -0.5), 58), C(tt(0.55, 2.3, 3.35), tt(0.3, 0.9, -0.5), 56), seg(t, 15.1, 19.7)) },
  // ---- "A top scientist calls it a humbug. Nobody cares." ----
  { k: "humbug", s: 19.7, e: 23.2, light: "day", cInf: 4, sunAz: IN, cam: (t) => mv(C(tt(0.2, 1.6, 3.7), tt(-0.25, 1.3, -0.6), 48), C(tt(0.1, 1.6, 3.2), tt(-0.25, 1.32, -0.6), 46), seg(t, 19.7, 23.2)) },
  // ---- "Then P. T. Barnum offers them fifty thousand dollars. They say no." ----
  { k: "offer", s: 23.2, e: 27.65, light: "day", cInf: 6, sunAz: IN, cam: (t) => mv(C(tt(-0.05, 1.55, 3.65), tt(-0.05, 1.38, 0.8), 48), C(tt(-0.05, 1.55, 3.25), tt(-0.05, 1.4, 0.8), 46), seg(t, 23.2, 27.65)) },
  // ---- "So Barnum makes his own copy, and says theirs is the fake." ----
  { k: "copy", s: 27.65, e: 31.95, light: "day", cInf: 0, sunAz: IN, cam: (t) => mv(C(mu(0.35, 1.8, 3.7), mu(-0.1, 1.2, -1.0), 54), C(mu(0.25, 1.75, 3.3), mu(-0.1, 1.22, -1.0), 52), seg(t, 27.65, 31.95)) },
  // ---- "And his fake of the fake sells more tickets" ----
  { k: "line", s: 31.95, e: 33.55, light: "day", cInf: 0, sunAz: OUT, cam: (t) => mv(C(sr(0.55, 1.6, 9.8), sr(0.55, 2.4, -1.5), 54), C(sr(0.65, 1.6, 9.1), sr(0.65, 2.45, -1.5), 54), lin(t, 31.95, 33.55)) },
  // ---- "than the original." ----
  { k: "empty", s: 33.55, e: 35.7, light: "day", cInf: 0, sunAz: IN, cam: (t) => mv(C(tt(0.45, 1.7, 3.5), tt(-0.35, 1.05, 0.3), 50), C(tt(0.4, 1.68, 3.1), tt(-0.35, 1.08, 0.3), 48), seg(t, 33.55, 35.7)) },
  // ---- "When they sue him, the judge says," ----
  { k: "court", s: 35.7, e: 37.9, light: "day", cInf: 4, sunAz: IN, cam: (t) => mv(C(co(-0.1, 1.7, 1.7), co(0, 1.85, -3.0), 48), C(co(-0.1, 1.72, 1.3), co(0, 1.9, -3.0), 46), seg(t, 35.7, 37.9)) },
  // ---- "bring your giant to court, and let it swear it's real." ----
  { k: "swear", s: 37.9, e: TOTAL / FPS, light: "day", cInf: 4, sunAz: IN, cam: (t) => mv(C(co(1.2, 1.75, 2.4), co(2.5, 2.0, -2.2), 46), C(co(1.9, 1.95, 0.9), co(2.55, 2.15, -2.2), 40), seg(t, 37.9, 41.6)) },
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
