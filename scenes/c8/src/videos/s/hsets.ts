// Sets for "the doctor who tied up his nurse" (Forssmann, 1929): Eberswalde operating room, stairwell, X-ray room,
// the chief's office, Sauerbruch's office in Berlin, a small-town clinic, the hospital and village exteriors.
// Every interior is a separate box far from the others; each is merged per material (Batch).
import * as THREE from "three";
import { Batch, V, lam, boxGeo, house } from "./build";
import { ctex, planksHD, cobbleHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { OR, STAIRS, XRAY, HOSP, VILLAGE } from "./story";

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

// ---------------- operating room (Eberswalde, 1929) ----------------
export const buildOR = (root: THREE.Object3D) => {
  const [X, Z] = OR, o = at(X, Z), b = new Batch(), sh = new Batch();
  const tile = lam("orTileLow", () => ({ map: wallTiles() })), paint = lam("orWallHi", () => ({ color: "#e7efe9" }));
  room(sh, o, 9, 8, 4, tile, paint, lam("orFloor", () => ({ map: tilesTex("orFloorT", "#d9d4c6", "#9aa7a2") })), [-3.2, -1.6, 2.6], 1.8);
  // window in the back wall
  b.add(boxGeo(o(-1.5, 1.5, -4.05), o(1.5, 3.4, -3.98)), lam("winFrame", () => ({ color: "#f4f1ea" })));
  win(root, o(0, 2.45, -3.95), 2.7, 1.7);
  // operating table: steel pedestal, padded top, tilted headrest (along x, head at -x)
  const steel = lam("steel", () => ({ color: "#b9c2c8" })), pad = lam("pad", () => ({ color: "#3e6a6a" }));
  b.add(new THREE.CylinderGeometry(0.16, 0.3, 0.85, 16).translate(X, 0.42, Z - 0.6), steel);
  b.add(boxGeo(o(-0.95, 0.85, -0.92), o(0.95, 0.97, -0.28)), pad);
  b.add(boxGeo(o(-0.98, 0.8, -0.95), o(0.98, 0.86, -0.25)), steel);
  // surgical lamp: arm from the ceiling, big dish, glowing lens
  b.add(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8).translate(X, 3.35, Z - 0.6), steel);
  b.add(new THREE.CylinderGeometry(0.2, 0.62, 0.32, 24).translate(X, 2.55, Z - 0.6), lam("lampDish", () => ({ color: "#d9dee2" })));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32).rotateX(Math.PI / 2).translate(X, 2.38, Z - 0.6), new THREE.MeshBasicMaterial({ color: "#fff6d8" }));
  lens.layers.set(NOINK); root.add(lens);
  // instrument cabinet (right wall), sink (back wall left), stool, trolley with bowls
  b.add(boxGeo(o(3.9, 0, 0.2), o(4.5, 2.3, 2.4)), lam("cabinet", () => ({ color: "#f2f2ee" })));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.6), twoTone(new THREE.MeshLambertMaterial({ map: cabinetTex() })));
  glass.rotation.y = -Math.PI / 2; glass.position.copy(o(3.88, 1.35, 1.3)); root.add(glass);
  b.add(boxGeo(o(-4.3, 0.85, -3.95), o(-3.1, 1.0, -3.4)), lam("sink", () => ({ color: "#f4f4f0" })));
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8).translate(X - 3.7, 0.42, Z - 3.65), steel);
  b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14).translate(X + 1.6, 0.62, Z - 0.2), steel);
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8).translate(X + 1.6, 0.3, Z - 0.2), steel);
  b.add(boxGeo(o(-2.4, 0.75, -1.7), o(-1.5, 0.8, -1.1)), steel);
  for (const [x, z] of [[-2.35, -1.65], [-1.55, -1.65], [-2.35, -1.15], [-1.55, -1.15]]) b.add(boxGeo(o(x - 0.02, 0, z - 0.02), o(x + 0.02, 0.75, z + 0.02)), steel);
  b.add(new THREE.CylinderGeometry(0.14, 0.1, 0.07, 14).translate(X - 2.15, 0.84, Z - 1.4), lam("bowl", () => ({ color: "#e8eef2" })));
  // chalkboard on the back wall right (the idea gets drawn here)
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), twoTone(new THREE.MeshLambertMaterial({ map: boardTex() })));
  board.position.copy(o(2.6, 2.1, -3.97)); root.add(board);
  b.build(root); sh.build(root, false); ceiling(root, o, 9, 8, 4, "#eef1ec");
  // corridor beyond the door
  const cb = new Batch(), hall = lam("corrWall", () => ({ color: "#d8d2bf" }));
  cb.add(boxGeo(o(-11, -0.2, -3.4), o(-4.5, 0, -1.4), 2.4), lam("orFloor", () => ({ map: tilesTex("orFloorT", "#d9d4c6", "#9aa7a2") })));
  for (const z of [-3.6, -1.4]) cb.add(boxGeo(o(-11, 0, z), o(-4.7, 3, z + 0.2)), hall);
  cb.add(boxGeo(o(-11.2, 0, -3.6), o(-11, 3, -1.2)), hall); cb.add(boxGeo(o(-11, 2.9, -3.6), o(-4.7, 3.1, -1.2)), hall);
  cb.build(root);
  return { o };
};

