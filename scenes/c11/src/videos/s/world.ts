// "The man who rode the thunder": one three.js world posed per frame from story.ts. The jet, the ejection seat and the
// parachute are real meshes moved per frame; the pilot is a flat ink card (cast.ts); weather is painted billboards.
import * as THREE from "three";
import { V, Kit, lam } from "./build";
import { cloudHD } from "./paint";
import { Pen, Outfit, Expr, FrontOpts, SKINS, INK, fxStars } from "./toon";
import { LIGHTS, LOOK, LightPreset, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, Stage, CamInfo, castBegin, person, lidAt, q } from "./cast";
import { buildSky, buildWood } from "./rsets";
import { FPS, SHOTS, camAt, ShotDef, clamp01, smooth, lightOf, Q, HIGH, TOP, STORM, WOOD, JY, TOPY, chuteY, chuteOpen, topY, sx, ramp, Cam } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

// ---------------- cast ----------------
const PILOT: Outfit = { jacket: "#7d8758", pants: "#7d8758", boots: "#2a2a2e", hat: "cap", cap: "#f3f3ef", capBand: "#2c3644", skin: SKINS[0], buttons: "#5a6240", belt: "#3a3a30" };

type W = { x: number; y: number; z: number; dx: number; dz: number; mode: "stand" | "sit"; phase: number; amt: number; pose: number };

