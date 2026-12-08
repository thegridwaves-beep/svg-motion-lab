// "The Cardiff Giant": one three.js world posed per frame from story.ts. Interiors (sculptor's studio, church, exhibit tent,
// Barnum's museum, courtroom) and two exteriors (the Newell farm, a New York street) sit far apart; characters are the
// flat ink cards (cast.ts); the giant is a stone-coloured card, lying (turned on its side) or standing in the witness box.
import * as THREE from "three";
import { V, Kit } from "./build";
import { cloudHD } from "./paint";
import { Pen, Outfit, Expr, FrontOpts, SKINS, INK, fxPuff, townsfolk } from "./toon";
import { LIGHTS, LOOK, LightPreset, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, Stage, CamInfo, castBegin, person, blob, lidAt, q } from "./cast";
import { buildStudio, buildChurch, buildTent, buildMuseum, buildCourt, buildOutside } from "./gsets";
import { FPS, SHOTS, camAt, ShotDef, clamp01, smooth, lightOf, Q, FARM, STREET, STUDIO, CHURCH, TENT, MUSEUM, COURT, fo, sr, st, ch, tt, mu, co, V3 } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

// ---------------- cast ----------------
const HULL: Outfit = { jacket: "#5a3a2a", pants: "#3a3028", boots: "#2a2022", hat: "tophat", moustache: "#3a2a1e", skin: SKINS[1], buttons: "#c9a86a" };
const COUSIN: Outfit = { jacket: "#7a6a52", pants: "#4a5a7a", boots: "#4a3426", hat: "cap", cap: "#8a7a5a", moustache: "#6b5a44", skin: SKINS[0] };
const DIG = [{ jacket: "#8a5a3a", pants: "#4a5a7a", boots: "#3a2a1e", hat: "cap", cap: "#5a5048", skin: SKINS[2] }, { jacket: "#5a6b4a", pants: "#4a4038", boots: "#3a2a1e", hat: "cap", cap: "#7a3a2a", skin: SKINS[1], moustache: "#3a2a1e" }] as Outfit[];
const SCULPT: Outfit = { jacket: "#e8e2d4", pants: "#5a5048", boots: "#3a2a1e", hat: "cap", cap: "#e8e2d4", skin: SKINS[0], moustache: "#5a4636" };
const PREACHER: Outfit = { jacket: "#1d1b22", pants: "#1d1b22", boots: INK, hat: "hair", hair: "#9a9690", buttons: "#f4f1ea", skin: SKINS[0], build: "stout" };
const MARSH: Outfit = { jacket: "#6b5a44", pants: "#3b3f52", boots: "#2a2022", hat: "hair", hair: "#3a2a1e", moustache: "#3a2a1e", skin: SKINS[0], buttons: "#c9ccd2" };
const BARNUM: Outfit = { jacket: "#2e2a36", pants: "#4a4a52", boots: INK, hat: "tophat", build: "stout", skin: SKINS[0], buttons: "#d9b04a", sash: "#c0353a" };
const HANNUM: Outfit = { jacket: "#4a3a2c", pants: "#3a3a40", boots: "#2a2022", hat: "cap", cap: "#3a3028", moustache: "#a8a49c", build: "stout", skin: SKINS[0], buttons: "#c9ccd2" };
const JUDGE: Outfit = { jacket: "#141419", pants: "#141419", boots: INK, hat: "hair", hair: "#e8e6e0", skin: SKINS[1], buttons: "#141419" };
const STONE = "#a9a397", PLASTER = "#efebe2";
const GIANT: Outfit = { jacket: STONE, pants: STONE, boots: STONE, hat: "hair", hair: STONE, skin: "#b9b3a6", buttons: STONE };
const COPY: Outfit = { jacket: PLASTER, pants: PLASTER, boots: PLASTER, hat: "hair", hair: PLASTER, skin: "#f4f0e6", buttons: PLASTER };
const TOWN = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
const GS = 1.5;   // the giant: about ten feet next to the people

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


