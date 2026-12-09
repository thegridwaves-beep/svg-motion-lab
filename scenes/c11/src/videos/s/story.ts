// "The Man Who Rode the Thunder" (William Rankin, 26 July 1959): voice clock (Chris v4, force-aligned words, 29.28 s)
// and one camera per shot. Places sit far apart: the jet above a white cloud sea (HIGH), the top of the thunderhead
// (TOP), the inside of the storm (STORM) and the forest he lands in (WOOD). Each shot has a key `k` world.ts stages by.
import type { LName } from "./lights";
export const FPS = 30;
export const TOTAL = 878;
export const NEW_TOTAL = TOTAL;
export const warpF = (f: number) => f;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

// ---------------- places (x, z) and heights ----------------
export const HIGH: [number, number] = [0, 0];      // the jet, y = JY
export const TOP: [number, number] = [3000, 0];    // falling onto the thunderhead
export const STORM: [number, number] = [6000, 0];  // inside the storm
export const WOOD: [number, number] = [-3000, 0];  // the forest (ground y = 0)
export const JY = 400, TOPY = 405;

// ---------------- cues (force-aligned word times) ----------------
export const Q = {
  died: 1.04, fortyseven: 1.38, feet: 2.26, ejected: 3.04, right: 4.0, thunderstorm: 4.54, parachute: 5.82, opened: 6.88, worse: 9.38,
  wind: 10.22, threw: 11.24, up: 11.88, again: 12.28, again2: 13.12, hail: 14.26, pounded: 14.7, rain: 15.72, hold: 17.28, breath: 17.7,
  lightning: 18.92, lit: 19.38, thought: 20.88, dead: 21.46, landed: 22.94, forest: 23.52, checked: 24.3, watch: 24.72, falling: 26.34,
  forty: 27.02, minutes: 27.38,
};
export const scopeAt = (_t: number) => false;

/** the pilot's height inside the storm: free fall, the canopy opens, slow sink, then the updrafts throw him up three times */
export const chuteY = (t: number) => 214 - 6 * Math.max(0, Math.min(t - 5.45, Q.opened - 5.45)) - 1.5 * Math.max(0, Math.min(t - Q.opened, 4.2))
  + 14 * ramp(t, 11.1, 12.0) + 8 * ramp(t, 12.3, 12.75) - 5 * ramp(t, 12.75, 13.1) + 9 * ramp(t, 13.12, 13.6) - 1.0 * Math.max(0, t - 13.6);
/** canopy opening 0..1 */
export const chuteOpen = (t: number) => smooth((t - Q.opened + 0.05) / 0.35);
/** falling onto the thunderhead */
export const topY = (t: number) => 431 - 17.5 * (t - 3.9);

export type Light = LName;
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type ShotDef = { id: number; k: string; a: number; b: number; light: Light; cInf: number; cam: (t: number, u: number) => Cam; sunAz?: number; sunEl?: number; top?: boolean; under?: boolean };
const F = (s: number) => Math.round(s * FPS);
const C = (pos: V3, look: V3, fov = 42, roll = 0): Cam => ({ pos, look, fov, roll });
const mv = (a: Cam, b: Cam, k: number): Cam => ({ pos: lerp3(a.pos, b.pos, k), look: lerp3(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k) });
const seg = (t: number, a: number, b: number) => glide((t - a) / (b - a));
const at = (O: [number, number], y0 = 0) => (x: number, y: number, z: number): V3 => [O[0] + x, y0 + y, O[1] + z];
export const hi = at(HIGH, JY), tp = at(TOP), wd = at(WOOD);
/** relative to the pilot inside the storm at time t (camera lag `lag` seconds lets the updraft carry him through frame) */
export const sx = (t: number) => 0.5 * Math.sin(t * 1.3);
const sm = (t: number, lagK = 0) => (x: number, y: number, z: number): V3 => [STORM[0] + sx(t) * 0.6 + x, chuteY(t) - lagK * (chuteY(t) - chuteY(t - 0.5)) + y, STORM[1] + z];
const tpc = (t: number) => (x: number, y: number, z: number): V3 => [TOP[0] + x, topY(t) + y, TOP[1] + z];