// ---------------- stairwell: ten steps down toward the camera ----------------
export const buildStairs = (root: THREE.Object3D) => {
  const [X, Z] = STAIRS, o = at(X, Z), b = new Batch();
  const step = lam("stairStep", () => ({ color: "#b8a58a" })), wall = lam("stairWall", () => ({ color: "#d9d0b8" })), lowW = lam("stairLow", () => ({ color: "#5f7a6e" }));
  // landing at y 2.4 (z -6..-3), ten steps of 0.24 down to y 0 at z 0, floor continues to z 4
  b.add(boxGeo(o(-1.4, -0.2, -6.5), o(1.4, 2.4, -3)), step);
  for (let i = 0; i < 10; i++) b.add(boxGeo(o(-1.4, -0.2, -3 + i * 0.3), o(1.4, 2.4 - (i + 1) * 0.24, -3 + (i + 1) * 0.3)), step);
  b.add(boxGeo(o(-1.4, -0.2, 0), o(1.4, 0, 5), 2.4), lam("orFloor", () => ({ map: tilesTex("orFloorT", "#d9d4c6", "#9aa7a2") })));
  for (const x of [-1.6, 1.4]) { b.add(boxGeo(o(x, -0.2, -6.5), o(x + 0.2, 1.1, 5)), lowW); b.add(boxGeo(o(x, 1.1, -6.5), o(x + 0.2, 5.2, 5)), wall); }
  b.add(boxGeo(o(-1.6, -0.2, -6.7), o(1.6, 5.2, -6.5)), wall);
  // handrail
  const rail = lam("rail", () => ({ color: "#6b4430" }));
  b.add(boxGeo(o(1.25, 3.25, -6.4), o(1.33, 3.32, -3)), rail);
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 3.3), rail); r.position.copy(o(1.29, 2.05, -1.5)); r.rotation.x = Math.atan2(2.4, 3.0); root.add(r);
  win(root, o(0, 4.0, -6.48), 1.4, 1.2);
  b.build(root, false); ceiling(root, o, 3.2, 13, 5.2, "#ece6d6");
  // a sign pointing down the stairs to the X-ray department
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.32), twoTone(new THREE.MeshLambertMaterial({ map: ctex("roentgenSign", 512, 150, (g) => {
    g.fillStyle = "#f4ecd8"; g.fillRect(0, 0, 512, 150); g.strokeStyle = "#3a2a1e"; g.lineWidth = 8; g.strokeRect(4, 4, 504, 142);
    g.fillStyle = "#3a2a1e"; g.font = "bold 64px serif"; g.textAlign = "center"; g.fillText("RÖNTGEN ↓", 256, 98);
  }) })));
  sign.rotation.y = -Math.PI / 2; sign.position.copy(o(1.38, 2.6, 0.8)); root.add(sign);
  return { o, stepY: (z: number) => (z <= -3 ? 2.4 : z >= 0 ? 0 : 2.4 - Math.ceil((z + 3) / 0.3) * 0.24) };
};

