// "The Camera Caught Him" set: one street, our house A at the origin as a hollow dollhouse.
// Ground floor: living room (front, TV on the front wall right, sofa facing it, dining table front left, sideboard on the
// z = 0 wall), kitchen + stairs behind. Upstairs: parents' room front left, my room front right (shelf with the spy camera
// on the x = 0 wall, bed under the window, desk by the right wall, school bag by the door). Outside: Dad's red car on
// the drive, my bike, the school bus. Everything that moves is posed per frame.
import * as THREE from "three";
import { Batch, V, lam, Kit, boxGeo } from "./build";
import { ctex, rep, grassHD, cloudHD } from "./paint";
import { Pen, Outfit, Expr, FrontOpts, SKINS, INK, fxPuff, fxBurst } from "./toon";
import { LIGHTS, LOOK, LightPreset, LName } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, Stage, CamInfo, castBegin, person, blob, lidAt, q, hh } from "./cast";
import { discTex, haloTex, beamBetween } from "./bworld";
import { FPS, SHOTS, camAt, ShotDef, clamp01, smooth, G0, FL1, SPYCAM, BAG, busX, BUS_Z, lightOf } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);
const CEIL = 6.2, ATTIC = 6.4;

// ---------------- dollhouse builder ----------------
type Hole = [number, number, number, number];
class House {
  constructor(public b: Batch, public cx: number) {}
  box(mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
    this.b.add(boxGeo(V(this.cx + Math.min(x0, x1), y0, Math.min(z0, z1)), V(this.cx + Math.max(x0, x1), y1, Math.max(z0, z1)), 0, true), mat);
  }
  wall(mat: THREE.Material, axis: "x" | "z", c0: number, c1: number, u0: number, u1: number, v0: number, v1: number, holes: Hole[] = []) {
    const us = [u0, u1, ...holes.flatMap((h) => [h[0], h[1]])].filter((u) => u >= u0 && u <= u1).sort((a, b) => a - b);
    for (let i = 0; i < us.length - 1; i++) {
      const a = us[i], b = us[i + 1]; if (b - a < 1e-4) continue;
      const m = (a + b) / 2, cut = holes.filter((h) => m > h[0] && m < h[1]).sort((p, r) => p[2] - r[2]);
      let v = v0;
      for (const h of cut) { if (h[2] > v) this.seg(mat, axis, c0, c1, a, b, v, h[2]); v = Math.max(v, h[3]); }
      if (v1 > v) this.seg(mat, axis, c0, c1, a, b, v, v1);
    }
  }
  private seg(mat: THREE.Material, axis: "x" | "z", c0: number, c1: number, a: number, b: number, v0: number, v1: number) {
    if (axis === "x") this.box(mat, c0, c1, v0, v1, a, b); else this.box(mat, a, b, v0, v1, c0, c1);
  }
  /** exterior wall as ONE extruded shape with holes (holes must sit strictly inside the rectangle) */
  shell(mat: THREE.Material, axis: "x" | "z", c0: number, c1: number, u0: number, u1: number, v0: number, v1: number, holes: Hole[] = []) {
    const g = slabXY(u0, u1, v0, v1, holes, c1 - c0);
    if (axis === "z") g.translate(this.cx, 0, c0);
    else g.rotateY(-Math.PI / 2).translate(this.cx + c1, 0, 0);
    this.b.add(g, mat);
  }
  gable(mat: THREE.Material, xw: number, t: number) {
    const sh = new THREE.Shape([new THREE.Vector2(-5.4, ATTIC), new THREE.Vector2(5.4, ATTIC), new THREE.Vector2(0, 10)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }).rotateY(-Math.PI / 2);
    this.b.add(g.translate(this.cx + xw, 0, 0), mat);
  }
  roof(mat: THREE.Material) {
    const ang = Math.atan2(10 - ATTIC, 5.4), len = Math.hypot(10 - ATTIC, 5.4) + 0.5;
    for (const sz of [-1, 1]) { const g = new THREE.BoxGeometry(9.8, 0.22, len).translate(0, 0.11, len / 2).rotateX(ang); if (sz < 0) g.rotateY(Math.PI); this.b.add(g.translate(this.cx, 10, 0), mat); }
  }
}
/** a plate in the x-y plane with rectangular holes, extruded along +z by `depth` (seam-free: one mesh) */
const slabXY = (u0: number, u1: number, v0: number, v1: number, holes: Hole[], depth: number) => {
  const sh = new THREE.Shape([new THREE.Vector2(u0, v0), new THREE.Vector2(u1, v0), new THREE.Vector2(u1, v1), new THREE.Vector2(u0, v1)]);
  for (const h of holes) sh.holes.push(new THREE.Path([new THREE.Vector2(h[0], h[2]), new THREE.Vector2(h[0], h[3]), new THREE.Vector2(h[1], h[3]), new THREE.Vector2(h[1], h[2])]));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 });
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0);
  return g;
};
const FRONT_WIN: Hole[] = [[-0.6, 0.6, G0, 2.35], [-3.4, -1.8, 1.1, 2.4], [1.8, 3.4, 1.1, 2.4], [-3.4, -1.8, 4.1, 5.6], [1.8, 3.4, 4.1, 5.6]];
const OUR_WIN: Hole[] = [[-0.6, 0.6, G0, 2.35], [-3.4, -1.8, 1.1, 2.4], [-3.4, -1.8, 4.1, 5.6], [1.8, 3.4, 4.1, 5.6]];
const neighbour = (b: Batch, cx: number, wallC: string, roofC: string, k: number) => {
  const H = new House(b, cx), W = lam("nW" + k, () => ({ color: wallC })), R = lam("nR" + k, () => ({ color: roofC })), D = lam("nD", () => ({ color: "#1a1a2a" }));
  H.shell(W, "z", 4.75, 5, -4.5, 4.5, -0.1, ATTIC + 0.06, FRONT_WIN); H.shell(W, "z", -5, -4.75, -4.5, 4.5, -0.1, ATTIC + 0.06);
  H.shell(W, "x", -4.5, -4.25, -4.75, 4.75, -0.1, ATTIC + 0.06, [[-1, 1, 1.1, 2.4], [-1, 1, 4.1, 5.6]]); H.shell(W, "x", 4.25, 4.5, -4.75, 4.75, -0.1, ATTIC + 0.06, [[-1, 1, 1.1, 2.4], [-1, 1, 4.1, 5.6]]);
  H.box(D, -4.0, 4.0, 0.05, ATTIC - 0.3, -4.4, 4.4);
  H.box(lam("slab", () => ({ color: "#d8d0c4" })), -4.4, 4.4, ATTIC - 0.2, ATTIC, -4.9, 4.9);
  H.roof(R); H.gable(W, 4.5, 0.25); H.gable(W, -4.25, 0.25);
  H.box(lam("nDoor" + k, () => ({ color: ["#7a3a3a", "#2b7a4b", "#3f6fb5", "#8a6a3a"][k % 4] })), -0.58, 0.58, G0, 2.35, 4.9, 4.98);
  H.box(lam("step", () => ({ color: "#c9bfae" })), -1.0, 1.0, -0.05, 0.2, 5.02, 5.8);
};