type Def = Omit<ShotDef, "id" | "a" | "b"> & { s: number; e: number };
const DEFS: Def[] = [
  // ---- "His jet's engine died at forty-seven thousand feet," ----
  { k: "jet", s: 0, e: 2.65, light: "day", cInf: 0, sunAz: 120, sunEl: 30, cam: (t) => mv(C(hi(9.0, 1.9, 6.2), hi(1.2, 0.5, 0), 48), C(hi(8.2, 1.7, 5.4), hi(1.4, 0.55, 0), 46), seg(t, 0, 2.65)) },
  // ---- "so he ejected," ----
  { k: "eject", s: 2.65, e: 3.9, light: "day", cInf: 0, sunAz: 120, sunEl: 30, cam: (t) => mv(C(hi(7.0, 0.2, 8.6), hi(2.4, 2.4, 0), 54), C(hi(6.6, 0.6, 8.2), hi(2.0, 6.2, 0), 56), seg(t, 2.65, 3.9)) },
  // ---- "right into a thunderstorm." ----
  { k: "into", s: 3.9, e: 5.45, light: "day", cInf: 0, sunAz: 140, sunEl: 25, cam: (t) => { const c = tpc(Math.min(t, 5.0)); return C(c(1.6, 2.6, 5.2), c(-0.4, -4.2, -6.4), 54); } },
  // ---- "His parachute finally opened inside the storm, and that's when it got worse." ----
  { k: "chute", s: 5.45, e: 9.95, light: "sub", cInf: 0, cam: (t) => { const a = sm(t), k = seg(t, Q.opened - 0.2, Q.opened + 1.4);
    return mv(C(a(0.9, 1.6, 4.4), a(0, 1.4, 0), 48), C(a(1.3, 1.8, 8.2), a(0, 2.75, 0), 52), k); } },
  // ---- "The wind caught it and threw him back up." ----
  { k: "up", s: 9.95, e: 12.2, light: "sub", cInf: 0, cam: (t) => { const a = sm(t, 0.45); return C(a(2.0, -0.2, 8.6), a(0.2, 2.3, 0), 58); } },
  // ---- "Again. And again." ----
  { k: "again", s: 12.2, e: 14.1, light: "sub", cInf: 0, cam: (t) => { const a = sm(t, 0.45); return C(a(-5.8, 0.9, 7.0), a(0, 2.2, 0), 60); } },
  // ---- "Hail pounded him." ----
  { k: "hail", s: 14.1, e: 15.5, light: "sub", cInf: 0, cam: (t) => { const a = sm(t); return mv(C(a(0.5, 1.5, 2.9), a(0, 1.35, 0), 44), C(a(0.4, 1.5, 2.6), a(0, 1.38, 0), 42), seg(t, 14.1, 15.5)); } },
  // ---- "The rain was so thick he had to hold his breath." ----
  { k: "rain", s: 15.5, e: 18.45, light: "sub", cInf: 0, cam: (t) => { const a = sm(t); return mv(C(a(-1.0, 1.3, 3.8), a(0, 1.35, 0), 46), C(a(-0.8, 1.35, 3.2), a(0, 1.4, 0), 44), seg(t, 15.5, 18.45)); } },
  // ---- "Then lightning lit up his parachute," ----
  { k: "bolt", s: 18.45, e: 20.45, light: "sub", cInf: 0, cam: (t) => { const a = sm(t); return mv(C(a(2.6, 1.1, 8.0), a(0.4, 2.8, 0), 56), C(a(2.4, 1.2, 7.5), a(0.4, 2.9, 0), 55), seg(t, 18.45, 20.45)); } },
  // ---- "and he thought he was dead." ----
  { k: "dead", s: 20.45, e: 22.15, light: "sub", cInf: 0, cam: (t) => { const a = sm(t); return mv(C(a(0.25, 1.5, 2.4), a(0, 1.42, 0), 42), C(a(0.2, 1.5, 2.1), a(0, 1.44, 0), 40), seg(t, 20.45, 22.15)); } },
  // ---- "When he finally landed in a forest," ----
  { k: "forest", s: 22.15, e: 24.05, light: "day", cInf: 0, sunAz: 140, sunEl: 22, cam: (t) => mv(C(wd(5.5, 5.0, 14.0), wd(0, 6.0, 0), 54), C(wd(4.8, 4.8, 12.5), wd(0, 5.2, 0), 52), seg(t, 22.15, 24.05)) },
  // ---- "he checked his watch." ----
  { k: "watch", s: 24.05, e: 25.85, light: "day", cInf: 0, sunAz: 140, sunEl: 22, cam: (t) => mv(C(wd(1.2, 4.7, 4.2), wd(0, 4.75, 0), 46), C(wd(1.0, 4.7, 3.7), wd(0, 4.75, 0), 44), seg(t, 24.05, 25.85)) },
  // ---- "He'd been falling for forty minutes." ----
  { k: "forty", s: 25.85, e: TOTAL / FPS, light: "day", cInf: 0, sunAz: 140, sunEl: 22, cam: (t) => mv(C(wd(-0.9, 5.0, 4.4), wd(0, 6.25, 0), 46), C(wd(-0.8, 5.0, 3.9), wd(0, 6.3, 0), 44), seg(t, 25.85, 28.5)) },
];
export const SHOTS: ShotDef[] = DEFS.map((d, i) => {
  const { s, e, ...rest } = d;
  return { ...rest, id: i + 1, a: F(s), b: i === DEFS.length - 1 ? TOTAL : F(e) };
});
export const SHOT_ID: Record<string, number> = Object.fromEntries(SHOTS.map((s) => [s.k, s.id]));
export const lightOf = (s: ShotDef, _t: number): Light => s.light;
export const XFADE: Record<number, number> = {};
export const FLASH_AT = -100;
/** white flash overlay strength per frame: the two lightning strikes */
export const flashAt = (f: number) => {
  const t = f / FPS, k = (a: number) => (t >= a && t < a + 0.2 ? 1 - (t - a) / 0.2 : 0);
  const k2 = (a: number) => (t >= a && t < a + 0.12 ? 1 - (t - a) / 0.12 : 0);
  return Math.max(0.6 * k2(Q.lightning - 0.04), 0.4 * k2(Q.lit - 0.02));
};
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];
export const camAt = (id: number, f: number): Cam => {
  const s = SHOTS[id - 1], t = f / FPS, u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  return s.cam(t, u);
};
export const dofAt = (f: number) => ({ cInf: shotAt(f).cInf, focus: undefined as undefined | ((f: number) => V3) });
