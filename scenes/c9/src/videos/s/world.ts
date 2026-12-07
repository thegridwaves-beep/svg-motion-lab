// "The Captain of Köpenick": one three.js world posed per frame from story.ts. Interiors (shop, workshop, mayor's office,
// palace, wax museum, cell) and two exteriors (the Köpenick town hall, a Berlin street) sit far apart; characters are the
// flat ink cards (cast.ts), painted fx (puffs, bubbles, the receipt, the stamp, camera flashes) are unlit cards.
import * as THREE from "three";
import { V, Kit } from "./build";
import { cloudHD } from "./paint";
import { Pen, Outfit, Expr, FrontOpts, SKINS, INK, fxPuff, townsfolk, soldier, OFFICER } from "./toon";
import { LIGHTS, LOOK, LightPreset, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, Stage, CamInfo, castBegin, person, blob, lidAt, q } from "./cast";
import { buildShop, buildWork, buildMayor, buildPalace, buildMuseum, buildCell, buildOutside } from "./ksets";
import { FPS, SHOTS, camAt, ShotDef, clamp01, smooth, lightOf, Q, HALL, STREET, MAYOR, PALACE, MUSEUM, hl, sr, sp, wk, my, pl as Pl, mu, ce, V3 } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

// ---------------- cast ----------------
const VOIGT: Outfit = { jacket: "#6b5a44", pants: "#4a4038", boots: "#2a2022", hat: "cap", cap: "#5a5048", moustache: "#8a8580", skin: SKINS[2], buttons: "#3a3028" };
const VOIGT_U: Outfit = { jacket: "#2c3e6b", pants: "#262630", boots: INK, hat: "cap", cap: "#2c3e6b", capBand: "#c0353a", moustache: "#8a8580", skin: SKINS[2], buttons: "#e8c45a", sword: true };
const VOIGT_S: Outfit = { jacket: "#2e2a36", pants: "#2e2a36", boots: INK, hat: "tophat", moustache: "#8a8580", skin: SKINS[2], buttons: "#c9ccd2" };
const SOLD = [0, 1, 2, 3].map((v) => soldier(v, { jacket: "#2c3e6b", pants: "#262630", hat: "spike", belt: "#f1efe6" }));
const POLICE: Outfit = { jacket: "#1f2a44", pants: "#1f2a44", boots: INK, hat: "spike", buttons: "#d9dde0", moustache: "#3a2a1e", skin: SKINS[1] };
const OFFIC: Outfit = { ...OFFICER, jacket: "#2c3e6b", pants: "#262630", hat: "cap", cap: "#2c3e6b", capBand: "#c0353a", moustache: "#2a201a", skin: SKINS[1] };
const MAYOR_O: Outfit = { jacket: "#2a2a33", pants: "#2a2a33", boots: "#14141a", hat: "hair", hair: "#8a8a8a", moustache: "#8a8a8a", build: "stout", buttons: "#c9ccd2", skin: SKINS[0] };
const KEEPER: Outfit = { jacket: "#7a6a52", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#d6d3cc", skin: SKINS[0], buttons: "#c9ccd2" };
const KAISER: Outfit = { jacket: "#2c3e6b", pants: "#262630", boots: INK, hat: "spike", moustache: "#3a2a1e", skin: SKINS[1], buttons: "#e8c45a", sash: "#c0353a", build: "stout" };
const TOWN = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));