// ---------------- painted bits ----------------
type TvK = "off" | "crack" | "blue" | "play" | "jake";
const tvTex = (k: TvK) => ctex("tv_" + k, 512, 300, (g) => {
  if (k === "off" || k === "crack") {
    const gr = g.createLinearGradient(0, 0, 512, 300); gr.addColorStop(0, "#23252e"); gr.addColorStop(1, "#121318"); g.fillStyle = gr; g.fillRect(0, 0, 512, 300);
    g.fillStyle = "rgba(255,255,255,.07)"; g.beginPath(); g.moveTo(60, 0); g.lineTo(170, 0); g.lineTo(60, 300); g.lineTo(-50, 300); g.fill();
    if (k === "crack") {
      const cx = 300, cy = 120; g.strokeStyle = "#e8eef6"; g.lineCap = "round";
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * Math.PI * 2 + 0.3 * Math.sin(i * 7.1); let x = cx, y = cy; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 5; s++) { x += Math.cos(a + 0.5 * Math.sin(i * 3 + s * 2)) * (30 + 14 * s); y += Math.sin(a + 0.5 * Math.sin(i * 3 + s * 2)) * (30 + 14 * s); g.lineTo(x, y); g.lineWidth = 4 - s * 0.6; }
        g.stroke();
      }
      for (const r of [22, 48]) { g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 13; i++) { const a = (i / 13) * Math.PI * 2; g.lineTo(cx + Math.cos(a) * r * (0.85 + 0.3 * Math.sin(i * 5)), cy + Math.sin(a) * r); } g.stroke(); }
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill();
    }
    return;
  }
  if (k === "blue") {
    g.fillStyle = "#2546c8"; g.fillRect(0, 0, 512, 300);
    g.font = "900 46px Arial, sans-serif"; g.fillStyle = "#ffffff"; g.textAlign = "left"; g.fillText("AV 1", 30, 64);
    g.textAlign = "center"; g.font = "900 40px Arial, sans-serif"; g.fillText("PLAYING...", 256, 170);
    return;
  }
  // footage frame: my room from the shelf, Jake by the bag (k = play: walking in; k = jake: grinning, frozen)
  g.fillStyle = "#c9d6e0"; g.fillRect(0, 0, 512, 300);
  g.fillStyle = "#e9c9d8"; g.fillRect(0, 0, 512, 150); g.fillStyle = "#b08860"; g.fillRect(0, 150, 512, 150);
  g.fillStyle = "#6b5a4a"; g.fillRect(70, 30, 110, 140); g.fillStyle = "#3a3d47"; g.fillRect(80, 40, 90, 130);
  g.fillStyle = "#2b7a4b"; g.fillRect(300, 190, 70, 70);
  const x = k === "jake" ? 280 : 140, y = 120;
  g.fillStyle = "#c0353a"; g.fillRect(x - 28, y + 30, 56, 80); g.fillStyle = "#3b3f52"; g.fillRect(x - 24, y + 108, 20, 44); g.fillRect(x + 4, y + 108, 20, 44);
  g.fillStyle = "#ecd0b6"; g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill(); g.fillStyle = "#e8c060"; g.beginPath(); g.arc(x, y - 8, 30, Math.PI, 0); g.fill();
  g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(x, y + 6, 14, 0.15, Math.PI - 0.15); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(x - 10, y - 2, 4, 0, 7); g.arc(x + 10, y - 2, 4, 0, 7); g.fill();
  g.fillStyle = "rgba(0,0,0,.12)"; for (let yy = 0; yy < 300; yy += 6) g.fillRect(0, yy, 512, 2);
  g.fillStyle = "#ff3b30"; g.beginPath(); g.arc(30, 30, 11, 0, 7); g.fill(); g.font = "900 28px Arial, sans-serif"; g.fillStyle = "#ffffff"; g.textAlign = "left"; g.fillText("REC", 48, 40);
  if (k === "jake") { g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(452, 22, 12, 36); g.fillRect(472, 22, 12, 36); }
});
const signTex = () => ctex("busSign", 1024, 128, (g) => {
  g.fillStyle = "#f2c230"; g.fillRect(0, 0, 1024, 128); g.font = "900 92px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.fillStyle = INK; g.fillText("SCHOOL BUS", 512, 100);
});
const flameDraw = (p: Pen, k: number) => {
  const g = p.g, s = 1 + 0.08 * Math.sin(k * 2.3), w = 0.9 + 0.12 * Math.sin(k * 3.1);
  const gr = g.createRadialGradient(150, 200, 5, 150, 170, 120 * s); gr.addColorStop(0, "#fffbe0"); gr.addColorStop(0.35, "#ffc24a"); gr.addColorStop(1, "rgba(255,120,30,0)");
  g.fillStyle = gr; g.beginPath(); g.moveTo(150, 40 + 10 * Math.sin(k)); g.bezierCurveTo(150 + 70 * w, 140, 150 + 60 * w, 250, 150, 260); g.bezierCurveTo(150 - 60 * w, 250, 150 - 70 * w, 140, 150, 40 + 10 * Math.sin(k)); g.fill();
};
const glintDraw = (p: Pen, u: number) => {
  const g = p.g, r = 140 * Math.sin(Math.PI * u); g.save(); g.translate(150, 150); g.rotate(u * 1.2);
  g.fillStyle = "rgba(255,250,220,.95)";
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.12, 0); g.lineTo(0, r); g.lineTo(-r * 0.12, 0); g.fill(); }
  g.beginPath(); g.arc(0, 0, r * 0.18, 0, 7); g.fill(); g.restore();
};
const sparkDraw = (p: Pen, u: number) => {
  const g = p.g; g.strokeStyle = "#fff6b0"; g.lineCap = "round";
  for (let i = 0; i < 12; i++) { const a = i * 0.52 + 0.3, r0 = 30 + 160 * u, r1 = r0 + 60 * (1 - u); g.lineWidth = 9 * (1 - u) + 2; g.beginPath(); g.moveTo(150 + Math.cos(a) * r0, 150 + Math.sin(a) * r0); g.lineTo(150 + Math.cos(a) * r1, 150 + Math.sin(a) * r1); g.stroke(); }
};

// ---------------- cast ----------------
const NARR: Outfit = { jacket: "#5b7fc4", pants: "#3f5a96", boots: "#e8e2d4", hat: "hair", hair: "#2a1e18", skin: SKINS[3], build: "kid" };
const JAKE: Outfit = { jacket: "#d0403a", pants: "#3b3f52", boots: "#f4f1ea", hat: "hair", hair: "#e8c060", skin: SKINS[2], build: "kid" };
const MUM: Outfit = { jacket: "#c0506a", pants: "#c0506a", boots: "#e8e2d4", dress: "#c0506a", hat: "hair", hair: "#e8c878", skin: SKINS[2] };
const MUM_PALE: Outfit = { ...MUM, skin: "#f6efe8" };
const DAD: Outfit = { jacket: "#4a6a5a", pants: "#3b3f52", boots: "#3a2a20", hat: "hair", hair: "#c8a050", moustache: "#b08840", skin: SKINS[2], build: "stout" };
const SJ = 0.92, SN = 0.85; // Jake is the older one

type Mode = "walk" | "run" | "stand" | "jump" | "sit";
type Key = [number, number, number, Mode?, number?];
type W = { x: number; y: number; z: number; dx: number; dz: number; mode: Mode; phase: number; amt: number; pose: number };
const CYC: Record<string, number> = { walk: 1.3, run: 1.81 };
const walkAt = (keys: Key[], t: number): W => {
  let ph = 0, dx = 0, dz = 1;
  for (let i = 0; i < keys.length; i++) {
    const [t0, x0, z0, m0, y0 = G0] = keys[i], nx = keys[i + 1];
    const ex = nx ? nx[1] - x0 : 0, ez = nx ? nx[2] - z0 : 0, d = Math.hypot(ex, ez), ey = nx ? (nx[4] ?? G0) - y0 : 0;
    if (d > 1e-3) { dx = ex / d; dz = ez / d; }
    const mode: Mode = m0 ?? (d > 1e-3 ? "walk" : "stand");
    if (!nx || t < nx[0]) {
      const k = nx && t > t0 ? (t - t0) / (nx[0] - t0) : 0;
      if (mode === "walk" || mode === "run") ph += (Math.hypot(d, ey) * k) / CYC[mode];
      const moving = (mode === "walk" || mode === "run") && t >= t0 && !!nx;
      return { x: x0 + ex * k, y: y0 + ey * k, z: z0 + ez * k, dx, dz, mode: t < t0 ? "stand" : moving ? mode : mode === "jump" ? "jump" : mode === "sit" ? "sit" : "stand", phase: ph, amt: moving ? 1 : 0, pose: k };
    }
    if (mode === "walk" || mode === "run") ph += Math.hypot(d, ey) / CYC[mode];
  }
  const l = keys[keys.length - 1];
  return { x: l[1], y: l[4] ?? G0, z: l[2], dx, dz, mode: "stand", phase: ph, amt: 0, pose: 0 };
};
const T = lam; void T;

