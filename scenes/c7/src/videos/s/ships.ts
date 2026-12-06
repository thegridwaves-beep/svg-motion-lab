// Ships for "Why Warships Were Painted Like Zebras": a lofted battleship hull (smooth normals, so the ink pass only draws
// silhouettes and the waterline crease), superstructure, turrets, funnels and masts, all merged into one geometry per
// material in ship space. The paint is procedural in ship space (no UVs): battleship grey, or dazzle "zebra" stripes in
// slanted zones with a different angle per zone, plus a reveal front (uPaint) for the painting montages.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { V, lam, boxGeo } from "./build";
import { twoTone } from "./shade";
import { beamBetween } from "./bworld";
import { ctex } from "./paint";
import { NOINK } from "./ink";

export type Paint = { mode: { value: number }; paint: { value: number }; base: { value: THREE.Color }; grey: { value: THREE.Color }; seed: { value: number } };
export const newPaint = (mode: number, base: string, seed: number): Paint => ({
  mode: { value: mode }, paint: { value: 2 }, base: { value: new THREE.Color(base) }, grey: { value: new THREE.Color("#8e97a3") }, seed: { value: seed },
});

// zebra: black/white stripes, zone angle and period from a hash; AA by fwidth so stripes never shimmer
const PAINT_GLSL = /* glsl */ `
varying vec3 vOP; varying vec3 vON;
uniform float uMode, uPaint, uSeed; uniform vec3 uBase, uGrey;
float h1(float n) { return fract(sin(n * 12.9898 + uSeed * 7.31) * 43758.5453); }
vec3 shipCol() {
  vec3 n = normalize(vON);
  vec2 pp = abs(n.y) > 0.7 ? vOP.xz : (abs(n.x) > 0.7 ? vec2(vOP.z, vOP.y) : vOP.xy);
  float zone = floor((vOP.x + 0.55 * vOP.y + 80.0) / 10.5);
  float hz = h1(zone);
  float ang = hz < 0.2 ? 0.42 : hz < 0.4 ? 1.22 : hz < 0.6 ? -0.62 : hz < 0.8 ? 2.25 : -1.18;
  float per = mix(1.5, 2.5, h1(zone + 17.0));
  float d = dot(pp, vec2(cos(ang), sin(ang))) / per + h1(zone + 3.0);
  float e = abs(fract(d) - 0.5);
  float w = max(fwidth(d) * 0.9, 1e-4);
  float st = smoothstep(0.25 - w, 0.25 + w, e);
  vec3 zebra = mix(vec3(0.93, 0.94, 0.95), vec3(0.06, 0.065, 0.08), st);
  vec3 target = uMode > 0.5 ? zebra : uGrey;
  float front = (vOP.x + 30.0) / 60.0 + 0.035 * sin(vOP.y * 2.7 + vOP.z * 1.3) + 0.02 * sin(vOP.y * 9.0);
  float done = smoothstep(front - 0.012, front + 0.012, uPaint);   // uPaint 2 = fully painted, -1 = bare; 0..1 sweeps stern -> bow
  vec3 c = mix(uBase, target, done);
  if (vOP.y < 0.42 && vOP.y > -0.12 && abs(n.y) < 0.7) c = vec3(0.07, 0.07, 0.09);   // boot-topping band
  if (vOP.y <= -0.12) c = vec3(0.52, 0.14, 0.12);                                    // red anti-fouling below the waterline
  return c;
}`;
export const shipMat = (P: Paint) => {
  const m = twoTone(new THREE.MeshLambertMaterial({ color: 0xffffff }));
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    Object.assign(sh.uniforms, { uMode: P.mode, uPaint: P.paint, uBase: P.base, uGrey: P.grey, uSeed: P.seed });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying vec3 vON;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position; vON = normal;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + PAINT_GLSL)
      .replace("#include <map_fragment>", "diffuseColor.rgb = shipCol();");
  };
  m.customProgramCacheKey = () => "shipPaint3";
  return m;
};