// ---------------- X-ray room: dark, one fluoroscope ----------------
export const buildXray = (root: THREE.Object3D) => {
  const [X, Z] = XRAY, o = at(X, Z), b = new Batch(), sh = new Batch();
  room(sh, o, 7, 7, 3.4, lam("xrLow", () => ({ color: "#3e4a52" })), lam("xrHi", () => ({ color: "#56626a" })), lam("xrFloor", () => ({ map: planksHD() })), [-1.2, 1.2, 2.4]);
  const steel = lam("steel", () => ({ color: "#b9c2c8" })), wood = lam("xrWood", () => ({ color: "#6b4430" }));
  // fluoroscope: two posts, a frame, the screen (fx draws the glow), a tube head behind
  for (const x of [-0.75, 0.75]) b.add(boxGeo(o(x - 0.05, 0, -1.55), o(x + 0.05, 2.3, -1.45)), wood);
  b.add(boxGeo(o(-0.8, 2.3, -1.56), o(0.8, 2.38, -1.44)), wood);
  // portrait screen frame (torso height: his head shows above it)
  b.add(boxGeo(o(-0.48, 0.46, -1.6), o(0.48, 1.38, -1.54)), lam("xrFrame", () => ({ color: "#2a2a30" })));
  for (const x of [-0.75, 0.46]) b.add(boxGeo(o(x, 0.9, -1.56), o(x + 0.29, 0.96, -1.52)), wood);
  b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 16).rotateX(Math.PI / 2).translate(X, 1.5, Z - 2.6), steel);
  b.add(boxGeo(o(-0.3, 0, -2.75), o(0.3, 1.3, -2.45)), lam("xrBox", () => ({ color: "#4a4a52" })));
  // control desk with dials, cables, a small lamp
  b.add(boxGeo(o(2.0, 0, -2.6), o(3.2, 0.9, -1.8)), wood);
  for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12).rotateX(Math.PI / 2).translate(X + 2.25 + i * 0.35, 1.1, Z - 2.62), lam("dialFace", () => ({ color: "#e9e2cc" })));
  b.add(boxGeo(o(2.0, 0.9, -2.7), o(3.2, 1.3, -2.6)), wood);
  b.build(root); sh.build(root, false); ceiling(root, o, 7, 7, 3.4, "#3a444c");
  return { o, screen: o(0, 0.92, -1.5) };
};

