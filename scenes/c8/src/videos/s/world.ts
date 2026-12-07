// "He Tied Up His Nurse": one three.js world posed per frame from story.ts. Interiors (operating room, stairwell,
// X-ray room, three offices) and two exteriors (the hospital, the village) sit far apart; characters are the flat
// ink cards (cast.ts), everything else is real geometry. Painted fx (straps, bubbles, chalk diagrams, the fluoroscope
// image, the medal) are unlit cards.
import * as THREE from "three";
import { V, Kit } from "./build";
import { cloudHD } from "./paint";
import { Pen, Outfit, Expr, FrontOpts, SKINS, INK, fxPuff, fxBurst, townsfolk } from "./toon";
import { LIGHTS, LOOK, LightPreset, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, Stage, CamInfo, castBegin, person, blob, lidAt, q } from "./cast";
import { buildOR, buildStairs, buildXray, buildOffice, buildOutside } from "./hsets";
import { FPS, SHOTS, camAt, ShotDef, clamp01, smooth, lightOf, Q, OR, STAIRS, XRAY, CHIEF, SAUER, CLINIC, VILLAGE, HOSP, stairY, o as Oo, st as So, xr as Xo, ch as Co, sb as Bo, cl as Lo, vg as Go, V3 } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

// ---------------- cast ----------------
const FORSS: Outfit = { jacket: "#f4f3ee", pants: "#3a3f52", boots: "#2a2230", hat: "hair", hair: "#3a2a1e", skin: SKINS[1], buttons: "#c9ccd2" };
const FORSS_OLD: Outfit = { ...FORSS, hair: "#cfccc6", build: "stout", pants: "#4a4440" };
const NURSE: Outfit = { jacket: "#dfe9f2", pants: "#dfe9f2", boots: "#f4f4f0", hat: "hair", hair: "#8a5a32", dress: "#dfe9f2", nurseCap: true, skin: SKINS[0] };
const CHIEF_O: Outfit = { jacket: "#efede4", pants: "#3b3f52", boots: "#2a2230", hat: "hair", hair: "#b8b8b8", moustache: "#a8a8a8", skin: SKINS[2], build: "stout", buttons: "#c9ccd2" };
const SAUER_O: Outfit = { jacket: "#efede4", pants: "#24242c", boots: "#14141a", hat: "hair", hair: "#4a4448", skin: SKINS[1], build: "stout", buttons: "#c9ccd2" };
const SAUER_OLD: Outfit = { ...SAUER_O, hair: "#e2e0da" };
const TOWN0 = townsfolk(0), TOWN1 = townsfolk(1), TOWN2 = townsfolk(2), TOWN3 = townsfolk(3);

type Mode = "walk" | "run" | "stand" | "jump" | "sit";
type Key = [number, number, number, Mode?];
type W = { x: number; y: number; z: number; dx: number; dz: number; mode: Mode; phase: number; amt: number; pose: number };
const CYC: Record<string, number> = { walk: 1.3, run: 1.81 };
const walkAt = (keys: Key[], t: number, y0 = 0): W => {
  let ph = 0, dx = 0, dz = 1;
  for (let i = 0; i < keys.length; i++) {
    const [t0, x0, z0, m0] = keys[i], nx = keys[i + 1];
    const ex = nx ? nx[1] - x0 : 0, ez = nx ? nx[2] - z0 : 0, d = Math.hypot(ex, ez);
    if (d > 1e-3) { dx = ex / d; dz = ez / d; }
    const mode: Mode = m0 ?? (d > 1e-3 ? "walk" : "stand");
    if (!nx || t < nx[0]) {
      const k = nx && t > t0 ? (t - t0) / (nx[0] - t0) : 0;
      if (mode === "walk" || mode === "run") ph += (d * k) / CYC[mode];
      const moving = (mode === "walk" || mode === "run") && t >= t0 && !!nx;
      return { x: x0 + ex * k, y: y0, z: z0 + ez * k, dx, dz, mode: moving ? mode : "stand", phase: ph, amt: moving ? 1 : 0, pose: k };
    }
    if (mode === "walk" || mode === "run") ph += d / CYC[mode];
  }
  const l = keys[keys.length - 1];
  return { x: l[1], y: y0, z: l[2], dx, dz, mode: "stand", phase: ph, amt: 0, pose: 0 };
};
const S = (p: V3): W => ({ x: p[0], y: p[1], z: p[2], dx: 0, dz: 1, mode: "stand", phase: 0, amt: 0, pose: 0 });
const SIT = (p: V3): W => ({ ...S(p), mode: "sit" });

