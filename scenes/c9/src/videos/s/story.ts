// "The Captain of Köpenick" (Wilhelm Voigt, 1906): voice clock (Chris v4, force-aligned words, 38.59 s) and one camera
// per shot. Every set is its own box far from the others (ksets.ts); each shot has a key `k` that world.ts stages by.
import type { LName } from "./lights";
export const FPS = 30;
export const TOTAL = 1158;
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
export const HALL: [number, number] = [0, 0];
export const STREET: [number, number] = [2000, 2000];
export const SHOP: [number, number] = [-1500, -1500];
export const WORK: [number, number] = [-1500, -1300];
export const MAYOR: [number, number] = [-1500, -1100];
export const PALACE: [number, number] = [-1500, -900];
export const MUSEUM: [number, number] = [-1500, -700];
export const CELL: [number, number] = [-1500, -500];

// ---------------- cues (force-aligned word times) ----------------
export const Q = {
  uniform: 1.42, shop: 2.64, took: 3.3, town: 4.16, y1906: 5.88, broke: 7.62, shoemaker: 7.96, prison: 8.76,
  germany: 9.96, nobody: 11.24, questions: 11.58, uniform2: 12.18, walks: 13.36, soldiers: 14.06, says: 14.7, follow: 15.24,
  theydo: 16.04, marches: 17.12, townhall: 17.84, kopenick: 18.5, arrests: 19.34, mayor: 19.98, takes: 20.82, cash: 21.5,
  writes: 22.24, receipt: 22.74, signed: 24.08, name: 24.6, old: 25.16, warden: 25.84, ten: 26.56, caught: 27.86,
  four: 28.56, prison2: 29.42, kaiser: 30.42, hilarious: 31.26, pardons: 32.4, walksout: 33.88, famous: 34.46, wax: 35.9,
  figure: 36.24, london: 36.7,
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
const at = (O: [number, number]) => (x: number, y: number, z: number): V3 => [O[0] + x, y, O[1] + z];
export const hl = at(HALL), sr = at(STREET), sp = at(SHOP), wk = at(WORK), my = at(MAYOR), pl = at(PALACE), mu = at(MUSEUM), ce = at(CELL);

type Def = Omit<ShotDef, "id" | "a" | "b"> & { s: number; e: number };
const IN = 150, OUT = 130;
const DEFS: Def[] = [
  // ---- "He bought an old army uniform from a secondhand shop," ----
  { k: "hook1", s: 0, e: 2.95, light: "day", cInf: 4, sunAz: IN, cam: (t) => mv(C(sp(0.85, 1.5, 2.6), sp(-0.6, 1.3, -1.0), 48), C(sp(0.7, 1.5, 2.15), sp(-0.55, 1.35, -1.0), 46), seg(t, 0, 2.95)) },
  // ---- "and took over a whole town." ----
  { k: "hook2", s: 2.95, e: 4.95, light: "day", cInf: 0, sunAz: OUT, cam: (t) => mv(C(hl(-10, 1.0, 26), hl(-17, 9, 0), 52), C(hl(-10.2, 1.05, 25.4), hl(-17, 9.6, 0), 52), lin(t, 2.95, 4.95)) },
  // ---- "You see, it's 1906," ----
  { k: "era", s: 4.95, e: 7.45, light: "day", cInf: 0, sunAz: OUT, cam: (t) => mv(C(sr(13, 1.7, 6.2), sr(-20, 3.6, 5.8), 50), C(sr(11, 1.75, 6.2), sr(-20, 3.8, 5.8), 49), seg(t, 4.95, 7.45)) },
  // ---- "and he's a broke shoemaker with a prison record." ----
  { k: "broke", s: 7.45, e: 9.6, light: "day", cInf: 6, sunAz: IN, cam: (t) => mv(C(wk(0.3, 1.45, 1.5), wk(0.0, 1.2, -1.7), 46), C(wk(0.25, 1.48, 1.15), wk(0.0, 1.25, -1.7), 44), seg(t, 7.45, 9.6)) },
  // ---- "But in Germany back then, nobody questions a uniform." ----
  { k: "rule", s: 9.6, e: 13.0, light: "day", cInf: 0, sunAz: OUT, cam: (t) => mv(C(sr(-0.4, 1.6, 11.4), sr(0, 2.0, 1), 48), C(sr(0.2, 1.6, 10.6), sr(0.1, 1.9, 1), 47), seg(t, 9.6, 13.0)) },
  // ---- "So he walks up to some soldiers and says, "Follow me."" ----
  { k: "follow", s: 13.0, e: 15.95, light: "day", cInf: 4, sunAz: OUT, cam: (t) => mv(C(sr(0.4, 1.6, 11.8), sr(0.1, 1.4, 2.2), 50), C(sr(0.5, 1.6, 10.6), sr(0.2, 1.45, 2.2), 48), seg(t, 13.0, 15.95)) },
  // ---- "And they do." ----
  { k: "theydo", s: 15.95, e: 16.95, light: "day", cInf: 0, sunAz: OUT, cam: (t) => mv(C(sr(-0.6, 1.35, 13.2), sr(-0.6, 1.3, 5.6), 52), C(sr(-0.3, 1.35, 13.0), sr(-0.3, 1.3, 5.6), 52), lin(t, 15.95, 16.95)) },
  // ---- "He marches them to the town hall of Köpenick," ----
  { k: "march", s: 16.95, e: 19.25, light: "day", cInf: 0, sunAz: OUT, cam: (t) => mv(C(hl(-3.5, 1.4, 19), hl(-1.5, 5.8, 1), 50), C(hl(-3.0, 1.5, 17.5), hl(-1.0, 6.4, 1), 50), seg(t, 16.95, 19.25)) },
  // ---- "and arrests the mayor." ----
  { k: "arrest", s: 19.25, e: 20.45, light: "day", cInf: 0, sunAz: IN, cam: (t) => mv(C(my(0.2, 1.55, 3.3), my(0.0, 1.35, -1.0), 50), C(my(0.15, 1.55, 3.0), my(0.0, 1.38, -1.0), 49), lin(t, 19.25, 20.45)) },
  // ---- "Then he takes the town's cash," ----
  { k: "cash", s: 20.45, e: 22.15, light: "day", cInf: 8, sunAz: IN, cam: (t) => mv(C(my(-0.15, 1.5, 2.6), my(-0.4, 1.3, 0.3), 46), C(my(-0.2, 1.5, 2.25), my(-0.4, 1.32, 0.3), 44), seg(t, 20.45, 22.15)) },
  // ---- "and writes them a receipt." ----
  { k: "receipt", s: 22.15, e: 23.95, light: "day", cInf: 0, sunAz: IN, cam: (t) => mv(C(my(-0.05, 1.9, -0.55), my(-0.05, 0.8, -1.02), 42), C(my(-0.05, 1.78, -0.62), my(-0.05, 0.8, -1.02), 40), seg(t, 22.15, 23.95)) },
  // ---- "Signed with the name of his old prison warden." ----
  { k: "signed", s: 23.95, e: 26.4, light: "day", cInf: 6, sunAz: IN, cam: (t) => mv(C(my(0.05, 1.55, 1.5), my(-0.15, 1.5, -1.8), 46), C(my(0.0, 1.55, 1.15), my(-0.12, 1.52, -1.8), 44), seg(t, 23.95, 26.4)) },
  // ---- "Ten days later, he's caught." ----
  { k: "caught", s: 26.4, e: 28.35, light: "day", cInf: 4, sunAz: OUT, cam: (t) => mv(C(sr(0.2, 1.55, 10.8), sr(0, 1.3, 5.0), 46), C(sr(0.1, 1.55, 10.2), sr(0, 1.32, 5.0), 45), seg(t, 26.4, 28.35)) },
  // ---- "Four years in prison." ----
  { k: "prison", s: 28.35, e: 29.95, light: "day", cInf: 0, sunAz: IN, cam: (t) => mv(C(ce(0.4, 1.4, 2.6), ce(-0.85, 0.95, -2.3), 44), C(ce(0.35, 1.38, 2.4), ce(-0.85, 0.95, -2.3), 42), lin(t, 28.35, 29.95)) },
  // ---- "But the Kaiser thinks it's hilarious, and pardons him." ----
  { k: "kaiser", s: 29.95, e: 33.3, light: "day", cInf: 6, sunAz: IN, cam: (t) => mv(C(pl(0.3, 1.55, 2.4), pl(0.1, 1.42, -1.6), 48), C(pl(0.2, 1.55, 1.7), pl(0.1, 1.45, -1.6), 45), seg(t, 29.95, 33.3)) },
  // ---- "He walks out famous," ----
  { k: "famous", s: 33.3, e: 35.75, light: "day", cInf: 0, sunAz: OUT, cam: (t) => mv(C(sr(9.5, 1.6, 6.1), sr(-2, 1.5, 6.0), 48), C(sr(8.8, 1.6, 6.1), sr(-2, 1.55, 6.0), 47), seg(t, 33.3, 35.75)) },
  // ---- "and ends up a wax figure in London." ----
  { k: "wax", s: 35.75, e: TOTAL / FPS, light: "day", cInf: 4, sunAz: IN, cam: (t) => mv(C(mu(0.5, 1.6, 3.0), mu(0.0, 1.6, -2.0), 46), C(mu(0.2, 1.8, 1.6), mu(0.0, 1.98, -2.1), 30), seg(t, 35.75, 38.2)) },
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