// ---------------- hull ----------------
export type HullSpec = { L: number; B: number; D: number; F: number; bow: number };
/** half beam at the deck edge, s = 0 stern .. 1 bow */
const halfB = (s: number, Bh: number) => {
  let w = Bh;
  if (s < 0.14) w *= 0.64 + 0.36 * Math.sin((s / 0.14) * Math.PI / 2);
  if (s > 0.6) w *= Math.pow(Math.cos(((s - 0.6) / 0.4) * Math.PI / 2), 0.8);
  return Math.max(0, w);
};
export const deckY = (s: number, H: HullSpec) => H.F + 0.35 * (1 - s) ** 3 + (s > 0.55 ? H.bow * ((s - 0.55) / 0.45) ** 2 : 0);
/** hull side as one smooth U-shaped loft (starboard deck edge -> keel -> port deck edge) + the transom */
export const hullSide = (H: HullSpec, NS = 64, NJ = 10) => {
  const pos: number[] = [], idx: number[] = [], Bh = H.B / 2, ring = NJ * 2 + 2;
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, x = -H.L / 2 + s * H.L, wd = halfB(s, Bh), yd = deckY(s, H), keel = -H.D * (s > 0.9 ? 1 - 0.55 * ((s - 0.9) / 0.1) ** 2 : 1);
    for (let k = 0; k < ring; k++) {
      const j = k <= NJ ? k : ring - 1 - k, side = k <= NJ ? 1 : -1, t = j / NJ;
      const y = yd + (keel - yd) * t, w = wd * (1 - 0.42 * t ** 2.4) * (t > 0.92 ? 1 - (t - 0.92) / 0.08 * 0.85 : 1);
      pos.push(x, y, side * w);
    }
  }
  for (let i = 0; i < NS; i++) for (let k = 0; k < ring - 1; k++) {
    const a = i * ring + k, b = a + 1, c = a + ring, d = c + 1;
    idx.push(a, b, c, b, d, c);   // outward-facing (was inside-out)
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // transom: a fan at the stern section, facing -x
  const tp: number[] = [], s0 = 0, wd = halfB(s0, Bh), yd = deckY(s0, H), cy = (yd - H.D) / 2;
  const pts: [number, number][] = [];
  for (let k = 0; k < ring; k++) { const j = k <= NJ ? k : ring - 1 - k, side = k <= NJ ? 1 : -1, t = j / NJ; pts.push([side * wd * (1 - 0.42 * t ** 2.4) * (t > 0.92 ? 1 - (t - 0.92) / 0.08 * 0.85 : 1), yd + (-H.D - yd) * t]); }
  for (let k = 0; k < pts.length - 1; k++) tp.push(-H.L / 2, cy, 0, -H.L / 2, pts[k + 1][1], pts[k + 1][0], -H.L / 2, pts[k][1], pts[k][0]);
  tp.push(-H.L / 2, cy, 0, -H.L / 2, pts[0][1], pts[0][0], -H.L / 2, pts[pts.length - 1][1], pts[pts.length - 1][0]);
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.computeVertexNormals();
  return [g, tg];
};
/** the deck: a strip between the two deck edges, planked texture in u along the ship */
export const hullDeck = (H: HullSpec, NS = 64) => {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], Bh = H.B / 2;
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, x = -H.L / 2 + s * H.L, w = halfB(s, Bh) * 0.985, y = deckY(s, H) - 0.02;
    pos.push(x, y, w, x, y, -w); uv.push(x / 4, w / 4, x / 4, -w / 4);
  }
  for (let i = 0; i < NS; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }   // facing up
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
};
export const deckTex = () => ctex("shipDeck", 512, 512, (g, r) => {
  g.fillStyle = "#b99a6c"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) { g.fillStyle = `hsl(36, 32%, ${50 + r() * 8}%)`; g.fillRect(0, y + 2, 512, 28); g.fillStyle = "#6f5a40"; g.fillRect(0, y, 512, 2); }
  for (let k = 0; k < 40; k++) { g.fillStyle = "#6f5a40"; g.fillRect(Math.floor(r() * 512), Math.floor(r() * 16) * 32, 2, 32); }
});

