// Sets for "the Cardiff Giant" (1869): a sculptor's studio, a farm with a pit, a church, the exhibit tent, Barnum's museum,
// a New York street and a courtroom.
// Every interior is a separate box far from the others; each is merged per material (Batch).
import * as THREE from "three";
import { Batch, V, lam, boxGeo, house } from "./build";
import { ctex, planksHD, cobbleHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { FARM, STREET, STUDIO, CHURCH, TENT, MUSEUM, COURT } from "./story";

const at = (X: number, Z: number) => (x: number, y: number, z: number) => V(X + x, y, Z + z);
const tilesTex = (key: string, a: string, b: string, n = 8) => ctex(key, 256, 256, (g) => {
  const s = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s); }
  g.strokeStyle = "rgba(60,70,70,0.35)"; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(256, i * s); g.stroke(); }
});
const wallTiles = () => ctex("wallTiles", 256, 256, (g) => {
  g.fillStyle = "#cfe3da"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "rgba(70,100,90,0.45)"; g.lineWidth = 3;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); }
});
const cabinetTex = () => ctex("cabinetGlass", 256, 512, (g) => {
  g.fillStyle = "#dbe8ea"; g.fillRect(0, 0, 256, 512);
  for (const y of [120, 250, 380]) { g.fillStyle = "#b9c7ca"; g.fillRect(0, y, 256, 10); }
  g.strokeStyle = "#5a6a72"; g.lineWidth = 6;
  const tool = (x: number, y: number, h: number) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke(); };
  for (let i = 0; i < 9; i++) tool(24 + i * 25, 118, 50 + (i % 3) * 18);
  for (let i = 0; i < 6; i++) { g.fillStyle = ["#9ec7a8", "#d8b06a", "#a8c4e0"][i % 3]; g.fillRect(20 + i * 38, 190, 26, 58); g.strokeRect(20 + i * 38, 190, 26, 58); }
  g.strokeStyle = "#8a5a34"; g.lineWidth = 8; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(50 + i * 52, 340, 18, 22, 0, 0, 7); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.moveTo(30, 0); g.lineTo(80, 0); g.lineTo(10, 512); g.lineTo(-40, 512); g.fill();
});
export const boardTex = () => ctex("chalkboard", 512, 384, (g) => {
  g.fillStyle = "#2f4a3c"; g.fillRect(0, 0, 512, 384); g.strokeStyle = "#7a5a3a"; g.lineWidth = 22; g.strokeRect(0, 0, 512, 384);
  g.fillStyle = "rgba(255,255,255,0.06)"; for (let i = 0; i < 40; i++) g.fillRect((i * 137) % 480, (i * 91) % 350, 60, 6);
});
const facadeTex = (key: string, wall: string, cols: number, rows: number, sign?: string) => ctex(key, 1024, 512, (g) => {
  g.fillStyle = wall; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(80,30,20,0.25)"; g.lineWidth = 2; for (let y = 0; y < 512; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  const cw = 1024 / cols, rh = 512 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = i * cw + cw * 0.25, y = j * rh + rh * 0.22, w = cw * 0.5, h = rh * 0.6;
    g.fillStyle = "#f1e6cf"; g.fillRect(x - 6, y - 6, w + 12, h + 12);
    g.fillStyle = "#3a4a5e"; g.fillRect(x, y, w, h); g.fillStyle = "#6f86a0"; g.fillRect(x + 4, y + 4, w * 0.4, h * 0.35);
    g.strokeStyle = "#f1e6cf"; g.lineWidth = 5; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
  }
  if (sign) { g.fillStyle = "#f4ecd8"; g.fillRect(312, 8, 400, 52); g.fillStyle = "#3a2a1e"; g.font = "bold 38px serif"; g.textAlign = "center"; g.fillText(sign, 512, 48); }
});

