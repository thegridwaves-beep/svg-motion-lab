// Sets for "the Captain of Köpenick" (1906): a secondhand shop, a cobbler's workshop, a Berlin street, the Köpenick town
// the chief's office, Sauerbruch's office in Berlin, a small-town clinic, the hospital and village exteriors.
// Every interior is a separate box far from the others; each is merged per material (Batch).
import * as THREE from "three";
import { Batch, V, lam, boxGeo, house } from "./build";
import { ctex, planksHD, cobbleHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { HALL, STREET, SHOP, WORK, MAYOR, PALACE, MUSEUM, CELL } from "./story";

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

// ---------------- the secondhand shop: racks of old clothes, a mirror, a counter ----------------
export const buildShop = (root: THREE.Object3D) => {
  const r = buildOffice(root, SHOP, { lo: "#5a4632", hi: "#b89a72", desk: "#6b4a2e", big: false });
  const o = r.o, b = new Batch(), rail = M("rail", "#3a3a40");
  b.add(boxGeo(o(-2.75, 1.85, -2.2), o(-2.65, 1.9, 1.2)), rail);
  for (const z of [-2.2, 1.2]) b.add(boxGeo(o(-2.75, 0, z - 0.03), o(-2.69, 1.9, z + 0.03)), rail);
  const cols = ["#6b3a3a", "#3a4a6b", "#5a6b3a", "#2c3e6b", "#7a5a3a", "#4a4a4a", "#8a6a3a", "#3a5a5a"];
  cols.forEach((c, i) => b.add(boxGeo(o(-2.82, 0.85 + (i % 3) * 0.08, -2.0 + i * 0.4), o(-2.58, 1.82, -1.72 + i * 0.4)), M("cloth" + c, c)));
  b.add(boxGeo(o(-2.7, 1.85, -2.6), o(-1.3, 1.9, -2.55)), rail);   // a second rail against the back wall, coats facing the room
  for (const x of [-2.7, -1.3]) b.add(boxGeo(o(x - 0.03, 0, -2.6), o(x + 0.03, 1.9, -2.55)), rail);
  ["#2c3e6b", "#6b3a3a", "#5a6b3a", "#7a5a3a", "#3a4a6b"].forEach((c, i) => b.add(boxGeo(o(-2.62 + i * 0.27, 0.9 + (i % 2) * 0.1, -2.58 + i * 0.07), o(-2.3 + i * 0.27, 1.82, -2.5 + i * 0.07)), M("cloth" + c, c)));
  // hat shelf on the back wall, a mirror on the right wall
  b.add(boxGeo(o(1.2, 2.0, -2.98), o(2.8, 2.05, -2.7)), M("shelfS", "#4a3020"));
  [["#2e2a36", 1.45], ["#6b4a2e", 1.9], ["#2c3e6b", 2.4]].forEach(([c, x]) => b.add(new THREE.CylinderGeometry(0.16, 0.18, 0.2, 14).translate(SHOP[0] + (x as number), 2.15, SHOP[1] - 2.84), M("hatS" + c, c as string)));
  b.add(boxGeo(o(2.92, 0.3, -0.3), o(2.98, 2.3, 0.9)), M("mirrorFrame", "#8a6a3a"));
  b.build(root);
  const mir = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.8), new THREE.MeshBasicMaterial({ color: "#cfe2ea" })); mir.rotation.y = -Math.PI / 2; mir.position.copy(o(2.91, 1.3, 0.3)); mir.layers.set(NOINK); root.add(mir);
  return r;
};
// ---------------- the cobbler's corner: a bench, shoes on the shelves ----------------
export const buildWork = (root: THREE.Object3D) => {
  const r = buildOffice(root, WORK, { lo: "#4a3a2c", hi: "#9a8466", desk: "#5a3e26", big: false });
  const o = r.o, b = new Batch();
  for (const y of [1.3, 1.8, 2.3]) {
    b.add(boxGeo(o(-2.6, y, -2.98), o(-0.6, y + 0.05, -2.7)), M("shelfS", "#4a3020"));
    for (let i = 0; i < 5; i++) b.add(boxGeo(o(-2.5 + i * 0.38, y + 0.05, -2.92), o(-2.22 + i * 0.38, y + 0.2, -2.76)), M("shoe" + (i % 3), ["#2a2022", "#6b3a22", "#3a2a1a"][i % 3]));
  }
  b.add(boxGeo(o(-0.25, 0.8, -1.2), o(0.15, 0.95, -1.05)), M("shoe1", "#6b3a22"));
  b.build(root);
  return r;
};
// ---------------- the mayor's office in the Köpenick town hall: a green strongbox on the desk ----------------
export const buildMayor = (root: THREE.Object3D) => {
  const r = buildOffice(root, MAYOR, { lo: "#3e4a3a", hi: "#cfc3a0", desk: "#3e2418", big: true, board: false });
  const o = r.o, b = new Batch();
  b.add(boxGeo(o(0.35, 0.8, -1.35), o(0.95, 1.12, -0.95)), M("strongbox", "#3f6b4e"));
  b.add(boxGeo(o(0.6, 0.9, -0.95), o(0.7, 1.0, -0.93)), M("lockS", "#d9b04a"));
  for (const x of [-4.5, -3.1]) b.add(boxGeo(o(x, 0, -3.95), o(x + 1.2, 3.2, -3.5)), M("shelf", "#4a3020"));
  b.add(boxGeo(o(2.4, 1.5, -3.98), o(4.0, 3.3, -3.92)), M("frameGold", "#c9a24a"));
  b.build(root);
  plaque(root, "mayorPortrait", "", o(3.2, 2.4, -3.9), 1.4, 1.6, "#6b5a4a", "#3a2a1a");
  return r;
};
// ---------------- the palace: red walls, gold frames ----------------
export const buildPalace = (root: THREE.Object3D) => {
  const r = buildOffice(root, PALACE, { lo: "#6b1f24", hi: "#b8433f", desk: "#5a2a1a", big: true, board: false });
  const o = r.o, b = new Batch(), gold = M("gold", "#d9b04a");
  for (const x of [-3.2, 3.2]) { b.add(boxGeo(o(x - 0.9, 1.4, -3.98), o(x + 0.9, 3.6, -3.92)), gold); }
  b.add(boxGeo(o(-5, 1.2, -3.99), o(5, 1.3, -3.9)), gold);
  b.build(root);
  plaque(root, "palaceArt1", "", o(-3.2, 2.5, -3.9), 1.5, 1.9, "#3a5a7a", "#d9b04a");
  plaque(root, "palaceArt2", "", o(3.2, 2.5, -3.9), 1.5, 1.9, "#5a7a4a", "#d9b04a");
  return r;
};
// ---------------- the wax museum: a pedestal behind a velvet rope ----------------
export const buildMuseum = (root: THREE.Object3D) => {
  const r = buildOffice(root, MUSEUM, { lo: "#3a1a22", hi: "#6b2a34", desk: "#3a1a22", big: true, board: false, window: false });
  const o = r.o, b = new Batch(), brass = M("brass", "#d9b04a"), vel = M("velvet", "#a3162b");
  b.add(boxGeo(o(-0.8, 0, -2.6), o(0.8, 0.5, -1.6)), M("pedestal", "#e6dcc8"));
  b.add(boxGeo(o(-0.9, 0.5, -2.7), o(0.9, 0.56, -1.5)), M("pedTop", "#c9bfa8"));
  const posts = [-1.5, -0.5, 0.5, 1.5];
  for (const x of posts) { b.add(new THREE.CylinderGeometry(0.035, 0.05, 0.95, 10).translate(MUSEUM[0] + x, 0.475, MUSEUM[1] - 0.9), brass); b.add(new THREE.SphereGeometry(0.06, 10, 8).translate(MUSEUM[0] + x, 0.97, MUSEUM[1] - 0.9), brass); }
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) {   // sagging rope
    const x0 = posts[i] + (k / 6), x1 = posts[i] + ((k + 1) / 6), y = (x: number) => 0.9 - 0.16 * Math.sin(Math.PI * (x - posts[i]));
    b.add(boxGeo(o(x0, Math.min(y(x0), y(x1)) - 0.025, -0.92), o(x1, Math.max(y(x0), y(x1)) + 0.025, -0.88)), vel);
  }
  for (const x of [-4.2, 4.2]) b.add(boxGeo(o(x - 0.5, 0, -3.6), o(x + 0.5, 0.4, -2.6)), M("pedestal", "#e6dcc8"));
  b.build(root);
  plaque(root, "waxPlaque", "THE CAPTAIN\nOF KÖPENICK", o(0, 0.27, -1.59), 0.9, 0.34, "#d9b04a", "#3a2a10", 0, 52);
  return r;
};
// ---------------- the cell: stone, a cot, bars ----------------
export const buildCell = (root: THREE.Object3D) => {
  const r = buildOffice(root, CELL, { lo: "#5e6266", hi: "#7d8286", desk: "#5e6266", big: false, window: false, noDesk: true });
  const o = r.o, b = new Batch(), iron = M("iron", "#2a2c30");
  b.add(boxGeo(o(-2.0, 0.4, -2.8), o(0.2, 0.55, -1.9)), M("cot", "#7a6a52")); b.add(boxGeo(o(-1.95, 0.55, -2.75), o(0.15, 0.62, -1.95)), M("blanket", "#6a5a7a"));
  for (const [x, z] of [[-1.95, -2.75], [0.15, -2.75], [-1.95, -1.95], [0.15, -1.95]]) b.add(boxGeo(o(x - 0.03, 0, z - 0.03), o(x + 0.03, 0.4, z + 0.03)), iron);
  b.add(boxGeo(o(0.6, 2.0, -3.0), o(1.6, 2.6, -2.96)), M("cellWin", "#9ec4e0"));
  for (let i = 0; i < 4; i++) b.add(boxGeo(o(0.7 + i * 0.25, 2.0, -2.96), o(0.74 + i * 0.25, 2.6, -2.93)), iron);
  for (let i = 0; i < 25; i++) b.add(new THREE.CylinderGeometry(0.022, 0.022, 3.2, 8).translate(CELL[0] - 3 + i * 0.25, 1.6, CELL[1] - 0.6), iron);   // the bars
  for (const y of [0.15, 2.0, 3.1]) b.add(boxGeo(o(-3, y - 0.03, -0.63), o(3, y + 0.03, -0.57)), iron);
  b.build(root);
  r.door.visible = false;
  return r;
};