const cyl = (r0: number, r1: number, h: number, seg = 20) => new THREE.CylinderGeometry(r0, r1, h, seg);
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);
/** a battleship (or a merchant steamer) in ship space: x = length (bow at +x), y = up, waterline at y = 0 */
export type ShipKind = "battleship" | "cargo";
export const buildShip = (kind: ShipKind, P: Paint) => {
  const H: HullSpec = kind === "battleship" ? { L: 56, B: 10, D: 3.2, F: 3.4, bow: 1.5 } : { L: 44, B: 8, D: 3, F: 3.2, bow: 1.4 };
  const g = new THREE.Group();
  const paint: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [];
  const [side, transom] = hullSide(H); paint.push(side, transom);
  const dy = (x: number) => deckY((x + H.L / 2) / H.L, H);
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => paint.push(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0, true));
  if (kind === "battleship") {
    const turret = (x: number, up: number, aft: boolean) => {
      const y = dy(x) + up;
      paint.push(at(cyl(2.3, 2.5, 0.9 + up, 24), x, y - (0.9 + up) / 2 + 0.45, 0));
      box(x - 2.2, x + 2.2, y + 0.45, y + 2.0, -2.0, 2.0);
      paint.push(at(new THREE.BoxGeometry(1.2, 1.0, 3.6), x + (aft ? -2.4 : 2.4), y + 1.15, 0));
      for (const z of [-0.75, 0.75]) { const gb = cyl(0.17, 0.22, 6.2, 12).rotateZ(Math.PI / 2); paint.push(at(gb, x + (aft ? -5.2 : 5.2), y + 1.2, z)); }
    };
    turret(15.5, 0, false); turret(9.0, 1.2, false); turret(-17.5, 0, true);
    const yb = dy(2);
    box(-0.5, 5.2, yb, yb + 3.0, -3.0, 3.0);                   // bridge block
    box(0.5, 4.5, yb + 3.0, yb + 4.6, -4.6, 4.6);              // bridge with wings
    box(1.3, 3.8, yb + 4.6, yb + 5.2, -2.0, 2.0);
    for (const [a, b] of [[[2.5, -1.2], [1.2, 0.9]], [[2.5, 1.2], [1.2, -0.9]]] as const) paint.push(beamBetween(V(a[0], yb + 5.2, a[1]), V(2.5, yb + 15, 0), 0.22));
    paint.push(beamBetween(V(0.4, yb + 5.2, 0), V(2.5, yb + 15, 0), 0.22));
    box(1.4, 3.6, yb + 15, yb + 16.6, -1.2, 1.2);              // spotting top
    paint.push(beamBetween(V(2.5, yb + 16.6, 0), V(2.5, yb + 19.5, 0), 0.08));
    for (const x of [-3.6, -8.6]) { const y = dy(x); paint.push(at(cyl(1.35, 1.45, 7.4, 22).rotateZ(0.08), x, y + 3.7, 0)); dark.push(at(cyl(1.38, 1.38, 0.7, 22).rotateZ(0.08), x - 0.3, y + 7.1, 0)); }
    box(-11, -1.5, dy(-6), dy(-6) + 1.6, -2.6, 2.6);           // casemate deckhouse between the funnels
    const xm = -12.6, ym = dy(xm);
    paint.push(beamBetween(V(xm, ym, 0), V(xm, ym + 16, 0), 0.2));
    paint.push(beamBetween(V(xm, ym + 11, -3), V(xm, ym + 11, 3), 0.08));
    box(-24, -21.4, dy(-23), dy(-23) + 1.2, -2.2, 2.2);        // aft deckhouse
  } else {
    const yb = dy(-8);
    box(-12.5, -3.5, yb, yb + 2.6, -3.0, 3.0);
    box(-10.5, -5.5, yb + 2.6, yb + 4.0, -3.4, 3.4);
    paint.push(at(cyl(1.25, 1.3, 7.5, 22), -8.5, yb + 4.0 + 3.75, 0)); dark.push(at(cyl(1.28, 1.28, 0.8, 22), -8.5, yb + 11.2, 0));
    for (const xm of [8, -17]) { const y = dy(xm); paint.push(beamBetween(V(xm, y, 0), V(xm, y + 13, 0), 0.18)); paint.push(beamBetween(V(xm, y + 2, 0), V(xm + (xm > 0 ? 7 : 6), y + 5.5, 0), 0.1)); }
    for (const x of [2, 13]) box(x - 2.2, x + 2.2, dy(x), dy(x) + 0.7, -2.6, 2.6);   // hatches
  }
  const pm = shipMat(P);
  const hull = new THREE.Mesh(mergeGeometries(paint.map((q) => (q.index ? q.toNonIndexed() : q)).map((q) => { q.deleteAttribute("uv"); return q; }), false), pm);
  hull.castShadow = true; hull.receiveShadow = true; g.add(hull);
  if (dark.length) { const dm = new THREE.Mesh(mergeGeometries(dark.map((q) => { q.deleteAttribute("uv"); return q; })), lam("funnelCap", () => ({ color: "#1d1b22" }))); dm.castShadow = true; g.add(dm); }
  const deckM = twoTone(new THREE.MeshLambertMaterial({ map: deckTex() }));
  const deck = new THREE.Mesh(hullDeck(H), deckM); deck.receiveShadow = true; g.add(deck);
  // ensign on the stern staff
  const ys = dy(-H.L / 2 + 0.6);
  const staff = new THREE.Mesh(beamBetween(V(-H.L / 2 + 0.6, ys, 0), V(-H.L / 2 + 0.6, ys + 4.2, 0), 0.06), lam("staff", () => ({ color: "#3a3d47" }))); g.add(staff);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4, 8, 1).translate(-1.2, 0, 0), new THREE.MeshLambertMaterial({ map: ensignTex(), side: THREE.DoubleSide }));
  flag.position.set(-H.L / 2 + 0.55, ys + 3.4, 0); g.add(flag);
  return { group: g, hull, flag, H, dy };
};
/** white ensign, simplified: red cross on white, union canton */
export const ensignTex = () => ctex("ensign", 256, 150, (g) => {
  g.fillStyle = "#f4f1ea"; g.fillRect(0, 0, 256, 150);
  g.fillStyle = "#c8282e"; g.fillRect(0, 62, 256, 26); g.fillRect(150, 0, 26, 150);
  g.fillStyle = "#1f2f6a"; g.fillRect(0, 0, 112, 62);
  g.strokeStyle = "#f4f1ea"; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 0); g.lineTo(112, 62); g.moveTo(112, 0); g.lineTo(0, 62); g.stroke();
  g.strokeStyle = "#c8282e"; g.lineWidth = 5; g.stroke();
  g.fillStyle = "#f4f1ea"; g.fillRect(46, 0, 20, 62); g.fillRect(0, 22, 112, 18);
  g.fillStyle = "#c8282e"; g.fillRect(50, 0, 12, 62); g.fillRect(0, 26, 112, 10);
});
/** wave the flag: bend the plane's vertices with a travelling sine (call per frame) */
export const waveFlag = (m: THREE.Mesh, t: number) => {
  const p = m.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = (i % 9) / 8 * -2.4; p.setZ(i, 0.18 * Math.sin(x * 2.4 + t * 7) * (-x / 2.4)); }
  p.needsUpdate = true;
};