/** a plain box room: floor, four walls (lower/upper materials), ceiling; door hole on the -x wall (z0..z1, height dh) */
const room = (b: Batch, o: (x: number, y: number, z: number) => THREE.Vector3, w: number, d: number, h: number, lo: THREE.Material, hi: THREE.Material,
  floor: THREE.Material, door?: [number, number, number], split = 1.3, ft = 2.4, wt = 1.6) => {
  b.add(boxGeo(o(-w / 2, -0.2, -d / 2), o(w / 2, 0, d / 2), ft), floor);
  const seg = (a: THREE.Vector3, c: THREE.Vector3) => {
    if (a.y < split) b.add(boxGeo(a, V(c.x, Math.min(c.y, split), c.z), wt), lo);
    if (c.y > split) b.add(boxGeo(V(a.x, Math.max(a.y, split), a.z), c, wt), hi);
  };
  seg(o(-w / 2, 0, -d / 2 - 0.2), o(w / 2, h, -d / 2));            // back
  seg(o(-w / 2, 0, d / 2), o(w / 2, h, d / 2 + 0.2));              // front (behind cameras)
  seg(o(w / 2, 0, -d / 2), o(w / 2 + 0.2, h, d / 2));              // right
  if (door) {                                                       // left with a door hole
    const [z0, z1, dh] = door;
    seg(o(-w / 2 - 0.2, 0, -d / 2), o(-w / 2, h, z0)); seg(o(-w / 2 - 0.2, 0, z1), o(-w / 2, h, d / 2)); seg(o(-w / 2 - 0.2, dh, z0), o(-w / 2, h, z1));
  } else seg(o(-w / 2 - 0.2, 0, -d / 2), o(-w / 2, h, d / 2));
};
const ceiling = (root: THREE.Object3D, o: (x: number, y: number, z: number) => THREE.Vector3, w: number, d: number, h: number, col: string) => {
  const c = new THREE.Mesh(boxGeo(o(-w / 2 - 0.2, h, -d / 2 - 0.2), o(w / 2 + 0.2, h + 0.2, d / 2 + 0.2)), lam("ceil" + col, () => ({ color: col }))); c.receiveShadow = true; root.add(c);
};
const windowTex = () => ctex("hospWindow", 512, 640, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, "#86b6e6"); gr.addColorStop(1, "#d6e8f4"); g.fillStyle = gr; g.fillRect(0, 0, 512, 640);
  g.fillStyle = "#6f9a5a"; g.beginPath(); g.ellipse(120, 560, 160, 120, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(400, 590, 180, 110, 0, 0, 7); g.fill();
  g.fillStyle = "#f7f8fb"; for (const [x, y, r] of [[130, 140, 40], [180, 130, 52], [230, 145, 36]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
});
const win = (root: THREE.Object3D, p: THREE.Vector3, w: number, h: number, ry = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: windowTex() })); m.position.copy(p); m.rotation.y = ry; m.layers.set(NOINK); root.add(m);
};