type Mode = "walk" | "run" | "stand" | "jump" | "sit" | "march";
type Key = [number, number, number, Mode?];
type W = { x: number; y: number; z: number; dx: number; dz: number; mode: Mode; phase: number; amt: number; pose: number };
const CYC: Record<string, number> = { walk: 1.3, run: 1.81, march: 1.25 };
const walkAt = (keys: Key[], t: number, y0 = 0): W => {
  let ph = 0, dx = 0, dz = 1;
  for (let i = 0; i < keys.length; i++) {
    const [t0, x0, z0, m0] = keys[i], nx = keys[i + 1];
    const ex = nx ? nx[1] - x0 : 0, ez = nx ? nx[2] - z0 : 0, d = Math.hypot(ex, ez);
    if (d > 1e-3) { dx = ex / d; dz = ez / d; }
    const mode: Mode = m0 ?? (d > 1e-3 ? "walk" : "stand");
    if (!nx || t < nx[0]) {
      const k = nx && t > t0 ? (t - t0) / (nx[0] - t0) : 0;
      if (mode === "walk" || mode === "run" || mode === "march") ph += (d * k) / CYC[mode];
      const moving = (mode === "walk" || mode === "run" || mode === "march") && t >= t0 && !!nx;
      return { x: x0 + ex * k, y: y0, z: z0 + ez * k, dx, dz, mode: moving ? mode : "stand", phase: ph, amt: moving ? 1 : 0, pose: k };
    }
    if (mode === "walk" || mode === "run" || mode === "march") ph += d / CYC[mode];
  }
  const l = keys[keys.length - 1];
  return { x: l[1], y: y0, z: l[2], dx, dz, mode: "stand", phase: ph, amt: 0, pose: 0 };
};
const S = (p: V3): W => ({ x: p[0], y: p[1], z: p[2], dx: 0, dz: 1, mode: "stand", phase: 0, amt: 0, pose: 0 });
const SIT = (p: V3): W => ({ ...S(p), mode: "sit" });

// ---------------- painted fx ----------------
const pop = (u: number) => { const x = clamp01(u); return x < 0.7 ? 1.12 * smooth(x / 0.7) : 1.12 - 0.12 * smooth((x - 0.7) / 0.3); };
const exclDraw = (p: Pen) => {
  const g = p.g; g.font = "900 230px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = 26; g.strokeStyle = INK; g.strokeText("!", 150, 160); g.fillStyle = "#ffd23a"; g.fillText("!", 150, 160);
};
const sweatDraw = (p: Pen) => {
  const g = p.g; g.fillStyle = "#bfe8ff"; g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.moveTo(150, 40); g.bezierCurveTo(205, 130, 230, 175, 230, 205); g.arc(150, 205, 80, 0, Math.PI); g.bezierCurveTo(70, 175, 95, 130, 150, 40); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(122, 200, 14, 26, 0.3, 0, 7); g.fill();
};