// ---------------- U-boat ----------------
/** WWI U-boat: lathe pressure hull, deck casing, conning tower, deck gun, net cutter; periscope as its own mesh */
export const buildUboat = () => {
  const g = new THREE.Group(), L = 34;
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) { const s = i / 24, r = 1.9 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.08)), 0.55) + 0.05; prof.push(new THREE.Vector2(Math.max(0.05, r), -L / 2 + s * L)); }
  const hullG = new THREE.LatheGeometry(prof, 24).rotateZ(-Math.PI / 2);
  const M = lam("uboat", () => ({ color: "#5f6b64" })), Md = lam("uboatDark", () => ({ color: "#3a423e" }));
  const b: THREE.Mesh[] = [];
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const k = new THREE.Mesh(geo, m); k.castShadow = true; k.receiveShadow = true; g.add(k); b.push(k); return k; };
  add(hullG, M);
  add(boxGeo(V(-14, 1.2, -1.1), V(14.5, 2.2, 1.1), 0, true), M);            // deck casing
  add(new THREE.CylinderGeometry(1.5, 1.8, 3.2, 20).scale(1.5, 1, 0.75).translate(1, 3.6, 0), M);   // conning tower
  add(new THREE.CylinderGeometry(1.55, 1.55, 0.25, 20).scale(1.5, 1, 0.75).translate(1, 5.3, 0), Md);
  add(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 10).rotateZ(Math.PI / 2 - 0.15).translate(-6, 2.9, 0), Md);   // deck gun barrel
  add(new THREE.BoxGeometry(0.8, 0.8, 0.8).translate(-5, 2.6, 0), Md);
  add(beamBetween(V(16.5, 0.4, 0), V(3.5, 5.6, 0), 0.06), Md);              // net-cutter wire
  const scope = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 7, 10).translate(0, 3.5, 0), Md); tube.castShadow = true; scope.add(tube);
  // scope head: a fatter barrel with a domed top and a dark lens window facing the bow (+x)
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.62, 16).translate(0, 7.0, 0), Md); head.castShadow = true; scope.add(head);
  scope.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, 7.31, 0), Md));
  scope.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.17, 0.2).translate(0.155, 7.08, 0), lam("periLens", () => ({ color: "#0b0f14" }))));
  for (const y of [5.9, 6.4]) scope.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14).translate(0, y, 0), Md));
  scope.position.set(1.6, 2.0, 0); g.add(scope);
  return { group: g, scope, L };
};