// ---------------- offices (chief, Sauerbruch, the village clinic) ----------------
export const buildOffice = (root: THREE.Object3D, origin: [number, number], style: { lo: string; hi: string; desk: string; big: boolean; board?: boolean; phone?: boolean; window?: boolean; noDesk?: boolean }) => {
  const [X, Z] = origin, o = at(X, Z), b = new Batch(), sh = new Batch(), w = style.big ? 10 : 6, d = style.big ? 8 : 6;
  room(sh, o, w, d, style.big ? 4.4 : 3.2, lam("ofLo" + style.lo, () => ({ color: style.lo })), lam("ofHi" + style.hi, () => ({ color: style.hi })), lam("ofFloor", () => ({ map: planksHD() })), [-1.1, 1.1, 2.5]);
  if (style.window !== false) { b.add(boxGeo(o(-1.3, 1.4, -d / 2 - 0.05), o(1.3, 3.0, -d / 2 + 0.02)), lam("winFrame", () => ({ color: "#f4f1ea" }))); win(root, o(0, 2.2, -d / 2 + 0.04), 2.4, 1.4); }
  const desk = lam("desk" + style.desk, () => ({ color: style.desk }));
  if (!style.noDesk) {
  b.add(boxGeo(o(-1.2, 0.72, -1.6), o(1.2, 0.8, -0.6)), desk);
  b.add(boxGeo(o(-1.15, 0, -1.55), o(-0.7, 0.72, -0.65)), desk); b.add(boxGeo(o(0.7, 0, -1.55), o(1.15, 0.72, -0.65)), desk);
  b.add(boxGeo(o(-0.3, 0.45, -2.4), o(0.3, 0.52, -1.9)), lam("ofChair", () => ({ color: "#5a2e2a" })));
  b.add(boxGeo(o(-0.3, 0.52, -2.45), o(0.3, 1.3, -2.38)), lam("ofChair", () => ({ color: "#5a2e2a" })));
  b.add(boxGeo(o(-0.9, 0.8, -1.3), o(-0.4, 0.84, -0.9)), lam("paper", () => ({ color: "#f4f1ea" })));
  }
  if (style.big && style.board !== false) {   // bookcases and a chalkboard
    for (const x of [-4.5, -3.1]) b.add(boxGeo(o(x, 0, -d / 2 + 0.05), o(x + 1.2, 3.2, -d / 2 + 0.5)), lam("shelf", () => ({ color: "#4a3020" })));
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), twoTone(new THREE.MeshLambertMaterial({ map: boardTex() })));
    board.position.copy(o(3.3, 2.1, -d / 2 + 0.06)); root.add(board);
  }
  b.build(root); sh.build(root, false); ceiling(root, o, w, d, style.big ? 4.4 : 3.2, "#a89a80");
  // corridor stub beyond the door
  const cb = new Batch(), hall = lam("corrWall", () => ({ color: "#d8d2bf" }));
  cb.add(boxGeo(o(-w / 2 - 6, -0.2, -1.6), o(-w / 2, 0, 1.6), 2.4), lam("ofFloor", () => ({ map: planksHD() })));
  for (const z of [-1.8, 1.6]) cb.add(boxGeo(o(-w / 2 - 6, 0, z), o(-w / 2 - 0.2, 3, z + 0.2)), hall);
  cb.add(boxGeo(o(-w / 2 - 6.2, 0, -1.8), o(-w / 2 - 6, 3, 1.8)), hall); cb.add(boxGeo(o(-w / 2 - 6, 2.9, -1.8), o(-w / 2 - 0.2, 3.1, 1.8)), hall);
  cb.build(root);
  const door = new THREE.Group();
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.45, 2.2).translate(0, 1.22, 1.1), twoTone(new THREE.MeshLambertMaterial({ color: "#5a3424" })));
  leaf.castShadow = true; door.add(leaf); door.position.copy(o(-w / 2 - 0.1, 0, -1.1)); root.add(door);
  // candlestick telephone on the desk
  const ph = new THREE.Group();
  ph.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 14).translate(0, 0.02, 0), twoTone(new THREE.MeshLambertMaterial({ color: "#1d1b22" }))));
  ph.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 10).translate(0, 0.2, 0), twoTone(new THREE.MeshLambertMaterial({ color: "#1d1b22" }))));
  ph.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.08, 12).translate(0, 0.38, 0.03), twoTone(new THREE.MeshLambertMaterial({ color: "#1d1b22" }))));
  ph.position.copy(o(0.75, 0.8, -1.25)); ph.visible = !!style.phone; root.add(ph);
  return { o, door, phone: ph, w, d };
};


const M = (key: string, color: string) => lam(key, () => ({ color }));
const plaque = (root: THREE.Object3D, key: string, text: string, p: THREE.Vector3, w: number, h: number, bg = "#d9b04a", fg = "#3a2a10", ry = 0, font = 64) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), twoTone(new THREE.MeshLambertMaterial({ map: ctex(key, 512, Math.round(512 * h / w), (g) => {
    const H2 = Math.round(512 * h / w); g.fillStyle = bg; g.fillRect(0, 0, 512, H2); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(5, 5, 502, H2 - 10);
    g.fillStyle = fg; g.font = `bold ${font}px serif`; g.textAlign = "center"; g.textBaseline = "middle";
    text.split("\n").forEach((ln, i, a) => g.fillText(ln, 256, H2 / 2 + (i - (a.length - 1) / 2) * font * 1.1));
  }) })));
  m.position.copy(p); m.rotation.y = ry; root.add(m); return m;
};