// ---------------- painted fx ----------------
const pop = (u: number) => { const x = clamp01(u); return x < 0.7 ? 1.12 * smooth(x / 0.7) : 1.12 - 0.12 * smooth((x - 0.7) / 0.3); };
const heartPath = (g: CanvasRenderingContext2D, cx: number, cy: number, s: number) => {
  g.beginPath(); g.moveTo(cx, cy + 0.9 * s);
  g.bezierCurveTo(cx - 1.25 * s, cy + 0.05 * s, cx - 0.95 * s, cy - 0.95 * s, cx, cy - 0.35 * s);
  g.bezierCurveTo(cx + 0.95 * s, cy - 0.95 * s, cx + 1.25 * s, cy + 0.05 * s, cx, cy + 0.9 * s); g.closePath();
};
/** a leather strap with a brass buckle (vertical band, 120 x 420) */
const strapDraw = (p: Pen) => {
  const g = p.g; g.lineJoin = "round";
  g.fillStyle = "#7a4a26"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.roundRect(28, 12, 64, 396, 14); g.fill(); g.stroke();
  g.strokeStyle = "rgba(255,230,190,0.55)"; g.lineWidth = 3; g.setLineDash([10, 9]);
  for (const x of [40, 80]) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x, 394); g.stroke(); }
  g.setLineDash([]);
  g.fillStyle = "#e0b84a"; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.roundRect(14, 176, 92, 68, 10); g.fill(); g.stroke();
  g.fillStyle = "#7a4a26"; g.fillRect(32, 194, 56, 32); g.fillStyle = "#c9962e"; g.fillRect(56, 186, 8, 48);
};
/** thought bubble: a heart with a tube curling into it (600 x 520) */
const ideaDraw = (p: Pen, u: number) => {
  const g = p.g, s = pop(u * 1.6);
  g.save(); g.translate(300, 260); g.scale(s, s); g.translate(-300, -260);
  g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 12;
  const puffs: [number, number, number][] = [[300, 215, 150], [175, 240, 95], [425, 240, 95], [235, 140, 90], [370, 140, 95], [300, 300, 105]];
  for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
  for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r - 6, 0, 7); g.fill(); }
  for (const [x, y, r] of [[118, 420, 30], [72, 478, 18]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
  heartPath(g, 335, 215, 85); g.fillStyle = "#e0245e"; g.fill(); g.lineWidth = 10; g.stroke();
  g.fillStyle = "rgba(255,255,255,0.55)"; g.beginPath(); g.ellipse(300, 175, 16, 24, -0.5, 0, 7); g.fill();
  g.lineCap = "round"; g.strokeStyle = INK; g.lineWidth = 22; g.beginPath(); g.moveTo(150, 300); g.bezierCurveTo(190, 340, 240, 150, 300, 230); g.stroke();
  g.strokeStyle = "#e8913a"; g.lineWidth = 11; g.stroke();
  g.restore();
};
/** chalk diagram: a person, the arm vein, the heart; the tube grows along the vein with u (700 x 1000) */
const VEIN: [number, number][] = [[118, 610], [148, 520], [178, 440], [212, 372], [258, 340], [318, 368], [362, 420], [392, 462]];
const chartDraw = (p: Pen, u: number, beat: number) => {
  const g = p.g; g.lineCap = "round"; g.lineJoin = "round";
  const chalk = (w: number, col = "rgba(244,244,236,0.92)") => { g.strokeStyle = col; g.lineWidth = w; };
  chalk(9);
  g.beginPath(); g.arc(350, 150, 82, 0, 7); g.stroke();                                     // head
  g.beginPath(); g.moveTo(318, 228); g.lineTo(312, 268); g.moveTo(382, 228); g.lineTo(388, 268); g.stroke();   // neck
  g.beginPath(); g.moveTo(312, 268); g.quadraticCurveTo(230, 272, 200, 330); g.lineTo(150, 470); g.lineTo(108, 620); g.lineTo(96, 760);  // shoulder + outer arm
  g.moveTo(388, 268); g.quadraticCurveTo(470, 272, 500, 330); g.lineTo(520, 560); g.lineTo(540, 760);     // other shoulder + arm
  g.moveTo(255, 360); g.lineTo(208, 480); g.lineTo(160, 640); g.lineTo(150, 770);                          // inner arm
  g.moveTo(255, 360); g.lineTo(262, 900); g.moveTo(460, 360); g.lineTo(452, 900);                          // torso sides
  g.stroke();
  chalk(5, "rgba(244,244,236,0.55)"); g.beginPath(); g.ellipse(122, 778, 30, 22, 0.3, 0, 7); g.stroke();  // hand
  // the vein, faint blue chalk
  chalk(7, "rgba(140,190,255,0.75)"); g.beginPath(); VEIN.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  // the heart, red chalk, beating
  const s = 1 + 0.09 * beat;
  heartPath(g, 395, 500, 62 * s); g.fillStyle = "rgba(226,70,90,0.55)"; g.fill(); chalk(8, "rgba(240,90,110,0.95)"); g.stroke();
  // the tube: thick yellow chalk along the vein up to u, a dot at its tip
  if (u > 0) {
    let L = 0; const seglen: number[] = [];
    for (let i = 1; i < VEIN.length; i++) { const d = Math.hypot(VEIN[i][0] - VEIN[i - 1][0], VEIN[i][1] - VEIN[i - 1][1]); seglen.push(d); L += d; }
    let left = L * clamp01(u), tip = VEIN[0];
    chalk(15, "rgba(255,214,90,0.95)"); g.beginPath(); g.moveTo(VEIN[0][0] - 40, VEIN[0][1] + 70); g.lineTo(VEIN[0][0], VEIN[0][1]);
    for (let i = 1; i < VEIN.length && left > 0; i++) {
      const k = Math.min(1, left / seglen[i - 1]); tip = [VEIN[i - 1][0] + (VEIN[i][0] - VEIN[i - 1][0]) * k, VEIN[i - 1][1] + (VEIN[i][1] - VEIN[i - 1][1]) * k];
      g.lineTo(tip[0], tip[1]); left -= seglen[i - 1];
    }
    g.stroke(); g.fillStyle = "#fff2b0"; g.beginPath(); g.arc(tip[0], tip[1], 13, 0, 7); g.fill();
  }
};
/** the chief's speech bubble: the idea (heart + tube), then a red X over it (560 x 460) */
const noDraw = (p: Pen, u: number, x: number, shake: number) => {
  const g = p.g, s = pop(u * 2.2);
  g.save(); g.translate(280 + shake * 10, 210); g.scale(s, s); g.translate(-280, -210);
  g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.ellipse(280, 200, 230, 165, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(330, 352); g.lineTo(380, 445); g.lineTo(380, 340); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(280, 200, 218, 153, 0, 0, 7); g.fill();
  heartPath(g, 300, 200, 70); g.fillStyle = "#e0245e"; g.fill(); g.lineWidth = 9; g.stroke();
  g.lineCap = "round"; g.strokeStyle = INK; g.lineWidth = 20; g.beginPath(); g.moveTo(150, 280); g.bezierCurveTo(190, 310, 230, 150, 280, 215); g.stroke();
  g.strokeStyle = "#e8913a"; g.lineWidth = 10; g.stroke();
  if (x > 0) {
    const k = clamp01(x * 1.4), e = 150 * k;
    for (const [w, c] of [[52, INK], [34, "#e3262e"]] as const) {
      g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(280 - 150, 200 - 150); g.lineTo(280 - 150 + 2 * e, 200 - 150 + 2 * e); g.stroke();
      if (x > 0.5) { const k2 = clamp01((x - 0.5) * 2.8); g.beginPath(); g.moveTo(280 + 150, 200 - 150); g.lineTo(280 + 150 - 300 * k2, 200 - 150 + 300 * k2); g.stroke(); }
    }
  }
  g.restore();
};
const exclDraw = (p: Pen) => {
  const g = p.g; g.font = "900 230px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = 26; g.strokeStyle = INK; g.strokeText("!", 150, 160); g.fillStyle = "#ffd23a"; g.fillText("!", 150, 160);
};
const sweatDraw = (p: Pen) => {
  const g = p.g; g.fillStyle = "#bfe8ff"; g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.moveTo(150, 40); g.bezierCurveTo(205, 130, 230, 175, 230, 205); g.arc(150, 205, 80, 0, Math.PI); g.bezierCurveTo(70, 175, 95, 130, 150, 40); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(122, 200, 14, 26, 0.3, 0, 7); g.fill();
};
/** cartoon anger mark (four red corner arcs) */
const angerDraw = (p: Pen, k: number) => {
  const g = p.g, s = 0.85 + 0.15 * k; g.save(); g.translate(150, 150); g.scale(s, s); g.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    g.save(); g.rotate((i * Math.PI) / 2);
    for (const [w, c] of [[34, INK], [18, "#e3262e"]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(22, -80); g.quadraticCurveTo(22, -22, 80, -22); g.stroke(); }
    g.restore();
  }
  g.restore();
};
/** phone ringing: arcs either side (400 x 300) */
const ringDraw = (p: Pen, k: number) => {
  const g = p.g; g.lineCap = "round";
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const r = 60 + i * 38 + 10 * k;
    for (const [w, c] of [[20, INK], [9, "#ffd23a"]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(200, 170, r, sd < 0 ? Math.PI - 0.55 : -0.55, sd < 0 ? Math.PI + 0.55 : 0.55); g.stroke(); }
  }
};
/** the gold medal popping in with sparkles (500 x 600) */
const medalDraw = (p: Pen, u: number, t: number) => {
  const g = p.g, s = pop(u * 1.5);
  g.save(); g.translate(250, 330); g.scale(s, s); g.rotate(0.08 * Math.sin(t * 3)); g.translate(-250, -330);
  g.lineJoin = "round"; g.strokeStyle = INK; g.lineWidth = 12;
  g.fillStyle = "#3b6fc4"; g.beginPath(); g.moveTo(150, 30); g.lineTo(230, 30); g.lineTo(270, 250); g.lineTo(200, 250); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#c0353a"; g.beginPath(); g.moveTo(350, 30); g.lineTo(270, 30); g.lineTo(230, 250); g.lineTo(300, 250); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#e9b93a"; g.beginPath(); g.arc(250, 380, 170, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#f7d56a"; g.beginPath(); g.arc(250, 380, 130, 0, 7); g.fill(); g.lineWidth = 7; g.stroke();
  // a profile in relief
  g.fillStyle = "#d8a42e"; g.beginPath(); g.moveTo(215, 470); g.lineTo(215, 430); g.quadraticCurveTo(190, 420, 200, 380); g.lineTo(188, 370); g.lineTo(204, 352);
  g.quadraticCurveTo(205, 290, 262, 292); g.quadraticCurveTo(318, 300, 312, 370); g.quadraticCurveTo(300, 420, 290, 470); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,0.6)"; g.beginPath(); g.ellipse(180, 310, 26, 44, 0.6, 0, 7); g.fill();
  g.restore();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + t * 1.6, r = 215 + 25 * Math.sin(t * 5 + i), x = 250 + Math.cos(a) * r * 0.85, y = 380 + Math.sin(a) * r, z = 18 + 10 * Math.sin(t * 7 + i * 2);
    if (u > 0.3) { g.fillStyle = "#fff6c0"; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? z * 0.35 : z; g.lineTo(x + Math.cos((k * Math.PI) / 4) * rr, y + Math.sin((k * Math.PI) / 4) * rr); } g.closePath(); g.fill(); g.stroke(); }
  }
};
/** confetti falling (600 x 1000) */
const confettiDraw = (p: Pen, k: number) => {
  const g = p.g, cols = ["#e3262e", "#ffd23a", "#3b6fc4", "#2fa86a", "#f28ab2", "#ffffff"];
  for (let i = 0; i < 46; i++) {
    const x = ((i * 137) % 560) + 20 + 20 * Math.sin(k * 6 + i), y = ((i * 263 + k * 1000) % 1000), a = i + k * 9;
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = cols[i % 6]; g.strokeStyle = INK; g.lineWidth = 3; g.fillRect(-11, -6, 22, 12); g.strokeRect(-11, -6, 22, 12); g.restore();
  }
};
/** the fluoroscope image: ribs, spine, the heart beating, the tube from his left arm (our right) into the heart (600 x 660) */
const TUBE: [number, number][] = [[600, 175], [520, 160], [440, 168], [370, 205], [330, 262], [322, 330], [338, 398], [352, 440]];
const screenDraw = (p: Pen, lit: number, u: number, beat: number, hot: number) => {
  const g = p.g, W2 = 600, H2 = 660;
  const bg = g.createRadialGradient(300, 330, 40, 300, 330, 420);
  bg.addColorStop(0, `rgb(${Math.round(40 + 60 * lit)},${Math.round(90 + 110 * lit)},${Math.round(60 + 70 * lit)})`); bg.addColorStop(1, `rgb(${Math.round(12 + 18 * lit)},${Math.round(34 + 40 * lit)},${Math.round(26 + 24 * lit)})`);
  g.fillStyle = bg; g.fillRect(0, 0, W2, H2);
  const bone = `rgba(${Math.round(150 + 90 * lit)},255,${Math.round(170 + 60 * lit)},${(0.25 + 0.6 * lit).toFixed(3)})`;
  g.lineCap = "round"; g.strokeStyle = bone;
  // spine
  for (let i = 0; i < 11; i++) { g.fillStyle = bone; g.beginPath(); g.roundRect(282, 40 + i * 56, 36, 44, 9); g.fill(); }
  // clavicles + ribs
  g.lineWidth = 16; g.beginPath(); g.moveTo(290, 120); g.quadraticCurveTo(200, 95, 90, 120); g.moveTo(310, 120); g.quadraticCurveTo(400, 95, 510, 120); g.stroke();
  g.lineWidth = 13;
  for (let i = 0; i < 7; i++) {
    const y = 150 + i * 62, w = 190 + i * 14 - (i > 4 ? (i - 4) * 26 : 0);
    g.beginPath(); g.moveTo(290, y); g.bezierCurveTo(290 - w * 0.6, y - 40, 300 - w * 1.2, y + 30, 300 - w * 1.05, y + 90); g.stroke();
    g.beginPath(); g.moveTo(310, y); g.bezierCurveTo(310 + w * 0.6, y - 40, 300 + w * 1.2, y + 30, 300 + w * 1.05, y + 90); g.stroke();
  }
  // the heart (a soft bright mass a little to our right of the spine), pulsing
  const s = 1 + 0.07 * beat;
  g.save(); g.translate(355, 455); g.scale(s, s); g.rotate(-0.35);
  const hg = g.createRadialGradient(-10, -10, 10, 0, 0, 130); hg.addColorStop(0, `rgba(240,255,242,${(0.45 + 0.5 * lit).toFixed(3)})`); hg.addColorStop(1, `rgba(170,240,190,${(0.25 + 0.4 * lit).toFixed(3)})`);
  heartPath(g, 0, -10, 105); g.fillStyle = hg; g.fill();
  g.strokeStyle = `rgba(20,60,40,${(0.5 + 0.4 * lit).toFixed(3)})`; g.lineWidth = 10; g.stroke();
  g.restore();
  // the tube (bright, almost white), up to u
  if (u > 0) {
    let L = 0; const sl: number[] = [];
    for (let i = 1; i < TUBE.length; i++) { const d = Math.hypot(TUBE[i][0] - TUBE[i - 1][0], TUBE[i][1] - TUBE[i - 1][1]); sl.push(d); L += d; }
    let left = L * clamp01(u), tip = TUBE[0];
    g.beginPath(); g.moveTo(TUBE[0][0], TUBE[0][1]);
    for (let i = 1; i < TUBE.length && left > 0; i++) {
      const k = Math.min(1, left / sl[i - 1]); tip = [TUBE[i - 1][0] + (TUBE[i][0] - TUBE[i - 1][0]) * k, TUBE[i - 1][1] + (TUBE[i][1] - TUBE[i - 1][1]) * k];
      g.lineTo(tip[0], tip[1]); left -= sl[i - 1];
    }
    g.lineCap = "round"; g.lineJoin = "round";
    g.strokeStyle = `rgba(255,250,170,${(0.5 * hot).toFixed(3)})`; g.lineWidth = 34 * hot + 6; g.stroke();
    g.strokeStyle = "#163a26"; g.lineWidth = 22; g.stroke();
    g.strokeStyle = "#fff7c8"; g.lineWidth = 12; g.stroke();
    g.fillStyle = "#163a26"; g.beginPath(); g.arc(tip[0], tip[1], 15, 0, 7); g.fill(); g.fillStyle = "#fff7c8"; g.beginPath(); g.arc(tip[0], tip[1], 9, 0, 7); g.fill();
  }
  // scan lines + vignette
  g.fillStyle = "rgba(0,0,0,0.08)"; for (let y = 0; y < H2; y += 6) g.fillRect(0, y, W2, 2);
};
/** chalk tally marks, groups of five, up to n; "56" circled once full (600 x 900) */
const tallyDraw = (p: Pen, n: number, circ: number) => {
  const g = p.g; g.lineCap = "round"; g.strokeStyle = "rgba(244,244,236,0.93)"; g.lineWidth = 10;
  let c = 0;
  for (let grp = 0; grp < 12 && c < n; grp++) {
    const col = grp % 3, row = Math.floor(grp / 3), x0 = 70 + col * 170, y0 = 40 + row * 150;
    for (let i = 0; i < 4 && c < n; i++, c++) { g.beginPath(); g.moveTo(x0 + i * 28 + (i % 2) * 2, y0); g.lineTo(x0 + i * 28 - 3, y0 + 110); g.stroke(); }
    if (c < n) { g.beginPath(); g.moveTo(x0 - 18, y0 + 92); g.lineTo(x0 + 108, y0 + 18); g.stroke(); c++; }
  }
  if (circ > 0) {
    g.font = "700 190px 'Comic Sans MS', 'Chalkboard', 'Arial', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "rgba(255,230,110,0.95)";
    g.fillText("56", 300, 760);
    g.strokeStyle = "rgba(255,230,110,0.95)"; g.lineWidth = 10; g.beginPath();
    for (let i = 0; i <= 40 * circ; i++) { const a = -2.2 + (i / 40) * Math.PI * 2.15; g.lineTo(300 + Math.cos(a) * 190, 755 + Math.sin(a) * 115); }
    g.stroke();
  }
};