// ---------------- painted fx ----------------
const pop = (u: number) => { const x = clamp01(u); return x < 0.7 ? 1.12 * smooth(x / 0.7) : 1.12 - 0.12 * smooth((x - 0.7) / 0.3); };
const bigText = (p: Pen, u: number, text: string, col: string, size: number, W: number, H: number) => {
  const g = p.g, s = pop(u * 1.8); g.save(); g.translate(W / 2, H / 2); g.scale(s, s);
  g.font = `900 ${size}px Arial Black, Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = size * 0.17; g.strokeStyle = INK; g.strokeText(text, 0, 0); g.fillStyle = col; g.fillText(text, 0, 0); g.restore();
};
/** dark engine smoke puff (300 x 300), k 0..1 age */
const smokeDraw = (p: Pen, k: number) => {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4, d = 30 + 60 * k, r = (46 + 18 * (i % 2)) * (0.7 + 0.5 * k);
    p.ell(150 + d * Math.cos(a), 150 + d * 0.7 * Math.sin(a), r, r * 0.85, `rgba(58,58,64,${(0.95 * (1 - k * 0.85)).toFixed(3)})`, 0);
  }
};
/** rocket flame under the seat (200 x 300) */
const flameDraw = (p: Pen, k: number) => {
  const g = p.g, L = 200 + 60 * Math.sin(k * 40);
  const fl = (w: number, l: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(100 - w, 20); g.quadraticCurveTo(100 - w * 0.6, 20 + l * 0.6, 100, 20 + l); g.quadraticCurveTo(100 + w * 0.6, 20 + l * 0.6, 100 + w, 20); g.closePath(); g.fill(); };
  g.strokeStyle = INK; g.lineWidth = 10; fl(70, L, "#ff7a1a"); g.stroke(); fl(44, L * 0.7, "#ffd23a"); fl(20, L * 0.4, "#fff8d0");
};
/** jagged lightning bolt (300 x 1200) */
const boltDraw = (p: Pen, seed: number) => {
  const g = p.g; let x = 150, y = 0; const pts: [number, number][] = [[x, y]];
  for (let i = 1; i <= 12; i++) { x = 150 + 90 * Math.sin(seed * 13.1 + i * 2.7) * (i % 2 ? 1 : -0.7); y = i * 100; pts.push([x, y]); }
  const path = () => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); };
  g.lineJoin = "round"; g.lineCap = "round";
  g.strokeStyle = "rgba(150,190,255,0.45)"; g.lineWidth = 70; path(); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 34; path(); g.stroke();
  g.strokeStyle = "#fff6a8"; g.lineWidth = 20; path(); g.stroke();
  g.strokeStyle = "#ffffff"; g.lineWidth = 8; path(); g.stroke();
};
/** soft glow (flat or upright), 300 x 300 */
const glowDraw = (p: Pen, a: number, col = "180,205,255") => {
  const g = p.g, gr = g.createRadialGradient(150, 150, 10, 150, 150, 148);
  gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.35, `rgba(${col},${a * 0.7})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 300, 300);
};
/** rain streaks (512 x 1024) scrolling with k */
const rainDraw = (p: Pen, k: number, n: number, seed: number) => {
  const g = p.g; g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const r1 = Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5) % 1, r2 = Math.abs(Math.sin(i * 78.233 + seed) * 12345.6) % 1;
    const x = r1 * 560 - 24, y = ((r2 + k * (1.6 + r1)) % 1) * 1200 - 120, l = 70 + 60 * r1;
    g.strokeStyle = `rgba(225,235,255,${0.35 + 0.35 * r2})`; g.lineWidth = 3 + 3 * r1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.22, y + l); g.stroke();
  }
};
/** updraft streaks moving up (400 x 1000) */
const windDraw = (p: Pen, k: number) => {
  const g = p.g; g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 42 + 10 * Math.sin(i * 3.1), y = 1000 - ((k * 1.8 + i * 0.37) % 1) * 1300, l = 220 + 60 * (i % 3);
    g.strokeStyle = "rgba(236,242,255,0.75)"; g.lineWidth = 7;
    g.beginPath(); g.moveTo(x, y + l); g.bezierCurveTo(x + 18, y + l * 0.6, x - 18, y + l * 0.3, x + 6, y); g.stroke();
  }
};
/** one hailstone (120 x 120) */
const hailDraw = (p: Pen) => { p.ell(60, 60, 40, 38, "#f4f8ff", 7); p.ell(48, 46, 12, 9, "#ffffff", 0); };
/** a little impact puff (200 x 200) */
const bonkDraw = (p: Pen, k: number) => {
  const g = p.g; g.strokeStyle = INK; g.lineWidth = 8; g.lineCap = "round";
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, r0 = 30 + 40 * k, r1 = r0 + 34 * (1 - k); g.beginPath(); g.moveTo(100 + r0 * Math.cos(a), 100 + r0 * Math.sin(a)); g.lineTo(100 + r1 * Math.cos(a), 100 + r1 * Math.sin(a)); g.stroke(); }
};
/** puffed cheeks + bubbles for "hold his breath" (240 x 240) */
const breathDraw = (p: Pen, k: number) => { for (let i = 0; i < 3; i++) { const y = 200 - ((k + i * 0.33) % 1) * 180; p.ell(120 + 26 * Math.sin(k * 9 + i * 2), y, 16 - i * 3, 16 - i * 3, "rgba(225,240,255,0.9)", 5); } };
/** wristwatch face (400 x 400): hands at `min` minutes past six, optional red wedge from 6:00 */
const watchDraw = (p: Pen, u: number, min: number, wedge: number) => {
  const g = p.g, s = pop(u * 1.8); g.save(); g.translate(200, 200); g.scale(s, s);
  g.fillStyle = "#6b4a32"; g.strokeStyle = INK; g.lineWidth = 10; g.fillRect(-70, -200, 140, 400); g.strokeRect(-70, -200, 140, 400);
  g.fillStyle = "#c9ccd2"; g.beginPath(); g.arc(0, 0, 160, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#fbf8ef"; g.beginPath(); g.arc(0, 0, 134, 0, 7); g.fill(); g.lineWidth = 6; g.stroke();
  if (wedge > 0) { g.fillStyle = "rgba(214,40,40,0.55)"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 126, -Math.PI / 2, -Math.PI / 2 + (wedge / 60) * Math.PI * 2); g.closePath(); g.fill(); }
  g.fillStyle = INK; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(-4 + 112 * Math.sin(a) - (i % 3 ? 0 : 3), -4 - 112 * Math.cos(a) - (i % 3 ? 0 : 3), i % 3 ? 8 : 14, i % 3 ? 8 : 14); }
  const hand = (a: number, l: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * Math.sin(a), -l * Math.cos(a)); g.stroke(); };
  hand(((6 + min / 60) / 12) * Math.PI * 2, 70, 14, INK); hand((min / 60) * Math.PI * 2, 108, 9, "#d62828");
  g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); g.restore();
};