/** a dug pit: dark hole with dirt banks (top of the hole at y 0.02) */
const pit = (b: Batch, o: (x: number, y: number, z: number) => THREE.Vector3, w: number, d: number, bank = true) => {
  b.add(boxGeo(o(-w / 2, 0, -d / 2), o(w / 2, 0.025, d / 2)), M("pitDark", "#3a2a1e"));
  if (bank) for (const [x0, z0, x1, z1] of [[-w / 2 - 0.35, -d / 2 - 0.35, w / 2 + 0.35, -d / 2], [-w / 2 - 0.35, d / 2, w / 2 + 0.35, d / 2 + 0.3], [-w / 2 - 0.35, -d / 2, -w / 2, d / 2], [w / 2, -d / 2, w / 2 + 0.35, d / 2]])
    b.add(boxGeo(o(x0, 0, z0), o(x1, 0.16, z1)), M("dirtBank", "#7a5a3a"));
};
// ---------------- the sculptor's studio in Chicago: stone dust, a block, tools ----------------
export const buildStudio = (root: THREE.Object3D) => {
  const r = buildOffice(root, STUDIO, { lo: "#6a645a", hi: "#b8b0a0", desk: "#6a645a", big: true, board: false, noDesk: true });
  const o = r.o, b = new Batch();
  b.add(boxGeo(o(-1.9, 0, -1.2), o(1.9, 0.45, -0.3)), M("slab", "#8a8478"));
  for (const [x, z, s] of [[-3.6, -2.8, 0.9], [3.4, -3.0, 1.1], [-4.2, -1.0, 0.6]] as const) b.add(boxGeo(o(x - s / 2, 0, z - s / 2), o(x + s / 2, s, z + s / 2)), M("block", "#a8a294"));
  b.build(root); return r;
};
// ---------------- the church: white walls, pews, a pulpit ----------------
export const buildChurch = (root: THREE.Object3D) => {
  const r = buildOffice(root, CHURCH, { lo: "#7a5a3a", hi: "#ece6d6", desk: "#5a3a24", big: true, board: false, noDesk: true, window: false });
  const o = r.o, b = new Batch(), wood = M("pew", "#6b4a2e");
  for (const z of [0.6, 1.8, 3.0]) for (const x of [-2.6, 2.6]) { b.add(boxGeo(o(x - 1.6, 0.42, z - 0.25), o(x + 1.6, 0.5, z + 0.25)), wood); b.add(boxGeo(o(x - 1.6, 0.5, z + 0.18), o(x + 1.6, 1.0, z + 0.26)), wood); }
  b.add(boxGeo(o(-0.7, 0, -2.4), o(0.7, 1.15, -1.7)), M("pulpit", "#5a3a24"));
  b.add(boxGeo(o(-0.8, 1.15, -2.5), o(0.8, 1.22, -1.6)), M("pulpitTop", "#7a5a3a"));
  b.add(boxGeo(o(-2.2, 0, -4.0), o(2.2, 0.35, -2.6)), M("step", "#8a6a4a"));
  b.build(root);
  const glass = plaque(root, "stainedGlass", "", o(0, 2.9, -3.96), 1.6, 2.4, "#3b6fc4", "#d9b04a");
  void glass;
  plaque(root, "cross", "+", o(-2.8, 2.6, -3.96), 0.6, 0.8, "#ece6d6", "#7a5a3a", 0, 120);
  return r;
};
// ---------------- the exhibit tent: striped canvas, the pit with the giant, a rope ----------------
export const buildTent = (root: THREE.Object3D) => {
  const r = buildOffice(root, TENT, { lo: "#c0353a", hi: "#f2e8d0", desk: "#6b4a2e", big: true, board: false, noDesk: true, window: false });
  const o = r.o, b = new Batch(), brass = M("brassT", "#8a6a3a"), rope = M("ropeT", "#c9a86a");
  pit(b, o, 3.6, 1.4);
  const posts = [-2.4, -0.8, 0.8, 2.4];
  for (const x of posts) b.add(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 8).translate(TENT[0] + x, 0.5, TENT[1] + 0.6), brass);
  b.add(boxGeo(o(-2.4, 0.86, 0.58), o(2.4, 0.9, 0.62)), rope);
  b.add(boxGeo(o(1.8, 0, 1.3), o(2.7, 1.0, 1.8)), M("booth", "#6b4a2e"));
  b.build(root);
  plaque(root, "tentSign", "THE GIANT\n50 CENTS", o(2.25, 0.62, 1.82), 0.85, 0.5, "#f4ecd8", "#7a1f24", 0, 56);
  return r;
};
// ---------------- Barnum's museum: red walls, a pedestal, a velvet rope ----------------
export const buildMuseum = (root: THREE.Object3D) => {
  const r = buildOffice(root, MUSEUM, { lo: "#3a1a22", hi: "#6b2a34", desk: "#3a1a22", big: true, board: false, window: false, noDesk: true });
  const o = r.o, b = new Batch(), brass = M("brass", "#d9b04a"), vel = M("velvet", "#a3162b");
  b.add(boxGeo(o(-2.0, 0, -2.6), o(2.0, 0.5, -1.3)), M("pedestal", "#e6dcc8"));
  b.add(boxGeo(o(-2.1, 0.5, -2.7), o(2.1, 0.56, -1.2)), M("pedTop", "#c9bfa8"));
  const posts = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
  for (const x of posts) { b.add(new THREE.CylinderGeometry(0.035, 0.05, 0.95, 10).translate(MUSEUM[0] + x, 0.475, MUSEUM[1] - 0.5), brass); b.add(new THREE.SphereGeometry(0.06, 10, 8).translate(MUSEUM[0] + x, 0.97, MUSEUM[1] - 0.5), brass); }
  for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) {
    const x0 = posts[i] + (k / 6), x1 = posts[i] + ((k + 1) / 6), y = (x: number) => 0.9 - 0.16 * Math.sin(Math.PI * (x - posts[i]));
    b.add(boxGeo(o(x0, Math.min(y(x0), y(x1)) - 0.025, -0.52), o(x1, Math.max(y(x0), y(x1)) + 0.025, -0.48)), vel);
  }
  b.build(root);
  plaque(root, "realGiant", "THE REAL GIANT", o(0, 0.27, -1.29), 1.6, 0.36, "#d9b04a", "#3a2a10", 0, 52);
  plaque(root, "barnumBanner", "BARNUM'S", o(0, 3.3, -3.95), 3.2, 0.9, "#d9b04a", "#7a1f24", 0, 96);
  return r;
};
// ---------------- the courtroom: the bench, the witness stand ----------------
export const buildCourt = (root: THREE.Object3D) => {
  const r = buildOffice(root, COURT, { lo: "#4a3020", hi: "#d9cdb0", desk: "#3e2418", big: true, board: false, noDesk: true });
  const o = r.o, b = new Batch(), wood = M("benchW", "#4a2a18"), wood2 = M("benchW2", "#6b4430");
  b.add(boxGeo(o(-1.3, 0, -2.9), o(1.3, 1.45, -2.1)), wood);              // the judge's bench (he stands on a riser behind it)
  b.add(boxGeo(o(-1.4, 1.45, -3.0), o(1.4, 1.52, -2.0)), wood2);
  b.add(boxGeo(o(-1.3, 0, -3.9), o(1.3, 0.55, -2.9)), wood2);
  b.add(boxGeo(o(1.9, 0, -1.9), o(3.3, 1.1, -1.7)), wood);               // the witness stand front panel
  b.add(boxGeo(o(1.9, 1.1, -1.95), o(3.3, 1.16, -1.65)), wood2);
  b.add(boxGeo(o(1.9, 0, -2.6), o(3.3, 0.3, -1.9)), wood2);
  for (const x of [-3.2, -1.6]) b.add(boxGeo(o(x - 0.7, 0.42, 0.6), o(x + 0.7, 0.9, 1.0)), wood2);
  b.build(root);
  return r;
};

