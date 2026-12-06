// "Why Warships Were Painted Like Zebras": voice clock (Chris v4, force-aligned words, 73.76 s) and one camera per shot.
// Harbour at the origin (quay edge z = 0, water z > 0), Admiralty office and U-boat control room far away, open-sea
// battle at (X0, Z0). The sea scenario is one analytic timeline shared by every view (surface, periscope, top-down).
// Every cut sits on a word from words.json; each shot has a key `k` that world.ts stages by.
import type { LName } from "./lights";
export const FPS = 30;
export const TOTAL = 2213;
export const NEW_TOTAL = TOTAL;
export const warpF = (f: number) => f;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

// ---------------- the sea scenario ----------------
export const X0 = 2500, Z0 = 2500;
const TH = (64 * Math.PI) / 180;
export const ST = Math.sin(TH), CT = Math.cos(TH);
export const T_FIRE = 48.95, T_CROSS = 68.0, T_HIT = 71.35, V_SHIP = 6, DZ = 130;
export const U_TORP = DZ / (CT * (T_CROSS - T_FIRE));
export const GS = (DZ * (T_HIT - T_CROSS)) / (T_CROSS - T_FIRE);   // z of the grey hull's near side
export const GREY_Z = Z0 + GS + 5;
export const X1 = (DZ * ST) / CT;                                   // where the torpedo crosses the zebra's track
const LEADX = X1 + 38;                                              // zebra centre at T_CROSS: stern 10 m past the crossing
const GREY_OFF = (GS * ST) / CT - 38 - V_SHIP * (T_HIT - T_CROSS);
export const zebraX = (t: number) => X0 + LEADX + V_SHIP * (t - T_CROSS);
/** the grey ship: steady 6 m/s until the hit, then it loses way */
export const greyX = (t: number) => t <= T_HIT ? zebraX(t) + GREY_OFF : zebraX(T_HIT) + GREY_OFF + (V_SHIP * (1 - Math.exp(-0.8 * (t - T_HIT)))) / 0.8;
export const SUB_Y = -8.0;
export const SUB_BOW: V3 = [X0, SUB_Y + 0.4, Z0 - DZ];
export const SUB_DIR: [number, number] = [ST, CT];
/** screen-right when looking along the torpedo track */
export const SUB_R: [number, number] = [-CT, ST];
export const torpAt = (t: number): V3 => {
  const d = U_TORP * Math.max(0, t - T_FIRE);
  return [SUB_BOW[0] + ST * d, t < T_FIRE + 1.6 ? SUB_BOW[1] + (-2.6 - SUB_BOW[1]) * smooth((t - T_FIRE) / 1.6) : -2.6, SUB_BOW[2] + CT * d];
};
export const HIT_AT: V3 = [X0 + X1 + (GS * ST) / CT, 0, Z0 + GS];
/** the point the captain aimed at (on the zebra's track) and the ghost he thought he saw there */
export const AIM: V3 = [X0 + X1, 0, Z0];
export const PERI: V3 = [SUB_BOW[0] - ST * 15.4, 1.25, SUB_BOW[2] - CT * 15.4];
// sinking-ship vignette, the "blends into the sea" vignette and the harbour moorings
export const SINK: V3 = [X0 - 1300, 0, Z0 - 900];
export const BLEND: V3 = [X0 - 700, 0, Z0 - 500];
export const ZEBRA_M: V3 = [0, 0, 8.5], GREY_M: V3 = [66, 0, 8.5], CARGO_M: V3 = [-78, 0, 7.5];
export const SLIP_X = -128;

// ---------------- cues (force-aligned word times) ----------------
export const Q = {
  zebra0: 1.78, y1917: 3.58, subs: 5.36, build: 8.1, grey3: 11.22, sea3: 12.88, walks: 14.22, buckets: 14.82, black: 15.36, admirals: 16.76, laugh: 17.22,
  why: 18.6, polka: 20.2, desperate: 21.8, give: 22.94, one: 23.42, just: 24.16, circus: 26.24, admiral8: 27.4, perfectly: 29.46, morning: 31.52, together: 33.74,
  periscope: 34.62, rises: 35.32, captain: 37.4, perfect11: 39.64, ridiculous: 41.9, zebra11: 42.82, first: 44.4, easy: 45.64, speed: 47.06,
  direction: 47.88, fires: 48.88, doesnt: 51.08, takes: 53.84, aim: 56.0, going: 57.02, stripes: 58.9, whichEnd: 61.04, whichWay: 62.62,
  aimed: 64.5, wasnt: 65.64, behind: 68.08, straight: 69.5, greyOne: 71.3,
};
/** spy-glass overlay (periscope point of view) */
export const scopeAt = (t: number) => (t >= 39.15 && t < 43.5) || (t >= 46.3 && t < 48.62) || (t >= 57.85 && t < 63.3);