// ---------------- offices (chief, Sauerbruch, the village clinic) ----------------
export const buildOffice = (root: THREE.Object3D, origin: [number, number], style: { lo: string; hi: string; desk: string; big: boolean }) => {
  const [X, Z] = origin, o = at(X, Z), b = new Batch(), sh = new Batch(), w = style.big ? 10 : 6, d = style.big ? 8 : 6;
  room(sh, o, w, d, style.big ? 4.4 : 3.2, lam("ofLo" + style.lo, () => ({ color: style.lo })), lam("ofHi" + style.hi, () => ({ color: style.hi })), lam("ofFloor", () => ({ map: planksHD() })), [-1.1, 1.1, 2.5]);
  b.add(boxGeo(o(-1.3, 1.4, -d / 2 - 0.05), o(1.3, 3.0, -d / 2 + 0.02)), lam("winFrame", () => ({ color: "#f4f1ea" })));
  win(root, o(0, 2.2, -d / 2 + 0.04), 2.4, 1.4);
  const desk = lam("desk" + style.desk, () => ({ color: style.desk }));
  b.add(boxGeo(o(-1.2, 0.72, -1.6), o(1.2, 0.8, -0.6)), desk);
  b.add(boxGeo(o(-1.15, 0, -1.55), o(-0.7, 0.72, -0.65)), desk); b.add(boxGeo(o(0.7, 0, -1.55), o(1.15, 0.72, -0.65)), desk);
  b.add(boxGeo(o(-0.3, 0.45, -2.4), o(0.3, 0.52, -1.9)), lam("ofChair", () => ({ color: "#5a2e2a" })));
  b.add(boxGeo(o(-0.3, 0.52, -2.45), o(0.3, 1.3, -2.38)), lam("ofChair", () => ({ color: "#5a2e2a" })));
  b.add(boxGeo(o(-0.9, 0.8, -1.3), o(-0.4, 0.84, -0.9)), lam("paper", () => ({ color: "#f4f1ea" })));
  if (style.big) {   // bookcases and a chalkboard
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
  ph.position.copy(o(0.75, 0.8, -1.25)); root.add(ph);
  return { o, door, phone: ph, w, d };
};

// ---------------- exteriors: the hospital, and the village ----------------
export const buildOutside = (root: THREE.Object3D) => {
  const b = new Batch();
  const grass = lam("grassG", () => ({ color: "#7aa65a" }));
  b.add(boxGeo(V(-400, -1, -400), V(400, 0, 400), 0, false), grass);
  b.add(boxGeo(V(-60, 0, 8), V(60, 0.02, 20), 6), lam("street", () => ({ map: cobbleHD() })));
  // hospital: long brick block with a central entrance pavilion and a sign
  const [HX, HZ] = HOSP;
  const front = lam("hospFront", () => ({ map: facadeTex("hospFacade", "#a65446", 10, 3) }));
  const mid = lam("hospMid", () => ({ map: facadeTex("hospMidF", "#ad5a4a", 4, 3, "KRANKENHAUS") }));
  const brickM = lam("hospBrick", () => ({ color: "#a65446" }));
  b.add(boxGeo(V(HX - 30, 0, HZ - 14), V(HX + 30, 12, HZ)), brickM);
  const fq = new THREE.Mesh(new THREE.PlaneGeometry(60, 12), front.clone()); fq.position.set(HX, 6, HZ + 0.03); root.add(fq);
  b.add(boxGeo(V(HX - 7, 0, HZ - 14), V(HX + 7, 15, HZ + 2)), brickM);
  const mq = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), mid.clone()); mq.position.set(HX, 7.5, HZ + 2.03); root.add(mq);
  b.add(boxGeo(V(HX - 31, 12, HZ - 15), V(HX + 31, 12.6, HZ + 1)), lam("hospCornice", () => ({ color: "#e8dcc4" })));
  b.add(boxGeo(V(HX - 7.6, 15, HZ - 14.6), V(HX + 7.6, 15.6, HZ + 2.6)), lam("hospCornice", () => ({ color: "#e8dcc4" })));
  b.add(boxGeo(V(HX - 1.6, 0, HZ + 2), V(HX + 1.6, 3.2, HZ + 2.1)), lam("hospDoor", () => ({ color: "#4a3020" })));
  for (const x of [-20, -10, 10, 20]) {   // street trees
    b.add(new THREE.CylinderGeometry(0.25, 0.35, 4, 8).translate(HX + x, 2, HZ + 6), lam("trunkT", () => ({ color: "#6b4430" })));
    b.add(new THREE.SphereGeometry(2.6, 14, 10).translate(HX + x, 5.4, HZ + 6), lam("crownT", () => ({ color: "#5f9a48" })));
  }
  // village: a row of small houses along a lane, the clinic in the middle (with a brass plate)
  const [VX, VZ] = VILLAGE;
  b.add(boxGeo(V(VX - 300, -1, VZ - 300), V(VX + 300, 0, VZ + 300), 0, false), grass);
  b.add(boxGeo(V(VX - 60, 0, VZ + 2), V(VX + 60, 0.02, VZ + 9)), lam("lane", () => ({ color: "#c8b088" })));
  for (let i = -4; i <= 4; i++) if (i !== 0) house(b, VX + i * 12, VZ - 5, 0, 9, 8, 5.5, i + 9, 0);
  house(b, VX, VZ - 5, 0, 10, 8, 6, 0, 0);
  b.build(root);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), twoTone(new THREE.MeshLambertMaterial({ map: ctex("drPlate", 512, 180, (g) => {
    g.fillStyle = "#d9b04a"; g.fillRect(0, 0, 512, 180); g.strokeStyle = "#5a4020"; g.lineWidth = 10; g.strokeRect(5, 5, 502, 170);
    g.fillStyle = "#3a2a10"; g.font = "bold 70px serif"; g.textAlign = "center"; g.fillText("Dr. med.", 256, 115);
  }) })));
  plate.position.set(VX + 2.0, 2.0, VZ - 0.95); root.add(plate);
};
