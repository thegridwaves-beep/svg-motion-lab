// "Why Warships Were Painted Like Zebras": one three.js world posed per frame from story.ts. Harbour + shipyard at the
// origin, the Admiralty office and the U-boat control room far away, the open-sea battle at (X0, Z0) on one analytic
// timeline. Characters are the flat ink cards (cast.ts); everything else is real geometry.
import * as THREE from "three";
import { V, lam, Kit } from "./build";
import { ctex, cloudHD } from "./paint";
import { Pen, Outfit, Expr, FrontOpts, SKINS, INK, fxPuff, fxBurst, fxSplash } from "./toon";
import { LIGHTS, LOOK, LightPreset, LName } from "./lights";
import { TONE, CHAR, untone, LFB } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, Stage, CamInfo, castBegin, person, blob, lidAt, q } from "./cast";
import { WATER_DECL, WATER_COL, discTex, beamBetween } from "./bworld";
import { waterNear, waterFar } from "./paint";
import { buildShip, buildUboat, buildTorpedo, newPaint, Paint, waveFlag, marker, dashTex, arrowTex, xTex, ghostTex } from "./ships";
import { buildHarbour, buildOffice, buildSubRoom, QUAY_Y, OFFICE, SUBROOM, ADM_X } from "./sets";
import {
  FPS, SHOTS, camAt, ShotDef, clamp01, smooth, lightOf, Q, X0, Z0, ST, CT, T_FIRE, T_HIT, T_CROSS, SUB_BOW, SUB_Y, torpAt, zebraX, greyX,
  GREY_Z, AIM, SINK, BLEND, ZEBRA_M, GREY_M, CARGO_M, SLIP_X, seaT, V3, POV_CHEAT,
} from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

// ---------------- cast ----------------
const HERO: Outfit = { jacket: "#ece6d8", pants: "#2b3a62", boots: "#2a2230", hat: "hair", hair: "#5a3a22", skin: SKINS[1] };
const ADM: Outfit = { jacket: "#1b2140", pants: "#1b2140", boots: "#14141a", hat: "cap", cap: "#1b2140", buttons: "#e0b84a", moustache: "#f4f2ec", skin: SKINS[2], build: "stout" };
const ADM_BARE: Outfit = { ...ADM, hat: "hair", hair: "#ecebe6" };
const ADM2: Outfit = { jacket: "#1b2140", pants: "#1b2140", boots: "#14141a", hat: "hair", hair: "#b8b8b8", buttons: "#e0b84a", moustache: "#9a9a9a", skin: SKINS[1] };
const ADM3: Outfit = { jacket: "#1b2140", pants: "#1b2140", boots: "#14141a", hat: "hair", hair: "#7a5434", buttons: "#e0b84a", moustache: "#6b4423", skin: SKINS[2], build: "stout" };
const SAILOR: Outfit = { jacket: "#26345e", pants: "#26345e", boots: "#14141a", hat: "cap", cap: "#f4f1ea", skin: SKINS[1] };
const SAILOR2: Outfit = { ...SAILOR, skin: SKINS[3] };
const WORKER: Outfit = { jacket: "#6d5a48", pants: "#45464f", boots: "#2a2230", hat: "cap", cap: "#3a3a3a", skin: SKINS[2] };
const WORKER2: Outfit = { ...WORKER, jacket: "#5a6a7a", cap: "#6b4423", skin: SKINS[3] };
const CAPT: Outfit = { jacket: "#3b3530", pants: "#3b3530", boots: "#14141a", hat: "cap", cap: "#f4f1ea", moustache: "#4a3424", skin: SKINS[1] };
const CREW: Outfit = { jacket: "#4f5446", pants: "#3a3d47", boots: "#14141a", hat: "cap", cap: "#2a2e28", skin: SKINS[2] };
const CREW2: Outfit = { ...CREW, cap: "#4a3a2c", skin: SKINS[3] };

type Mode = "walk" | "run" | "stand" | "jump" | "sit";
type Key = [number, number, number, Mode?, number?];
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
const S = (x: number, y: number, z: number): W => ({ x, y, z, dx: 0, dz: 1, mode: "stand", phase: 0, amt: 0, pose: 0 });
const SIT = (x: number, y: number, z: number): W => ({ ...S(x, y, z), mode: "sit" });