// ---------------- meshes moved per frame ----------------
const shapeGeo = (pts: [number, number][], depth: number) => {
  const s = new THREE.Shape(); pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
};
const makeJet = () => {
  const g = new THREE.Group(), body = lam("jetBody", () => ({ color: "#cfd5dc" })), dark = lam("jetDark", () => ({ color: "#3b4048" })),
    glass = lam("jetGlass", () => ({ color: "#9fd4ef" })), red = lam("jetRed", () => ({ color: "#d9532b" })), nose = lam("jetNose", () => ({ color: "#5a6068" }));
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); };
  add(new THREE.CylinderGeometry(0.62, 0.72, 11, 20).rotateZ(Math.PI / 2).translate(-1.6, 0, 0), body);
  add(new THREE.ConeGeometry(0.62, 3.2, 20).rotateZ(-Math.PI / 2).translate(5.5, 0, 0), body);
  add(new THREE.ConeGeometry(0.2, 0.7, 12).rotateZ(-Math.PI / 2).translate(7.25, 0, 0), nose);
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16).rotateZ(Math.PI / 2).translate(4.2, -0.62, 0).scale(1, 0.7, 1), dark);       // chin intake
  add(new THREE.CylinderGeometry(0.58, 0.5, 0.6, 18).rotateZ(Math.PI / 2).translate(-7.35, 0, 0), dark);                        // nozzle
  add(new THREE.BoxGeometry(0.1, 0.55, 0.9).rotateZ(-0.55).translate(3.45, 0.82, 0), glass);                                     // windscreen
  add(new THREE.BoxGeometry(2.2, 0.16, 0.95).translate(2.2, 0.62, 0), dark);                                                     // cockpit rim
  const wing = shapeGeo([[0.6, 0], [-2.4, 5.5], [-3.5, 5.5], [-3.8, 0]], 0.14);
  add(wing.clone().rotateX(Math.PI / 2).translate(-0.6, 0.62, 0), body);
  add(wing.clone().rotateX(-Math.PI / 2).translate(-0.6, 0.48, 0), body);
  add(shapeGeo([[-4.6, 0.4], [-6.8, 3.4], [-7.8, 3.4], [-7.5, 0.4]], 0.12).translate(0, 0, -0.06), body);                       // fin
  add(shapeGeo([[-7.0, 2.7], [-7.4, 3.4], [-7.8, 3.4], [-7.6, 2.7]], 0.14).translate(0, 0, -0.07), red);                         // fin tip
  const tail = shapeGeo([[-5.6, 0], [-7.0, 2.6], [-7.7, 2.6], [-7.6, 0]], 0.1);
  add(tail.clone().rotateX(Math.PI / 2).translate(0, -0.2, 0), body); add(tail.clone().rotateX(-Math.PI / 2).translate(0, -0.3, 0), body);
  add(new THREE.BoxGeometry(1.6, 0.1, 0.5).translate(-1.0, 0.3, 0.72), red);                                                    // side stripe
  add(new THREE.BoxGeometry(1.6, 0.1, 0.5).translate(-1.0, 0.3, -0.72), red);
  return g;
};
const makeSeat = () => {
  const g = new THREE.Group(), m = lam("seat", () => ({ color: "#4a4f45" })), y = lam("seatY", () => ({ color: "#e8c23a" }));
  const add = (geo: THREE.BufferGeometry, mm: THREE.Material) => { const mesh = new THREE.Mesh(geo, mm); mesh.castShadow = true; g.add(mesh); };
  add(new THREE.BoxGeometry(0.75, 0.14, 0.7).translate(0, 0.55, 0), m); add(new THREE.BoxGeometry(0.75, 1.45, 0.16).translate(0, 1.2, -0.32), m);
  add(new THREE.BoxGeometry(0.9, 0.18, 0.2).translate(0, 1.95, -0.32), y);
  return g;
};
/** canopy: dome of 12 gores (orange/white), 12 lines down to a point at the origin (his harness) */
const makeChute = () => {
  const g = new THREE.Group(), N = 12, R = 2.3, Hh = 1.15, top = 4.1;
  const ora = lam("chuteO", () => ({ color: "#f07a2a", side: THREE.DoubleSide })), wht = lam("chuteW", () => ({ color: "#f6f1e6", side: THREE.DoubleSide }));
  const dome = new THREE.Group(); dome.position.y = top; g.add(dome);
  for (let i = 0; i < N; i++) {
    const geo = new THREE.SphereGeometry(R, 4, 10, (i / N) * Math.PI * 2, (Math.PI * 2) / N, 0, Math.PI * 0.42).scale(1, Hh / R, 1);
    const m = new THREE.Mesh(geo, i % 2 ? ora : wht); m.castShadow = true; dome.add(m);
  }
  const lineM = lam("chuteLine", () => ({ color: "#d9d4c8" })), lines: THREE.Mesh[] = [];
  for (let i = 0; i < N; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 4).translate(0, 0.5, 0), lineM); g.add(l); lines.push(l); }
  for (const sd of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5).translate(0, 0.5, 0), lam("riser", () => ({ color: "#5a5a48" })));
    const a = V(0.3 * sd, 0, -0.06), b = V(0.42 * sd, 0.95, -0.06), d = b.clone().sub(a); r.position.copy(a); r.scale.set(1, d.length(), 1); r.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(r); }
  g.userData = { dome, lines, R, top, Hh, rimY: Math.cos(Math.PI * 0.42) * Hh, rimR: Math.sin(Math.PI * 0.42) * R };
  return g;
};
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** point the canopy lines from the rim to the harness point (local origin) */
const rigLines = (g: THREE.Group, open: number, squash = 1) => {
  const u = g.userData as { dome: THREE.Group; lines: THREE.Mesh[]; rimY: number; rimR: number };
  u.dome.scale.set(Math.max(0.05, open), Math.max(0.05, 0.5 + 0.5 * open) * squash, Math.max(0.05, open));
  u.lines.forEach((l, i) => {
    const a = (i / u.lines.length) * Math.PI * 2, rr = u.rimR * Math.max(0.05, open);
    tmpA.set(Math.cos(a) * rr, u.dome.position.y + u.rimY * u.dome.scale.y, Math.sin(a) * rr);
    tmpB.set(Math.cos(a) > 0 ? 0.42 : -0.42, 0.95, -0.06);
    const d = tmpA.clone().sub(tmpB), L = d.length();
    l.position.copy(tmpB); l.scale.set(1, L, 1); l.quaternion.setFromUnitVectors(UP, d.normalize());
  });
};