/** thought bubble with prison bars and a ball and chain (560 x 480) */
const barsBubble = (p: Pen, u: number) => {
  const g = p.g, s = pop(u * 1.8);
  g.save(); g.translate(280, 220); g.scale(s, s); g.translate(-280, -220);
  g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 12;
  const puffs: [number, number, number][] = [[280, 200, 140], [165, 225, 90], [395, 225, 90], [220, 130, 85], [345, 130, 90], [280, 280, 95]];
  for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
  for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r - 6, 0, 7); g.fill(); }
  for (const [x, y, r] of [[110, 400, 28], [66, 452, 16]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = "#7d8286"; g.fillRect(170, 110, 220, 190); g.lineWidth = 9; g.strokeRect(170, 110, 220, 190);
  g.lineCap = "round"; for (let i = 0; i < 5; i++) { g.strokeStyle = INK; g.lineWidth = 16; g.beginPath(); g.moveTo(195 + i * 43, 110); g.lineTo(195 + i * 43, 300); g.stroke(); g.strokeStyle = "#2a2c30"; g.lineWidth = 8; g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(330, 300); g.quadraticCurveTo(350, 330, 380, 318); g.stroke();
  g.fillStyle = "#2a2c30"; g.beginPath(); g.arc(395, 318, 22, 0, 7); g.fill(); g.lineWidth = 6; g.stroke();
  g.restore();
};
/** banknotes fluttering down (500 x 700) */
const notesDraw = (p: Pen, k: number) => {
  const g = p.g;
  for (let i = 0; i < 14; i++) {
    const x = ((i * 131) % 440) + 30 + 18 * Math.sin(k * 7 + i), y = ((i * 197 + k * 700) % 700), a = 0.6 * Math.sin(k * 5 + i * 1.7);
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = i % 3 ? "#bfe0b0" : "#e8d8a8"; g.strokeStyle = INK; g.lineWidth = 4;
    g.fillRect(-34, -17, 68, 34); g.strokeRect(-34, -17, 68, 34); g.beginPath(); g.ellipse(0, 0, 10, 10, 0, 0, 7); g.stroke(); g.restore();
  }
};
/** the receipt being written: header, the sum, then the signature (600 x 800) */
const receiptDraw = (p: Pen, u: number, sig: number) => {
  const g = p.g; g.fillStyle = "#f6f0de"; g.strokeStyle = "#8a7a5a"; g.lineWidth = 6; g.fillRect(20, 20, 560, 760); g.strokeRect(20, 20, 560, 760);
  g.strokeStyle = "rgba(120,140,180,0.35)"; g.lineWidth = 2; for (let y = 140; y < 760; y += 52) { g.beginPath(); g.moveTo(50, y); g.lineTo(550, y); g.stroke(); }
  const lines: [string, number, string][] = [["RECEIPT", 112, "bold 72px Georgia, serif"], ["Town treasury", 240, "italic 46px Georgia, serif"], ["4,002 Marks", 340, "bold 60px Georgia, serif"], ["37 Pfennigs", 420, "bold 60px Georgia, serif"], ["received with thanks,", 540, "italic 40px Georgia, serif"]];
  let tip: [number, number] = [80, 112];
  lines.forEach(([txt, y, font], i) => {
    const k = clamp01(u * lines.length - i); if (k <= 0) return;
    g.font = font; g.fillStyle = "#1d2a4a"; g.textAlign = "left"; g.textBaseline = "alphabetic";
    const w = g.measureText(txt).width, x0 = 300 - w / 2;
    g.save(); g.beginPath(); g.rect(x0 - 4, y - 80, w * k + 8, 110); g.clip(); g.fillText(txt, x0, y); g.restore();
    tip = [x0 + w * k, y - 10];
  });
  if (sig > 0) {   // a looping signature, drawn stroke by stroke
    g.strokeStyle = "#1d2a4a"; g.lineWidth = 7; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
    const n = Math.floor(60 * clamp01(sig));
    for (let i = 0; i <= n; i++) { const t = i / 60, x = 110 + 380 * t, y = 660 - 40 * Math.sin(t * 19) * (1 - 0.4 * t) - 25 * Math.sin(t * 5); i ? g.lineTo(x, y) : g.moveTo(x, y); if (i === n) tip = [x, y]; }
    g.stroke();
  }
  g.save(); g.translate(tip[0] + 10, tip[1] - 6); g.rotate(-0.7); g.fillStyle = "#1d1b22"; g.strokeStyle = INK; g.lineWidth = 4;
  g.fillRect(0, -9, 130, 18); g.strokeRect(0, -9, 130, 18); g.fillStyle = "#d9b04a"; g.beginPath(); g.moveTo(0, -9); g.lineTo(-24, 0); g.lineTo(0, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
};
/** the warden he signed as: a stern face in a bubble, cap and keys (560 x 480) */
const wardenBubble = (p: Pen, u: number) => {
  const g = p.g, s = pop(u * 1.8);
  g.save(); g.translate(280, 220); g.scale(s, s); g.translate(-280, -220);
  g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.ellipse(280, 210, 230, 175, 0, 0, 7); g.fill(); g.stroke();
  for (const [x, y, r] of [[95, 410, 28], [52, 458, 16]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = "#ecd0b6"; g.lineWidth = 9; g.beginPath(); g.ellipse(250, 225, 88, 98, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#2a3a5a"; g.beginPath(); g.moveTo(160, 160); g.lineTo(340, 160); g.lineTo(325, 100); g.lineTo(175, 100); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#16171b"; g.beginPath(); g.ellipse(250, 162, 105, 16, 0, 0, Math.PI); g.fill(); g.stroke();
  g.lineCap = "round"; g.lineWidth = 9; g.beginPath(); g.moveTo(205, 200); g.lineTo(240, 212); g.moveTo(295, 200); g.lineTo(260, 212); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(222, 228, 8, 0, 7); g.arc(278, 228, 8, 0, 7); g.fill();
  g.fillStyle = "#5a4636"; g.beginPath(); g.ellipse(250, 268, 48, 16, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(222, 300); g.quadraticCurveTo(250, 288, 278, 300); g.stroke();
  g.strokeStyle = "#d9b04a"; g.lineWidth = 8; g.beginPath(); g.arc(395, 270, 36, 0, 7); g.stroke();
  for (let i = 0; i < 3; i++) { g.save(); g.translate(395, 300); g.rotate(-0.5 + i * 0.5); g.fillStyle = "#d9b04a"; g.strokeStyle = INK; g.lineWidth = 4; g.fillRect(-6, 0, 12, 60); g.strokeRect(-6, 0, 12, 60); g.fillRect(-6, 46, 22, 10); g.restore(); }
  g.restore();
};
/** a rubber stamp slam: PARDONED in green (600 x 260) */
const stampDraw = (p: Pen, u: number) => {
  const g = p.g, s = 1.6 - 0.6 * smooth(clamp01(u * 3)); g.save(); g.translate(300, 130); g.rotate(-0.12); g.scale(s, s);
  g.globalAlpha = clamp01(u * 4); g.strokeStyle = "#2f8a4a"; g.lineWidth = 14; g.strokeRect(-260, -90, 520, 180); g.lineWidth = 5; g.strokeRect(-240, -72, 480, 144);
  g.fillStyle = "#2f8a4a"; g.font = "900 104px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("PARDONED", 0, 6);
  g.restore();
};
/** a magnesium camera flash: white starburst (300 x 300) */
const flashDraw = (p: Pen, k: number) => {
  const g = p.g, r = 40 + 110 * k, a = 1 - k;
  const gr = g.createRadialGradient(150, 150, 0, 150, 150, r); gr.addColorStop(0, `rgba(255,255,240,${a})`); gr.addColorStop(1, "rgba(255,255,240,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 300, 300);
  g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 8; g.lineCap = "round";
  for (let i = 0; i < 8; i++) { const ang = (i * Math.PI) / 4; g.beginPath(); g.moveTo(150 + Math.cos(ang) * 30, 150 + Math.sin(ang) * 30); g.lineTo(150 + Math.cos(ang) * r, 150 + Math.sin(ang) * r); g.stroke(); }
};

export class World {
  root = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#b8d0ec", 30, 300);
  private clouds: THREE.Mesh[] = [];
  private sunCache = new Map<string, THREE.Vector3>(); private shadowCache = new Map<number, { c: THREE.Vector3; r: number }>();
  private mayor: ReturnType<typeof buildMayor>;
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
    buildOutside(R); buildShop(R); buildWork(R); buildPalace(R); buildMuseum(R); buildCell(R);
    this.mayor = buildMayor(R);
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

  private props(k: string, _t: number) {
    this.mayor.door.rotation.y = 0;
    void k;
  }

  // ---------------- cast helpers ----------------
  // ---------------- cast helpers ----------------
  private put(out: Stage, cam: CamInfo, o: Outfit, key: string, i: number, w: W, t: number, expr: Expr, extra: Partial<FrontOpts> = {}, sc = 1, shadow = true) {
    const blink = (extra as { blink?: number }).blink ?? lidAt(t, i), ph = q(((w.phase % 1) + 1) % 1, 240);
    const tx = cam.pos.x - w.x, tz = cam.pos.z - w.z, tl = Math.hypot(tx, tz) || 1, toward = (tx * w.dx + tz * w.dz) / tl, across = w.dx * cam.right.x + w.dz * cam.right.z;
    let pl;
    if (w.mode === "stand" || w.mode === "sit") pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: false, mirror: false }, { mode: w.mode, expr, blink, ...extra }, {}, sc);
    else if (Math.abs(toward) < 0.32 && !extra.prop) {
      const fs = Math.sqrt(Math.max(0, 1 - toward * toward));
      pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: true, mirror: across < 0 }, {}, { mode: w.mode === "run" ? "run" : w.mode === "march" ? "march" : "walk", phase: ph, amt: q(w.amt, 40), stride: q(fs, 40), expr, blink }, sc);
    } else {
      const yaw = Math.max(-1, Math.min(1, across)) * Math.sign(toward || 1);
      pl = person(cam, { i, o, okey: key }, w.x, w.y, w.z, { side: false, mirror: false }, { mode: (w.mode === "walk" ? "walk" : w.mode === "march" ? "march" : w.mode) as FrontOpts["mode"], phase: ph, amt: q(w.amt, 40), yaw: q(yaw, 40), expr, blink, facing: Math.abs(yaw) > 0.3 ? (yaw > 0 ? 1 : -1) : 0, ...extra }, {}, sc);
    }
    out.places.push(pl);
    if (shadow && w.mode !== "sit") blob(out, w.x, w.y, w.z, sc);
  }
  /** the nurse lying on her back on the operating table: her standing card turned on its side (feet at x, head toward -x) */
  private fxAt(out: Stage, key: string, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h: number, soft = true, cw = 300, ch = 300, flat = false, rot = 0) {
    out.fx.push({ key, cw, ch, draw, x, y, z, w, h, soft, flat, rot });
  }

  private stage(k: string, t: number, cam: CamInfo, out: Stage) {
    const P = (p: V3): W => ({ x: p[0], y: p[1], z: p[2], dx: 0, dz: 1, mode: "stand", phase: 0, amt: 0, pose: 0 });
    const shift = (w: W, dx: number, dz: number): W => ({ ...w, x: w.x + dx, z: w.z + dz, phase: w.phase + 0.5 * (Math.abs(dx) > 1.5 ? 1 : 0) });
    const column = (lead: W, n: number, gap: number, side: number) => {   // soldiers marching behind the leader, two by two
      for (let i = 0; i < n; i++) {
        const back = gap * (1 + Math.floor(i / 2)), off = (i % 2 ? 1 : -1) * side;
        this.put(out, cam, SOLD[i % 4], "s" + i, 10 + i, { ...lead, x: lead.x - lead.dx * back - lead.dz * off, z: lead.z - lead.dz * back + lead.dx * off, phase: lead.phase + (i % 2) * 0.03 }, t, "stern");
      }
    };
    if (k === "hook1") {
      const dressed = t > 1.42;
      this.put(out, cam, dressed ? VOIGT_U : VOIGT, dressed ? "voigtU" : "voigt", 1, P(sp(-0.3, 0, 0.3)), t, dressed ? "grin" : "neutral", dressed ? { look: 0.4, headTilt: q(0.06 * Math.sin(t * 3), 12) } : { look: -0.5 });
      this.put(out, cam, KEEPER, "keeper", 2, P(sp(-0.15, 0, -1.85)), t, dressed ? "smile" : "neutral", { look: 0.3 });
      if (t > 1.2 && t < 1.9) { const kk = q((t - 1.2) / 0.7, 14); this.fxAt(out, `puff${kk}`, (p) => fxPuff(p, kk), SP0[0] - 0.3, 1.0, SP0[2] + 0.45, 1.5, 1.5); }
    }
    if (k === "hook2") {
      const lead = walkAt([[2.95, HALL[0] - 13.6, HALL[1] + 20.5, "march"], [4.95, HALL[0] - 10.7, HALL[1] + 20.6, "march"]], t);
      this.put(out, cam, VOIGT_U, "voigtU", 1, lead, t, "stern");
      column(lead, 4, 1.1, 0.45);
    }
    if (k === "era") {
      this.put(out, cam, TOWN[0], "t0", 20, walkAt([[4.9, STREET[0] - 6, STREET[1] + 0.2, "walk"], [7.5, STREET[0] - 2.6, STREET[1] + 0.25, "walk"]], t), t, "neutral");
      this.put(out, cam, TOWN[1], "t1", 21, walkAt([[4.9, STREET[0] - 9, STREET[1] + 12.1, "walk"], [7.5, STREET[0] - 5.6, STREET[1] + 12.1, "walk"]], t), t, "smile");
      this.put(out, cam, TOWN[3], "t3", 23, walkAt([[4.9, STREET[0] - 4, STREET[1] + 3.5, "walk"], [7.5, STREET[0] - 4, STREET[1] + 8.5, "walk"]], t), t, "neutral");
      this.put(out, cam, TOWN[4], "t4", 24, walkAt([[4.9, STREET[0] - 13, STREET[1] + 9.5, "walk"], [7.5, STREET[0] - 13, STREET[1] + 4.0, "walk"]], t), t, "neutral");
    }
    if (k === "broke") {
      const rec = t > Q.prison - 0.15;
      this.put(out, cam, VOIGT, "voigt", 1, P(wk(0, 0, -1.85)), t, rec ? "pained" : "nervous", { prop: ["hammer", q(0.5 + 0.5 * Math.sin(t * 9), 12)], look: 0.2 });
      if (rec) { const u = q(clamp01((t - Q.prison + 0.15) / 0.45), 16); this.fxAt(out, `bars${u}`, (p) => barsBubble(p, u), WK0[0] + 0.28, 2.1, WK0[2] - 1.6, 0.6, 0.51, false, 560, 480); }
    }
    if (k === "rule") {
      const sal = t > Q.nobody - 0.1;
      this.put(out, cam, OFFIC, "offic", 5, walkAt([[9.65, STREET[0] - 2.7, STREET[1] + 3.3, "walk"], [13.0, STREET[0] + 1.7, STREET[1] + 3.3, "walk"]], t), t, "stern");
      this.put(out, cam, TOWN[0], "t0", 20, P(sr(-1.45, 0, 0.35)), t, sal ? "nervous" : "neutral", sal ? { wave: q(0.85, 12), look: 0.5 } : { look: 0.5 });
      this.put(out, cam, TOWN[1], "t1", 21, P(sr(-0.35, 0, 0.3)), t, sal ? "smile" : "neutral", { look: 0.5, headTilt: q(sal ? 0.12 : 0, 12) });
      this.put(out, cam, SOLD[1], "s1", 11, P(sr(0.85, 0, 0.45)), t, "stern", sal ? { wave: q(0.95, 12), look: -0.5 } : { look: -0.5 });
    }
    if (k === "follow") {
      const v = walkAt([[13.1, STREET[0] + 3.1, STREET[1] + 4.4, "walk"], [14.45, STREET[0] + 1.3, STREET[1] + 4.2, "stand"]], t);
      const fol = t > Q.follow - 0.1;
      this.put(out, cam, VOIGT_U, "voigtU", 1, v, t, "stern", fol ? { wave: q(0.85 + 0.05 * Math.sin(t * 8), 12), finger: true, look: -0.6 } : { look: -0.6 });
      [-1.35, -0.6, 0.15, 0.9].forEach((x, i) => this.put(out, cam, SOLD[i], "s" + i, 10 + i, P(sr(x, 0, 2.2)), t, fol ? "nervous" : "stern", { look: t > Q.soldiers ? 0.6 : 0 }));
    }
    if (k === "theydo") {
      const lead = walkAt([[15.95, STREET[0] - 1.9, STREET[1] + 5.6, "march"], [16.95, STREET[0] - 0.3, STREET[1] + 5.6, "march"]], t);
      this.put(out, cam, VOIGT_U, "voigtU", 1, lead, t, "grin");
      column(lead, 4, 1.05, 0.4);
    }
    if (k === "march") {
      const lead = walkAt([[16.95, HALL[0] - 7.4, HALL[1] + 7.6, "march"], [19.25, HALL[0] - 1.6, HALL[1] + 6.6, "march"]], t);
      this.put(out, cam, VOIGT_U, "voigtU", 1, lead, t, "stern");
      column(lead, 4, 1.1, 0.45);
    }
    if (k === "arrest") {
      this.put(out, cam, MAYOR_O, "mayor", 6, P(my(0.1, 0, -1.85)), t, "shock", { wave: q(0.9, 12), look: -0.4 });
      this.put(out, cam, SOLD[0], "s0", 10, P(my(-0.85, 0, -2.15)), t, "stern", { look: 0.4 });
      this.put(out, cam, SOLD[2], "s2", 12, P(my(0.95, 0, -2.15)), t, "stern", { look: -0.4 });
      this.put(out, cam, VOIGT_U, "voigtU", 1, P(my(-0.4, 0, 0.8)), t, "stern", { wave: q(0.75, 12), finger: true, look: 0.4 });
    }
    if (k === "cash") {
      this.put(out, cam, VOIGT_U, "voigtU", 1, P(my(-0.4, 0, 0.3)), t, "grin", { prop: "cash", look: 0.3 });
      this.put(out, cam, MAYOR_O, "mayor", 6, P(my(0.1, 0, -1.85)), t, "pained", { look: -0.3 });
      if (t > Q.cash - 0.2) { const kk = q((t * 0.7) % 1, 40); this.fxAt(out, `notes${kk}`, (p) => notesDraw(p, kk), MY0[0] - 0.4, 1.55, MY0[2] + 0.5, 0.9, 1.26, false, 500, 700); }
    }
    if (k === "receipt") {
      const u = q(clamp01((t - Q.writes + 0.05) / 1.55), 40);
      out.fx.push({ key: `rcpt${u}`, cw: 600, ch: 800, draw: (p: Pen) => receiptDraw(p, u, 0), x: MY0[0] - 0.05, y: 0.806, z: MY0[2] - 1.02, w: 0.42, h: 0.56, soft: false, flat: true, rot: 0 });
    }
    if (k === "signed") {
      this.put(out, cam, VOIGT_U, "voigtU", 1, P(my(-0.15, 0, -1.85)), t, t > Q.old ? "grin" : "smile_closed", { prop: ["pen", q(0.75 + 0.15 * Math.sin(t * 16), 12)], look: 0.3 });
      if (t > Q.old - 0.1) { const u = q(clamp01((t - Q.old + 0.1) / 0.45), 16); this.fxAt(out, `ward${u}`, (p) => wardenBubble(p, u), MY0[0] + 0.25, 2.22, MY0[2] - 1.6, 0.6, 0.51, false, 560, 480); }
    }
    if (k === "caught") {
      const got = t > Q.caught - 0.1;
      this.put(out, cam, VOIGT, "voigt", 1, P(sr(0, 0, 5)), t, got ? "shock" : "neutral", { look: got ? 0.5 : -0.3 });
      this.put(out, cam, POLICE, "pol0", 30, walkAt([[26.7, STREET[0] - 2.5, STREET[1] + 5.1, "walk"], [27.8, STREET[0] - 0.62, STREET[1] + 5.05, "stand"]], t), t, "stern", got ? { wave: q(0.55, 12), look: 0.6 } : {});
      this.put(out, cam, { ...POLICE, moustache: "#6a5a4a" }, "pol1", 31, walkAt([[26.6, STREET[0] + 2.5, STREET[1] + 4.9, "walk"], [27.75, STREET[0] + 0.62, STREET[1] + 5.0, "stand"]], t), t, "stern", got ? { wave: q(0.55, 12), look: -0.6 } : {});
      if (got) { const kk = clamp01((t - Q.caught) / 0.6); this.fxAt(out, "sweat", (p) => sweatDraw(p), STREET[0] + 0.2, 1.92 - 0.1 * kk, STREET[1] + 5.1, 0.09, 0.12, false); }
    }
    if (k === "prison") this.put(out, cam, VOIGT, "voigt", 1, { ...P(ce(-0.85, 0.62, -2.3)), mode: "sit" }, t, "pained", { look: 0.2 }, 1, false);
    if (k === "kaiser") {
      const lol = t > Q.hilarious - 0.2;
      this.put(out, cam, KAISER, "kaiser", 7, P(Pl(0.1, 0, -1.85)), t, lol ? "laugh" : "neutral", { prop: "paper", headTilt: q(lol ? 0.08 * Math.sin(t * 15) : 0, 12) });
      if (t > Q.pardons - 0.05) { const u = q(clamp01((t - Q.pardons + 0.05) / 0.5), 20); this.fxAt(out, `stamp${u}`, (p) => stampDraw(p, u), PALACE[0] + 0.1, 1.08, PALACE[1] - 0.45, 0.9, 0.39, false, 600, 260); }
    }
    if (k === "famous") {
      this.put(out, cam, VOIGT_S, "voigtS", 1, walkAt([[33.3, STREET[0] + 0.2, STREET[1] + 6.0, "walk"], [35.75, STREET[0] + 3.5, STREET[1] + 6.05, "walk"]], t), t, "grin");
      ([[0, -1.3, 4.5], [1, 0.2, 4.4], [2, -0.6, 7.6], [5, 0.9, 7.7], [3, -2.2, 7.9]] as const).forEach(([v, x, z], i) =>
        this.put(out, cam, TOWN[v], "t" + v, 20 + v, P(sr(x, 0, z)), t, i % 2 ? "laugh" : "grin", { wave: q(0.7 + 0.25 * Math.sin(t * 9 + i), 12), look: 0.5 * (z > 6 ? -1 : 1) }));
      ([[34.45, -0.9, 2.05, 4.6], [34.95, 0.3, 2.1, 7.5], [35.35, -1.6, 1.95, 7.8]] as const).forEach(([t0, x, y, z]) => {
        if (t > t0 && t < t0 + 0.35) { const kk = q((t - t0) / 0.35, 10); this.fxAt(out, `flash${kk}`, (p) => flashDraw(p, kk), STREET[0] + x, y, STREET[1] + z, 1.3, 1.3); }
      });
    }
    if (k === "wax") {
      const wink = t > 37.85 && t < 38.12, alive = t > 38.05;
      this.put(out, cam, VOIGT_U, "waxV", 1, P(mu(0, 0.56, -2.1)), t, alive ? "grin" : "stern", { blink: wink ? 1 : 0, look: alive ? 0.25 : 0 }, 1, false);
      this.put(out, cam, TOWN[1], "t1", 21, P(mu(-0.55, 0, -0.45)), t, "smile", { wave: q(0.8, 12), finger: true, look: 0.5 });
      this.put(out, cam, TOWN[2], "t2", 22, P(mu(0.6, 0, -0.35)), t, "grin", { look: -0.5 });
    }
  }
}
const SP0 = sp(0, 0, 0), WK0 = wk(0, 0, 0), MY0 = my(0, 0, 0);
const OUTSIDE = new Set(["hook2", "era", "rule", "follow", "theydo", "march", "caught", "famous"]);
void V; void hl; void ce; void MUSEUM; void MAYOR;