// ---------------- torpedo ----------------
export const buildTorpedo = () => {
  const g = new THREE.Group();
  const prof: THREE.Vector2[] = [];
  const L = 5.2, R = 0.3;
  for (let i = 0; i <= 20; i++) {
    const s = i / 20; let r = R;
    if (s > 0.82) r = R * Math.sqrt(Math.max(0, 1 - ((s - 0.82) / 0.18) ** 2));
    if (s < 0.16) r = R * (0.35 + 0.65 * (s / 0.16));
    prof.push(new THREE.Vector2(Math.max(0.01, r), -L / 2 + s * L));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 18).rotateZ(-Math.PI / 2), lam("torpedo", () => ({ color: "#8f969d" })));
  const nose = new THREE.Mesh(new THREE.SphereGeometry(R * 1.01, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(0.95, 1, 1).translate(L / 2 - 0.95, 0, 0), lam("brass", () => ({ color: "#c9a24a" })));
  g.add(body, nose);
  for (const a of [0, Math.PI / 2]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 1.0).rotateX(a).translate(-L / 2 + 0.5, 0, 0), lam("torpedoFin", () => ({ color: "#5a6068" }))); g.add(f); }
  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.12).translate(-L / 2 - 0.08, 0, 0), lam("brass", () => ({ color: "#c9a24a" })));
  g.add(prop);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return { group: g, prop, L };
};

// ---------------- sea markings for the top-down explainer (flat, unlit, no ink) ----------------
const flatMat = (map: THREE.Texture, op = 1) => { const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: op, toneMapped: false }); return m; };
export const dashTex = (col: string) => ctex("dash" + col, 256, 64, (g) => {
  g.clearRect(0, 0, 256, 64); g.lineCap = "round";
  g.strokeStyle = "#1d1b22"; g.lineWidth = 34; g.beginPath(); g.moveTo(30, 32); g.lineTo(120, 32); g.stroke();
  g.strokeStyle = col; g.lineWidth = 22; g.beginPath(); g.moveTo(30, 32); g.lineTo(120, 32); g.stroke();
});
export const arrowTex = (col: string) => ctex("arrow" + col, 512, 256, (g) => {
  g.clearRect(0, 0, 512, 256);
  const pts: [number, number][] = [[20, 98], [330, 98], [330, 34], [492, 128], [330, 222], [330, 158], [20, 158]];
  g.lineJoin = "round"; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = col; g.fill(); g.lineWidth = 16; g.strokeStyle = "#1d1b22"; g.stroke();
});
export const xTex = () => ctex("xmark", 256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); g.lineCap = "round";
  for (const [w, c] of [[64, "#1d1b22"], [40, "#ff4b3e"]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(50, 50); g.lineTo(206, 206); g.moveTo(206, 50); g.lineTo(50, 206); g.stroke(); }
});
/** a ship seen from above, as a dashed white outline: the ship the captain THOUGHT he was aiming at */
export const ghostTex = () => ctex("ghostShip", 1024, 256, (g) => {
  g.clearRect(0, 0, 1024, 256);
  const path = () => { g.beginPath(); g.moveTo(60, 70); g.lineTo(700, 62); g.quadraticCurveTo(960, 80, 1000, 128); g.quadraticCurveTo(960, 176, 700, 194); g.lineTo(60, 186); g.quadraticCurveTo(30, 128, 60, 70); g.closePath(); };
  path(); g.fillStyle = "rgba(255,255,255,0.16)"; g.fill();
  g.setLineDash([46, 30]); g.lineCap = "round";
  path(); g.lineWidth = 26; g.strokeStyle = "#1d1b22"; g.stroke();
  path(); g.lineWidth = 14; g.strokeStyle = "#ffffff"; g.stroke();
});
/** a flat marker mesh lying on the sea (y up), length along +x */
export const marker = (tex: THREE.Texture, w: number, h: number, op = 1) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), flatMat(tex, op));
  m.layers.set(NOINK); m.renderOrder = 5; m.frustumCulled = false; return m;
};