export type Light = LName;
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type ShotDef = { id: number; k: string; a: number; b: number; light: Light; cInf: number; cam: (t: number, u: number) => Cam; sunAz?: number; sunEl?: number; under?: boolean; top?: boolean };
const F = (s: number) => Math.round(s * FPS);
const C = (pos: V3, look: V3, fov = 42, roll = 0): Cam => ({ pos, look, fov, roll });
const mv = (a: Cam, b: Cam, k: number): Cam => ({ pos: lerp3(a.pos, b.pos, k), look: lerp3(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k) });
const seg = (t: number, a: number, b: number) => glide((t - a) / (b - a));
/** gentle constant-speed drift for short shots (no ease-out stall at the cut) */
const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const kf = (t: number, keys: [number, Cam][]): Cam => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) if (t < keys[i + 1][0]) return mv(keys[i][1], keys[i + 1][1], glide((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
  return keys[keys.length - 1][1];
};
const [OX, OZ] = [-1500, -1500], [RX, RZ] = [-1500, 1500];
const o = (x: number, y: number, z: number): V3 => [OX + x, y, OZ + z];
const r = (x: number, y: number, z: number): V3 => [RX + x, y, RZ + z];
/** direction from the periscope to the two ships (they sit ~7 degrees apart from there) */
const SHIPS_DIR = ((): [number, number] => { const a = (38 * Math.PI) / 180; return [Math.sin(a), Math.cos(a)]; })();
const GX = (t: number) => greyX(t);
/** periscope views only: the grey ship is cheated 60 m astern so the captain sees two separate ships (they overlap from the sub) */
export const POV_CHEAT = 60;

type Def = Omit<ShotDef, "id" | "a" | "b"> & { s: number; e: number };
const DEFS: Def[] = [
  // ---- "He painted a battleship like a zebra." ----
  { k: "hook", s: 0, e: 1.4, light: "day", cInf: 5, sunAz: 120, cam: (t) => mv(C([-3.0, 2.6, -3.4], [-6.2, 4.1, 3.5], 48), C([-3.35, 2.72, -2.6], [-6.1, 3.95, 3.5], 45), lin(t, 0, 1.4)) },
  { k: "reveal", s: 1.4, e: 2.6, light: "day", cInf: 0, sunAz: 120, cam: (t) => mv(C([40, 5.5, -3.5], [12, 6.5, 8.5], 50), C([45, 6.8, -5.6], [12, 6.2, 8.5], 46), lin(t, 1.4, 2.6)) },
  // ---- "You see, it's 1917." the grey fleet in the harbour ----
  { k: "harbour", s: 2.6, e: 4.9, light: "day", cInf: 0, sunAz: 140, cam: (t) => mv(C([175, 45, 60], [30, 0, -5], 44), C([165, 40, 55], [28, 1, -6], 43), seg(t, 2.6, 4.9)) },
  // ---- "German submarines are sinking ships faster than anyone can build them," ----
  { k: "uboat", s: 4.9, e: 6.7, light: "day", cInf: 3, sunAz: 120, cam: (t) => mv(C([SINK[0] - 6.9, 8.8, SINK[2] - 23.2], [SINK[0] + 11, 1.5, SINK[2] + 36], 44), C([SINK[0] - 6.3, 8.5, SINK[2] - 21.6], [SINK[0] + 11, 1.8, SINK[2] + 36], 42), lin(t, 4.9, 6.7)) },
  { k: "yard", s: 6.7, e: 8.62, light: "day", cInf: 6, sunAz: 110, cam: (t) => mv(C([SLIP_X - 11.5, 5.6, 26], [SLIP_X - 5, 5.4, 10], 46), C([SLIP_X - 11.2, 5.8, 24.5], [SLIP_X - 4.8, 5.6, 9], 46), lin(t, 6.7, 8.62)) },
  // ---- "and the navy's big plan is to paint everything grey, so it blends into the sea." ----
  { k: "paint", s: 8.62, e: 11.85, light: "day", cInf: 6, sunAz: 120, cam: (t) => mv(C([GREY_M[0] - 3.6, 2.6, GREY_M[2] + 17.5], [GREY_M[0] - 1.6, 3.7, GREY_M[2] + 5], 46), C([GREY_M[0] - 2.6, 2.9, GREY_M[2] + 16.3], [GREY_M[0] - 1.2, 3.9, GREY_M[2] + 5], 45), seg(t, 8.62, 11.85)) },
  { k: "blend", s: 11.85, e: 13.45, light: "day", cInf: 0, sunAz: 140, cam: (t) => { const x = BLEND[0] + V_SHIP * (t - 11.85);
      return mv(C([x - 14, 3.2, BLEND[2] - 120], [x + 4, 4.5, BLEND[2]], 30), C([x - 10, 3.0, BLEND[2] - 118], [x + 6, 4.5, BLEND[2]], 28), lin(t, 11.85, 13.45)); } },
  // ---- "So when he walks in with buckets of black and white paint, the admirals laugh him out of the room." ----
  { k: "door", s: 13.45, e: 15.3, light: "day", cInf: 6, sunAz: 100, cam: (t) => mv(C(o(-3.4, 1.5, 3.5), o(-7.0, 1.3, -0.1), 48), C(o(-3.8, 1.45, 3.0), o(-6.4, 1.2, 0.2), 46), seg(t, 13.45, 15.3)) },
  { k: "buckets", s: 15.3, e: 16.62, light: "day", cInf: 8, sunAz: 100, cam: (t) => mv(C(o(-3.85, 1.15, 2.85), o(-5.6, 1.0, 0.6), 46), C(o(-4.0, 1.12, 2.55), o(-5.6, 1.0, 0.6), 44), lin(t, 15.3, 16.62)) },
  { k: "laugh", s: 16.62, e: 18.5, light: "day", cInf: 8, sunAz: 100, cam: (t) => mv(C(o(0, 1.32, 1.5), o(0, 1.42, -2.1), 58), C(o(0, 1.34, 1.0), o(0, 1.44, -2.1), 52), seg(t, 16.62, 18.5)) },
  // ---- "Why stop there? Give it polka dots!" ----
  { k: "polka", s: 18.5, e: 21.3, light: "day", cInf: 10, sunAz: 100, cam: (t) => mv(C(o(0.35, 1.5, 0.5), o(0.05, 1.7, -2.0), 46), C(o(0.25, 1.52, 0.1), o(0.0, 1.72, -2.0), 44), seg(t, 18.5, 21.3)) },
  // ---- "But they're desperate, so they give him one ship. Just one." ----
  { k: "desperate", s: 21.3, e: 22.85, light: "day", cInf: 8, sunAz: 100, cam: (t) => mv(C(o(2.55, 1.62, -0.7), o(3.9, 1.95, -4.9), 46), C(o(2.65, 1.65, -1.0), o(3.95, 2.0, -4.9), 45), lin(t, 21.3, 22.85)) },
  { k: "oneship", s: 22.85, e: 25.0, light: "day", cInf: 4, sunAz: 130, cam: (t) => kf(t, [[22.85, C([0.5, 4.6, -13.8], [0.4, 4.6, 8.5], 44)], [23.9, C([0.3, 4.35, -12.6], [0.3, 4.45, 8.5], 44)],
      [24.45, C([-0.5, 3.35, -7.0], [-0.7, 3.25, 2.0], 40)], [25.0, C([-0.55, 3.3, -6.6], [-0.7, 3.2, 2.0], 39)]]) },
  // ---- "The sailors call it the circus boat," ----
  { k: "sweep", s: 25.0, e: 25.75, light: "day", cInf: 0, sunAz: 130, cam: (t) => mv(C([36, 9.5, -13], [2, 4.5, 8.5], 46), C([34.5, 9.8, -12.4], [2, 4.6, 8.5], 46), lin(t, 25.0, 25.75)) },
  { k: "circus", s: 25.75, e: 27.0, light: "day", cInf: 0, sunAz: 130, cam: (t) => mv(C([24, 3.3, -6.8], [12, 4.3, 3.5], 46), C([23.6, 3.35, -6.4], [11.6, 4.5, 3.5], 45), lin(t, 25.75, 27.0)) },
  // ---- "and the admiral makes sure his own ship stays perfectly grey." ----
  { k: "admgrey", s: 27.0, e: 30.9, light: "day", cInf: 0, sunAz: 120, cam: (t) => mv(C([GREY_M[0] - 2.6, 2.55, -5.0], [GREY_M[0] + 2.5, 4.2, 4.0], 44), C([GREY_M[0] - 2.3, 2.6, -4.4], [GREY_M[0] + 2.8, 4.6, 4.0], 42), seg(t, 27.0, 30.9)) },
  // ---- "Then one morning, the two ships are crossing the sea together, when a periscope rises out of the water." ----
  { k: "together", s: 30.9, e: 34.25, light: "day", cInf: 0, sunAz: 150, cam: (t) => { const x = zebraX(t), k = seg(t, 30.9, 34.25);
      return C([x + lerp(36, 30, k), lerp(23, 20, k), Z0 - 44], [x - 6, 0, Z0 + 12], 44); } },
  { k: "periscope", s: 34.25, e: 36.62, light: "day", cInf: 0, sunAz: 150, cam: (t) => { const [ux, uz] = SHIPS_DIR, k = lin(t, 34.25, 36.62);
      const rx = -uz, rz = ux, back = lerp(3.5, 3.1, k), side = -0.4;
      return C([PERI[0] - ux * back + rx * side, 0.55, PERI[2] - uz * back + rz * side], [PERI[0] + ux * 60, 0.0, PERI[2] + uz * 60], 42); } },
  // ---- "The submarine captain sees two ships." ----
  { k: "capt", s: 36.62, e: 39.15, light: "sub", cInf: 6, cam: (t) => mv(C(r(-0.62, 1.45, 2.35), r(-0.38, 1.32, 0), 58), C(r(-0.52, 1.48, 2.05), r(-0.36, 1.38, 0), 52), seg(t, 36.62, 39.15)) },
  // ---- "One perfect grey battleship, and one ridiculous zebra." (periscope) ----
  { k: "pov1", s: 39.15, e: 43.5, light: "day", cInf: 0, sunAz: 160, cam: (t) => { const g = GX(t), z = zebraX(t), k = seg(t, 40.95, 41.75);
      return C(PERI, [lerp(g - POV_CHEAT, z, k), 4.2, lerp(GREY_Z, Z0, k)], lerp(20, 18, seg(t, 39.15, 43.5))); } },
  // ---- "He goes for the zebra first. Easy." ----
  { k: "easy", s: 43.5, e: 46.3, light: "sub", cInf: 6, cam: (t) => mv(C(r(-2.3, 1.5, 1.5), r(-0.65, 1.38, 0.05), 48), C(r(-2.0, 1.5, 1.25), r(-0.65, 1.4, 0.05), 44), seg(t, 43.5, 46.3)) },
  // ---- "He checks its speed, its direction, and fires." ----
  { k: "pov2", s: 46.3, e: 48.62, light: "day", cInf: 0, sunAz: 160, cam: (t) => { const z = zebraX(t), lead = 6 + 16 * seg(t, 46.9, 48.4);
      return C(PERI, [z + lead, 3.6, Z0], 20); } },
  { k: "lever", s: 48.62, e: 49.2, light: "sub", cInf: 6, cam: (t) => mv(C(r(-0.42, 1.22, 2.45), r(-0.3, 1.02, 0.3), 52), C(r(-0.4, 1.2, 2.3), r(-0.29, 1.0, 0.3), 50), lin(t, 48.62, 49.2)) },
  // ---- "But the torpedo doesn't hit the zebra." ----
  { k: "launch", s: 49.2, e: 50.0, light: "day", cInf: 0, under: true, cam: (t) => { const p = torpAt(t), [dx, dz] = SUB_DIR, [rx, rz] = SUB_R;
      return C([SUB_BOW[0] + dx * 5 + rx * 13, SUB_BOW[1] + 1.4, SUB_BOW[2] + dz * 5 + rz * 13], [p[0] + dx * 0.8, p[1] + 0.1, p[2] + dz * 0.8], 56); } },
  { k: "wake", s: 50.0, e: 52.55, light: "day", cInf: 0, sunAz: 170, cam: (t) => { const p = torpAt(t), [dx, dz] = SUB_DIR, [rx, rz] = SUB_R;
      return C([p[0] - dx * 20 - rx * 1.5, 9, p[2] - dz * 20 - rz * 1.5], [p[0] + dx * 60, 0, p[2] + dz * 60], 44); } },
  // ---- "You see, a torpedo takes so long to get there, you have to aim where the ship is going to be." (top-down, image up = +x) ----
  { k: "top1", s: 52.55, e: 57.85, light: "day", cInf: 0, top: true, sunAz: 90, sunEl: 70, cam: (t) => { const k = seg(t, 52.55, 57.85);
      return C([X0 + 130, lerp(545, 525, k), Z0 - 60], [X0 + 130, 0, Z0 - 60], 40); } },
  // ---- "And those crazy stripes made it almost impossible to tell which end was the front, or which way it was going." ----
  { k: "pov3", s: 57.85, e: 60.9, light: "day", cInf: 0, sunAz: 160, cam: (t) => C(PERI, [zebraX(t), 5.0, Z0], lerp(13, 10.5, seg(t, 57.85, 60.9))) },
  { k: "pov4", s: 60.9, e: 63.3, light: "day", cInf: 0, sunAz: 160, cam: (t) => C(PERI, [zebraX(t), 7.5, Z0], lerp(15, 14, seg(t, 60.9, 63.3))) },
  // ---- "So he aimed at a ship that wasn't there." ----
  { k: "dazed", s: 63.3, e: 64.3, light: "sub", cInf: 6, cam: (t) => mv(C(r(-1.9, 1.48, 0.98), r(-0.62, 1.36, 0.05), 46), C(r(-1.75, 1.48, 0.88), r(-0.62, 1.37, 0.05), 43), lin(t, 63.3, 64.3)) },
  { k: "top2", s: 64.3, e: 66.72, light: "day", cInf: 0, top: true, sunAz: 90, sunEl: 70, cam: (t) => { const k = seg(t, 64.3, 66.72);
      return C([X0 + 282, lerp(255, 240, k), Z0 - 4], [X0 + 282, 0, Z0 - 4], 40); } },
  // ---- "The torpedo slid right behind the zebra," ----
  { k: "stern", s: 66.72, e: 69.1, light: "day", cInf: 0, sunAz: 140, cam: (t) => { const x = zebraX(t), k = seg(t, 66.72, 69.1);
      return C([x - lerp(22.5, 23.5, k), lerp(9.2, 9.5, k), Z0 - lerp(7.5, 7.8, k)], [x - 37, 0.3, Z0 + 1.5], 50); } },
  // ---- "and straight into the admiral's perfect grey one." ----
  { k: "tea", s: 69.1, e: 70.25, light: "day", cInf: 6, sunAz: 140, cam: (t) => { const g = GX(t), k = lin(t, 69.1, 70.25);
      return C([g + 2.4, lerp(4.45, 4.4, k), GREY_Z - lerp(8.2, 7.7, k)], [g + 3.0, 4.6, GREY_Z - 3.8], 40); } },
  { k: "boom", s: 70.25, e: 72.6, light: "day", cInf: 0, sunAz: 140, cam: (t) => { const g = GX(t), up = seg(t, 71.3, 72.35);
      return C([g - 9, 6.2, Z0 + 3.4], [g - 1, lerp(6.4, 15.5, up), GREY_Z - 4], lerp(56, 60, up)); } },
  { k: "soaked", s: 72.6, e: TOTAL / FPS, light: "day", cInf: 6, sunAz: 140, cam: (t) => { const g = GX(t), k = lin(t, 72.6, TOTAL / FPS);
      return C([g + 3.6, 5.0, GREY_Z - lerp(8.4, 7.8, k)], [g + 3.0, 4.6, GREY_Z - 3.8], 40); } },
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
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
/** no camera kicks: the impact sells itself (no jitter anywhere) */
export const KICKS: [number, number][] = [];
export const camAt = (id: number, f: number): Cam => {
  const s = SHOTS[id - 1], t = f / FPS, u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  return s.cam(t, u);
};
export const dofAt = (f: number) => ({ cInf: shotAt(f).cInf, focus: undefined as undefined | ((f: number) => V3) });
export const recAt = (_t: number) => false;
/** scenario time for the sea in a shot: the top-down diagrams run on their own clocks */
export const seaT = (k: string, t: number) => (k === "top1" ? T_FIRE + (t - 52.55) * 0.5 : k === "top2" ? T_CROSS - 1.5 + (t - 64.3) : t);