const ORX = OR[0], ORZ = OR[1];
export class World {
  root = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#b8d0ec", 30, 300);
  private clouds: THREE.Mesh[] = [];
  private sunCache = new Map<string, THREE.Vector3>(); private shadowCache = new Map<number, { c: THREE.Vector3; r: number }>();
  private chief: ReturnType<typeof buildOffice>; private sauer: ReturnType<typeof buildOffice>; private clinic: ReturnType<typeof buildOffice>;
  private glow: THREE.Mesh; private halo: THREE.Sprite;
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ vec3 d = normalize(vP); float el = asin(clamp(d.y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), this.skyMat); this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    const maps = [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 560 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: maps[i % 4], transparent: true, depthWrite: false, fog: false }));
      const w = 140 + (i % 4) * 30; m.userData = { a, d, h: 70 + (i % 4) * 30 }; m.scale.set(w, w / 2, 1); m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    buildOR(R); buildStairs(R); buildXray(R); buildOutside(R);
    this.chief = buildOffice(R, CHIEF, { lo: "#6b5a44", hi: "#d9cdb0", desk: "#5a3424", big: false });
    this.sauer = buildOffice(R, SAUER, { lo: "#4a3a2c", hi: "#c9b892", desk: "#3e2418", big: true });
    this.clinic = buildOffice(R, CLINIC, { lo: "#7a8a6a", hi: "#ece2c8", desk: "#7a5434", big: false });
    // the fluoroscope screen's glow: an HDR plane just behind the painted image (bloom gives the halo)
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.98), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.4, 1.0), toneMapped: true }));
    this.glow.position.set(XRAY[0], 0.92, XRAY[1] - 1.525); this.glow.layers.set(NOINK); R.add(this.glow);
    const ht = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ht, color: new THREE.Color(0.25, 0.9, 0.45), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.halo.position.set(XRAY[0], 0.92, XRAY[1] - 1.45); this.halo.scale.set(1.7, 1.7, 1); this.halo.layers.set(NOINK); R.add(this.halo);
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset, LN: LName) {
    const key = id + LN; let v = this.sunCache.get(key); if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], zz = c.look[2] - c.pos[2], n = Math.hypot(x, zz) || 1; fx += x / n; fz += zz / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(key, v); return v;
  }
  private shadowFrame(id: number, s: ShotDef) {
    let v = this.shadowCache.get(id); if (v) return v;
    const pts: THREE.Vector3[] = []; let dmax = 0;
    for (let f = s.a; f < s.b; f += 2) { const c = camAt(id, f); const l = V(...c.look); pts.push(l); dmax = Math.max(dmax, Math.min(90, l.distanceTo(V(...c.pos)))); }
    const c = pts.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / pts.length);
    const spread = pts.reduce((m, p) => Math.max(m, p.distanceTo(c)), 0);
    v = { c, r: THREE.MathUtils.clamp(dmax * 0.9 + 8 + spread, 9, 120) }; this.shadowCache.set(id, v); return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], k = s.k, LN = lightOf(s, t), Lp = LIGHTS[LN], K = LOOK[LN];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 2000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look);
    cam.layers.enable(NOINK);
    const outside = OUTSIDE.has(k);
    const sunDir = this.shotSun(id, s, Lp, LN), sh = this.shadowFrame(id, s);
    this.hemi.color.set(Lp.sky); this.hemi.groundColor.set(Lp.ground); this.hemi.intensity = Lp.hemiI;
    this.sun.color.set(Lp.sunCol); this.sun.intensity = Lp.sunI;
    const Rr = sh.r;
    this.sun.position.copy(sh.c).addScaledVector(sunDir, 200); this.sun.target.position.copy(sh.c);
    const scm = this.sun.shadow.camera; scm.left = -Rr; scm.right = Rr; scm.top = Rr; scm.bottom = -Rr; scm.near = 5; scm.far = 420; scm.updateProjectionMatrix();
    this.sun.shadow.bias = Lp.bias; this.sun.shadow.normalBias = Lp.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...Lp.lit); TONE.uShadeCol.value.set(...Lp.shade); TONE.uShadeLift.value.set(...Lp.lift);
    TONE.uLambert.value = Lp.lambert; TONE.uSideK.value = Lp.sideK; TONE.uTerm.value = Lp.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...Lp.charTint); CHAR.uCharShade.value = Lp.charShade; CHAR.uGrad.value = Lp.charGrad; CHAR.uBodyGrad.value = Lp.bodyGrad; CHAR.uSideTint.value.set(...Lp.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg)); su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(Lp.fog, this.fog.color); this.fog.near = Lp.fogNear; this.fog.far = Lp.fogFar; scene.fog = this.fog; scene.background = null;
    if (!outside) { this.fog.near = 200; this.fog.far = 600; }
    this.sky.visible = outside;
    this.clouds.forEach((m) => { m.visible = outside; const u = m.userData; m.position.set(cam.position.x + Math.cos(u.a) * u.d, u.h, cam.position.z + Math.sin(u.a) * u.d); m.lookAt(cam.position.x, m.position.y, cam.position.z); });

    this.props(k, t);

    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const ci: CamInfo = { pos: cam.position, right };
    castBegin(LN, ci);
    const stg: Stage = { places: [], fx: [] };
    this.stage(k, t, ci, stg);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0; const used: Actor[] = [];
    for (const p of stg.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.0 * sc2, p.z), 2.2))) continue;
      const a = this.actor(ai++), [w, h, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, kk, p.draw); a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2); a.mesh.castShadow = Lp.actorShadow; used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0; const fused: Fx[] = [];
    for (const p of stg.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++); e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw); e2.use(!!p.soft); e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      const fyaw = (p as { yaw?: number }).yaw;
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0); else if (fyaw !== undefined) e2.mesh.rotation.set(0, fyaw, 0); else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1); fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }

  // ---------------- props ----------------
  private props(k: string, t: number) {
    this.sauer.door.rotation.y = k === "out" ? 1.2 * (t < Q.out - 0.2 ? 1 : 1 - smooth((t - Q.out + 0.2) / 0.2)) : 0;
    this.chief.door.rotation.y = 0; this.clinic.door.rotation.y = 0;
    const scr = k === "xray" || k === "heart", lit = k === "heart" ? 1 : k === "xray" ? 0.35 + 0.65 * smooth((t - Q.there + 0.2) / 0.4) : 0;
    this.glow.visible = scr; this.halo.visible = scr;
    (this.halo.material as THREE.SpriteMaterial).opacity = 0.12 + 0.25 * lit;
    (this.glow.material as THREE.MeshBasicMaterial).color.setRGB(0.3 + 0.15 * lit, 0.8 + 0.75 * lit, 0.45 + 0.3 * lit);
  }

  // ---------------- cast helpers ----------------
  private put(out: Stage, cam: CamInfo, o: Outfit, key: string, i: number, w: W, t: number, expr: Expr, extra: Partial<FrontOpts> = {}, sc = 1, shadow = true) {
    const blink = (extra as { blink?: number }).blink ?? lidAt(t, i), ph = q(((w.phase % 1) + 1) % 1, 240);
    const tx = cam.pos.x - w.x, tz = cam.pos.z - w.z, tl = Math.hypot(tx, tz) || 1, toward = (tx * w.dx + tz * w.dz) / tl, across = w.dx * cam.right.x + w.dz * cam.right.z;
    let pl;
    if (w.mode === "stand" || w.mode === "sit") pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: false, mirror: false }, { mode: w.mode, expr, blink, ...extra }, {}, sc);
    else if (Math.abs(toward) < 0.32 && !extra.prop) {
      const fs = Math.sqrt(Math.max(0, 1 - toward * toward));
      pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: true, mirror: across < 0 }, {}, { mode: w.mode === "run" ? "run" : "walk", phase: ph, amt: q(w.amt, 40), stride: q(fs, 40), expr, blink }, sc);
    } else {
      const yaw = Math.max(-1, Math.min(1, across)) * Math.sign(toward || 1);
      pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: false, mirror: false }, { mode: w.mode, phase: ph, amt: q(w.amt, 40), yaw: q(yaw, 40), expr, blink, facing: Math.abs(yaw) > 0.3 ? (yaw > 0 ? 1 : -1) : 0, ...extra }, {}, sc);
    }
    out.places.push(pl);
    if (shadow && w.mode !== "sit") blob(out, w.x, w.y, w.z, sc);
  }
  /** the nurse lying on her back on the operating table: her standing card turned on its side (feet at x, head toward -x) */
  private lie(out: Stage, cam: CamInfo, t: number, expr: Expr, blink?: number) {
    const pl = person(cam, { i: 3, o: NURSE, okey: "nurse" }, ORX + 0.86, 1.2, ORZ - 0.47, { side: false, mirror: false }, { mode: "stand", expr, blink: blink ?? lidAt(t, 3) }, {}, 1);
    pl.yaw = 0; pl.roll = Math.PI / 2; out.places.push(pl);
  }
  private straps(out: Stage, t: number, from: number[]) {
    ([[-0.38, from[0]], [0.42, from[1]]] as const).forEach(([x, t0]) => {
      if (t < t0) return;
      const u = clamp01((t - t0) / 0.18);
      this.fxAt(out, "strap", (p) => strapDraw(p), ORX + x, 1.2 + 0.06 * (1 - u), ORZ - 0.3, 0.14, 0.5 * (0.6 + 0.4 * u), false, 120, 420);
    });
  }
  private fxAt(out: Stage, key: string, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h: number, soft = true, cw = 300, ch = 300, flat = false, rot = 0) {
    out.fx.push({ key, cw, ch, draw, x, y, z, w, h, soft, flat, rot });
  }

  private stage(k: string, t: number, cam: CamInfo, out: Stage) {
    const wob = (f: number, a = 1) => q(a * Math.sin(t * f), 12);
    // ---------------- the operating room ----------------
    if (k === "hook1") {
      this.lie(out, cam, t, t > Q.strapped + 0.3 ? "nervous" : "neutral");
      this.straps(out, t, [-1, Q.strapped + 0.15]);
      this.put(out, cam, FORSS, "forss", 1, S(Oo(-0.45, 0, -1.65)), t, "grin", { look: -0.4, headTilt: wob(5, 0.06) }, 1, false);
    }
    if (k === "hook2") {
      this.lie(out, cam, t, "nervous", 1);
      this.straps(out, t, [-1, -1]);
      const kk = 0.55 * smooth((t - Q.cut + 0.25) / 0.45);
      this.put(out, cam, FORSS, "forss", 1, S(Oo(-1.95, 0, -2.05)), t, t > Q.cut + 0.35 ? (t > Q.arm - 0.1 ? "grin" : "pained") : "grin", { prop: ["scalpel", q(kk, 12)], look: t > Q.cut ? 0.5 : 0 }, 1, false);
    }
    if (k === "young") {
      const cz = t > Q.crazy - 0.1, idea = t > Q.idea - 0.15;
      this.put(out, cam, FORSS, "forss", 1, S(Oo(1.98, 0, -3.0)), t, cz ? "grin" : "smile", { look: idea ? 0.7 : 0.1, headTilt: q(idea ? 0.08 : 0, 12) });
      if (idea) { const u = q(clamp01((t - Q.idea + 0.15) / 0.5), 24); this.fxAt(out, `idea${u}`, (p) => ideaDraw(p, u), ORX + 2.42, 2.42, ORZ - 2.85, 0.6, 0.52, false, 600, 520); }
    }
    if (k === "chart") {
      const u = smooth((t - Q.slide) / (Q.heart - Q.slide)), beat = Math.max(0, Math.sin(t * 7.5)) ** 3 * (t > Q.heart - 0.2 ? 1 : 0.35);
      const uu = q(u, 60), bb = q(beat, 10);
      this.fxAt(out, `chart${uu}_${bb}`, (p) => chartDraw(p, uu, bb), ORX + 2.6, 2.06, ORZ - 3.92, 1.15, 1.64, false, 700, 1000);
    }
    if (k === "nurse" || k === "cond") {
      const nurse = k === "nurse";
      const w = nurse ? walkAt([[17.4, ORX + 2.3, ORZ - 1.55, "walk"], [18.6, ORX + 2.3, ORZ - 0.25, "stand"]], t) : S(Oo(2.3, 0, -0.25));
      const her = t > Q.her - 0.1, cond = t > Q.condition - 0.15, she = t > Q.she;
      this.put(out, cam, FORSS, "forss", 1, w, t, nurse ? "smile" : her ? "grin" : cond ? "nervous" : "smile", { look: 0.6 });
      const nexpr: Expr = nurse ? "stern" : her ? "grin" : cond ? "stern" : she ? "smile" : "stern";
      const extra: Partial<FrontOpts> = { look: -0.6, headTilt: q(!nurse && she && !cond ? 0.07 * Math.sin((t - Q.she) * 9) : 0, 12) };
      if (!nurse && cond) { extra.wave = q(0.9 + 0.08 * Math.sin(t * 6), 12); extra.finger = true; }
      this.put(out, cam, NURSE, "nurse", 3, S(Oo(3.3, 0, 1.0)), t, nexpr, extra);
    }
    if (k === "strap") {
      this.lie(out, cam, t, t > Q.pretends ? "smile_closed" : "nervous");
      this.straps(out, t, [Q.straps - 0.05, Q.straps + 0.45]);
      const dab = t > Q.pretends - 0.1;
      this.put(out, cam, FORSS, "forss", 1, S(Oo(-0.45, 0, -1.4)), t, dab ? "whistle" : "grin", dab ? { prop: ["swab", q(0.55 + 0.4 * Math.sin(t * 9), 12)], look: -0.7 } : { look: 0.3 }, 1, false);
    }
    if (k === "sneak") {
      this.lie(out, cam, t, "smile_closed", 1);
      this.straps(out, t, [-1, -1]);
      const self = t > Q.himself - 0.3;
      this.put(out, cam, FORSS, "forss", 1, S(Oo(0.55, 0, -1.55)), t, self ? "grin" : "nervous", { prop: ["scalpel", q(self ? 0.95 : 0.25 + 0.1 * Math.sin(t * 4), 12)], look: self ? 0.6 : -0.6 }, 1, false);
      if (t > Q.cant - 0.1 && t < Q.himself) { const kk = clamp01((t - Q.cant + 0.1) / 0.4); this.fxAt(out, "sweat", (p) => sweatDraw(p), ORX + 0.78, 1.95 - 0.12 * kk, ORZ - 1.5, 0.11, 0.14, false); }
    }
    if (k === "vein") {
      const ok = t > Q.vein2 - 0.1;
      this.put(out, cam, FORSS, "forss", 1, S(Oo(-1.95, 0, -2.05)), t, ok ? "grin" : "pained", { prop: "tube", look: ok ? 0 : 0.6, headTilt: q(ok ? 0 : 0.05 * Math.sin(t * 7), 12) });
    }
    if (k === "untie") {
      this.put(out, cam, NURSE, "nurse", 3, SIT(Oo(-0.5, 0.97, -0.5)), t, "shock", { look: -0.7 }, 1, false);
      this.put(out, cam, FORSS, "forss", 1, S(Oo(-1.4, 0, -0.3)), t, "nervous", { prop: "tube", look: 0.5 });
      if (t > 31.5) { const kk = q(clamp01((t - 31.5) / 0.2), 8); this.fxAt(out, "excl", (p) => exclDraw(p), ORX - 0.22, 2.12 + 0.05 * kk, ORZ - 0.45, 0.3 * kk, 0.3 * kk, false); }
    }
    // ---------------- the stairwell ----------------
    if (k === "stairs") {
      const w = walkAt([[32.45, STAIRS0[0] - 0.15, STAIRS0[1] - 4.6, "walk"], [36.3, STAIRS0[0] - 0.05, STAIRS0[1] + 1.1, "stand"]], t);
      w.y = stairY(w.z - STAIRS0[1]);
      this.put(out, cam, FORSS, "forss", 1, w, t, "grin", { prop: "tube", look: 0.2 });
      const n = walkAt([[32.6, STAIRS0[0] + 0.55, STAIRS0[1] - 5.6, "walk"], [36.5, STAIRS0[0] + 0.5, STAIRS0[1] - 0.6, "stand"]], t);
      n.y = stairY(n.z - STAIRS0[1]);
      this.put(out, cam, NURSE, "nurse", 3, n, t, "nervous", { look: -0.5 });
    }
    // ---------------- the X-ray room ----------------
    if (k === "xray" || k === "heart") {
      const there = t > Q.there - 0.1;
      const ex: Expr = k === "heart" ? (t > Q.beating ? "grin" : "shock") : there ? "shock" : "pained";
      this.put(out, cam, FORSS, "forss", 1, S(Xo(0.02, 0, -1.9)), t, ex, { prop: "tube", look: k === "heart" ? 0 : there ? 0.4 : 0.2 }, 1, false);
      if (k === "xray") this.put(out, cam, NURSE, "nurse", 3, S(Xo(0.95, 0, -1.05)), t, there ? "shock" : "nervous", { look: -0.8 });
      const lit = k === "heart" ? 1 : 0.35 + 0.65 * smooth((t - Q.there + 0.2) / 0.4);
      const u = k === "heart" ? 1 : 0.55 + 0.45 * smooth((t - Q.pushes) / (Q.there - Q.pushes));
      const beat = Math.max(0, Math.sin(t * 7.5)) ** 3 * (k === "heart" && t > Q.beating - 0.2 ? 1 : 0.5);
      const hot = k === "heart" ? 0.4 + 0.6 * smooth((t - Q.tube2 + 0.1) / 0.3) : 0.3;
      const kl = q(lit, 20), ku = q(u, 40), kb = q(beat, 10), kh = q(hot, 10);
      out.fx.push({ key: `scr${kl}_${ku}_${kb}_${kh}`, cw: 600, ch: 660, draw: (p) => screenDraw(p, kl, ku, kb, kh), x: XRAY[0], y: 0.92, z: XRAY[1] - 1.5, w: 0.8, h: 0.88, soft: false, yaw: 0 } as Stage["fx"][number]);
    }
    // ---------------- the offices ----------------
    if (k === "boss") {
      const no = t > Q.no - 0.1, dang = t > Q.dangerous - 0.1;
      this.put(out, cam, CHIEF_O, "chief", 4, S(Co(0.15, 0, -1.8)), t, no ? "stern" : "neutral", { look: -0.5, headTilt: q(dang ? 0.09 * Math.sin(t * 11) : 0, 12), ...(no ? { wave: q(0.75 + 0.2 * Math.sin(t * 14), 12), finger: true } : {}) });
      this.put(out, cam, FORSS, "forss", 1, S(Co(-0.55, 0, 0.7)), t, no ? (dang ? "pained" : "nervous") : "smile", { look: 0.6 });
      if (t > Q.boss) { const u = q(clamp01((t - Q.boss) / 0.45), 16), x = q(clamp01((t - Q.no + 0.05) / 0.45), 12), sh = q(dang ? Math.sin(t * 30) : 0, 6);
        this.fxAt(out, `no${u}_${x}_${sh}`, (p) => noDraw(p, u, x, sh), CHIEF[0] + 0.05, 2.32, CHIEF[1] - 1.45, 0.58, 0.48, false, 560, 460); }
    }
    if (k === "get" || k === "fired" || k === "out") {
      const fired = t > Q.fired - 0.1;
      const sx: Partial<FrontOpts> = fired ? { wave: q(0.95 + 0.04 * Math.sin(t * 10), 12), finger: true, look: -0.7 } : { look: -0.5 };
      this.put(out, cam, SAUER_O, "sauer", 5, S(k === "out" ? Bo(-3.4, 0, 0.6) : Bo(0.1, 0, -1.8)), t, fired ? "stern" : t > Q.get ? "stern" : "neutral", { ...sx, headTilt: q(fired && k === "fired" ? 0.06 * Math.sin(t * 13) : 0, 12) });
      if (k === "fired") { const kk = q(0.5 + 0.5 * Math.sin(t * 14), 6); this.fxAt(out, `anger${kk}`, (p) => angerDraw(p, kk), SAUER[0] + 0.36, 2.02, SAUER[1] - 1.75, 0.2, 0.2, false); }
      if (k === "get") this.put(out, cam, FORSS, "forss", 1, S(Bo(-0.55, 0, 0.9)), t, "grin", { prop: "xray", look: 0.5 });
      if (k === "out") {
        const w = walkAt([[45.1, SAUER[0] - 3.9, SAUER[1] + 0.15, "walk"], [47.3, SAUER[0] - 7.3, SAUER[1] + 0.45, "stand"]], t);
        this.put(out, cam, FORSS, "forss", 1, w, t, "pained", { prop: "box", look: -0.2 });
      }
    }
    if (k === "village") {
      this.put(out, cam, FORSS, "forss", 1, S(Go(0.6, 0, 0.5)), t, "smile_closed", t > 48.4 ? { wave: q(0.6 + 0.3 * Math.sin(t * 7), 12), look: 0.6 } : { look: 0.2 });
      const a = walkAt([[47.6, VILLAGE[0] + 3.9, VILLAGE[1] + 3.3, "walk"], [50.6, VILLAGE[0] + 1.7, VILLAGE[1] + 3.1, "walk"]], t);
      this.put(out, cam, TOWN1, "v1", 21, a, t, "smile");
    }
    if (k === "era") {
      const a = walkAt([[4.6, HOSP[0] - 3.4, HOSP[1] + 15.5, "walk"], [6.8, HOSP[0] - 0.7, HOSP[1] + 15.6, "walk"]], t);
      this.put(out, cam, TOWN2, "e2", 22, a, t, "neutral");
      const b2 = walkAt([[4.6, HOSP[0] + 3.8, HOSP[1] + 12.8, "walk"], [6.8, HOSP[0] + 1.5, HOSP[1] + 12.9, "walk"]], t);
      this.put(out, cam, TOWN3, "e3", 23, b2, t, "smile");
      this.put(out, cam, FORSS, "forss", 1, walkAt([[4.6, HOSP[0] - 3.0, HOSP[1] + 6.5, "walk"], [6.8, HOSP[0] - 0.2, HOSP[1] + 6.4, "walk"]], t), t, "smile");
    }
    if (k === "nobel") {
      const up = t > 51.85, nob = t > Q.nobel - 0.08, prize = t > Q.prize - 0.05;
      this.put(out, cam, FORSS_OLD, "fold", 2, S(Lo(0.05, 0, -1.85)), t, prize ? "laugh" : nob ? "shock" : up ? "neutral" : "neutral", up ? { prop: "phone", look: nob ? 0 : 0.4 } : { look: 0.7 });
      if (!up && t > 50.85) { const kk = q((t * 3) % 1, 6); this.fxAt(out, `ring${kk}`, (p) => ringDraw(p, kk), CLINIC[0] + 0.75, 1.2, CLINIC[1] - 1.2, 0.5, 0.38, false, 400, 300); }
      if (prize) {
        const u = q(clamp01((t - Q.prize + 0.05) / 0.5), 24), tt = q(t, 30);
        this.fxAt(out, `medal${u}_${tt}`, (p) => medalDraw(p, u, tt), CLINIC[0] + 0.1, 2.2, CLINIC[1] - 1.5, 0.4, 0.48, false, 500, 600);
        const kc = q((t * 0.8) % 1, 40); this.fxAt(out, `conf${kc}`, (p) => confettiDraw(p, kc), CLINIC[0] + 0.05, 1.75, CLINIC[1] - 1.3, 1.5, 2.5, false, 600, 1000);
      }
    }
    if (k === "karma" || k === "tally" || k === "never") {
      const nv = t > Q.never - 0.05, won = t > Q.won + 0.25;
      if (k !== "tally") this.put(out, cam, SAUER_OLD, "sold", 6, S(Bo(2.0, 0, -3.1)), t, k === "karma" ? "smile_closed" : won ? "pained" : nv ? "shock" : "smile_closed",
        k === "karma" ? { wave: q(0.7, 12), finger: true, look: 0.6 } : { look: won ? 0.4 : 0, headTilt: q(won ? -0.1 : 0, 12) });
      const n = k === "karma" ? 0 : k === "tally" ? Math.round(56 * clamp01((t - Q.nominated + 0.05) / (Q.times - Q.nominated - 0.2))) : 56;
      const circ = k === "never" ? 1 : k === "tally" ? q(clamp01((t - Q.times + 0.05) / 0.45), 20) : 0;
      this.fxAt(out, `tally${n}_${circ}`, (p) => tallyDraw(p, n, circ), SAUER[0] + 3.3, 2.05, SAUER[1] - 3.9, 1.16, 1.74, false, 600, 900);
      if (k === "tally" && n > 0 && n < 56) { const kk = q((t * 4) % 1, 8); this.fxAt(out, `puff${kk}`, (p) => fxPuff(p, kk), SAUER[0] + 3.3 + 0.35 * Math.sin(n), 2.4 - 0.12 * Math.floor(n / 15), SAUER[1] - 3.85, 0.3, 0.3); }
      if (k === "never" && won) { const kk = clamp01((t - Q.won - 0.25) / 0.6); this.fxAt(out, "sweat", (p) => sweatDraw(p), SAUER[0] + 2.17, 1.98 - 0.1 * kk, SAUER[1] - 3.0, 0.09, 0.12, false); }
    }
    void fxBurst;
  }
}
const STAIRS0 = STAIRS;
const OUTSIDE = new Set(["era", "village"]);
void So; void TOWN0;