// ---------------- exteriors: the Köpenick town hall, and a Berlin street ----------------
export const buildOutside = (root: THREE.Object3D) => {
  const b = new Batch();
  const grass = M("grassG", "#7aa65a");
  b.add(boxGeo(V(-400, -1, -400), V(400, 0, 400), 0, false), grass);
  b.add(boxGeo(V(-60, 0, 2), V(60, 0.02, 24), 6), lam("street", () => ({ map: cobbleHD() })));
  const [HX, HZ] = HALL;
  const front = lam("hallFront", () => ({ map: facadeTex("hallFacade", "#a2483a", 10, 3) }));
  const mid = lam("hallMid", () => ({ map: facadeTex("hallMidF", "#9a4234", 4, 3, "RATHAUS") }));
  const brickM = M("hallBrick", "#a2483a"), trim = M("hallTrim", "#e8dcc4"), roof = M("hallRoof", "#4a6a5e");
  b.add(boxGeo(V(HX - 26, 0, HZ - 14), V(HX + 26, 12, HZ)), brickM);
  const fq = new THREE.Mesh(new THREE.PlaneGeometry(52, 12), front.clone()); fq.position.set(HX, 6, HZ + 0.03); root.add(fq);
  b.add(boxGeo(V(HX - 7, 0, HZ - 14), V(HX + 7, 14, HZ + 2)), brickM);
  const mq = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), mid.clone()); mq.position.set(HX, 7.0, HZ + 2.03); root.add(mq);
  b.add(boxGeo(V(HX - 26.5, 12, HZ - 14.5), V(HX + 26.5, 12.5, HZ + 0.5)), trim);
  b.add(boxGeo(V(HX - 7.5, 14, HZ - 14.5), V(HX + 7.5, 14.5, HZ + 2.5)), trim);
  // stepped gable over the entrance, and the clock tower at the left corner
  for (let i = 0; i < 4; i++) b.add(boxGeo(V(HX - 6 + i * 1.5, 14.5, HZ + 1), V(HX + 6 - i * 1.5, 15.7 + i * 1.2, HZ + 2.3)), brickM);
  b.add(boxGeo(V(HX - 22, 0, HZ - 6), V(HX - 15, 26, HZ + 1)), brickM);
  b.add(boxGeo(V(HX - 22.4, 26, HZ - 6.4), V(HX - 14.6, 26.6, HZ + 1.4)), trim);
  b.add(new THREE.ConeGeometry(5.3, 9, 4).rotateY(Math.PI / 4).translate(HX - 18.5, 31.1, HZ - 2.5), roof);
  b.add(new THREE.CylinderGeometry(1.7, 1.7, 0.2, 24).rotateX(Math.PI / 2).translate(HX - 18.5, 21, HZ + 1.1), M("clockFace", "#f4f1ea"));
  b.add(boxGeo(V(HX - 1.6, 0, HZ + 2), V(HX + 1.6, 3.4, HZ + 2.1)), M("hallDoor", "#4a3020"));
  plaque(root, "rathausSign", "RATHAUS KÖPENICK", V(HX, 4.1, HZ + 2.12), 4.0, 0.6, "#f4ecd8", "#3a2a1e", 0, 56);
  b.add(boxGeo(V(HX - 3, 0, HZ + 2), V(HX + 3, 0.3, HZ + 3.2)), M("steps", "#b8ab98"));
  for (const x of [-14, 14]) {   // lamp posts
    b.add(new THREE.CylinderGeometry(0.08, 0.1, 4, 8).translate(HX + x, 2, HZ + 4), M("ironL", "#2a2c30"));
    b.add(new THREE.SphereGeometry(0.3, 10, 8).translate(HX + x, 4.2, HZ + 4), M("lampG", "#f4e8b8"));
  }
  // a Berlin street: two rows of tall houses facing each other over cobbles
  const [SX, SZ] = STREET;
  b.add(boxGeo(V(SX - 300, -1, SZ - 300), V(SX + 300, 0, SZ + 300), 0, false), grass);
  b.add(boxGeo(V(SX - 80, 0, SZ - 1.5), V(SX + 80, 0.02, SZ + 13.5), 6), lam("street", () => ({ map: cobbleHD() })));
  b.add(boxGeo(V(SX - 80, 0.02, SZ - 1.5), V(SX + 80, 0.16, SZ + 0.8)), M("pave", "#b8ab98"));
  b.add(boxGeo(V(SX - 80, 0.02, SZ + 11.2), V(SX + 80, 0.16, SZ + 13.5)), M("pave", "#b8ab98"));
  for (let i = -6; i <= 6; i++) {
    house(b, SX + i * 10, SZ - 5.5, 0, 9.6, 8, 9 + ((i * 7 + 20) % 3), i + 20, 0);
    house(b, SX + i * 10 + 5, SZ + 18, Math.PI, 9.6, 8, 9 + ((i * 5 + 21) % 3), i + 40, 0);
  }
  b.build(root);
};