export class World {
  root = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#1c2650", 30, 240);
  private moon: THREE.Sprite; private sunCache = new Map<string, THREE.Vector3>();
  private clouds: THREE.Mesh[] = []; private cloudMaps: Record<string, THREE.Texture[]>;
  private door = new THREE.Group();
  private screen: THREE.Mesh; private screenMat: THREE.MeshBasicMaterial; private tvMaps: Record<TvK, THREE.Texture>;
  private spy = new THREE.Group(); private led: THREE.Mesh; private ledGlow: THREE.Sprite;
  private ring = new THREE.Group(); private gift = new THREE.Group(); private giftLid = new THREE.Group();
  private cake = new THREE.Group(); private bag = new THREE.Group(); private flap = new THREE.Group();
  private jbox = new THREE.Group(); private jlid = new THREE.Group();
  private cushions: THREE.Mesh[] = []; private drawers: THREE.Mesh[] = [];
  private ball: THREE.Mesh; private phone: THREE.Mesh; private cable: THREE.Mesh;
  private cases = new THREE.Group(); private car = new THREE.Group(); private scratch: THREE.Mesh; private bike = new THREE.Group();
  private bus = new THREE.Group();
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root;
    const M = (g: THREE.BufferGeometry, col: string, parent: THREE.Object3D, shadow = true) => { const m = new THREE.Mesh(g, twoTone(new THREE.MeshLambertMaterial({ color: col }))); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
    // ---- sky ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() }, uStars: { value: 0 } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; uniform float uStars; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
        void main(){ vec3 d = normalize(vP); float el = asin(clamp(d.y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el));
          vec3 q = floor(d * 120.0); float s = h(q); vec3 cc = normalize((q + 0.5) / 120.0); float st = step(0.985, s) * smoothstep(0.0028, 0.0008, length(d - cc)) * smoothstep(0.03, 0.2, el) * uStars;
          c += vec3(0.9, 0.95, 1.0) * st * (0.4 + 0.6 * h(q + 3.1)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), this.skyMat); this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(3.2, 3.3, 3.6), fog: false, depthWrite: false }));
    this.moon.layers.set(NOINK); this.moon.frustumCulled = false; this.moon.renderOrder = -0.5; R.add(this.moon);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)), night: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.night.cloud)) };
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3, d = 520 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30; m.position.set(Math.cos(a) * d, 90 + (i % 4) * 35, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    // ---- street + ground ----
    const b = new Batch(), grass = lam("grassG", () => ({ map: rep(grassHD(), 300, 300) }));
    b.add(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), grass);
    b.add(boxGeo(V(-400, -0.01, 12), V(400, 0.02, 20), 0, false), lam("asphalt", () => ({ color: "#3a3d47" })));
    b.add(boxGeo(V(-400, -0.03, 10), V(400, 0.12, 12), 0, false), lam("pavement", () => ({ color: "#b8b2a6" })));
    b.add(boxGeo(V(-400, -0.03, 20), V(400, 0.12, 22), 0, false), lam("pavement", () => ({ color: "#b8b2a6" })));
    for (let x = -80; x < 80; x += 6) b.add(boxGeo(V(x, 0.021, 15.9), V(x + 3, 0.03, 16.1)), lam("lane", () => ({ color: "#f2ead6" })));
    b.add(boxGeo(V(4.8, -0.01, 6.6), V(9.8, 0.03, 10.0), 0, false), lam("drive", () => ({ color: "#9a948a" })));
    b.add(boxGeo(V(-0.6, 0.005, 5.8), V(0.6, 0.04, 10.0), 0, false), lam("path", () => ({ color: "#c9bfae" })));
    neighbour(b, -14, "#d9c9a0", "#5a4a5a", 0); neighbour(b, 14, "#c9d9b0", "#7a3a3a", 1); neighbour(b, -28, "#e0b8b0", "#3a4a6a", 2); neighbour(b, 28, "#b8c8e0", "#6a4a3a", 3);
    for (const x of [-40, 40]) neighbour(b, x, "#d8d0c4", "#4a4a5a", 4 + (x > 0 ? 1 : 0));
    // houses across the street (backs to us, simple blocks with roofs)
    for (const [x, c] of [[-20, "#e8d8b8"], [-6, "#c8d8e8"], [8, "#e8c8b8"], [22, "#d0e0c0"]] as const) {
      b.add(boxGeo(V(x - 4.5, -0.1, 27), V(x + 4.5, 5.2, 35)), lam("far" + x, () => ({ color: c })));
      b.add(boxGeo(V(x - 0.6, 0.2, 26.92), V(x + 0.6, 2.3, 27.0)), lam("farDoor", () => ({ color: "#6b4a32" })));
      for (const wx of [-2.6, 2.6]) for (const wy of [1.2, 3.4]) b.add(boxGeo(V(x + wx - 0.7, wy, 26.94), V(x + wx + 0.7, wy + 1.1, 27.0)), lam("farWin", () => ({ color: "#3a4a6a" })));
      const rg = new THREE.ConeGeometry(6.6, 3.0, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.75).translate(x, 6.7, 31); b.add(rg, lam("farRoof", () => ({ color: "#7a4a3a" })));
    }
    for (const [x, z, s] of [[-7.5, -7, 0], [7.5, -7.5, 1], [-20.5, 3, 2], [20.5, 3, 0], [-12, 24.5, 1], [15, 24.5, 2]] as const) {
      b.add(new THREE.CylinderGeometry(0.3, 0.45, 3, 8).translate(x, 1.5, z), lam("bark", () => ({ color: "#6b4a32" })));
      for (let k = 0; k < 3; k++) b.add(new THREE.IcosahedronGeometry(1.7 - 0.2 * k, 1).translate(x + Math.cos(k * 2.1 + s), 3.6 + 0.7 * k, z + Math.sin(k * 2.1 + s)), lam("leaf" + ((s + k) % 3), () => ({ color: ["#4f8a3a", "#5f9a3e", "#3f7a3a"][(s + k) % 3] })));
    }
    for (const x of [-6.5, 11.5, -19.5, 19.5]) { b.add(beamBetween(V(x, 0, 11.2), V(x, 4.8, 11.2), 0.12), lam("lampPost", () => ({ color: "#2a2230" }))); }
    b.build(R);

    // ---- our house ----
    const a = new Batch(), H = new House(a, 0);
    const Wm = lam("wallA", () => ({ color: "#a8c0d8" })), TR = lam("trimA", () => ({ color: "#f4f1ea" })), IN = lam("inA", () => ({ color: "#efe0c4" })), IN2 = lam("inA2", () => ({ color: "#d8e4f0" })), IN3 = lam("inA3", () => ({ color: "#f0d4dc" }));
    const SL = lam("slab", () => ({ color: "#d8d0c4" })), FLR = lam("floorA", () => ({ color: "#b08860" })), t = 0.25;
    H.shell(Wm, "z", 5 - t, 5, -4.5, 4.5, -0.1, ATTIC + 0.06, OUR_WIN);
    H.shell(Wm, "z", -5, -5 + t, -4.5, 4.5, -0.1, ATTIC + 0.06);
    H.shell(Wm, "x", -4.5, -4.5 + t, -4.75, 4.75, -0.1, ATTIC + 0.06, [[-3.2, -1.8, 4.1, 5.6]]);
    H.shell(Wm, "x", 4.5 - t, 4.5, -4.75, 4.75, -0.1, ATTIC + 0.06, [[1.4, 3.0, 1.1, 2.4], [1.4, 3.0, 4.1, 5.6]]);
    H.box(FLR, -4.4, 4.4, 0.01, G0, -4.9, 4.9);
    H.box(SL, -4.4, 4.4, FL1 - 0.2, FL1, -0.9, 4.9); H.box(SL, -4.4, -1.6, FL1 - 0.2, FL1, -4.9, -0.9); H.box(SL, -0.1, 4.4, FL1 - 0.2, FL1, -4.9, -0.9);
    H.box(SL, -1.6, -0.1, FL1 - 0.2, FL1, -4.9, -4.4);
    H.box(lam("floorUp", () => ({ color: "#a07a58" })), -4.25, 4.25, FL1, FL1 + 0.005, 0.06, 4.75);
    H.box(SL, -4.4, 4.4, CEIL, ATTIC, -4.9, 4.9);
    H.wall(IN, "z", -0.06, 0.06, -4.25, 4.25, G0, FL1 - 0.2, [[-3.0, -0.1, G0, 2.4], [1.0, 2.2, G0, 2.3]]);
    H.wall(IN, "x", -0.06, 0.06, -4.75, 0, G0, FL1 - 0.2);
    H.wall(IN2, "z", -0.06, 0.06, -4.25, 4.25, FL1, CEIL, [[-2.8, -1.9, FL1, FL1 + 2.15], [1.0, 1.9, FL1, FL1 + 2.15], [-1.6, -0.1, FL1, FL1 + 2.4]]);
    H.wall(IN3, "x", -0.06, 0.06, 0, 4.75, FL1, CEIL);
    for (let i = 0; i < 13; i++) {
      const z0 = -4.4 + i * 0.29, y = G0 + (i + 1) * 0.23;
      H.box(lam("tread", () => ({ color: "#8a6a4a" })), -1.6, -0.1, y - 0.06, y, z0, z0 + 0.32);
      H.box(lam("stairSide", () => ({ color: "#e8d8b8" })), -1.66, -1.6, G0, y - 0.02, z0, z0 + 0.29);
    }
    H.box(lam("rail", () => ({ color: "#6b4a32" })), -1.7, -1.62, G0 + 0.9, G0 + 1.0, -4.4, -0.6);
    H.roof(lam("roofA", () => ({ color: "#8a4a3a" }))); H.gable(Wm, 4.5, t); H.gable(Wm, -4.25, t);
    H.box(SL, -1.0, 1.0, -0.05, G0, 5.02, 5.8);
    for (const [x0, x1, y0, y1] of [[-3.4, -1.8, 1.1, 2.4], [-3.4, -1.8, 4.1, 5.6], [1.8, 3.4, 4.1, 5.6]]) {
      H.box(TR, x0 - 0.1, x1 + 0.1, y0 - 0.12, y0 + 0.03, 4.97, 5.1); H.box(TR, x0 - 0.1, x1 + 0.1, y1 - 0.03, y1 + 0.1, 4.97, 5.1);
    }
    // living room: TV + unit (front wall right), sofa facing it, rug, sideboard (z = 0 wall), dining table + chairs (front left)
    H.box(lam("tvUnit", () => ({ color: "#6b4a32" })), 1.6, 3.6, G0, G0 + 0.45, 4.25, 4.72);
    H.box(lam("tv", () => ({ color: "#1d1b22" })), 1.75, 3.45, G0 + 0.5, G0 + 1.5, 4.5, 4.66);
    H.box(lam("sofa", () => ({ color: "#3f6fb5" })), 1.5, 3.7, G0, G0 + 0.45, 1.5, 2.4); H.box(lam("sofa", () => ({ color: "#3f6fb5" })), 1.5, 3.7, G0, G0 + 1.0, 1.25, 1.55);
    H.box(lam("sofa", () => ({ color: "#3f6fb5" })), 1.35, 1.5, G0, G0 + 0.7, 1.25, 2.4); H.box(lam("sofa", () => ({ color: "#3f6fb5" })), 3.7, 3.85, G0, G0 + 0.7, 1.25, 2.4);
    H.box(lam("rug", () => ({ color: "#c0353a" })), 1.0, 4.0, G0, G0 + 0.01, 2.5, 4.1);
    H.box(lam("sideboard", () => ({ color: "#a07850" })), 3.8, 4.25, G0, G0 + 0.85, 2.7, 3.9);
    H.box(lam("table", () => ({ color: "#c9a36a" })), -3.8, -2.0, G0 + 0.72, G0 + 0.78, 2.9, 3.7);
    for (const [x, z] of [[-3.7, 3.0], [-2.1, 3.0], [-3.7, 3.6], [-2.1, 3.6]]) H.box(lam("table", () => ({ color: "#c9a36a" })), x - 0.04, x + 0.04, G0, G0 + 0.72, z - 0.04, z + 0.04);
    const chair = (x: number, z: number, back: number) => {
      H.box(lam("chairW", () => ({ color: "#8a5a3a" })), x - 0.22, x + 0.22, G0 + 0.41, G0 + 0.46, z - 0.22, z + 0.22);
      for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) H.box(lam("chairW", () => ({ color: "#8a5a3a" })), x + dx - 0.025, x + dx + 0.025, G0, G0 + 0.41, z + dz - 0.025, z + dz + 0.025);
      if (back === 1) H.box(lam("chairW", () => ({ color: "#8a5a3a" })), x - 0.22, x + 0.22, G0 + 0.46, G0 + 1.0, z + 0.18, z + 0.23);
      if (back === 2) H.box(lam("chairW", () => ({ color: "#8a5a3a" })), x - 0.23, x - 0.18, G0 + 0.46, G0 + 1.0, z - 0.22, z + 0.22);
    };
    chair(-3.2, 4.05, 1); chair(-2.55, 4.05, 1); chair(-1.7, 3.3, 0);
    for (const [x, z, k] of [[-3.2, 3.5, 0], [-2.55, 3.5, 0], [-2.05, 3.3, 1]] as const) {
      a.add(new THREE.CylinderGeometry(0.16, 0.13, 0.025, 20).translate(x, G0 + 0.79, z), lam("plate", () => ({ color: "#f4f1ea" })));
      a.add(new THREE.SphereGeometry(k ? 0.04 : 0.09, 10, 8).scale(1, 0.55, 1).translate(x, G0 + 0.82, z), lam(k ? "peas" : "food", () => ({ color: k ? "#7aa84a" : "#c87a3a" })));
    }
    // kitchen
    H.box(lam("cab", () => ({ color: "#f4f1ea" })), 0.2, 4.2, G0, 1.1, -4.75, -4.1); H.box(lam("counter", () => ({ color: "#5a5f6a" })), 0.2, 4.2, 1.1, 1.16, -4.8, -4.05);
    H.box(lam("fridge", () => ({ color: "#e8eef4" })), 3.3, 4.2, G0, 2.1, -3.8, -3.0);
    // upstairs: parents' bed + dresser + mirror; my bed, shelf, desk
    H.box(lam("bedFrame", () => ({ color: "#a07850" })), -4.0, -1.9, FL1, FL1 + 0.35, 2.5, 4.4); H.box(lam("sheetM", () => ({ color: "#f4f1ea" })), -4.0, -1.9, FL1 + 0.35, FL1 + 0.55, 2.5, 4.4);
    H.box(lam("duvet", () => ({ color: "#c0506a" })), -3.3, -1.9, FL1 + 0.55, FL1 + 0.62, 2.5, 4.4);
    H.box(lam("dresser", () => ({ color: "#f4f1ea" })), -4.25, -3.75, FL1, FL1 + 0.95, 0.5, 1.7);
    for (const y of [0.25, 0.55]) H.box(lam("knob", () => ({ color: "#c9a36a" })), -3.76, -3.72, FL1 + y, FL1 + y + 0.05, 1.07, 1.13);
    a.add(new THREE.PlaneGeometry(0.8, 0.7).rotateY(Math.PI / 2).translate(-4.235, FL1 + 1.55, 1.1), lam("mirror", () => ({ color: "#bfe3f2" })));
    H.box(lam("bedFrame", () => ({ color: "#a07850" })), 2.0, 4.0, FL1, FL1 + 0.35, 2.9, 4.4); H.box(lam("sheetS", () => ({ color: "#f4f1ea" })), 2.0, 4.0, FL1 + 0.35, FL1 + 0.55, 2.9, 4.4);
    H.box(lam("duvetN", () => ({ color: "#3f6fb5" })), 2.6, 4.0, FL1 + 0.55, FL1 + 0.62, 2.9, 4.4);
    H.box(lam("pillow", () => ({ color: "#f4f1ea" })), 2.05, 2.5, FL1 + 0.55, FL1 + 0.7, 3.1, 4.2);
    H.box(lam("shelf", () => ({ color: "#8a6a4a" })), 0.06, 0.46, FL1 + 1.12, FL1 + 1.17, 1.5, 2.5);
    H.box(lam("book0", () => ({ color: "#c0353a" })), 0.08, 0.36, FL1 + 1.17, FL1 + 1.45, 2.3, 2.36); H.box(lam("book1", () => ({ color: "#f2c230" })), 0.08, 0.38, FL1 + 1.17, FL1 + 1.49, 2.37, 2.44);
    a.add(new THREE.SphereGeometry(0.08, 12, 10).translate(0.25, FL1 + 1.25, 1.65), lam("toyBall", () => ({ color: "#2b7a4b" })));
    H.box(lam("desk", () => ({ color: "#c9a36a" })), 3.6, 4.25, FL1 + 0.72, FL1 + 0.78, 1.6, 2.6);
    for (const z of [1.65, 2.55]) H.box(lam("desk", () => ({ color: "#c9a36a" })), 3.62, 3.68, FL1, FL1 + 0.72, z - 0.03, z + 0.03);
    H.box(lam("poster", () => ({ color: "#f2c230" })), 4.22, 4.25, FL1 + 1.2, FL1 + 1.9, 3.3, 4.1);
    a.build(R);

    // ---- moving props ----
    // front door (hinged at x -0.58)
    { const d = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.15, 0.08).translate(0.58, 1.075, 0), twoTone(new THREE.MeshLambertMaterial({ color: "#2b7a4b" }))); d.castShadow = true; this.door.add(d);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6).translate(1.0, 1.0, -0.08), twoTone(new THREE.MeshLambertMaterial({ color: "#f2c230" }))); this.door.add(kn);
      this.door.position.set(-0.58, G0, 4.88); R.add(this.door); }
    // TV screen
    this.tvMaps = { off: tvTex("off"), crack: tvTex("crack"), blue: tvTex("blue"), play: tvTex("play"), jake: tvTex("jake") };
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.tvMaps.off });
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.9).rotateY(Math.PI), this.screenMat); this.screen.position.set(2.6, G0 + 1.0, 4.495); this.screen.layers.set(NOINK); R.add(this.screen);
    // spy camera: body, lens facing +x, the red LED
    M(new THREE.BoxGeometry(0.12, 0.08, 0.1), "#3a3d47", this.spy);
    M(new THREE.CylinderGeometry(0.03, 0.034, 0.03, 16).rotateZ(Math.PI / 2).translate(0.07, 0, 0), "#1d1b22", this.spy);
    { const gl = new THREE.Mesh(new THREE.CircleGeometry(0.019, 16).rotateY(Math.PI / 2).translate(0.0861, 0, 0), new THREE.MeshBasicMaterial({ color: "#4a7ab0" })); gl.layers.set(NOINK); this.spy.add(gl); }
    this.led = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8).translate(0.062, 0.028, 0.035), new THREE.MeshBasicMaterial({ color: "#5a1010" })); this.led.layers.set(NOINK); this.spy.add(this.led);
    this.ledGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1.8, 0.1, 0.08), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.ledGlow.position.set(0.07, 0.028, 0.035); this.ledGlow.scale.setScalar(0.12); this.ledGlow.layers.set(NOINK); this.spy.add(this.ledGlow);
    R.add(this.spy);
    // ring: gold band + stone
    { const gm = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 24), new THREE.MeshLambertMaterial({ color: "#f2c230", emissive: "#4a3a00" })); this.ring.add(gm);
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.016), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.7, 1.9) })); st.position.y = 0.038; st.layers.set(NOINK); this.ring.add(st); R.add(this.ring); }
    // gift box + lid + ribbon
    M(new THREE.BoxGeometry(0.3, 0.22, 0.3).translate(0, 0.11, 0), "#c0353a", this.gift);
    M(new THREE.BoxGeometry(0.06, 0.225, 0.305).translate(0, 0.11, 0), "#f2c230", this.gift, false);
    M(new THREE.BoxGeometry(0.33, 0.06, 0.33), "#c0353a", this.giftLid); M(new THREE.BoxGeometry(0.06, 0.065, 0.335), "#f2c230", this.giftLid, false);
    M(new THREE.TorusGeometry(0.05, 0.018, 6, 12).translate(0, 0.05, 0), "#f2c230", this.giftLid, false);
    this.gift.add(this.giftLid); R.add(this.gift);
    // birthday cake with one candle
    M(new THREE.CylinderGeometry(0.15, 0.15, 0.13, 28).translate(0, 0.065, 0), "#f6e8ee", this.cake);
    M(new THREE.CylinderGeometry(0.155, 0.155, 0.025, 28).translate(0, 0.12, 0), "#e88aa8", this.cake);
    M(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 28).translate(0, 0.0, 0), "#f4f1ea", this.cake);
    M(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8).translate(0, 0.18, 0), "#5b7fc4", this.cake, false);
    this.cake.position.set(3.9, FL1 + 0.785, 2.05); R.add(this.cake);
    // school bag (open flap hinged at the back top)
    M(new THREE.BoxGeometry(0.46, 0.44, 0.24).translate(0, 0.22, 0), "#2b7a4b", this.bag);
    M(new THREE.BoxGeometry(0.3, 0.16, 0.04).translate(0, 0.15, 0.13), "#3f8f5a", this.bag);
    this.flap.position.set(0, 0.44, -0.12); M(new THREE.BoxGeometry(0.47, 0.03, 0.26).translate(0, 0.015, 0.13), "#2b7a4b", this.flap); this.bag.add(this.flap);
    this.bag.position.set(BAG[0], FL1, BAG[2]); R.add(this.bag);
    // jewellery box on the dresser (lid hinged at the wall side)
    M(new THREE.BoxGeometry(0.2, 0.09, 0.24).translate(0, 0.045, 0), "#e88aa8", this.jbox);
    { const v = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.2).translate(0, 0.085, 0), new THREE.MeshLambertMaterial({ color: "#5a1830" })); this.jbox.add(v); }
    this.jlid.position.set(-0.1, 0.09, 0); M(new THREE.BoxGeometry(0.21, 0.04, 0.25).translate(0.105, 0.02, 0), "#e88aa8", this.jlid); this.jbox.add(this.jlid);
    this.jbox.position.set(-4.0, FL1 + 0.95, 1.32); R.add(this.jbox);
    // cushions + drawers
    for (const x of [1.95, 2.6, 3.25]) { const c = M(new THREE.BoxGeometry(0.6, 0.15, 0.8), "#f2c230", R); c.position.set(x, G0 + 0.52, 1.95); this.cushions.push(c); }
    for (const z of [3.0, 3.6]) { const d = M(new THREE.BoxGeometry(0.46, 0.3, 0.5).translate(0.23, 0, 0), "#c9a36a", R); d.position.set(3.78, G0 + 0.55, z); this.drawers.push(d); }
    this.ball = M(new THREE.SphereGeometry(0.11, 18, 14), "#f08a2c", R);
    this.phone = M(new THREE.BoxGeometry(0.075, 0.15, 0.015), "#1d1b22", R, false);
    this.cable = M(beamBetween(V(0, 0, 0), V(0, 1, 0), 0.008), "#1d1b22", R, false);
    // suitcases by the front door
    M(new THREE.BoxGeometry(0.5, 0.65, 0.24).translate(0, 0.325, 0), "#6a4a8a", this.cases); M(new THREE.BoxGeometry(0.2, 0.05, 0.04).translate(0, 0.69, 0), "#2a2230", this.cases);
    { const s2 = M(new THREE.BoxGeometry(0.42, 0.5, 0.22).translate(0, 0.25, 0), "#c0353a", this.cases); s2.position.set(0.55, 0, 0.1); }
    R.add(this.cases);
    // Dad's new red car on the drive, nose to the street side (+x), with the scratch along its street face
    { const cr = "#c0353a";
      M(boxGeo(V(-2.1, 0.32, -0.85), V(2.1, 0.95, 0.85), 0, true), cr, this.car);
      M(boxGeo(V(-1.2, 0.95, -0.76), V(0.95, 1.5, 0.76), 0, true), "#9ac4e0", this.car);
      M(boxGeo(V(-1.25, 1.48, -0.8), V(1.0, 1.56, 0.8), 0, true), cr, this.car);
      for (const x of [-1.22, -0.15, 0.92]) M(boxGeo(V(x - 0.04, 0.95, -0.79), V(x + 0.04, 1.5, 0.79), 0, true), cr, this.car);
      for (const [x, z] of [[-1.35, -0.85], [1.35, -0.85], [-1.35, 0.85], [1.35, 0.85]]) { M(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 18).rotateX(Math.PI / 2).translate(x, 0.33, z), "#1d1b22", this.car); M(new THREE.CylinderGeometry(0.16, 0.16, 0.25, 12).rotateX(Math.PI / 2).translate(x, 0.33, z), "#b8bcc4", this.car, false); }
      for (const z of [-0.55, 0.55]) { const hl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.32).translate(2.11, 0.75, z), new THREE.MeshBasicMaterial({ color: "#fff4c8" })); this.car.add(hl); }
      this.scratch = new THREE.Mesh(new THREE.BoxGeometry(1, 0.018, 0.01).translate(-0.5, 0, 0), new THREE.MeshBasicMaterial({ color: "#f4f1ea" })); this.scratch.layers.set(NOINK); this.scratch.position.set(2.0, 0.72, 0.856); this.car.add(this.scratch);
      this.car.position.set(7.3, 0, 8.3); R.add(this.car); }
    // my bike, lying on the drive
    { const bb = new Batch(), bm = lam("bike", () => ({ color: "#3f6fb5" })), tm = lam("tyre", () => ({ color: "#1d1b22" }));
      for (const x of [-0.5, 0.5]) bb.add(new THREE.TorusGeometry(0.3, 0.03, 8, 28).rotateX(Math.PI / 2).translate(x, 0.04, 0), tm);
      bb.add(beamBetween(V(-0.5, 0.06, 0), V(0.0, 0.07, -0.3), 0.025), bm); bb.add(beamBetween(V(0.0, 0.07, -0.3), V(0.5, 0.06, 0), 0.025), bm);
      bb.add(beamBetween(V(-0.5, 0.06, 0), V(0.1, 0.08, 0.05), 0.025), bm); bb.add(beamBetween(V(0.1, 0.08, 0.05), V(0.0, 0.07, -0.3), 0.025), bm);
      bb.add(beamBetween(V(0.5, 0.06, 0), V(0.45, 0.09, -0.45), 0.022), bm); bb.add(beamBetween(V(0.3, 0.1, -0.5), V(0.6, 0.1, -0.4), 0.02), tm);
      bb.build(this.bike); this.bike.position.set(4.3, 0.03, 9.9); this.bike.rotation.y = 0.35; R.add(this.bike); }
    // the school bus (x = length, nose at +x), side walls with window holes
    { const Y = lam("busY", () => ({ color: "#f2b81e" })), DK = lam("busDk", () => ({ color: "#2a2230" })), SE = lam("busSeat", () => ({ color: "#7a3a3a" }));
      const bb = new Batch(), wins: Hole[] = [];
      for (let i = 0; i < 6; i++) wins.push([-4.3 + i * 1.25, -3.3 + i * 1.25, 1.75, 2.55]);
      wins.push([3.4, 4.55, 1.6, 2.55]);
      bb.add(slabXY(-5, 5, 0.42, 2.95, wins, 0.08).translate(0, 0, 1.12), Y);
      bb.add(slabXY(-5, 5, 0.42, 2.95, wins, 0.08).translate(0, 0, -1.2), Y);
      bb.add(boxGeo(V(-5.05, 2.95, -1.22), V(5.05, 3.1, 1.22), 0, true), Y);
      bb.add(boxGeo(V(-5, 0.42, -1.12), V(5, 0.75, 1.12), 0, true), DK);
      bb.add(boxGeo(V(-5.05, 0.42, -1.2), V(-4.97, 2.95, 1.2), 0, true), Y);
      bb.add(boxGeo(V(4.97, 0.42, -1.2), V(5.05, 1.6, 1.2), 0, true), Y); bb.add(boxGeo(V(4.97, 2.55, -1.2), V(5.05, 2.95, 1.2), 0, true), Y);
      bb.add(boxGeo(V(4.97, 1.6, -1.2), V(5.05, 2.55, -1.05), 0, true), Y); bb.add(boxGeo(V(4.97, 1.6, 1.05), V(5.05, 2.55, 1.2), 0, true), Y);
      bb.add(boxGeo(V(5.05, 0.42, -1.15), V(6.1, 1.5, 1.15), 0, true), Y); // the bonnet
      bb.add(boxGeo(V(-5.1, 0.42, -1.25), V(6.15, 0.55, 1.25), 0, true), DK);
      for (const s of [-1, 1]) bb.add(boxGeo(V(-5.06, 1.62, s * 1.2 - 0.04), V(5.06, 1.7, s * 1.2 + 0.04)), DK);
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = -4.0 + i * 1.25; bb.add(boxGeo(V(x - 0.08, 0.75, s * 0.75 - 0.3), V(x + 0.08, 1.55, s * 0.75 + 0.3)), SE); bb.add(boxGeo(V(x - 0.45, 0.75, s * 0.75 - 0.3), V(x + 0.05, 1.05, s * 0.75 + 0.3)), SE); }
      bb.build(this.bus);
      for (const [x, z] of [[-3.4, -1.15], [3.6, -1.15], [-3.4, 1.15], [3.6, 1.15]]) { M(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 20).rotateX(Math.PI / 2).translate(x, 0.46, z), "#1d1b22", this.bus); M(new THREE.CylinderGeometry(0.2, 0.2, 0.31, 12).rotateX(Math.PI / 2).translate(x, 0.46, z), "#b8bcc4", this.bus, false); }
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.52), new THREE.MeshBasicMaterial({ map: signTex() })); sg.position.set(-0.5, 1.18, 1.205); sg.layers.set(NOINK); this.bus.add(sg);
      for (const z of [-0.7, 0.7]) { const hl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.3).translate(6.12, 1.1, z), new THREE.MeshBasicMaterial({ color: "#fff4c8" })); this.bus.add(hl); }
      this.bus.position.set(-60, 0, BUS_Z); R.add(this.bus); }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset, LN: LName) {
    const key = id + LN; let v = this.sunCache.get(key); if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], zz = c.look[2] - c.pos[2], n = Math.hypot(x, zz) || 1; fx += x / n; fz += zz / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    if (LN === "room") v = new THREE.Vector3(0.3, 0.55, 0.78).normalize();
    this.sunCache.set(key, v); return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], LN = lightOf(s, t), Lp = LIGHTS[LN], K = LOOK[LN];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.03; cam.far = 1600; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const night = LN === "night" || LN === "room";
    // ---- light rig ----
    const sunDir = this.shotSun(id, s, Lp, LN);
    this.hemi.color.set(Lp.sky); this.hemi.groundColor.set(Lp.ground); this.hemi.intensity = Lp.hemiI;
    this.sun.color.set(Lp.sunCol); this.sun.intensity = Lp.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.3 + 8, 12, 70);
    this.sun.position.copy(focus).addScaledVector(sunDir, 120); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 5; sc.far = 300; sc.updateProjectionMatrix();
    this.sun.shadow.bias = Lp.bias; this.sun.shadow.normalBias = Lp.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...Lp.lit); TONE.uShadeCol.value.set(...Lp.shade); TONE.uShadeLift.value.set(...Lp.lift);
    TONE.uLambert.value = Lp.lambert; TONE.uSideK.value = Lp.sideK; TONE.uTerm.value = Lp.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...Lp.charTint); CHAR.uCharShade.value = Lp.charShade; CHAR.uGrad.value = Lp.charGrad; CHAR.uBodyGrad.value = Lp.bodyGrad; CHAR.uSideTint.value.set(...Lp.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg)); su.e.value.set(e[1], e[2], e[3], e[4]);
    su.uStars.value = night ? 1 : 0; this.sky.position.copy(cam.position);
    const k = typeof s.fog === "number" ? s.fog : 1;
    untone(Lp.fog, this.fog.color); this.fog.near = Lp.fogNear * k; this.fog.far = Lp.fogFar * k; scene.fog = this.fog; scene.background = null;
    this.moon.visible = night; if (night) { this.moon.position.copy(cam.position).addScaledVector(V(-0.35, 0.55, -0.75).normalize(), 700); this.moon.scale.setScalar(36); }
    const cm = LN === "golden" ? this.cloudMaps.golden : LN === "day" ? this.cloudMaps.day : this.cloudMaps.night;
    this.clouds.forEach((m, i) => { m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = cm[i % 4]; });

    this.props(id, t);

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const ci: CamInfo = { pos: cam.position, right };
    castBegin(LN, ci);
    const st: Stage = { places: [], fx: [] };
    this.stage(id, t, ci, st);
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

  /** every prop's state at time t in shot id */
  private props(id: number, t: number) {
    // TV picture
    let tv: TvK = "off";
    if (id === 2) tv = t >= GIFT.ballHit ? "crack" : "off";
    if (id === 11) tv = t < 51.75 ? "off" : t < 52.35 ? "blue" : "play";
    if (id === 13 || id === 14) tv = "jake";
    this.screenMat.map = this.tvMaps[tv];
    const glow = tv === "blue" || tv === "play" || tv === "jake" ? 1.05 : 1;
    this.screenMat.color.setScalar(glow);
    // front door
    this.door.rotation.y = id >= 15 ? (id === 17 ? 1.3 * (1 - smooth((t - 76.6) / 1.0)) : 1.3) : 0;
    // ball (S2): wind-up in Jake's hand, flight, bounce off the screen, roll
    this.ball.visible = id === 2 && t < 7.6;
    if (this.ball.visible) {
      const h0 = V(1.84, 1.05, 3.29), hit = V(2.55, 1.25, 4.42), floor = V(2.2, G0 + 0.11, 3.75);
      if (t < GIFT.ballOut) this.ball.position.copy(h0).add(V(0.1, 0.35 * smooth((t - 4.9) / 0.4), -0.08 * smooth((t - 4.9) / 0.4)));
      else if (t < GIFT.ballHit) { const u = (t - GIFT.ballOut) / (GIFT.ballHit - GIFT.ballOut); this.ball.position.copy(V(1.9, 1.4, 3.25).lerp(hit, u)); this.ball.position.y += 0.12 * Math.sin(Math.PI * u); }
      else { const u = clamp01((t - GIFT.ballHit) / 0.7); this.ball.position.copy(hit.clone().lerp(floor, u)); this.ball.position.y = hit.y + (floor.y - hit.y) * u * u + 0.15 * Math.sin(Math.PI * u); if (t > GIFT.ballHit + 0.7) this.ball.position.set(floor.x - 0.4 * clamp01((t - 6.25) / 1.2), floor.y, floor.z - 0.3 * clamp01((t - 6.25) / 1.2)); }
      this.ball.rotation.set(t * 9, t * 4, 0);
    }
    // phone (S2b): from my hand (bottom of frame) to Dad's, then into his pocket
    this.phone.visible = id === 2 && t >= 7.6;
    if (this.phone.visible) {
      const mine = V(-1.62, 0.88, 1.75), dads = V(-0.75, 1.2, 3.0), pocket = V(-0.65, 0.95, 2.95);
      const p = t < 8.05 ? mine.clone().add(V(0, 0.05 * Math.sin(t * 7), 0)) : t < 8.6 ? mine.clone().lerp(dads, smooth((t - 8.05) / 0.55)) : t < 9.2 ? dads : dads.clone().lerp(pocket, smooth((t - 9.2) / 0.45));
      this.phone.position.copy(p); this.phone.rotation.set(-0.3, 0.4, 0.1); this.phone.visible = !(t > 9.62);
    }
    // the scratch grows behind Jake's key (S3)
    { const jx = jakeKeyX(t), len = id === 3 ? clamp01((9.3 - jx) / 4.0) * 3.9 : id > 3 ? 3.9 : 0;
      this.scratch.visible = len > 0.01; this.scratch.scale.set(Math.max(0.01, len), 1, 1); }
    // cushions (S8a fly off; S9 still on the floor)
    const cp: [number, number, number][] = [[1.95, 0, 1.95], [2.6, 0, 1.95], [3.25, 0, 1.95]];
    this.cushions.forEach((cu, i) => {
      const [x0, , z0] = cp[i], land = [V(1.3, G0 + 0.08, 3.2), V(2.9, G0 + 0.08, 3.45), V(2.1, G0 + 0.08, 3.9)][i];
      let p = V(x0, G0 + 0.52, z0), rx = 0, rz = 0;
      if (id === 8 || id === 9) {
        const t0 = 32.8 + i * 0.22, u = id === 9 ? 1 : clamp01((t - t0) / 0.6);
        p = p.clone().lerp(land, u); p.y += 1.1 * Math.sin(Math.PI * u) * (1 - 0.3 * u); rx = 4 * u * (i % 2 ? 1 : -1); rz = 3 * u;
        if (u >= 1) { rx = 0; rz = (i - 1) * 0.6; }
      }
      cu.position.copy(p); cu.rotation.set(rx, rz, 0);
    });
    this.drawers.forEach((d, i) => { const u = id === 8 ? smooth((t - 33.7 - i * 0.3) / 0.25) : id === 9 ? 1 : 0; d.position.x = 3.78 - 0.4 * u; });
    // suitcases at the front door (Monday)
    this.cases.visible = id >= 11 && id <= 14; this.cases.position.set(-1.45, G0, 3.92); this.cases.rotation.y = 0.5;
    // the gift box (S5b) and the cake (S5)
    this.gift.visible = id === 5 && t > 22.45;
    this.cake.visible = id === 5;
    if (this.gift.visible) {
      const hand = V(1.62, FL1 + 1.0, 0.12), land = V(2.25, FL1, 1.85);
      let p = hand.clone(), ry = 0, rx = 0;
      if (t >= GIFT.out && t < GIFT.land) { const u = (t - GIFT.out) / (GIFT.land - GIFT.out); p = hand.clone().lerp(V(2.4, FL1 + 0.2, 2.15), u); p.y += 0.65 * Math.sin(Math.PI * u); ry = 6 * u; rx = 3 * u; }
      else if (t >= GIFT.land) { const u = clamp01((t - GIFT.land) / 0.35); p = V(2.4, FL1 + 0.2, 2.15).lerp(land, u); p.y = FL1 + 0.2 * (1 - u) + 0.18 * Math.sin(Math.PI * u); ry = 6 + 0.4 * u; rx = 3 * (1 - u) + Math.PI * 2 * u; }
      this.gift.position.copy(p); this.gift.rotation.set(rx, ry, 0);
      const pop = clamp01((t - GIFT.pop) / 0.45);
      this.giftLid.position.set(-0.25 * pop, 0.25 + 0.45 * Math.sin(Math.PI * Math.min(1, pop * 1.1)) * (pop < 1 ? 1 : 0) - (pop >= 1 ? 0.22 : 0), 0.3 * pop);
      this.giftLid.rotation.set(0, 0, 1.4 * pop); if (pop >= 1) this.giftLid.position.set(-0.32, -0.19, 0.3);
      if (pop <= 0) this.giftLid.position.set(0, 0.25, 0);
    }
    // spy camera
    this.spy.visible = false; let ledOn = 0;
    const onShelf = () => { this.spy.visible = true; this.spy.position.set(...SPYCAM); this.spy.rotation.set(0, 0, 0); };
    if (id === 5 && t >= GIFT.pop) { const h = clamp01((t - GIFT.pop) / 0.45); this.spy.visible = true; this.spy.position.copy(this.gift.position).add(V(0, 0.26 + 0.3 * Math.sin(Math.PI * h), 0)); this.spy.rotation.set(0, -2.6 + 1.45 * smooth(h), 0.3 * (1 - h)); }
    if (id === 6) {
      this.spy.visible = true; const from = V(0.75, FL1 + 0.95, 2.06), u = smooth((t - 27.75) / 0.7);
      this.spy.position.copy(from.lerp(V(...SPYCAM), u)); this.spy.rotation.set(0, (1 - u) * 0.6, 0);
    }
    if (id === 7 || id === 8 || id === 9 || id === 10 || id === 12) onShelf();
    if (id === 12) this.spy.visible = false; // we are looking through it
    if (id === 10) ledOn = t < 42.21 ? 0 : t < 45.07 ? ((t - 42.21) % 1.1 < 0.22 ? 1 : 0) : 0.8 + 0.2 * Math.sin(t * 7);
    if (id === 11 && t > 51.0) { this.spy.visible = true; this.spy.position.set(1.95, G0 + 0.49, 4.38); this.spy.rotation.set(0, Math.PI / 2, 0); ledOn = 0.6; }
    if (id >= 13 && id <= 14) { this.spy.visible = true; this.spy.position.set(1.95, G0 + 0.49, 4.38); this.spy.rotation.set(0, Math.PI / 2, 0); ledOn = 0.6; }
    (this.led.material as THREE.MeshBasicMaterial).color.setRGB(0.35 + 4.5 * ledOn, 0.06 + 0.2 * ledOn, 0.05 + 0.15 * ledOn);
    this.ledGlow.visible = ledOn > 0.05; (this.ledGlow.material as THREE.SpriteMaterial).opacity = ledOn; this.ledGlow.scale.setScalar(id === 10 ? 0.09 + 0.05 * ledOn : 0.07);
    // cable from the spy camera to the TV (from the plug-in on)
    const plug = id === 11 ? clamp01((t - 51.0) / 0.5) : id === 13 || id === 14 ? 1 : 0;
    this.cable.visible = plug > 0;
    if (plug > 0) { const a = V(1.95, G0 + 0.5, 4.32), b2 = V(1.85, G0 + 0.5 + 0.35 * plug, 4.48); const d = b2.clone().sub(a); this.cable.position.copy(a); this.cable.scale.set(1, d.length(), 1); this.cable.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }
    // ring: S8b found in the bag, S12 dropped into it, S13+ back in Mum's hand
    this.ring.visible = false;
    if (id === 8 && t > 34.45) {
      this.ring.visible = true; const inBag = V(BAG[0], FL1 + 0.38, BAG[2]), up = V(...RING_UP), u = smooth((t - 34.95) / 0.5);
      this.ring.position.copy(inBag.lerp(up, u)); this.ring.rotation.set(0.4, t * 1.5, 0);
    }
    if (id === 12 && t > 55.3) {
      const hand = V(BAG[0] + 0.12, FL1 + 0.95, BAG[2] + 0.12), inBag = V(BAG[0], FL1 + 0.34, BAG[2]);
      this.ring.visible = t < 56.4; const u = clamp01((t - RING_DROP) / 0.35);
      this.ring.position.copy(hand.lerp(inBag, u * u)); this.ring.rotation.set(1.2 + 3 * u, 0.4, 0);
    }
    // the bag's flap: shut, flipped open in the search (S8b) and in the footage (S12)
    this.flap.rotation.x = id === 8 ? -2.2 * smooth((t - 34.45) / 0.25) : id === 12 ? -2.2 : 0;
    // jewellery box lid (S7)
    this.jlid.rotation.z = id === 7 ? 1.9 * smooth((t - 30.35) / 0.3) : 0;
    // the bus
    this.bus.visible = id >= 15; this.bus.position.x = busX(t);
  }

  // a card person posed from a walker
  private put(out: Stage, cam: CamInfo, o: Outfit, key: string, i: number, w: W, t: number, expr: Expr, extra: Partial<FrontOpts> = {}, sc = 1, shadow = true, roll = 0) {
    const blink = (extra as { blink?: number }).blink ?? lidAt(t, i), ph = q(((w.phase % 1) + 1) % 1, 240);
    const tx = cam.pos.x - w.x, tz = cam.pos.z - w.z, tl = Math.hypot(tx, tz) || 1, toward = (tx * w.dx + tz * w.dz) / tl, across = w.dx * cam.right.x + w.dz * cam.right.z;
    let pl;
    if (w.mode === "jump") pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: false, mirror: false }, { mode: "jump", pose: q(w.pose, 30), expr, blink, ...extra }, {}, sc);
    else if (w.mode === "stand" || w.mode === "sit") pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: false, mirror: false }, { mode: w.mode, expr, blink, ...extra }, {}, sc);
    else if (Math.abs(toward) < 0.32) {
      const fs = Math.sqrt(Math.max(0, 1 - toward * toward));
      pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: true, mirror: across < 0 }, {}, { mode: w.mode, phase: ph, amt: q(w.amt, 40), stride: q(fs, 40), expr, blink }, sc);
    } else {
      const yaw = Math.max(-1, Math.min(1, across)) * Math.sign(toward);
      pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: false, mirror: false }, { mode: w.mode, phase: ph, amt: q(w.amt, 40), yaw: q(yaw, 40), expr, blink, facing: Math.abs(yaw) > 0.3 ? (yaw > 0 ? 1 : -1) : 0, ...extra }, {}, sc);
    }
    if (roll) pl.roll = roll;
    out.places.push(pl);
    if (shadow && w.mode !== "sit" && !roll) blob(out, w.x, w.y, w.z, sc);
  }
  private act(out: Stage, cam: CamInfo, o: Outfit, key: string, i: number, x: number, y: number, z: number, dirX: number, dirZ: number, t: number, expr: Expr, pose: number, sc = 1) {
    const across = dirX * cam.right.x + dirZ * cam.right.z;
    out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: across < 0 }, {}, { mode: "push", pose: q(pose, 20), expr, blink: lidAt(t, i) }, sc));
    blob(out, x, y, z, sc);
  }
  private puff(out: Stage, u: number, x: number, y: number, z: number, s: number) {
    if (u <= 0 || u >= 1) return; const k = q(u, 24);
    out.fx.push({ key: `puff${k}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, k), x, y, z, w: s, h: s, soft: true });
  }
  private glint(out: Stage, u: number, x: number, y: number, z: number, s: number) {
    if (u <= 0 || u >= 1) return; const k = q(u, 20);
    out.fx.push({ key: `glint${k}`, cw: 300, ch: 300, draw: (p) => glintDraw(p, k), x, y, z, w: s, h: s, soft: true });
  }
  private S(x: number, z: number, y = G0): W { return { x, y, z, dx: 0, dz: 1, mode: "stand", phase: 0, amt: 0, pose: 0 }; }
  private sit(x: number, z: number, y: number): W { return { ...this.S(x, z, y), mode: "sit" }; }

  private stage(id: number, t: number, cam: CamInfo, out: Stage) {
    const S = this.S.bind(this), sit = this.sit.bind(this);
    const wag = (f: number, a = 0.35) => q(0.55 + a * Math.sin(t * f), 16);
    if (id === 1) {
      // my point of view: Dad and Mum glaring down at me, Jake behind them pointing and smirking
      this.put(out, cam, DAD, "dad", 4, S(0.74, 2.92), t, "stern", { wave: wag(9), look: 0.3 });
      this.put(out, cam, MUM, "mum", 2, S(0.25, 3.27), t, "stern", { look: 0.2, headTilt: q(0.12 * Math.sin(t * 5), 12) });
      this.put(out, cam, JAKE, "jake", 1, S(0.6, 4.0), t, t > 2.6 && Math.sin(t * 7) > 0.2 ? "laugh" : "grin", { wave: q(0.7 + 0.12 * Math.sin(t * 11), 16), look: 0 }, SJ);
    }
    if (id === 2 && t < 7.6) {
      // Jake winds up and throws; the screen cracks; then he points at me
      const thr = t < 4.9 ? 0.3 : t < GIFT.ballOut ? 0.3 + 0.7 * smooth((t - 4.9) / (GIFT.ballOut - 4.9)) : 1 - 0.6 * smooth((t - GIFT.ballOut) / 0.3);
      const expr: Expr = t < GIFT.ballHit ? "grin" : t < 6.1 ? "shock" : "grin";
      this.put(out, cam, JAKE, "jake", 1, S(2.02, 3.17), t, expr, t < 6.1 ? { wave: q(thr, 16), look: 1 } : { wave: q(0.75 + 0.1 * Math.sin(t * 10), 16), look: -1 }, SJ);
      const u = clamp01((t - GIFT.ballHit) / 0.45); if (u > 0 && u < 1) out.fx.push({ key: `spark${q(u, 20)}`, cw: 300, ch: 300, draw: (p) => sparkDraw(p, q(u, 20)), x: 2.55, y: 1.25, z: 4.4, w: 0.9, h: 0.9, soft: true });
      // Dad storms in from the hall at "he said I did it"
      if (t > 6.0) this.put(out, cam, DAD, "dad", 4, walkAt([[6.0, 0.9, 4.3, "walk"], [6.8, 1.75, 3.9, "stand"]], t), t, "stern", t > 6.9 ? { look: -1 } : {});
    }
    if (id === 2 && t >= 7.6) {
      const reach = t < 8.05 ? smooth((t - 7.6) / 0.4) * 0.5 : t < 9.2 ? 0.5 : 0.5 - 0.5 * smooth((t - 9.2) / 0.4);
      this.put(out, cam, DAD, "dad", 4, S(-0.52, 3.01), t, "stern", { wave: q(reach, 16), look: 0 });
      this.put(out, cam, JAKE, "jake", 1, S(0.76, 3.59), t, Math.sin(t * 6) > 0 ? "laugh" : "grin", { look: -0.6 }, SJ);
    }
    if (id === 3) {
      // Jake drags his key along Dad's car, then points at my bike; Dad comes out, then walks off without a word
      const jw = walkAt([[9.95, 9.45, 9.5, "walk"], [11.55, 5.35, 9.5, "stand"]], t);
      if (t < 11.55) this.act(out, cam, JAKE, "jake", 1, jw.x, G0 * 0, jw.z, -1, 0, t, "grin", 0.55 + 0.05 * Math.sin(t * 14), SJ);
      else this.put(out, cam, JAKE, "jake", 1, { ...jw, y: 0 }, t, t < 12.5 ? "shock" : "nervous", { wave: q(0.85 + 0.1 * Math.sin(t * 9), 16), look: -1 }, SJ);
      const nw = walkAt([[10.4, 1.4, 10.7, "walk"], [11.9, 3.4, 10.5, "stand"]], t);
      this.put(out, cam, NARR, "me", 3, { ...nw, y: 0 }, t, t < 11.8 ? "neutral" : t < 13.3 ? "shock" : "nervous", t > 11.9 ? { look: 1 } : {}, SN);
      const dw = walkAt([[11.6, 0.4, 7.8, "walk"], [12.8, 3.0, 9.55, "stand"], [13.3, 3.0, 9.55, "walk"], [15.4, 0.8, 8.9, "stand"]], t);
      this.put(out, cam, DAD, "dad", 4, { ...dw, y: 0 }, t, "stern", t > 12.8 && t < 13.3 ? { look: 1 } : {});
    }
    if (id === 4) {
      // dinner: Mum fussing over "my boy", Dad next to him, me alone at the end of the table
      this.put(out, cam, JAKE, "jake", 1, sit(-3.2, 4.05, G0 + 0.46), t, "grin", { look: 0.6 }, SJ, false);
      this.put(out, cam, DAD, "dad", 4, sit(-2.55, 4.05, G0 + 0.46), t, "smile", { look: -0.8 }, 1, false);
      this.put(out, cam, MUM, "mum", 2, S(-3.7, 4.35), t, t < 18.5 ? "smile" : "neutral", { wave: wag(6, 0.25), look: -1, headTilt: q(0.15, 12) });
      this.put(out, cam, NARR, "me", 3, sit(-1.7, 3.3, G0 + 0.46), t, t < 18.6 ? "neutral" : "nervous", { look: -1 }, SN, false);
    }
    if (id === 5) {
      if (t < 22.4) {
        // the one candle; I try to smile
        this.put(out, cam, NARR, "me", 3, S(3.3, 2.52, FL1), t, t < 21.3 ? "smile_closed" : "neutral", { look: -0.5 }, SN);
      } else {
        // Jake in my doorway: throws it at me, then laughs
        const wind = t < GIFT.out ? 0.3 + 0.7 * smooth((t - 22.4) / (GIFT.out - 22.4)) : 1 - 0.6 * smooth((t - GIFT.out) / 0.3);
        const laugh = t > 26.3;
        const jw = t < 26.9 ? S(1.45, -0.25, FL1) : walkAt([[26.9, 1.45, -0.25, "walk"], [27.6, 0.3, -0.45, "stand", FL1]], t);
        jw.y = FL1;
        this.put(out, cam, JAKE, "jake", 1, jw, t, laugh ? (Math.sin(t * 9) > -0.3 ? "laugh" : "grin") : "grin", t < 26.9 ? { wave: q(laugh ? 0.75 + 0.15 * Math.sin(t * 11) : wind, 16), look: 0 } : {}, SJ);
        this.puff(out, clamp01((t - GIFT.pop) / 0.6), 2.25, FL1 + 0.35, 1.85, 0.5);
      }
      // candle flame
      const k = Math.floor(t * 12) % 8; out.fx.push({ key: `flame${k}`, cw: 300, ch: 300, draw: (p) => flameDraw(p, k), x: 3.9, y: FL1 + 0.785 + 0.265, z: 2.05, w: 0.07, h: 0.07, soft: true });
    }
    if (id === 6) {
      const reach = t < 27.75 ? 0.3 : t < 28.45 ? 0.3 + 0.7 * smooth((t - 27.75) / 0.6) : 1 - 0.7 * smooth((t - 28.45) / 0.35);
      if (t < 28.9) this.act(out, cam, NARR, "me", 3, 1.05, FL1, 2.06, -1, 0, t, "neutral", reach, SN);
      else this.put(out, cam, NARR, "me", 3, { ...walkAt([[28.9, 1.05, 2.06, "walk"], [30.1, 1.6, 0.9, "stand"]], t), y: FL1 }, t, "neutral", {}, SN);
    }
    if (id === 7) {
      // Mum opens her jewellery box: empty
      if (t < 30.85) this.act(out, cam, MUM, "mum", 2, -3.5, FL1, 1.45, -1, 0, t, "neutral", t < 30.3 ? 0.2 + 0.6 * smooth((t - 30.06) / 0.25) : 0.8, 1);
      else this.put(out, cam, MUM, "mum", 2, S(-3.5, 1.45, FL1), t, "shock", { wave: q(0.35 + 0.1 * Math.sin(t * 12), 16), look: -1, headTilt: q(0.1 * Math.sin(t * 3), 12) });
    }
    if (id === 8) {
      if (t < 34.4) {
        // the search: Dad flings the cushions, Mum pulls out every drawer
        const fl = (i: number) => clamp01((t - 32.8 - i * 0.22) / 0.2);
        const sw = Math.max(fl(0) * (1 - fl(1)), fl(1) * (1 - fl(2)), fl(2));
        if (t < 33.55) this.put(out, cam, DAD, "dad", 4, S(2.3, 2.85), t, "stern", { wave: q(0.3 + 0.7 * Math.abs(Math.sin(t * 7.5)) * (sw > 0 ? 1 : 0.4), 16), look: -0.5 });
        this.act(out, cam, MUM, "mum", 2, 3.5, G0, 2.45, 0, 1, t, "pained", 0.4 + 0.5 * Math.abs(Math.sin(t * 6)));
      } else {
        // Dad unzips my school bag: the ring
        const hold = t > 35.3;
        this.put(out, cam, DAD, "dad", 4, S(DAD8[0], DAD8[1], FL1), t, t < 34.9 ? "stern" : "shock", hold ? { wave: q(0.55, 16), look: 0.3 } : { look: 0.5 });
        this.glint(out, clamp01((t - 34.6) / 0.5), BAG[0], FL1 + 0.5, BAG[2], 0.35);
        this.glint(out, clamp01((t - 35.5) / 0.6), RING_UP[0], RING_UP[1] + 0.04, RING_UP[2], 0.4);
      }
    }
    if (id === 9) {
      // boarding school: Dad yelling at me, Mum in tears, Jake smirking behind her
      const yell = Math.sin(t * 8) > 0;
      this.put(out, cam, DAD, "dad", 4, S(0.3, 3.3), t, yell ? "stern" : "shock", t < 39.6 ? { wave: wag(10, 0.3), look: 0 } : { wave: q(0.95, 16), look: -1 });
      this.put(out, cam, MUM, "mum", 2, S(-0.6, 3.7), t, "pained", { look: -0.3, headTilt: q(-0.18 + 0.05 * Math.sin(t * 6), 12) });
      this.put(out, cam, JAKE, "jake", 1, S(-1.15, 3.57), t, t > 38.1 && t < 39.0 ? "laugh" : "grin", { look: 0.4 }, SJ);
    }
    if (id === 10 && t < 44.3) {
      // that night: I can't sleep
      this.put(out, cam, NARR, "me", 3, sit(2.9, 3.7, FL1 + 0.6), t, t < 42.3 ? "pained" : "nervous", { look: t < 42.3 ? 0 : -1, blink: t < 41.9 ? 1 : undefined } as Partial<FrontOpts>, SN, false);
    }
    if (id === 11) {
      if (t < 51.2) {
        this.put(out, cam, DAD, "dad", 4, S(-0.67, 4.13), t, "stern", { look: -1, headTilt: q(0.06 * Math.sin(t * 2), 12) });
      } else {
        const push = t < 51.5 ? 0.3 + 0.6 * smooth((t - 51.2) / 0.3) : 0.9 - 0.4 * smooth((t - 51.6) / 0.4);
        if (t < 52.1) this.act(out, cam, NARR, "me", 3, 1.42, G0, 4.0, 1, 0, t, "nervous", push, SN);
        else this.put(out, cam, NARR, "me", 3, walkAt([[52.1, 1.42, 4.0, "walk"], [52.7, 1.0, 3.45, "stand"]], t), t, "nervous", { look: 1 }, SN);
      }
    }
    if (id === 12) {
      // the footage: Jake sneaks into my room, drops the ring into my bag, grins
      const jw = walkAt([[53.1, 1.45, -1.0, "walk"], [54.7, 1.45, 0.3, "walk"], [55.35, BAG[0] + 0.3, BAG[2] - 0.15, "stand"], [57.0, BAG[0] + 0.3, BAG[2] - 0.15, "stand"], [58.25, BAG[0] + 0.3, BAG[2] - 0.15, "walk"], [59.2, 1.45, -0.9, "stand"]], t);
      jw.y = FL1;
      this.glint(out, clamp01((t - RING_DROP - 0.05) / 0.5), BAG[0] + 0.05, FL1 + 0.6, BAG[2] + 0.05, 0.3);
      const drop = t > 55.35 && t < 56.3;
      if (drop) this.act(out, cam, JAKE, "jake", 1, jw.x, FL1, jw.z, -0.4, 1, t, "grin", t < RING_DROP ? 0.7 : 0.7 - 0.4 * smooth((t - RING_DROP) / 0.3), SJ);
      else this.put(out, cam, JAKE, "jake", 1, jw, t, t < 54.6 ? "nervous" : t > 57.8 ? (Math.sin(t * 9) > 0 ? "laugh" : "grin") : "grin", t < 54.6 ? { look: Math.sin(t * 3) > 0 ? 1 : -1 } : {}, SJ);
    }
    if (id === 13) {
      // Mum goes white; Dad turns, very slowly, to look at Jake
      const turn = clamp01((t - 60.2) / 3.5), tw = smooth(turn);
      this.put(out, cam, MUM_PALE, "mumP", 2, sit(3.15, 1.95, G0 + 0.46), t, "shock", { look: 0 }, 1, false);
      this.put(out, cam, DAD, "dad", 4, S(2.35, 2.9), t, tw < 0.6 ? "dazed" : "stern", { look: q(-tw, 12), facing: tw > 0.55 ? -1 : 0 });
      this.put(out, cam, JAKE, "jake", 1, sit(1.95, 1.95, G0 + 0.46), t, t < 62.5 ? "grin" : "nervous", { look: 0.3 }, SJ, false);
    }
    if (id === 14) {
      // Jake's face drops
      const back = smooth((t - 65.6) / 1.2);
      this.put(out, cam, JAKE, "jake", 1, S(1.55 - 0.15 * back, 2.75 - 0.25 * back), t, t < 64.35 ? "grin" : t < 65.5 ? "shock" : t < 66.1 ? "nervous" : "pained", { look: 0.5 }, SJ);
    }
    if (id === 15 || id === 17) {
      // the porch: Mum's arm round Jake, Dad beside them
      const inside = id === 17 ? smooth((t - 75.3) / 1.3) : 0;
      const zz = 6.05 - 1.4 * inside;
      const hug = id === 17 || t > 69.9;
      this.put(out, cam, MUM, "mum", 2, S(-0.35, zz + 0.05, 0.04), t, hug ? "smile" : "neutral", { wave: q(hug ? 0.35 : 0, 16), look: 1 });
      this.put(out, cam, JAKE, "jake", 1, S(0.25, zz, 0.04), t, id === 17 ? "grin" : t > 69.9 ? "smile" : "neutral", id === 17 && t < 75.5 ? { wave: q(0.75 + 0.2 * Math.sin(t * 9), 16), look: 0.6 } : { look: 0.6 }, SJ);
      this.put(out, cam, DAD, "dad", 4, S(0.95, zz + 0.1, 0.04), t, id === 17 ? "smile" : "neutral", { look: 0.6 });
    }
    if (id === 16 || id === 17 || (id === 15 && t > 71.0)) {
      // me, in the bus window
      const bx = busX(t) + NARR_SEAT;
      this.put(out, cam, NARR, "me", 3, sit(bx, BUS_Z + 0.55, 1.5), t, "nervous", { look: id === 16 ? -0.4 : 0 }, SN, false);
    }
    void Pen; void fxBurst;
  }
}
const GIFT = { ballOut: 5.3, ballHit: 5.58, out: 22.62, land: 23.05, pop: 24.46 };
const RING_DROP = 55.85;
const DAD8 = [1.7, 0.42];
const RING_UP: [number, number, number] = [1.92, FL1 + 1.3, 0.3];
export const NARR_SEAT = -2.3;
const jakeKeyX = (t: number) => t < 9.95 ? 9.45 : t < 11.55 ? 9.45 - 4.1 * (t - 9.95) / 1.6 : 5.35;