// ---------------- painted fx ----------------
const gullDraw = (p: Pen, k: number) => {
  const g = p.g, a = Math.sin(k * Math.PI * 2) * 0.5;
  g.lineCap = "round"; g.lineJoin = "round";
  for (const [w, c] of [[16, INK], [9, "#f7f6f2"]] as const) {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath();
    g.moveTo(60, 150 - 60 * a); g.quadraticCurveTo(110, 120 - 40 * a, 150, 150); g.quadraticCurveTo(190, 120 - 40 * a, 240, 150 - 60 * a); g.stroke();
  }
  g.fillStyle = "#f7f6f2"; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.ellipse(150, 152, 20, 12, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#f2b33a"; g.beginPath(); g.moveTo(166, 150); g.lineTo(184, 154); g.lineTo(166, 158); g.fill();
};
const smokeDraw = (p: Pen, k: number, dark: number) => {
  const g = p.g, c = Math.round(120 + 70 * (1 - dark));
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + k * 2, r = 46 + 18 * Math.sin(i * 2.1);
    g.fillStyle = `rgba(${c},${c},${c + 8},${(0.85 * (1 - k * 0.7)).toFixed(3)})`;
    g.beginPath(); g.arc(150 + Math.cos(a) * 40, 150 + Math.sin(a) * 30, r * (0.8 + 0.4 * k), 0, 7); g.fill();
  }
};
const columnDraw = (p: Pen, u: number) => {
  const g = p.g, W2 = 400, H = 1000;
  const rise = 1 - Math.pow(1 - Math.min(1, u / 0.42), 2.2), fall = Math.max(0, (u - 0.5) / 0.5);
  const top = H - 880 * rise + 560 * fall * fall;
  const puffs: [number, number, number][] = [], n = 15;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), y = H + 20 - (H + 20 - top) * k;
    const spread = 34 + 76 * Math.pow(k, 0.8) + 40 * fall, r = (30 + 62 * Math.pow(k, 1.3)) * (1 - 0.25 * fall);
    for (const sd of [-1, 1]) puffs.push([W2 / 2 + sd * spread * 0.5 + Math.sin(i * 2.3 + sd) * 8, y + Math.cos(i * 1.7 + sd) * 10, r * (0.86 + 0.14 * Math.sin(i * 3.1 + sd))]);
    if (k > 0.55) puffs.push([W2 / 2 + Math.sin(i * 1.3) * 16, y - r * 0.45, r * 0.95]);
  }
  g.fillStyle = INK; for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r + 8, 0, 7); g.fill(); }
  for (const [x, y, r] of puffs) { const gr = g.createLinearGradient(0, y - r, 0, y + r); gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#cdeaf5"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  // spray thrown out and falling back
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (i - 7.5) * 0.16, d = 60 + 300 * u, x = W2 / 2 + Math.cos(a) * d * 0.45, y = top + 40 + Math.sin(a) * d * 0.35 + 700 * fall * fall;
    if (y < H - 10 && u > 0.06 && x > 12 && x < W2 - 12) { g.fillStyle = INK; g.beginPath(); g.arc(x, y, 12 * (1 - u) + 7, 0, 7); g.fill(); g.fillStyle = "#e8f7fc"; g.beginPath(); g.arc(x, y, 12 * (1 - u) + 3.5, 0, 7); g.fill(); }
  }
};
const bubbleDraw = (p: Pen, k: number) => {
  const g = p.g; g.strokeStyle = "rgba(230,250,255,0.9)"; g.fillStyle = "rgba(200,240,255,0.25)"; g.lineWidth = 5;
  for (let i = 0; i < 9; i++) { const x = 150 + 90 * Math.sin(i * 2.3 + k), y = 260 - ((i * 37 + k * 200) % 240), r = 8 + 10 * ((i * 7) % 3); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
};
const foamDraw = (p: Pen, k: number) => {
  const g = p.g;
  for (let i = 0; i < 12; i++) { const a = i * 0.52 + k, r = 40 + 50 * ((i * 13) % 7) / 7; g.fillStyle = `rgba(255,255,255,${0.55 + 0.4 * ((i * 5) % 3) / 2})`; g.beginPath(); g.ellipse(150 + Math.cos(a) * r, 150 + Math.sin(a) * r * 0.6, 26, 16, a, 0, 7); g.fill(); }
};
const qmarkDraw = (p: Pen) => {
  const g = p.g; g.font = "900 230px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = 26; g.strokeStyle = INK; g.strokeText("?", 150, 160); g.fillStyle = "#ffd23a"; g.fillText("?", 150, 160);
};
const bubblePolka = (p: Pen, u: number) => {
  const g = p.g, s = Math.min(1, u * 3.5);
  g.save(); g.translate(300, 230); g.scale(s, s); g.translate(-300, -230);
  g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.ellipse(300, 200, 260, 170, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(262, 362); g.lineTo(300, 452); g.lineTo(338, 362); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(300, 200, 248, 158, 0, 0, 7); g.fill();
  // a little battleship covered in polka dots
  g.fillStyle = "#f2b5c8"; g.lineWidth = 8; g.beginPath(); g.moveTo(130, 230); g.lineTo(470, 230); g.lineTo(430, 290); g.lineTo(160, 290); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.rect(250, 170, 90, 60); g.fill(); g.stroke(); g.beginPath(); g.rect(280, 115, 28, 55); g.fill(); g.stroke();
  g.fillStyle = "#e0245e"; for (const [x, y] of [[180, 255], [225, 270], [275, 250], [330, 268], [380, 252], [420, 262], [270, 195], [315, 205], [294, 140]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
  g.restore();
};
const splatDraw = (p: Pen, k: number) => {
  const g = p.g;
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + k * 3, d = 30 + 90 * k; g.fillStyle = i % 2 ? "#141418" : "#f6f6f2"; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(150 + Math.cos(a) * d, 150 + Math.sin(a) * d, 20 * (1 - k) + 6, 0, 7); g.fill(); g.stroke(); }
};
const capDraw = (p: Pen) => {
  const g = p.g; g.fillStyle = "#1b2140"; g.strokeStyle = INK; g.lineWidth = 10;
  g.beginPath(); g.ellipse(150, 140, 110, 46, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#14141a"; g.beginPath(); g.ellipse(170, 182, 90, 22, 0.1, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#e0b84a"; g.beginPath(); g.arc(150, 150, 14, 0, 7); g.fill();
};
const sparkDraw = (p: Pen, u: number) => fxBurst(p, u, "#fff3b0", 8, 20, 120);
const sweatDraw = (p: Pen) => {
  const g = p.g; g.fillStyle = "#bfe8ff"; g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.moveTo(150, 40); g.bezierCurveTo(205, 130, 230, 175, 230, 205); g.arc(150, 205, 80, 0, Math.PI); g.bezierCurveTo(70, 175, 95, 130, 150, 40); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(122, 200, 14, 26, 0.3, 0, 7); g.fill();
};
const pinDraw = (p: Pen, k: number) => {
  const g = p.g, s = k < 1 ? 0.4 + 0.75 * Math.sin(k * Math.PI * 0.75) : 1;
  g.save(); g.translate(150, 150); g.scale(s, s);
  g.fillStyle = "#e3262e"; g.strokeStyle = INK; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.arc(-22, -24, 18, 0, 7); g.fill();
  g.restore();
};
const dropsDraw = (p: Pen, k: number) => {
  const g = p.g; g.fillStyle = "rgba(230,248,255,0.92)"; g.strokeStyle = "rgba(25,70,100,0.7)"; g.lineWidth = 2.5;
  for (let i = 0; i < 70; i++) { const x = (i * 97 + (i % 7) * 13) % 620 + 10, y = ((i * 211 + k * 2000) % 1000), l = 9 + (i % 4) * 3; g.beginPath(); g.ellipse(x, y, 3.2, l, 0, 0, 7); g.fill(); g.stroke(); }
};

// wakes: V of foam behind a moving ship, bow at the right edge (x = 1), stern churn
const wakeTex = () => ctex("shipWake", 1024, 512, (g, r) => {
  g.clearRect(0, 0, 1024, 512);
  const stamp = (x: number, y: number, s: number, a: number) => { g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.beginPath(); g.ellipse(x, y, s * 1.6, s, 0, 0, 7); g.fill(); };
  for (let i = 0; i < 700; i++) {  // Kelvin arms from the bow (short and fading, so they never cross the other ship)
    const u = r(), x = 1000 - u * 640, spread = (1000 - x) * 0.3, side = r() < 0.5 ? -1 : 1;
    stamp(x + r() * 10, 256 + side * spread + (r() - 0.5) * 12, 5 + r() * 6, Math.pow(1 - u, 1.6) * 0.7);
  }
  for (let i = 0; i < 1300; i++) {  // churned trail from the stern (ship ~ 470 px long at the right)
    const u = r(), x = 540 - u * 540, w = 30 + u * 70;
    stamp(x, 256 + (r() - 0.5) * 2 * w, 5 + r() * 9, (1 - u) * 0.8);
  }
  for (let i = 0; i < 400; i++) { const x = 530 + r() * 470, side = r() < 0.5 ? -1 : 1; stamp(x, 256 + side * (54 - (x - 530) * 0.11) + (r() - 0.5) * 6, 4 + r() * 4, 0.7); }  // along the hull
});
const ribbonTex = () => ctex("torpWake", 512, 64, (g, r) => {
  g.clearRect(0, 0, 512, 64);
  for (let i = 0; i < 260; i++) { const x = r() * 512, y = 32 + (r() - 0.5) * 40; g.fillStyle = `rgba(255,255,255,${(0.5 + 0.5 * r()).toFixed(3)})`; g.beginPath(); g.ellipse(x, y, 6 + r() * 6, 3 + r() * 4, 0, 0, 7); g.fill(); }
});
const fadeTex = () => ctex("torpFade", 256, 4, (g) => { const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.35, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,1)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 4); });
const underTex = () => ctex("underSurf", 512, 512, (g, r) => {
  g.fillStyle = "#5fb8cc"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    const x = r() * 512, y = r() * 512, s = 30 + r() * 50, gr = g.createRadialGradient(x, y, 0, x, y, s);
    gr.addColorStop(0, "rgba(190,240,250,0.35)"); gr.addColorStop(1, "rgba(190,240,250,0)"); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s);
  }
});
const torpShadowTex = () => ctex("torpShadow", 512, 96, (g) => {
  g.clearRect(0, 0, 512, 96); const gr = g.createLinearGradient(0, 0, 512, 0);
  gr.addColorStop(0, "rgba(8,30,48,0)"); gr.addColorStop(0.25, "rgba(8,30,48,0.55)"); gr.addColorStop(1, "rgba(8,30,48,0.75)");
  g.fillStyle = gr; g.beginPath(); g.ellipse(256, 48, 246, 30, 0, 0, 7); g.fill();
});
const subMarkTex = () => ctex("subMark", 512, 128, (g) => {
  g.clearRect(0, 0, 512, 128); g.fillStyle = "rgba(10,30,50,0.42)"; g.beginPath(); g.ellipse(256, 64, 240, 34, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(270, 64, 40, 22, 0, 0, 7); g.fill();
});

const HP = { hookPlank: [-6.1, 2.15, 3.02] as V3 };

export class World {
  root = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#b8d0ec", 30, 300);
  private clouds: THREE.Mesh[] = []; private cloudMaps: Record<string, THREE.Texture[]>;
  private sunCache = new Map<string, THREE.Vector3>(); private shadowCache = new Map<number, { c: THREE.Vector3; r: number }>();
  private water: THREE.Mesh; private under: THREE.Mesh; private WU: Record<string, { value: any }>;
  private zebra: ReturnType<typeof buildShip>; private zP: Paint;
  private grey: ReturnType<typeof buildShip>; private gP: Paint;
  private cargo: ReturnType<typeof buildShip>; private cP: Paint;
  private sub: ReturnType<typeof buildUboat>; private torp: ReturnType<typeof buildTorpedo>;
  private wakes: THREE.Mesh[] = []; private ribbon: THREE.Mesh; private ribMap: THREE.Texture;
  private lineA: THREE.Mesh; private lineB: THREE.Mesh; private arrow: THREE.Mesh; private xmark: THREE.Mesh; private ghost: THREE.Mesh; private subMark: THREE.Mesh; private lineC: THREE.Mesh;
  private plank = new THREE.Group(); private planks2 = new THREE.Group(); private torpShadow: THREE.Mesh;
  private office: ReturnType<typeof buildOffice>; private room: ReturnType<typeof buildSubRoom>; private harbour: ReturnType<typeof buildHarbour>;
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  private tmp = new THREE.Vector3();

  constructor(_kit: Kit) {
    const R = this.root;
    // ---- sky ----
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
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)) };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 560 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], transparent: true, depthWrite: false, fog: false }));
      const w = 140 + (i % 4) * 30; m.userData = { a, d, h: 70 + (i % 4) * 30 }; m.scale.set(w, w / 2, 1); m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    // ---- the sea: painted harbour-water shader on one huge plane, plus its underside for the underwater shot ----
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 },
    };
    const sea = new THREE.MeshLambertMaterial({ color: 0xffffff });
    sea.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", WATER_DECL).replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    sea.customProgramCacheKey = () => "zebraSea1";
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2).translate(1200, 0, 1200), sea);
    this.water.receiveShadow = true; this.water.frustumCulled = false; R.add(this.water);
    const ut = underTex(); ut.wrapS = ut.wrapT = THREE.RepeatWrapping; ut.repeat.set(220, 220);
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(Math.PI / 2).translate(1200, -0.03, 1200), new THREE.MeshBasicMaterial({ map: ut, fog: true }));
    this.under.layers.set(NOINK); this.under.frustumCulled = false; R.add(this.under);
    // ---- ships ----
    this.zP = newPaint(1, "#8e97a3", 3); this.gP = newPaint(0, "#a4553f", 1); this.cP = newPaint(0, "#5c5a58", 2); this.cP.grey.value.set("#4f4d4b");
    this.zebra = buildShip("battleship", this.zP); this.grey = buildShip("battleship", this.gP); this.cargo = buildShip("cargo", this.cP);
    R.add(this.zebra.group, this.grey.group, this.cargo.group);
    this.sub = buildUboat(); R.add(this.sub.group);
    this.torp = buildTorpedo(); R.add(this.torp.group);
    const wt = wakeTex();
    for (let i = 0; i < 2; i++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(120, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, opacity: 0.95 }));
      w.layers.set(NOINK); w.renderOrder = 2; w.frustumCulled = false; R.add(w); this.wakes.push(w);
    }
    this.ribMap = ribbonTex(); this.ribMap.wrapS = THREE.RepeatWrapping;
    this.ribbon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.8).translate(0.5, 0, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.ribMap, alphaMap: fadeTex(), transparent: true, depthWrite: false }));
    this.ribbon.layers.set(NOINK); this.ribbon.renderOrder = 3; this.ribbon.frustumCulled = false; R.add(this.ribbon);
    // explainer markings
    const dash = (col: string) => { const t = dashTex(col); t.wrapS = THREE.RepeatWrapping; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 3.2).translate(0.5, 0, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.layers.set(NOINK); m.renderOrder = 6; m.frustumCulled = false; R.add(m); return m; };
    this.lineA = dash("#ffffff"); this.lineB = dash("#ffd23a"); this.lineC = dash("#ffffff");
    this.arrow = marker(arrowTex("#ffd23a"), 40, 20); this.xmark = marker(xTex(), 22, 22); this.ghost = marker(ghostTex(), 60, 15);
    this.subMark = marker(subMarkTex(), 36, 9);
    this.torpShadow = marker(torpShadowTex(), 6.2, 1.1, 0.85);
    for (const m of [this.arrow, this.xmark, this.ghost, this.subMark, this.torpShadow]) R.add(m);
    // staging planks with ropes
    const pm = lam("stagePlank", () => ({ color: "#c9a36a" })), rm = lam("rope", () => ({ color: "#d8c8a0" }));
    const mk = (g: THREE.Group, x0: number, x1: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, 0.6).translate((x0 + x1) / 2, 0, 0), pm); b.castShadow = true; g.add(b);
      for (const x of [x0 + 0.3, x1 - 0.3]) g.add(new THREE.Mesh(beamBetween(V(x, 0, 0.15), V(x, 1.6, 0.55), 0.035), rm));
    };
    mk(this.plank, -1.6, 1.6); R.add(this.plank);
    for (let k = 0; k < 3; k++) { const g = new THREE.Group(); mk(g, -1.6, 1.6); g.userData.k = k; this.planks2.add(g); }
    R.add(this.planks2);
    // sets
    this.harbour = buildHarbour(R); this.office = buildOffice(R); this.room = buildSubRoom(R);
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset, LN: LName) {
    const key = id + LN; let v = this.sunCache.get(key); if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], zz = c.look[2] - c.pos[2], n = Math.hypot(x, zz) || 1; fx += x / n; fz += zz / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    if (s.top) { fx = 0; fz = 1; }
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(key, v); return v;
  }
  /** shadow frame frozen per shot (a shadow camera that follows the view every frame makes shadow edges swim) */
  private shadowFrame(id: number, s: ShotDef) {
    let v = this.shadowCache.get(id); if (v) return v;
    const pts: THREE.Vector3[] = []; let dmax = 0;
    for (let f = s.a; f < s.b; f += 2) { const c = camAt(id, f); const l = V(...c.look); pts.push(l); dmax = Math.max(dmax, Math.min(90, l.distanceTo(V(...c.pos)))); }
    const c = pts.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / pts.length);
    const spread = pts.reduce((m, p) => Math.max(m, p.distanceTo(c)), 0);
    v = { c, r: THREE.MathUtils.clamp(dmax * 0.9 + 14 + spread, 14, 120) }; this.shadowCache.set(id, v); return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], k = s.k, LN = lightOf(s, t), Lp = LIGHTS[LN], K = LOOK[LN];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0);
    if (s.top) cam.up.set(1, 0, 0);   // top-down diagrams: the ships sail up the frame
    cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = s.top ? 5 : 0.05; cam.far = s.top ? 3000 : 2000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look);
    cam.layers.enable(NOINK);
    const interior = LN === "sub" || INTERIOR.has(k), blend = k === "blend", sea = SEA.has(k) || blend;
    // ---- light rig ----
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
    if (sea && !s.under) { this.fog.near = 240; this.fog.far = 1800; }      // the open sea: ships 300 m off stay crisp
    if (s.top) { this.fog.near = 4000; this.fog.far = 6000; }
    if (blend) {  // "so it blends into the sea": the haze thickens until the grey ship is gone
      const u = smooth((t - 11.95) / 1.4);
      untone("#a9b6c1", this.fog.color); this.fog.near = lerp(70, 10, u); this.fog.far = lerp(560, 150, u); scene.background = this.fog.color;
    }
    if (s.under) { this.fog.color.set("#0f5a6e"); this.fog.near = 3; this.fog.far = 48; scene.background = this.fog.color; }
    const skyOn = !s.under && !interior && !s.top && !blend;
    this.sky.visible = skyOn;
    this.clouds.forEach((m) => { m.visible = skyOn; const u = m.userData; m.position.set(cam.position.x + Math.cos(u.a) * u.d, u.h, cam.position.z + Math.sin(u.a) * u.d); m.lookAt(cam.position.x, m.position.y, cam.position.z); });
    // sea colours: a deep, cold North Sea blue (greyed for the blend vignette)
    const W = this.WU;
    if (blend) { untone("#5d7c8c", W.wNearC.value); untone("#587384", W.wMidC.value); untone("#8797a3", W.wFarC.value); untone("#b7cad3", W.wCrest.value); untone("#47606f", W.wTrough.value); }
    else { untone("#2c8fb0", W.wNearC.value); untone("#22709f", W.wMidC.value); untone("#3a6a96", W.wFarC.value); untone("#9edbe8", W.wCrest.value); untone("#17507c", W.wTrough.value); }
    untone("#ffffff", W.wGlint.value);
    W.wShade.value.set(0.5, 0.56, 0.72); W.wTime.value = t;
    this.water.visible = !interior && !s.under; this.under.visible = !!s.under;

    this.props(k, t, !!s.top);

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const ci: CamInfo = { pos: cam.position, right };
    castBegin(LN, ci);
    const st: Stage = { places: [], fx: [] };
    this.stage(k, t, ci, st);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0; const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.0 * sc2, p.z), 2))) continue;
      const a = this.actor(ai++), [w, h, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, kk, p.draw); a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2); a.mesh.castShadow = Lp.actorShadow; used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0; const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++); e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw); e2.use(!!p.soft); e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0); else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1); fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }

  // ---------------- props ----------------
  private shipAt(g: THREE.Group, x: number, y: number, z: number, yaw: number, t: number, ph: number, sea: boolean) {
    const k = sea ? 1 : 0.35;
    g.position.set(x, y + k * 0.14 * Math.sin(t * 0.9 + ph), z);
    g.rotation.set(k * 0.012 * Math.sin(t * 0.7 + ph), yaw, k * 0.007 * Math.sin(t * 0.55 + ph + 1));
    g.updateMatrixWorld();
  }
  /** ship-local deck point -> world (characters standing on a ship) */
  private onShip(g: THREE.Group, lx: number, lz: number, dyf: (x: number) => number) { return this.tmp.set(lx, dyf(lx), lz).applyMatrix4(g.matrixWorld).clone(); }
  private placeWake(w: THREE.Mesh, g: THREE.Group, on: boolean) {
    w.visible = on; if (!on) return;
    // bow at the plane's right edge: plane centred 60 m behind a point 28 m ahead of the ship centre
    w.position.set(g.position.x + 28 - 60 + 2, 0.06, g.position.z); w.rotation.set(0, g.rotation.y, 0);
  }

  private props(k: string, t: number, top: boolean) {
    const tt = seaT(k, t), atSea = SEA.has(k);
    // ---- paint: the zebra is bare grey until he gets his ship, the stripes sweep on in "sweep"; the grey ship is primed red until "paint" ----
    this.zP.paint.value = k === "harbour" || k === "oneship" ? -1 : k === "sweep" ? -0.06 + 1.16 * clamp01((t - 25.0) / 0.7) : 2;
    this.gP.paint.value = k === "paint" ? -0.06 + 1.16 * clamp01((t - 8.9) / 2.7) : 2;
    this.zebra.group.visible = k !== "blend";
    if (atSea) {
      this.shipAt(this.zebra.group, zebraX(tt), 0, Z0, 0, tt, 0, true);
      let roll = 0, sink = 0;
      if (tt > T_HIT) { const u = tt - T_HIT; roll = -0.08 * Math.exp(-u * 1.1) * Math.sin(u * 5) - 0.03 * smooth(u / 1.6); sink = -0.3 * smooth(u / 2); }
      this.shipAt(this.grey.group, greyX(tt) - (POV.has(k) ? POV_CHEAT : 0), sink, GREY_Z, 0, tt, 2.1, true);
      this.grey.group.rotation.x += roll; this.grey.group.updateMatrixWorld();
    } else if (k === "blend") {
      this.shipAt(this.grey.group, BLEND[0] + 6 * (t - 11.85), 0, BLEND[2], 0, t, 2.1, true);
    } else {
      this.shipAt(this.zebra.group, ZEBRA_M[0], 0, ZEBRA_M[2], 0, t, 0, false);
      this.shipAt(this.grey.group, GREY_M[0], 0, GREY_M[2], 0, t, 2.1, false);
    }
    waveFlag(this.zebra.flag, t); waveFlag(this.grey.flag, t + 1);
    this.placeWake(this.wakes[0], this.zebra.group, atSea); this.placeWake(this.wakes[1], this.grey.group, atSea || k === "blend");
    // ---- the merchant steamer: moored in 1917, going down in "uboat" ----
    this.cargo.group.visible = k === "uboat" || k === "harbour";
    if (k === "uboat") {
      const u = clamp01((t - 4.4) / 3.0);
      this.cargo.group.position.set(SINK[0] + 14, -1.2 - 5 * u, SINK[2] + 40);
      this.cargo.group.rotation.set(0.05, 0.45, 0.3 + 0.18 * u); this.cargo.group.updateMatrixWorld();
    } else if (k === "harbour") this.shipAt(this.cargo.group, CARGO_M[0], 0, CARGO_M[2], 0, t, 1.3, false);
    // ---- the U-boat ----
    const sb = this.sub.group, yawSub = Math.atan2(-CT, ST);
    sb.visible = k === "uboat" || k === "periscope" || k === "launch";
    if (k === "uboat") { sb.position.set(SINK[0] - 2, -1.25, SINK[2] - 6); sb.rotation.set(0, 0.25, 0); this.sub.scope.position.y = 2.0; }
    else {
      sb.position.set(SUB_BOW[0] - ST * 17, SUB_Y, SUB_BOW[2] - CT * 17); sb.rotation.set(0, yawSub, 0);
      this.sub.scope.position.y = k === "periscope" ? 2.0 - 6.6 * (1 - smooth((t - 34.75) / 0.85)) : 2.0;
    }
    sb.updateMatrixWorld();
    // ---- the torpedo (seen only underwater) and its wake on the surface ----
    const tp = torpAt(tt), live = tt > T_FIRE && tt < T_HIT;
    this.torp.group.visible = k === "launch";
    this.torp.group.position.set(...tp); this.torp.group.rotation.set(0, yawSub, 0); this.torp.prop.rotation.x = t * 40;
    const rib = this.ribbon, d = Math.hypot(tp[0] - SUB_BOW[0], tp[2] - SUB_BOW[2]);
    rib.visible = live && atSea && k !== "launch" && tt > T_FIRE + 0.6;
    this.torpShadow.visible = rib.visible && !POV.has(k);
    if (this.torpShadow.visible) { this.torpShadow.position.set(tp[0] - ST * 1.4, 0.1, tp[2] - CT * 1.4); this.torpShadow.rotation.set(0, yawSub, 0); this.torpShadow.scale.setScalar(top ? 1.8 : 1); }
    if (rib.visible) {
      const keep = Math.min(d, 150), sx = tp[0] - ST * keep, sz = tp[2] - CT * keep;
      rib.position.set(sx, 0.08, sz); rib.rotation.set(0, yawSub, 0); rib.scale.set(keep, 1, top ? 2.4 : 1.4); this.ribMap.repeat.set(keep / 14, 1); this.ribMap.offset.x = -t * 0.6;
    }
    // ---- explainer markings ----
    for (const m of [this.lineA, this.lineB, this.lineC, this.arrow, this.xmark, this.ghost, this.subMark]) m.visible = false;
    this.arrow.rotation.set(0, 0, 0); this.arrow.scale.set(1, 1, 1); this.xmark.scale.setScalar(1);
    (this.lineA.material as THREE.MeshBasicMaterial).opacity = 1;
    const line = (m: THREE.Mesh, a: V3, b: V3, kk: number, wd = 1) => {
      const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) * clamp01(kk);
      m.visible = L > 0.5; m.position.set(a[0], 0.6, a[2]); m.rotation.set(0, Math.atan2(-dz, dx), 0); m.scale.set(Math.max(0.01, L), 1, wd);
      (m.material as THREE.MeshBasicMaterial).map!.repeat.set(L / (9 * wd), 1);
    };
    const subP: V3 = [SUB_BOW[0] - ST * 17, 0, SUB_BOW[2] - CT * 17];
    if (k === "top1" || k === "top2") {
      this.subMark.visible = true; this.subMark.position.set(subP[0], 0.4, subP[2]); this.subMark.rotation.set(0, yawSub, 0);
    }
    if (k === "top1") {
      // white: straight at where the zebra IS. Then the arrow along its path, the X where it WILL be, and the yellow aim line
      line(this.lineA, SUB_BOW, [zebraX(tt), 0, Z0], (t - 53.2) / 1.3);
      if (t > 56.25) (this.lineA.material as THREE.MeshBasicMaterial).opacity = 1 - 0.6 * smooth((t - 56.25) / 0.5);
      if (t > 55.4) {
        const kk = smooth((t - 55.4) / 0.5), bow = zebraX(tt) + 29, end = AIM[0] - 11, L = Math.max(1, end - bow);
        this.arrow.visible = true; this.arrow.position.set(bow + (L * kk) / 2, 0.8, Z0); this.arrow.scale.set(Math.max(0.05, (L / 40) * kk), 1, 0.8);
      }
      if (t > 56.0) { this.xmark.visible = true; const kk = Math.min(1, (t - 56.0) / 0.25); this.xmark.position.set(AIM[0], 0.9, AIM[2]); this.xmark.scale.setScalar(0.2 + 0.8 * kk + 0.15 * Math.sin(Math.min(1, (t - 56.0) / 0.4) * Math.PI)); }
      line(this.lineB, SUB_BOW, AIM, (t - 56.25) / 0.85);
    }
    if (k === "top2") {
      // the ghost he aimed at (wrong heading), the X, and it vanishes as the torpedo runs through it: "wasn't there"
      const kin = smooth((t - 64.45) / 0.45), kout = 1 - smooth((t - 65.62) / 0.45), kk = kin * kout;
      this.ghost.visible = kk > 0.01; this.ghost.position.set(AIM[0], 0.7, AIM[2]); this.ghost.rotation.set(0, -0.62, 0);
      this.ghost.scale.setScalar(0.88 + 0.12 * kin); (this.ghost.material as THREE.MeshBasicMaterial).opacity = kk;
      if (t > 64.75) { this.xmark.visible = true; this.xmark.position.set(AIM[0], 0.9, AIM[2]); this.xmark.scale.setScalar(Math.min(1, (t - 64.75) / 0.25) * 0.75); }
      line(this.lineC, SUB_BOW, AIM, 1, 0.6);
    }
    // ---- staging planks ----
    this.plank.visible = k === "hook" || k === "reveal";
    if (this.plank.visible) { this.plank.position.set(...HP.hookPlank); this.plank.rotation.set(0, 0, 0); }
    this.planks2.visible = k === "paint" || k === "admgrey";
    this.planks2.children.forEach((g, i) => {
      // "paint": two stages on the starboard side (seen from the water); "admgrey": one stage on the quay side
      if (k === "paint") { g.position.set(GREY_M[0] - 4.6 + i * 5.6, 1.25 + (i % 2) * 0.9, GREY_M[2] + 5.48); g.rotation.set(0, Math.PI, 0); }
      else { g.position.set(GREY_M[0] + 3, 1.75, GREY_M[2] - 5.48); g.rotation.set(0, 0, 0); }
      g.visible = k === "paint" ? i < 2 : i === 0;
    });
    // ---- office door, firing lever, lamps ----
    this.office.door.rotation.y = k === "door" ? 1.25 * smooth((t - 13.45) / 0.42) : 0;
    this.room.lever.visible = this.room.ped.visible = k === "lever";
    this.room.lever.rotation.z = 0.55 - 1.35 * smooth((t - 48.72) / 0.16);
    for (const w of this.wakes) (w.material as THREE.MeshBasicMaterial).opacity = top ? 0.5 : k === "stern" ? 0.3 : 0.95;
    this.room.lamps.forEach((l, i) => l.scale.setScalar(1.6 + 0.08 * Math.sin(t * 2 + i)));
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
  private act(out: Stage, cam: CamInfo, o: Outfit, key: string, i: number, x: number, y: number, z: number, dirX: number, dirZ: number, t: number, expr: Expr, pose: number, sc = 1, shadow = true) {
    const across = dirX * cam.right.x + dirZ * cam.right.z;
    out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: across < 0 }, {}, { mode: "push", pose: q(pose, 20), expr, blink: lidAt(t, i) }, sc));
    if (shadow) blob(out, x, y, z, sc);
  }
  private fxAt(out: Stage, key: string, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h: number, soft = true, cw = 300, ch = 300, flat = false, rot = 0) {
    out.fx.push({ key, cw, ch, draw, x, y, z, w, h, soft, flat, rot });
  }
  private gulls(out: Stage, t: number, cx: number, cy: number, cz: number, n = 4) {
    for (let i = 0; i < n; i++) {
      const a = t * (0.35 + 0.07 * i) + i * 1.7, r = 9 + 4 * i, k = q((t * 2.6 + i * 0.37) % 1, 16);
      this.fxAt(out, `gull${k}`, (p) => gullDraw(p, k), cx + Math.cos(a) * r, cy + 2 * Math.sin(a * 1.3) + i * 1.5, cz + Math.sin(a) * r * 0.6, 1.4, 1.4);
    }
  }
  private smoke(out: Stage, t: number, x: number, y: number, z: number, drift: number, dark = 0.3, n = 6) {
    for (let i = 0; i < n; i++) {
      const u = ((t * 0.55 + i / n) % 1), k = q(u, 20), s = 2.2 + 4.5 * u;
      this.fxAt(out, `smoke${k}_${dark}`, (p) => smokeDraw(p, k, dark), x - drift * u * 9, y + u * 7, z + Math.sin(i * 2.1) * 0.6, s, s);
    }
  }
  /** foam riding on the torpedo's head (it runs just under the surface) */
  private torpFoam(out: Stage, tt: number, t: number, size = 1) {
    const p = torpAt(tt);
    for (let i = 0; i < 3; i++) { const k = q((t * 2 + i / 3) % 1, 12); this.fxAt(out, `foam${k}`, (pp) => foamDraw(pp, k), p[0] + ST * (0.5 - i * 0.9), 0.12, p[2] + CT * (0.5 - i * 0.9), 2.6 * size, 1.7 * size, true, 300, 300, true, -Math.atan2(CT, ST)); }
  }

  private stage(k: string, t: number, cam: CamInfo, out: Stage) {
    const Y = QUAY_Y, [OX, OZ] = OFFICE, [RX, RZ] = SUBROOM;
    const zg = this.zebra, gg = this.grey, tt = seaT(k, t);
    const funnels = (g: ReturnType<typeof buildShip>, sea: boolean, dark: number) => {
      for (const lx of [-3.6, -8.6]) { const p = this.tmp.set(lx - 0.3, g.dy(lx) + 7.6, 0).applyMatrix4(g.group.matrixWorld); this.smoke(out, t + lx, p.x, p.y, p.z, sea ? 1 : 0.15, dark, sea ? 7 : 5); }
    };
    if (k === "hook" || k === "reveal") {
      // he paints the last stripe, brush swinging
      const sw = 0.5 + 0.5 * Math.sin(t * 7.5);
      const [px, py, pz] = HP.hookPlank;
      this.put(out, cam, HERO, "hero", 1, S(px, py + 0.05, pz - 0.05), t, k === "hook" ? "grin" : "smile", { prop: ["brush", q(sw, 12)], look: k === "hook" ? -0.6 : 0 }, 1, false);
      if (k === "reveal") { this.gulls(out, t, 10, 14, 4); funnels(zg, false, 0.25); }
    }
    if (k === "harbour") { this.gulls(out, t, 40, 14, 10, 5); funnels(zg, false, 0.25); funnels(gg, false, 0.25); this.smoke(out, t, -150, Y + 27, -40, 0.3, 0.6, 6); }
    if (k === "uboat") {
      // the U-boat captain watches a steamer go down
      const tower = this.tmp.set(1, 5.45, 0).applyMatrix4(this.sub.group.matrixWorld).clone();
      this.put(out, cam, CAPT, "capt", 5, S(tower.x, tower.y, tower.z), t, t < 5.9 ? "grin" : "laugh", { look: 0.6 }, 1, false);
      this.put(out, cam, CREW, "crew", 6, S(tower.x - 1.1, tower.y, tower.z + 0.5), t, "grin", { look: 0.8 }, 0.95, false);
      const sp = this.tmp.set(-8.5, 11, 0).applyMatrix4(this.cargo.group.matrixWorld).clone();
      this.smoke(out, t, sp.x, sp.y, sp.z, 0.4, 0.8, 7);
      for (let i = 0; i < 6; i++) { const u = ((t * 0.7 + i / 6) % 1), kk = q(u, 16); this.fxAt(out, `foam${kk}`, (p) => foamDraw(p, kk), SINK[0] + 4 + i * 4, 0.12, SINK[2] + 36 + (i % 2) * 6, 7, 7, true, 300, 300, true, i); }
    }
    if (k === "yard") {
      // the shipyard: hammering as fast as they can
      const py = this.harbour.plankY;
      const crew: [number, number, number, Outfit][] = [[-1, 21.5, 0, WORKER], [-1, 17, 3, WORKER2], [-1, 12.5, 0, WORKER2], [-1, 7.5, 3, WORKER]];
      crew.forEach(([sx, z, dy, o], i) => {
        const kk = 0.5 + 0.5 * Math.sin(t * 15 + i * 1.7);
        this.put(out, cam, o, "w" + i, 10 + i, S(SLIP_X + sx * 7.5 + 0.2, py + dy + 0.1, z), t, i % 2 ? "pained" : "stern", { prop: ["hammer", q(kk, 10)], look: 0.8 }, 1, false);
        if (kk > 0.93) this.fxAt(out, `spark${q((t * 15) % 1, 8)}`, (p) => sparkDraw(p, q((t * 15) % 1, 8)), SLIP_X - 5.6, py + dy + 1.4, z + 0.3, 0.8, 0.8);
      });
      this.smoke(out, t, -150, Y + 27, -40, 0.3, 0.6, 6);
    }
    if (k === "paint") {
      // painters roll battleship grey over the red primer; the admiral nods
      this.planks2.children.forEach((g, i) => {
        if (i > 1) return;
        const p = g.position, r = 0.5 + 0.5 * Math.sin(t * 6 + i * 2);
        this.put(out, cam, i % 2 ? WORKER2 : WORKER, "p" + i, 20 + i, S(p.x - 0.3 + 0.6 * i, p.y + 0.05, p.z + 0.1), t, i ? "neutral" : "stern", { prop: ["roller", q(r, 10)], look: -0.4 }, 1, false);
      });
      const a = this.onShip(gg.group, -1.0, 3.7, gg.dy);
      this.put(out, cam, ADM, "adm", 2, S(a.x, a.y, a.z), t, t > Q.grey3 - 0.3 ? "smile" : "stern", { headTilt: q(t > Q.grey3 ? 0.12 * Math.sin((t - Q.grey3) * 9) : 0, 12), look: -0.5 }, 1, false);
      this.gulls(out, t, GREY_M[0], 13, GREY_M[2] + 8, 3);
    }
    if (k === "blend") funnels(gg, true, 0.2);
    if (k === "door") {
      // the door swings open and he marches in with a bucket in each hand
      const w = walkAt([[13.7, OX - 8.6, OZ - 0.1, "walk"], [15.1, OX - 5.6, OZ + 0.6, "stand"]], t);
      this.put(out, cam, HERO, "hero", 1, w, t, t < 14.9 ? "smile" : "grin", { prop: "buckets" });
    }
    if (k === "buckets") {
      const hop = 0.05 * Math.max(0, Math.sin((t - 15.3) * 7)) * (t < 16.2 ? 1 : 0);
      this.put(out, cam, HERO, "hero", 1, S(OX - 5.6, hop, OZ + 0.6), t, "grin", { prop: "buckets", look: 0.5 });
    }
    const seated = (exprs: [Expr, Expr, Expr], look: number, bounce: number, extra2: Partial<FrontOpts> = {}) => {
      const outfits = [ADM2, ADM_BARE, ADM3];
      ADM_X.forEach((x, i) => {
        const b = bounce * Math.abs(Math.sin(t * 9 + i * 1.3));
        this.put(out, cam, outfits[i], "s" + i, 30 + i, SIT(OX + x, 0.54 + b, OZ - 2.1 + (i === 1 ? 0.12 : 0)), t, exprs[i], { look, headTilt: q(bounce ? 0.1 * Math.sin(t * 8 + i) : 0, 12), ...(i === 1 ? extra2 : {}) }, 1, false);
      });
    };
    if (k === "laugh") {
      const lau = t > Q.laugh - 0.08;
      if (!lau) seated(["shock", "neutral", "shock"], -0.8, 0);
      else seated(["laugh", "laugh", "laugh"], -0.5, 0.05, { wave: q(0.5 + 0.5 * Math.sin(t * 10), 12) });
    }
    if (k === "polka") {
      seated(["laugh", "laugh", "laugh"], -0.4, 0.035, { wave: q(0.85 + 0.1 * Math.sin(t * 6), 12) });
      if (t > Q.polka - 0.3) { const u = q(clamp01((t - Q.polka + 0.3) / 1.0), 24); this.fxAt(out, `polka${u}`, (p) => bubblePolka(p, u), OX - 0.02, 2.17, OZ - 1.62, 0.62, 0.475, false, 600, 460); }
    }
    if (k === "desperate") {
      // more red pins on the map of sunk ships; the admiral sweats
      this.put(out, cam, ADM, "adm", 2, S(OX + 3.05, 0, OZ - 3.5), t, "nervous", { look: 0.7, headTilt: q(0.05 * Math.sin(t * 3), 12) });
      const dp = clamp01((t - 21.6) / 0.6);
      this.fxAt(out, `sweat${q(dp, 8)}`, (p) => sweatDraw(p), OX + 3.33, 1.72 - 0.22 * dp, OZ - 3.3, 0.14, 0.18, false);
      ([[4.3, 2.6, 21.5], [4.62, 3.1, 21.85], [4.42, 2.15, 22.2], [4.78, 2.82, 22.5]] as const).forEach(([x, y, t0], i) => {
        if (t > t0) { const kk = q(clamp01((t - t0) / 0.25), 10); this.fxAt(out, `pin${kk}`, (p) => pinDraw(p, kk), OX + x, y, OZ - 4.9, 0.16, 0.16, false); void i; }
      });
    }
    if (k === "oneship") {
      // "...give him one ship. Just ONE."
      const one = t > Q.just - 0.15;
      this.put(out, cam, ADM, "adm", 2, S(-1.3, Y, -2.1), t, one ? "stern" : t > Q.give - 0.3 ? "pained" : "nervous", { wave: q(t > Q.give - 0.35 ? (one ? 1 : 0.55) : 0, 12), finger: one, look: one ? 0.8 : 0.3 });
      const w = t < 24.55 ? S(0.9, Y, -1.8) : walkAt([[24.55, 0.9, -1.8, "run"], [25.0, 3.4, -0.9, "stand"]], t, Y);
      this.put(out, cam, HERO, "hero", 1, w, t, t > Q.give ? "grin" : "smile", { look: -0.7 });
      this.gulls(out, t, 2, 12, 6, 3);
    }
    if (k === "sweep") {
      // the stripes sweep across stern to bow in a spray of black and white paint
      const u = clamp01((t - 25.0) / 0.7), fx = -33.6 + 69.6 * (-0.06 + 1.16 * u) / 1.16 * 1.0;
      if (u > 0 && u < 1) for (let i = 0; i < 4; i++) { const kk = q((u * 3 + i * 0.25) % 1, 12); const x = Math.max(-27, Math.min(27, fx)); this.fxAt(out, `splat${kk}`, (p) => splatDraw(p, kk), ZEBRA_M[0] + x + (i % 2) * 1.2, 1.6 + i * 2.6, ZEBRA_M[2] - 5.4, 3.2, 3.2); }
      funnels(zg, false, 0.25);
    }
    if (k === "circus") {
      // the sailors fall about laughing at "the circus boat"
      ([[20.75, -2.9], [19.9, -3.28], [19.65, -4.2]] as const).forEach(([x, z], i) => {
        const lau = t > Q.circus - 0.35;
        this.put(out, cam, i === 1 ? SAILOR2 : SAILOR, "sl" + i, 40 + i, S(x, Y + (lau ? 0.05 * Math.abs(Math.sin(t * 10 + i)) : 0), z), t, lau ? "laugh" : "grin", { wave: q(i !== 1 ? 0.8 + 0.15 * Math.sin(t * 9 + i) : 0.25, 12), finger: i === 0, look: -0.8 });
      });
      funnels(zg, false, 0.25);
    }
    if (k === "admgrey") {
      // his own ship stays perfectly grey: a sailor dabs one spot, the admiral inspects
      this.put(out, cam, ADM, "adm", 2, S(GREY_M[0] - 0.4, Y, -1.5), t, t > Q.perfectly - 0.2 ? "smile_closed" : "stern", { look: 0.5, headTilt: q(t > Q.perfectly ? -0.12 : 0, 12) });
      const p = this.planks2.children[0].position;
      this.put(out, cam, SAILOR, "sl0", 40, S(p.x + 0.2, p.y + 0.05, p.z - 0.1), t, "nervous", { prop: ["brush", q(0.5 + 0.5 * Math.sin(t * 12), 10)], look: 0.6 }, 1, false);
      funnels(gg, false, 0.25); this.gulls(out, t, GREY_M[0] - 2, 12, 2, 3);
    }
    if (k === "together") { funnels(zg, true, 0.3); funnels(gg, true, 0.3); }
    if (k === "periscope") {
      // the periscope breaks the surface and leaves a feather of spray
      const pp = this.tmp.set(1.6, 9.0, 0).applyMatrix4(this.sub.group.matrixWorld).clone();
      if (t > 34.95) { const u = q(clamp01((t - 34.95) / 0.8), 20); if (u < 1) this.fxAt(out, `splash${u}`, (p) => fxSplash(p, u), pp.x, 0.35, pp.z, 1.8, 1.8, true, 800, 800); }
      if (t > 35.3) for (let i = 0; i < 3; i++) { const kk = q((t * 1.3 + i / 3) % 1, 12); this.fxAt(out, `foam${kk}`, (p) => foamDraw(p, kk), pp.x - ST * (0.4 + i * 1.1), 0.1, pp.z - CT * (0.4 + i * 1.1), 1.2 + i * 0.4, 0.8 + i * 0.3, true, 300, 300, true, i); }
      funnels(zg, true, 0.3); funnels(gg, true, 0.3);
    }
    if (k === "capt") {
      this.act(out, cam, CAPT, "capt", 5, RX - 0.66, 0, RZ, 1, 0, t, "stern", 0.9);
      this.put(out, cam, CREW2, "crew2", 7, S(RX - 2.2, 0, RZ - 1.35), t, "neutral", { look: 1 });
    }
    if (k === "easy") {
      const easy = t > Q.easy - 0.1;
      this.put(out, cam, CAPT, "capt", 5, S(RX - 0.62, 0, RZ + 0.05), t, easy ? "laugh" : "grin", { wave: q(easy ? 0.95 : 0.0, 12), look: easy ? 0 : 0.7 });
      this.put(out, cam, CREW, "crew", 6, S(RX - 2.4, 0, RZ - 1.1), t, easy ? "laugh" : "grin", { look: 0.8 });
    }
    if (k === "lever") {
      const pull = smooth((t - 48.7) / 0.18);
      this.act(out, cam, CAPT, "capt", 5, RX - 0.66, 0, RZ + 0.42, 1, 0, t, "stern", 0.35 + 0.6 * pull);
    }
    if (k === "launch") {
      // the torpedo bursts out of the tube in a cloud of bubbles
      const p = torpAt(t);
      for (let i = 0; i < 7; i++) { const u = ((t - T_FIRE) * 1.6 + i / 7) % 1, kk = q(u, 12); const back = 2.4 + i * 1.3; this.fxAt(out, `bub${kk}`, (pp) => bubbleDraw(pp, kk), p[0] - ST * back, p[1] + 0.2 + u * 1.2, p[2] - CT * back, 1.4, 1.4); }
    }
    if (k === "wake") { this.torpFoam(out, tt, t); funnels(zg, true, 0.3); funnels(gg, true, 0.3); }
    if (k === "pov1" || k === "pov2" || k === "pov3" || k === "pov4") { funnels(zg, true, 0.3); funnels(gg, true, 0.3); }
    if (k === "pov4") {
      // which end is the front? which way is it going?
      const zx = zebraX(t);
      if (t > Q.whichEnd - 0.15) {
        const kk = smooth((t - Q.whichEnd + 0.15) / 0.3), bob = 0.6 * Math.sin(t * 5);
        for (const [dx, ph] of [[-19, 0], [19, 1.7]] as const) this.fxAt(out, `qm`, (p) => qmarkDraw(p), zx + dx, 15.5 + bob * Math.sin(ph + t * 1.3), Z0, 9 * kk, 9 * kk);
      }
      if (t > Q.whichWay - 0.2) {
        const flip = Math.sin((t - Q.whichWay + 0.2) * 5.0);
        this.arrow.visible = true; this.arrow.position.set(zx, 25, Z0); this.arrow.rotation.set(-Math.PI / 2, flip > 0 ? 0 : Math.PI, 0); this.arrow.scale.set(0.42, 1, 0.5);
      }
    }
    if (k === "dazed") this.put(out, cam, CAPT, "capt", 5, S(RX - 0.62, 0, RZ + 0.05), t, "dazed", { headTilt: q(0.22 * Math.sin(t * 6), 12), look: 0 });
    if (k === "stern") {
      // the sailors at the zebra's stern rail watch the wake slide past
      ([[-25.2, 2.6], [-25.6, -2.2]] as const).forEach(([lx, lz], i) => {
        const p = this.onShip(zg.group, lx, lz, zg.dy), saw = t > Q.behind + 0.1;
        this.put(out, cam, i ? SAILOR2 : SAILOR, "sl" + i, 40 + i, S(p.x, p.y, p.z), t, saw ? (i ? "relief_open" : "relief") : t > 67.3 ? "shock" : "neutral", { look: i ? -0.7 : 0.7 }, 1, false);
      });
      this.torpFoam(out, tt, t, 1.2); funnels(zg, true, 0.3);
    }
    const ADM_L: [number, number] = [3.0, -3.8];
    if (k === "tea") {
      const a = this.onShip(gg.group, ADM_L[0], ADM_L[1], gg.dy);
      this.put(out, cam, ADM, "adm", 2, S(a.x, a.y, a.z), t, t > Q.straight + 0.6 ? "smile_closed" : "smile", { prop: "cup", look: 0.2 }, 1, false);
      this.torpFoam(out, tt, t, 1.2); funnels(gg, true, 0.3);
    }
    if (k === "boom" || k === "soaked") {
      const a = this.onShip(gg.group, ADM_L[0], ADM_L[1], gg.dy), hit = t >= T_HIT;
      const hop = hit ? 0.35 * Math.max(0, Math.sin(Math.min(Math.PI, (t - T_HIT) * 4))) : 0;
      this.put(out, cam, hit ? ADM_BARE : ADM, hit ? "admB" : "adm", 2, S(a.x, a.y + hop, a.z), t, hit ? "shock" : "smile_closed", { prop: "cup", look: hit ? 0 : 0.2 }, 1, false);
      if (!hit && k === "boom") this.torpFoam(out, tt, t, 1.6);
      if (hit) {
        const u = clamp01((t - T_HIT) / 2.4), kk = q(u, 40), hx = HIT_X();
        this.fxAt(out, `col${kk}`, (p) => columnDraw(p, kk), hx, 17, GREY_Z - 6.4, 15, 37.5, false, 400, 1000);
        const fu = clamp01((t - T_HIT) / 0.35); if (fu < 1) { const k2 = q(fu, 12); this.fxAt(out, `boom${k2}`, (p) => fxBurst(p, k2, "#ffb347", 12, 50, 250), hx, 2.5, GREY_Z - 7, 9, 9); }
        const cu = clamp01((t - T_HIT - 0.1) / 1.6); this.fxAt(out, "admcap", (p) => capDraw(p), a.x + 2.2 * cu, a.y + 2.2 + 4.5 * Math.sin(cu * Math.PI * 0.85), a.z - 0.4, 0.7, 0.7, false, 300, 300, false, cu * 7);
        if (k === "soaked") for (const [dz, ph] of [[0.6, 0], [-1.2, 0.37]] as const) { const kk2 = q((t * 0.9 + ph) % 1, 30); this.fxAt(out, `drops${kk2}`, (p) => dropsDraw(p, kk2), a.x + 0.3, a.y + 1.4, a.z + dz, 3.6, 5.8, false, 640, 1000); }
      }
      funnels(gg, true, 0.3);
    }
  }
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const HIT_X = () => greyX(T_HIT);
const SEA = new Set(["together", "periscope", "pov1", "pov2", "launch", "wake", "top1", "pov3", "pov4", "top2", "stern", "tea", "boom", "soaked"]);
const INTERIOR = new Set(["door", "buckets", "laugh", "polka", "desperate"]);
const POV = new Set(["pov1", "pov2", "pov3", "pov4"]);
void T_CROSS; void X0;