export class World {
  root = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#b8d0ec", 30, 300);
  private clouds: THREE.Mesh[] = []; private wisps: THREE.Mesh[] = [];
  private jet = makeJet(); private seat = makeSeat(); private chute = makeChute(); private seaMap: THREE.Texture;
  private cv: Cam | null = null;
  private sunCache = new Map<string, THREE.Vector3>(); private shadowCache = new Map<number, { c: THREE.Vector3; r: number }>();
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  constructor(_kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ vec3 d = normalize(vP); float el = asin(clamp(d.y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(-0.3, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), this.skyMat); this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    const maps = [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.3, d = 420 + (i % 3) * 80;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: maps[i % 4], transparent: true, depthWrite: false, fog: false }));
      const w = 160 + (i % 4) * 40; m.userData = { a, d, h: -22 + (i % 4) * 5 }; m.scale.set(w, w / 2, 1); m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    // storm wisps: soft grey cloud cards around the column he falls through (they face the camera each frame)
    const smaps = [0, 1, 2, 3].map((k) => cloudHD(k + 10, LOOK.sub.cloud));
    let s = 7;
    const rr = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 90; i++) {
      const a = rr() * Math.PI * 2, d = 7 + rr() * 30, y = 160 + rr() * 110;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: smaps[i % 4], transparent: true, depthWrite: false, fog: true, opacity: 0.85 }));
      const w = 10 + rr() * 16; m.position.set(STORM[0] + Math.cos(a) * d, y, STORM[1] + Math.sin(a) * d * 0.8 - 6); m.scale.set(w, w / 2, 1); m.layers.set(NOINK); m.visible = false;
      this.wisps.push(m); R.add(m);
    }
    this.seaMap = buildSky(R); buildWood(R);
    R.add(this.jet, this.seat, this.chute);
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
    const c = camAt(id, f); this.cv = c;
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 2000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look);
    cam.layers.enable(NOINK);
    const sunDir = this.shotSun(id, s, Lp, LN), sh = this.shadowFrame(id, s);
    this.hemi.color.set(Lp.sky); this.hemi.groundColor.set(Lp.ground); this.hemi.intensity = Lp.hemiI;
    this.sun.color.set(Lp.sunCol); this.sun.intensity = Lp.sunI;
    const Rr = sh.r;
    this.sun.position.copy(sh.c).addScaledVector(sunDir, 200); this.sun.target.position.copy(sh.c);
    const scm = this.sun.shadow.camera; scm.left = -Rr; scm.right = Rr; scm.top = Rr; scm.bottom = -Rr; scm.near = 5; scm.far = 420; scm.updateProjectionMatrix();
    this.sun.shadow.bias = Lp.bias; this.sun.shadow.normalBias = Lp.normalBias * (Rr / 12);
    // lightning: the whole storm flashes blue-white for a few frames
    const fl = k === "bolt" ? 0.6 * Math.max(1 - clamp01((t - Q.lightning + 0.04) / 0.2), 0) * (t > Q.lightning - 0.04 ? 1 : 0) + 0.7 * (t > Q.lit - 0.02 ? 1 - clamp01((t - Q.lit + 0.02) / 0.3) : 0) : 0;
    const boost = 1 + 1.3 * fl;
    TONE.uLitCol.value.set(Lp.lit[0] * boost, Lp.lit[1] * boost, Lp.lit[2] * (boost + 0.3 * fl)); TONE.uShadeCol.value.set(...Lp.shade); TONE.uShadeLift.value.set(Lp.lift[0] + 0.3 * fl, Lp.lift[1] + 0.32 * fl, Lp.lift[2] + 0.4 * fl);
    TONE.uLambert.value = Lp.lambert; TONE.uSideK.value = Lp.sideK; TONE.uTerm.value = Lp.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(Lp.charTint[0] * (1 + 0.5 * fl), Lp.charTint[1] * (1 + 0.5 * fl), Lp.charTint[2] * (1 + 0.6 * fl)); CHAR.uCharShade.value = Lp.charShade; CHAR.uGrad.value = Lp.charGrad; CHAR.uBodyGrad.value = Lp.bodyGrad; CHAR.uSideTint.value.set(...Lp.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => { untone(h, su["c" + i].value); if (fl > 0) su["c" + i].value.lerp(new THREE.Color(0.75, 0.82, 1.0), 0.6 * fl); });
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg)); su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(Lp.fog, this.fog.color); if (fl > 0) this.fog.color.lerp(new THREE.Color(0.75, 0.82, 1.0), 0.3 * fl);
    this.fog.near = Lp.fogNear; this.fog.far = Lp.fogFar; scene.fog = this.fog; scene.background = null;
    if (k === "into") { this.fog.near = 60; this.fog.far = 500; }
    const high = k === "jet" || k === "eject";
    this.clouds.forEach((m) => { m.visible = high; const u = m.userData; m.position.set(cam.position.x + Math.cos(u.a) * u.d, JY + u.h, cam.position.z + Math.sin(u.a) * u.d); m.lookAt(cam.position.x, m.position.y, cam.position.z); });
    const storm = LN === "sub";
    this.wisps.forEach((m) => { m.visible = storm; if (storm) m.quaternion.copy(cam.quaternion); });
    this.seaMap.offset.set(-t * 0.9, 0);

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
      const pitch = (p as { pitch?: number }).pitch;
      a.mesh.rotation.set(pitch ?? 0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0, "YXZ");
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

  // ---------------- the jet, the seat and the canopy ----------------
  private props(k: string, t: number) {
    const J = this.jet, S = this.seat, C = this.chute;
    J.visible = k === "jet" || k === "eject"; S.visible = k === "eject"; C.visible = false; C.scale.setScalar(1);
    if (J.visible) {
      const bang = t > Q.died ? Math.exp(-(t - Q.died) * 5) * Math.sin((t - Q.died) * 60) : 0;
      const dive = ramp(t, 3.1, 3.9);
      J.position.set(HIGH[0], JY - 3.5 * dive + 0.08 * bang, HIGH[1]); J.rotation.set(0.04 * bang, 0, -0.18 * dive + 0.03 * bang);
    }
    if (S.visible) { const up = smooth((t - Q.ejected + 0.05) / 0.75); S.position.set(HIGH[0] + 2.5 - 0.8 * up, JY - 0.55 + 9.5 * up, HIGH[1]); S.rotation.set(0, -0.5, 0.25 * up); }
    const storm = k === "chute" || k === "up" || k === "again" || k === "hail" || k === "rain" || k === "bolt" || k === "dead";
    if (storm) {
      const o = chuteOpen(t);
      C.visible = o > 0.01; C.position.set(STORM[0] + sx(t), chuteY(t) + 1.0, STORM[1]); C.rotation.set(0.05 * Math.sin(t * 1.1), 0, 0.09 * Math.sin(t * 1.3 + 0.6));
      rigLines(C, o);
      const glow = k === "bolt" ? Math.max(0, 1 - clamp01((t - Q.lit) / 0.9)) * (t > Q.lit - 0.05 ? 1 : 0) : 0;
      for (const key of ["chuteO", "chuteW"]) { const m = lam(key, () => ({})) as THREE.MeshLambertMaterial; m.emissive.setRGB(0.55 * glow, 0.75 * glow, 1.6 * glow); }
    } else for (const key of ["chuteO", "chuteW"]) (lam(key, () => ({})) as THREE.MeshLambertMaterial).emissive.setRGB(0, 0, 0);
    if (k === "forest" || k === "watch" || k === "forty") {
      // drifting down, then the canopy settles over the oak's crown and he hangs from it
      const land = smooth((t - 22.15) / 1.5), dy = 7.5 * (1 - land);
      C.visible = true; C.position.set(WOOD[0] + 0.05, 4.6 + dy, WOOD[1] + 0.3);
      C.rotation.set(-0.3 * land, 0, 0.35 * land);
      C.scale.setScalar(1.0); rigLines(C, 1 - 0.15 * land, 1 - 0.45 * land);
    }
  }

  // ---------------- cast helpers ----------------
  private put(out: Stage, cam: CamInfo, o: Outfit, key: string, i: number, w: W, t: number, expr: Expr, extra: Partial<FrontOpts> = {}, sc = 1, pitch?: number) {
    const blink = (extra as { blink?: number }).blink ?? lidAt(t, i);
    const pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: false, mirror: false }, { mode: w.mode, expr, blink, ...extra }, {}, sc);
    if (pitch !== undefined) (pl as { pitch?: number }).pitch = pitch;
    out.places.push(pl);
  }
  private fxAt(out: Stage, key: string, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h: number, soft = true, cw = 300, ch = 300, flat = false, rot = 0) {
    out.fx.push({ key, cw, ch, draw, x, y, z, w, h, soft, flat, rot });
  }
  /** a billboard `d` metres in front of the camera, offset (ox, oy) in its own right/up axes */
  private nearCam(out: Stage, key: string, draw: (p: Pen) => void, d: number, ox: number, oy: number, w: number, h: number, cw: number, ch: number, soft = true) {
    const c = this.cv!; const p = V(...c.pos), f = V(...c.look).sub(p).normalize(), r = f.clone().cross(UP).normalize(), u = r.clone().cross(f);
    const x = p.clone().addScaledVector(f, d).addScaledVector(r, ox).addScaledVector(u, oy);
    this.fxAt(out, key, draw, x.x, x.y, x.z, w, h, soft, cw, ch);
  }
  private stage(k: string, t: number, cam: CamInfo, out: Stage) {
    const P = (x: number, y: number, z: number, mode: W["mode"] = "stand"): W => ({ x, y, z, dx: 0, dz: 1, mode, phase: 0, amt: 0, pose: 0 });
    if (k === "jet") {
      const bad = t > Q.died - 0.05;
      this.put(out, cam, PILOT, "pilot", 1, P(HIGH[0] + 2.2, JY - 0.55, HIGH[1]), t, bad ? "shock" : "nervous", { look: 0.6 });
      if (bad) for (let i = 0; i < 5; i++) { const age = q(clamp01((t - Q.died - i * 0.12) / 1.2), 16); if (t > Q.died + i * 0.12) this.fxAt(out, `smk${age}`, (p) => smokeDraw(p, age), HIGH[0] - 7.9 - age * 6 - i * 0.6, JY + 0.1 + age * 0.8, HIGH[1], 1.4 + age * 2.6, 1.4 + age * 2.6); }
      if (t > Q.fortyseven - 0.1) { const u = q(clamp01((t - Q.fortyseven + 0.1) / 0.4), 16); this.nearCam(out, `alt${u}`, (p) => bigText(p, u, "47,000 FT", "#ffffff", 120, 800, 240), 6, 0, 1.55, 2.6, 0.78, 800, 240, false); }
      const lamp = bad ? (Math.floor(t * 6) % 2 ? 1 : 0.25) : 0;
      if (lamp > 0) this.fxAt(out, `lamp${lamp}`, (p) => glowDraw(p, lamp, "255,60,40"), HIGH[0] + 3.35, JY + 1.0, HIGH[1] + 0.35, 0.9, 0.9, true);
      if (bad) for (let i = 0; i < 4; i++) { const age = q(clamp01((t - Q.died - i * 0.18) / 1.1), 16); if (t > Q.died + i * 0.18) this.fxAt(out, `smk${age}`, (p) => smokeDraw(p, age), HIGH[0] - 0.4 - age * 4.5 - i * 0.3, JY + 0.9 + age * 1.1, HIGH[1] + 0.6, 0.9 + age * 1.8, 0.9 + age * 1.8); }
    }
    if (k === "eject") {
      const up = smooth((t - Q.ejected + 0.05) / 0.75), sp = this.seat.position;
      this.put(out, cam, PILOT, "pilotSit", 1, P(sp.x + 0.02, sp.y + 0.05, sp.z + 0.12, "sit"), t, t > Q.ejected - 0.1 ? "shock" : "nervous", {});
      if (t > Q.ejected - 0.05 && t < Q.ejected + 0.7) { const kk = q((t * 7) % 1, 6); this.fxAt(out, `flame${kk}`, (p) => flameDraw(p, kk), sp.x, sp.y - 0.15, sp.z, 0.7, 1.05, false, 200, 300); }
      void up;
      for (let i = 0; i < 4; i++) { const age = q(clamp01((t - Q.died - i * 0.12) / 1.2 + 0.6), 16); this.fxAt(out, `smk${age}`, (p) => smokeDraw(p, age), HIGH[0] - 8.5 - age * 6 - i * 0.8, JY - 0.5 + age * 0.8 - 3 * ramp(t, 3.1, 3.9), HIGH[1], 1.4 + age * 2.6, 1.4 + age * 2.6); }
    }
    if (k === "into") {
      const y = topY(t), flail = q(Math.sin(t * 9), 12);
      this.put(out, cam, PILOT, "pilotFall", 1, P(TOP[0], y, TOP[1]), t, "shock", { mode: "fall", headTilt: 0.06 * flail }, 1, -0.45);
      for (const [tb, bx, bz, sd] of [[Q.thunderstorm - 0.05, -5, -14, 3], [Q.thunderstorm + 0.45, 6, -18, 4]]) if (t > tb && t < tb + 0.28) { this.fxAt(out, `tbolt${sd}`, (p) => boltDraw(p, sd), TOP[0] + bx, TOPY + 7, TOP[1] + bz, 2.6, 16, false, 300, 1200); this.fxAt(out, "tglow", (p) => glowDraw(p, 0.9), TOP[0] + bx, TOPY + 1, TOP[1] + bz, 22, 22, true, 300, 300, true); }
      for (let i = 0; i < 4; i++) {   // lightning flickering inside the cloud below
        const ph = (t * (1.3 + i * 0.4) + i * 0.37) % 1, a = ph < 0.12 ? q(1 - ph / 0.12, 8) : 0;
        if (a > 0 && i < 0) void 0;
        if (a > 0) this.fxAt(out, `cglow${a}`, (p) => glowDraw(p, a), TOP[0] + [-3, 5, -6, 8][i], TOPY + 0.3, TOP[1] + [-6, -10, -16, -3][i], 16, 16, true, 300, 300, true);
      }
    }
    const storm = k === "chute" || k === "up" || k === "again" || k === "hail" || k === "rain" || k === "bolt" || k === "dead";
    if (storm) {
      const X = STORM[0] + sx(t), Y = chuteY(t), Z = STORM[1], open = chuteOpen(t) > 0.5;
      const ex: Expr = k === "chute" ? (open ? (t > Q.worse - 0.1 ? "nervous" : "relief") : "shock") : k === "up" || k === "again" ? "shock" : k === "hail" ? "pained" : k === "rain" ? "whistle" : k === "bolt" ? "shock" : "dazed";
      const extra: Partial<FrontOpts> = { mode: "fall", headTilt: q(0.05 * Math.sin(t * 2.3), 20) };
      if (k === "rain") extra.blink = 1;
      this.put(out, cam, PILOT, "pilotHang", 1, P(X, Y, Z), t, ex, extra);
      const rainN = k === "chute" ? (t > Q.worse - 0.2 ? 60 : 0) : k === "rain" ? 220 : k === "hail" ? 90 : 70;
      if (rainN) { const kk = q((t * 1.7) % 1, 24); this.nearCam(out, `rain${rainN}_${kk}`, (p) => rainDraw(p, kk, rainN, 1), 2.2, 0, 0, 2.6, 5.2, 512, 1024);
        this.fxAt(out, `rainB${rainN}_${kk}`, (p) => rainDraw(p, (kk + 0.5) % 1, rainN, 7), X, Y + 2.5, Z - 1.5, 7, 14, true, 512, 1024); }
      if (k === "up" || k === "again") for (let i = 0; i < 2; i++) { const kk = q((t * 1.4 + i * 0.5) % 1, 24); this.fxAt(out, `wind${kk}`, (p) => windDraw(p, kk), X + (i ? 2.4 : -2.4), Y + 2.2, Z + 0.4, 1.6, 4.0, true, 400, 1000); }
      if (k === "hail" || k === "rain") for (let i = 0; i < (k === "hail" ? 9 : 4); i++) {
        const ph = (t * 1.6 + i * 0.137) % 1, hx = X + 1.6 - 3.2 * ph + 0.3 * Math.sin(i * 5), hy = Y + 3.4 - 3.2 * ph + 0.2 * (i % 3), hz = Z + 0.5 - 0.15 * (i % 4);
        this.fxAt(out, "hail", (p) => hailDraw(p), hx, hy, hz, 0.11, 0.11, false, 120, 120);
      }
      if (k === "hail") for (const tb of [Q.hail + 0.1, Q.pounded + 0.05, Q.pounded + 0.45]) if (t > tb && t < tb + 0.25) { const kk = q((t - tb) / 0.25, 8); this.fxAt(out, `bonk${kk}`, (p) => bonkDraw(p, kk), X + (tb > Q.pounded ? 0.18 : -0.12), Y + 1.72, Z + 0.1, 0.42, 0.42, false, 200, 200); }
      if (k === "rain" && t > Q.hold - 0.2) { const kk = q((t * 1.2) % 1, 16); this.fxAt(out, `brth${kk}`, (p) => breathDraw(p, kk), X + 0.2, Y + 1.75, Z + 0.15, 0.3, 0.3, false, 240, 240); }
      if (k === "bolt") {
        if (t > Q.lightning - 0.04 && t < Q.lightning + 0.3) this.fxAt(out, "bolt1", (p) => boltDraw(p, 1), X + 1.7, Y + 3.4, Z - 0.6, 2.3, 9.2, false, 300, 1200);
        if (t > Q.lit - 0.02 && t < Q.lit + 0.35) { this.fxAt(out, "bolt2", (p) => boltDraw(p, 2), X - 1.3, Y + 8.6, Z - 0.8, 1.2, 6.0, false, 300, 1200); this.fxAt(out, "cglowB", (p) => glowDraw(p, 0.9), X, Y + 5.6, Z + 0.3, 7, 7, true); }
      }
      if (k === "dead" && t > Q.dead - 0.3) { const kk = q((t * 0.9) % 1, 24); this.fxAt(out, `stars${kk}`, (p) => fxStars(p, kk), X, Y + 1.98, Z + 0.1, 0.9, 0.45, false, 420, 210); }
    }
    if (k === "forest" || k === "watch" || k === "forty") {
      const land = smooth((t - 22.15) / 1.5), dy = 7.5 * (1 - land), sway = 0.06 * Math.sin(t * 1.6) * land;
      const X = WOOD[0] + sway, Y = 3.6 + dy, Z = WOOD[1] + 0.3;
      const raise = k === "watch" ? smooth((t - Q.checked + 0.1) / 0.4) : k === "forty" ? 1 : 0;
      const ex: Expr = k === "forest" ? (land < 0.9 ? "nervous" : "relief") : k === "watch" ? (t > Q.watch + 0.2 ? "shock" : "neutral") : "dazed";
      this.put(out, cam, PILOT, "pilotTree", 1, P(X, Y, Z), t, ex, raise > 0 ? { wave: q(0.62 * raise, 12), look: 0.5 } : { mode: "fall" });
      if (k === "watch" && t > Q.watch - 0.15) { const u = q(clamp01((t - Q.watch + 0.15) / 0.4), 16); this.fxAt(out, `watch${u}`, (p) => watchDraw(p, u, 40, 0), X + 0.62, Y + 2.25, Z + 0.4, 0.62, 0.62, false, 400, 400); }
      if (k === "forty") {
        const sweep = q(40 * smooth((t - Q.falling + 0.2) / 1.1), 40), u = q(clamp01((t - 25.85) / 0.3), 12);
        this.nearCam(out, `watchBig${u}_${sweep}`, (p) => watchDraw(p, u, sweep, sweep), 3.0, 0, 0.62, 0.86, 0.86, 400, 400, false);
        if (t > Q.forty - 0.1) { const v = q(clamp01((t - Q.forty + 0.1) / 0.4), 16); this.nearCam(out, `forty${v}`, (p) => bigText(p, v, "40 MINUTES", "#ffd23a", 110, 900, 220), 3.0, 0, 0.05, 1.3, 0.32, 900, 220, false); }
      }
    }
  }
}
void V; void FPS; void SHOTS; void INK;