// ---------------- exteriors: the Newell farm, and a New York street outside Barnum's ----------------
export const buildOutside = (root: THREE.Object3D) => {
  const b = new Batch();
  const grass = M("grassG", "#7aa65a");
  const [FX, FZ] = FARM, fo = at(FX, FZ);
  b.add(boxGeo(V(FX - 400, -1, FZ - 400), V(FX + 400, 0, FZ + 400), 0, false), grass);
  pit(b, fo, 3.6, 1.4);
  house(b, FX - 9, FZ - 14, 0.3, 8, 7, 6, 3, 0);                            // the farmhouse
  b.add(boxGeo(V(FX + 4, 0, FZ - 16), V(FX + 12, 6.5, FZ - 9)), M("barn", "#9a2e26"));
  b.add(new THREE.ConeGeometry(6.0, 3.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.82).translate(FX + 8, 8.1, FZ - 12.5), M("barnRoof", "#5a4a42"));
  for (let i = -10; i <= 10; i++) b.add(boxGeo(V(FX + i * 2 - 0.06, 0, FZ - 6.06), V(FX + i * 2 + 0.06, 1.1, FZ - 5.94)), M("fence", "#8a6a4a"));
  b.add(boxGeo(V(FX - 20, 0.75, FZ - 6.04), V(FX + 20, 0.85, FZ - 5.96)), M("fence", "#8a6a4a"));
  for (const [x, z] of [[-14, -20], [16, -22], [-22, -8], [20, -6]]) {
    b.add(new THREE.CylinderGeometry(0.3, 0.4, 4, 8).translate(FX + x, 2, FZ + z), M("trunkT", "#6b4430"));
    b.add(new THREE.SphereGeometry(3.0, 14, 10).translate(FX + x, 5.6, FZ + z), M("crownT", "#5f9a48"));
  }
  b.add(boxGeo(V(FX + 2.6, 0, FZ - 0.3), V(FX + 3.4, 0.9, FZ + 0.3)), M("dirtPile", "#7a5a3a"));
  // a New York street: tall houses, Barnum's museum with a banner
  const [SX, SZ] = STREET;
  b.add(boxGeo(V(SX - 300, -1, SZ - 300), V(SX + 300, 0, SZ + 300), 0, false), grass);
  b.add(boxGeo(V(SX - 80, 0, SZ - 1.5), V(SX + 80, 0.02, SZ + 13.5), 6), lam("street", () => ({ map: cobbleHD() })));
  b.add(boxGeo(V(SX - 80, 0.02, SZ - 1.5), V(SX + 80, 0.16, SZ + 0.8)), M("pave", "#b8ab98"));
  for (let i = -6; i <= 6; i++) if (i !== 0) house(b, SX + i * 10, SZ - 5.5, 0, 9.6, 8, 10 + ((i * 7 + 20) % 3), i + 20, 0);
  b.add(boxGeo(V(SX - 5, 0, SZ - 9.5), V(SX + 5, 13, SZ - 1.5)), M("museumWall", "#e8dcc4"));
  b.add(boxGeo(V(SX - 1.2, 0, SZ - 1.55), V(SX + 1.2, 2.8, SZ - 1.45)), M("museumDoor", "#5a2a1a"));
  b.build(root);
  plaque(root, "barnumSign", "BARNUM'S MUSEUM", V(SX, 4.0, SZ - 1.44), 5.2, 1.0, "#c0353a", "#f4ecd8", 0, 50);
  plaque(root, "giantPoster", "SEE THE\nGIANT!", V(SX + 3.0, 2.0, SZ - 1.44), 1.4, 1.6, "#f4ecd8", "#7a1f24", 0, 72);
};