/** speech bubble with a giant towering over tiny people (560 x 480) */
const giantsBubble = (p: Pen, u: number) => {
  const g = p.g, s = pop(u * 1.8);
  g.save(); g.translate(280, 220); g.scale(s, s); g.translate(-280, -220);
  g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.ellipse(280, 200, 235, 175, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(170, 350); g.lineTo(120, 455); g.lineTo(230, 365); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(280, 200, 223, 163, 0, 0, 7); g.fill();
  g.fillStyle = "#7aa65a"; g.fillRect(90, 290, 380, 28);
  g.fillStyle = "#a9a397"; g.lineWidth = 7;
  g.beginPath(); g.arc(300, 92, 34, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(266, 130); g.lineTo(334, 130); g.lineTo(350, 230); g.lineTo(250, 230); g.closePath(); g.fill(); g.stroke();
  for (const x of [270, 330]) { g.beginPath(); g.moveTo(x - 12, 230); g.lineTo(x + 12, 230); g.lineTo(x + 8, 295); g.lineTo(x - 8, 295); g.closePath(); g.fill(); g.stroke(); }
  g.lineCap = "round"; g.lineWidth = 16; g.strokeStyle = INK; g.beginPath(); g.moveTo(262, 140); g.lineTo(215, 205); g.moveTo(338, 140); g.lineTo(385, 205); g.stroke();
  g.lineWidth = 9; g.strokeStyle = "#a9a397"; g.stroke();
  for (const x of [160, 200, 410]) { g.fillStyle = "#ecd0b6"; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(x, 262, 9, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, 271); g.lineTo(x, 290); g.stroke(); }
  g.restore();
};
/** a shouted word in a jagged bubble (560 x 360) */
const shoutDraw = (p: Pen, u: number, word: string, col: string) => {
  const g = p.g, s = pop(u * 2.2);
  g.save(); g.translate(280, 170); g.scale(s, s); g.rotate(-0.06);
  g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 11; g.beginPath();
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 150 : 188; g.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.78); }
  g.closePath(); g.fill(); g.stroke();
  g.font = "900 96px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = 16; g.strokeStyle = INK; g.strokeText(word, 0, 6); g.fillStyle = col; g.fillText(word, 0, 6);
  g.restore();
};
/** "$50,000" in gold with sparkles (600 x 240) */
const moneyDraw = (p: Pen, u: number, t: number) => {
  const g = p.g, s = pop(u * 1.8); g.save(); g.translate(300, 120); g.scale(s, s);
  g.font = "900 118px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = 20; g.strokeStyle = INK; g.strokeText("$50,000", 0, 0); g.fillStyle = "#f2c94a"; g.fillText("$50,000", 0, 0);
  g.restore();
  for (let i = 0; i < 4; i++) { const x = 60 + i * 160 + 20 * Math.sin(t * 6 + i), y = 30 + (i % 2) * 170, z = 14 + 8 * Math.sin(t * 9 + i);
    g.fillStyle = "#fff6c0"; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? z * 0.35 : z; g.lineTo(x + Math.cos((k * Math.PI) / 4) * rr, y + Math.sin((k * Math.PI) / 4) * rr); } g.closePath(); g.fill(); g.stroke(); }
};
/** a bubble with the stone giant stamped FAKE (560 x 480) */
const fakeBubble = (p: Pen, u: number, st: number) => {
  const g = p.g, s = pop(u * 1.8);
  g.save(); g.translate(280, 220); g.scale(s, s); g.translate(-280, -220);
  g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.ellipse(280, 200, 230, 170, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(360, 345); g.lineTo(420, 450); g.lineTo(300, 360); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(280, 200, 218, 158, 0, 0, 7); g.fill();
  g.fillStyle = "#a9a397"; g.lineWidth = 7; g.beginPath(); g.arc(150, 200, 30, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(180, 172); g.lineTo(420, 178); g.lineTo(420, 228); g.lineTo(180, 230); g.closePath(); g.fill(); g.stroke();
  if (st > 0) { const k = 1.5 - 0.5 * smooth(clamp01(st * 3)); g.save(); g.translate(285, 205); g.rotate(-0.2); g.scale(k, k); g.globalAlpha = clamp01(st * 4);
    g.strokeStyle = "#d62828"; g.lineWidth = 12; g.strokeRect(-150, -55, 300, 110); g.fillStyle = "#d62828"; g.font = "900 88px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("FAKE", 0, 6); g.restore(); }
  g.restore();
};
/** a coin flipping up (200 x 200) */
const coinDraw = (p: Pen, k: number) => {
  const g = p.g, w = 70 * Math.abs(Math.cos(k * 12)); g.fillStyle = "#f2c94a"; g.strokeStyle = INK; g.lineWidth = 6;
  g.beginPath(); g.ellipse(100, 100, Math.max(6, w), 70, 0, 0, 7); g.fill(); g.stroke();
};

export class World {
  root = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#b8d0ec", 30, 300);
  private clouds: THREE.Mesh[] = [];
  private sunCache = new Map<string, THREE.Vector3>(); private shadowCache = new Map<number, { c: THREE.Vector3; r: number }>();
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
    buildOutside(R); buildStudio(R); buildChurch(R); buildTent(R); buildMuseum(R); buildCourt(R);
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

  private props(_k: string, _t: number) { /* nothing moves on the sets */ }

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

  /** the giant lying on his back: the card turned on its side, feet at x, head toward -x */
  private lie(out: Stage, cam: CamInfo, o: Outfit, key: string, x: number, y: number, z: number, expr: Expr = "neutral") {
    const pl = person(cam, { i: 40, o, okey: key }, x, y, z, { side: false, mirror: false }, { mode: "stand", expr, blink: 1 }, {}, GS);
    pl.yaw = 0; pl.roll = Math.PI / 2; out.places.push(pl);
  }
  private stage(k: string, t: number, cam: CamInfo, out: Stage) {
    const P = (p: V3): W => ({ x: p[0], y: p[1], z: p[2], dx: 0, dz: 1, mode: "stand", phase: 0, amt: 0, pose: 0 });
    const strike = (f: number, ph = 0) => q(0.5 + 0.5 * Math.sin(t * f + ph), 12);
    if (k === "carve") {
      this.lie(out, cam, GIANT, "giant", STUDIO[0] + 1.5, 0.45 + 0.24 * GS, STUDIO[1] - 0.6);
      this.put(out, cam, SCULPT, "sc0", 2, P(st(-0.9, 0, -1.6)), t, "stern", { prop: ["hammer", strike(9)], look: 0.3 }, 1, false);
      this.put(out, cam, { ...SCULPT, moustache: undefined, skin: SKINS[2] }, "sc1", 3, P(st(0.15, 0, -1.65)), t, "grin", { prop: ["hammer", strike(9, 2)], look: -0.3 }, 1, false);
      this.put(out, cam, HULL, "hull", 1, P(st(1.3, 0, -1.7)), t, t > Q.giant - 0.2 ? "grin" : "smile", { look: -0.5 }, 1, false);
      for (let i = 0; i < 2; i++) { const kk = q(((t * 9 + i * 2) / (Math.PI * 2) + 0.25) % 1, 10); this.fxAt(out, `dust${kk}`, (p) => fxPuff(p, kk), STUDIO[0] - 0.6 + i * 0.9, 0.95, STUDIO[1] - 0.45, 0.45, 0.45); }
    }
    if (k === "bury") {
      this.lie(out, cam, GIANT, "giant", FARM[0] + 1.5, 0.025 + 0.2 * GS, FARM[1]);
      this.put(out, cam, HULL, "hull", 1, P(fo(-1.0, 0, -1.3)), t, "grin", { prop: ["shovel", strike(6)], look: 0.4 });
      this.put(out, cam, COUSIN, "cousin", 4, P(fo(1.0, 0, -1.25)), t, "nervous", { prop: ["shovel", strike(6, 2.5)], look: -0.4 });
      for (let i = 0; i < 2; i++) { const kk = q(((t * 6 + i * 2.5) / (Math.PI * 2) + 0.75) % 1, 10); this.fxAt(out, `dirt${kk}`, (p) => fxPuff(p, kk), FARM[0] - 0.6 + i * 1.3, 0.5, FARM[1] - 0.4, 0.6, 0.6); }
    }
    if (k === "preacher" || k === "giants") {
      const sw = t > Q.swore - 0.1;
      this.put(out, cam, PREACHER, "preacher", 5, P(ch(0, 0.35, -2.75)), t, "stern", sw || k === "preacher" ? { wave: q(0.85 + 0.06 * Math.sin(t * 7), 12), finger: true, look: 0.4 } : { look: 0.4 }, 1, false);
      if (k === "preacher") this.put(out, cam, HULL, "hull", 1, P(ch(-0.75, 0, 0)), t, t > Q.argument ? "stern" : "nervous", { wave: q(t > Q.argument ? 0.55 + 0.1 * Math.sin(t * 8) : 0, 12), look: -0.4 });
      if (k === "giants" && t > Q.giants - 0.15) { const u = q(clamp01((t - Q.giants + 0.15) / 0.45), 16); this.fxAt(out, `gb${u}`, (p) => giantsBubble(p, u), CHURCH[0] + 0.3, 2.8, CHURCH[1] - 2.4, 0.66, 0.56, false, 560, 480); }
    }
    if (k === "made") this.put(out, cam, HULL, "hull", 1, P(ch(-0.75, 0, 0)), t, "grin", { look: 0.6, headTilt: q(0.08 * Math.sin((t - 10.2) * 4), 12) });
    if (k === "find") {
      const found = t > Q.find - 0.05;
      if (found) this.lie(out, cam, GIANT, "giant", FARM[0] + 1.5, 0.025 + 0.2 * GS, FARM[1]);
      DIG.forEach((o, i) => this.put(out, cam, o, "dig" + i, 6 + i, P(fo(i ? 0.9 : -1.0, 0, -1.15)), t, found ? "shock" : "neutral", found ? { look: i ? -0.5 : 0.5 } : { prop: ["shovel", strike(6, i * 2.5)], look: i ? -0.3 : 0.3 }));
      if (found) { const kk = q(clamp01((t - Q.find + 0.05) / 0.6), 12); this.fxAt(out, `reveal${kk}`, (p) => fxPuff(p, kk), FARM[0], 0.5, FARM[1] + 0.1, 2.6, 1.6);
        const ke = q(clamp01((t - Q.find) / 0.2), 8); this.fxAt(out, "excl", (p) => exclDraw(p), FARM[0] - 0.05, 2.15 + 0.05 * ke, FARM[1] - 1.1, 0.3 * ke, 0.3 * ke, false); }
    }
    if (k === "crowd" || k === "humbug" || k === "offer" || k === "empty") {
      this.lie(out, cam, GIANT, "giant", TENT[0] + 1.5, 0.025 + 0.2 * GS, TENT[1]);
    }
    if (k === "crowd" || k === "humbug") {
      const lol = k === "humbug" && t > Q.nobody - 0.1;
      [[-1.6, 0], [-0.55, 1], [0.5, 2], [1.5, 3]].forEach(([x, v], i) =>
        this.put(out, cam, TOWN[v], "t" + v, 20 + v, P(tt(x, 0, -1.4 - (i % 2) * 0.25)), t, lol ? "laugh" : i % 2 ? "shock" : "grin", { wave: q(k === "crowd" || lol ? 0.6 + 0.25 * Math.sin(t * 7 + i) : 0, 12), look: 0.2 * (i - 1.5) }));
    }
    if (k === "crowd") {
      this.put(out, cam, HANNUM, "hannum", 9, P(tt(2.25, 0, 0.95)), t, "grin", { look: -0.4 });
      if (t > Q.cents - 0.3 && t < Q.cents + 0.6) { const kk = q((t - Q.cents + 0.3) / 0.9, 20); this.fxAt(out, `coin${kk}`, (p) => coinDraw(p, kk), TENT[0] + 1.8, 1.4 + 0.5 * Math.sin(kk * Math.PI), TENT[1] + 1.7, 0.14, 0.14, false, 200, 200); }
    }
    if (k === "humbug") {
      const hb = t > Q.humbug - 0.1;
      this.put(out, cam, MARSH, "marsh", 8, P(tt(-0.45, 0, 1.15)), t, hb ? "stern" : "neutral", hb ? { wave: q(0.8, 12), finger: true, look: 0.3 } : { look: -0.3 });
      if (hb) { const u = q(clamp01((t - Q.humbug + 0.1) / 0.4), 16); this.fxAt(out, `hum${u}`, (p) => shoutDraw(p, u, "HUMBUG!", "#d62828"), TENT[0] - 0.15, 2.12, TENT[1] + 1.25, 0.66, 0.42, false, 560, 360); }
    }
    if (k === "offer") {
      const no = t > Q.no - 0.1;
      this.put(out, cam, BARNUM, "barnum", 10, P(tt(-0.55, 0, 0.95)), t, no ? "shock" : "grin", { prop: "cash", look: 0.5 });
      this.put(out, cam, HANNUM, "hannum", 9, P(tt(0.45, 0, 0.8)), t, no ? "stern" : "neutral", { look: -0.5, headTilt: q(no ? 0.1 * Math.sin(t * 16) : 0, 12) });
      if (t > Q.fifty2 - 0.2 && t < Q.no) { const u = q(clamp01((t - Q.fifty2 + 0.2) / 0.4), 16), tt2 = q(t, 20); this.fxAt(out, `money${u}_${tt2}`, (p) => moneyDraw(p, u, tt2), TENT[0] - 0.35, 2.05, TENT[1] + 1.05, 0.7, 0.28, false, 600, 240); }
      if (no) { const u = q(clamp01((t - Q.no + 0.1) / 0.35), 16); this.fxAt(out, `nope${u}`, (p) => shoutDraw(p, u, "NO!", "#d62828"), TENT[0] + 0.25, 2.12, TENT[1] + 0.95, 0.42, 0.27, false, 560, 360); }
    }
    if (k === "copy") {
      this.lie(out, cam, COPY, "copy", MUSEUM[0] + 1.5, 0.56 + 0.24 * GS, MUSEUM[1] - 1.95);
      this.put(out, cam, BARNUM, "barnum", 10, P(mu(-0.6, 0, 0.6)), t, "grin", { wave: q(0.8, 12), finger: true, look: 0.4 });
      if (t > Q.says - 0.15) { const u = q(clamp01((t - Q.says + 0.15) / 0.45), 16), sv = q(clamp01((t - Q.fake + 0.1) / 0.4), 12);
        this.fxAt(out, `fake${u}_${sv}`, (p) => fakeBubble(p, u, sv), MUSEUM[0] - 0.2, 2.25, MUSEUM[1] + 0.6, 0.6, 0.52, false, 560, 480); }
    }
    if (k === "line") {
      this.put(out, cam, BARNUM, "barnum", 10, P(sr(-0.55, 0.16, -0.75)), t, "laugh", { prop: "cash", look: 0.5 });
      [0, 1, 2, 3, 4, 5, 2, 0].forEach((v, i) =>   // the line out the door, along the pavement
        this.put(out, cam, TOWN[v], "q" + i, 30 + i, P(sr(1.45 + i * 0.62, 0.16, -0.05 + (i % 2) * 0.28)), t, i % 3 ? "smile" : "grin", { look: -0.6 }));
    }
    if (k === "empty") {
      this.put(out, cam, HANNUM, "hannum", 9, P(tt(-0.5, 0, 1.3)), t, "pained", { look: 0.4 });
      const kk = q((t * 0.5) % 1, 20); this.fxAt(out, `fly${kk}`, (p) => { const g = p.g; g.fillStyle = INK; g.beginPath(); g.arc(150 + 60 * Math.sin(kk * 25), 150 + 40 * Math.cos(kk * 17), 8, 0, 7); g.fill(); }, TENT[0] - 0.45, 2.1, TENT[1] + 1.25, 0.4, 0.4, false);
    }
    if (k === "court" || k === "swear") {
      const bang = k === "court" ? strike(14) : 0;
      this.put(out, cam, JUDGE, "judge", 11, P(co(0, 0.55, -3.3)), t, k === "swear" ? "stern" : t > Q.judge ? "stern" : "neutral", { prop: ["hammer", t > Q.judgesays - 0.2 && k === "court" ? bang : 0.1], look: k === "swear" ? 0.8 : 0 }, 1, false);
      if (k === "court") {
        this.put(out, cam, BARNUM, "barnum", 10, P(co(-0.7, 0, -1.15)), t, "grin", { look: 0.4 });
        this.put(out, cam, HANNUM, "hannum", 9, P(co(0.7, 0, -1.2)), t, "nervous", { look: -0.4 });
      } else {
        const sw = t > Q.swear - 0.2;
        this.put(out, cam, GIANT, "giantUp", 40, P(co(2.6, 0.3, -2.25)), t, "neutral", { blink: 1, wave: q(sw ? 0.9 : 0, 12) }, GS, false);
        if (t > Q.real + 0.3) { const kk = clamp01((t - Q.real - 0.3) / 0.9); this.fxAt(out, "sweat", (p) => sweatDraw(p), COURT[0] + 2.95, 2.75 - 0.16 * kk, COURT[1] - 2.2, 0.13, 0.17, false); }
      }
    }
  }
}
const OUTSIDE = new Set(["bury", "find", "line"]);
void V; void FPS; void SHOTS;
