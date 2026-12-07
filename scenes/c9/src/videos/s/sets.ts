// Static sets for the zebra-ship short: the 1917 harbour (quay, warehouses, cranes, shipyard slip with a half-built
// hull), the Admiralty office (far west) and the U-boat control room (far north). Every set is merged per material.
import * as THREE from "three";
import { Batch, V, lam, boxGeo, house } from "./build";
import { ctex, rep, stoneHD, planksHD, cobbleHD, brick } from "./paint";
import { twoTone } from "./shade";
import { beamBetween, haloTex } from "./bworld";
import { NOINK } from "./ink";

export const QUAY_Y = 1.8;
export const OFFICE: [number, number] = [-1500, -1500];
export const SUBROOM: [number, number] = [-1500, 1500];
/** the admirals' chairs along the table (office x) */
export const ADM_X = [-0.92, 0, 0.92];

const tri = (x0: number, x1: number, y0: number, h: number, z0: number, z1: number) => {
  const sh = new THREE.Shape([new THREE.Vector2(-z0, y0), new THREE.Vector2(-z1, y0), new THREE.Vector2(-(z0 + z1) / 2, y0 + h)]);   // rotateY(90) maps shape x -> -z
  return new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0);
};
const strip = (g: THREE.BufferGeometry) => { g.deleteAttribute("uv"); return g; };

// ---------------- harbour ----------------
export const buildHarbour = (root: THREE.Object3D) => {
  const b = new Batch();
  const stone = lam("quayStone", () => ({ map: rep(stoneHD("quayStoneHD", ["#b9ad99", "#ad9f8a", "#c4b8a4", "#a39783"], "#857868"), 1, 1) }));
  b.add(boxGeo(V(-300, -7, -320), V(300, QUAY_Y, 0), 4, false), stone);
  const pave = lam("pave", () => ({ map: rep(cobbleHD(), 1, 1) }));
  b.add(boxGeo(V(-300, QUAY_Y, -60), V(300, QUAY_Y + 0.01, -1.0), 4, false), pave);
  b.add(boxGeo(V(-300, QUAY_Y, -1.0), V(300, QUAY_Y + 0.22, 0.25)), lam("coping", () => ({ color: "#d8cfc0" })));
  for (let x = -96; x <= 156; x += 12) {
    b.add(new THREE.CylinderGeometry(0.28, 0.34, 0.75, 14).translate(x, QUAY_Y + 0.37, -0.75), lam("bollard", () => ({ color: "#2a2a33" })));
    b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 14).translate(x, QUAY_Y + 0.78, -0.75), lam("bollard", () => ({ color: "#2a2a33" })));
    b.add(new THREE.TorusGeometry(0.42, 0.16, 8, 18).translate(x + 6, 0.9, 0.18), lam("fender", () => ({ color: "#1d1b22" })));
  }
  // warehouses with gable roofs and big doors
  for (const [x, w, c] of [[-70, 36, "#9a5a44"], [-22, 40, "#8a4e3c"], [30, 38, "#a2604a"], [82, 40, "#93563f"], [134, 36, "#8a4e3c"]] as const) {
    const m = lam("ware" + c, () => ({ color: c }));
    b.add(boxGeo(V(x - w / 2, QUAY_Y, -52), V(x + w / 2, QUAY_Y + 11, -30)), m);
    b.add(tri(x - w / 2 - 0.5, x + w / 2 + 0.5, QUAY_Y + 11, 5, -52.6, -29.4), lam("wareRoof", () => ({ color: "#4a4552" })));
    for (let k = -1; k <= 1; k++) b.add(boxGeo(V(x + k * w / 3.2 - 2.6, QUAY_Y, -29.95), V(x + k * w / 3.2 + 2.6, QUAY_Y + 5.5, -29.85)), lam("wareDoor", () => ({ color: "#3e3a36" })));
    for (let k = -2; k <= 2; k++) b.add(boxGeo(V(x + k * w / 5.5 - 1.1, QUAY_Y + 7, -29.95), V(x + k * w / 5.5 + 1.1, QUAY_Y + 9.2, -29.85)), lam("wareWin", () => ({ color: "#2e3a4e" })));
  }
  // crates and barrels along the quay
  for (let i = 0; i < 26; i++) {
    const x = -90 + i * 9.6 + (i % 3) * 1.7, z = -6 - (i % 4) * 3.2;
    if (i % 2) b.add(boxGeo(V(x - 0.8, QUAY_Y, z - 0.8), V(x + 0.8, QUAY_Y + 1.5, z + 0.8)), lam("crate", () => ({ color: "#b0834e" })));
    else for (let k = 0; k < 3; k++) b.add(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 14).translate(x + k * 1.0, QUAY_Y + 0.6, z), lam("barrel", () => ({ color: k % 2 ? "#7a5a3c" : "#5f6f7a" })));
  }
  // dockside cranes: portal legs, lattice tower, jib over the water
  const crane = (x: number, yaw: number) => {
    const red = lam("crane", () => ({ color: "#b8452f" })), q = (a: number, y: number, c: number) => V(x + a * Math.cos(yaw) - c * Math.sin(yaw), y, -3 + a * Math.sin(yaw) + c * Math.cos(yaw));
    for (const [a, c] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) b.add(beamBetween(V(x + a, QUAY_Y, -3 + c), V(x + a * 0.5, QUAY_Y + 8, -3 + c * 0.5), 0.35), red);
    for (let k = 0; k < 5; k++) {
      const y = QUAY_Y + 8 + k * 2.6;
      for (const [a, c, d, e] of [[-1.2, -1.2, 1.2, -1.2], [1.2, -1.2, 1.2, 1.2], [1.2, 1.2, -1.2, 1.2], [-1.2, 1.2, -1.2, -1.2]]) {
        b.add(beamBetween(V(x + a, y, -3 + c), V(x + d, y + 2.6, -3 + e), 0.16), red);
        b.add(beamBetween(V(x + a, y, -3 + c), V(x + a, y + 2.6, -3 + c), 0.24), red);
      }
    }
    const top = QUAY_Y + 21;
    b.add(boxGeo(V(x - 2, top, -5), V(x + 2, top + 2.6, -0.5)), lam("craneCab", () => ({ color: "#d9cdb0" })));
    b.add(beamBetween(q(0, top + 2.2, 0), q(0, top + 3, 24), 0.5), red);
    b.add(beamBetween(q(0, top + 5.5, -1), q(0, top + 3, 24), 0.12), red);
    b.add(beamBetween(q(0, top + 2.6, 0), q(0, top + 5.5, -1), 0.3), red);
    b.add(beamBetween(q(0, top + 3, 21), q(0, top - 9, 21), 0.05), lam("cable", () => ({ color: "#2a2230" })));
    b.add(new THREE.TorusGeometry(0.4, 0.1, 6, 12, Math.PI * 1.4).translate(q(0, 0, 21).x, top - 9.4, q(0, 0, 21).z), lam("cable", () => ({ color: "#2a2230" })));
  };
  crane(-34, 0); crane(48, 0.12); crane(110, -0.1);
  // the town behind
  for (let i = 0; i < 9; i++) house(b, -110 + i * 30, -80 - (i % 2) * 8, 0, 14, 10, 9 + (i % 3) * 2, i, QUAY_Y);
  // a factory chimney at the shipyard
  b.add(new THREE.CylinderGeometry(1.4, 2.2, 26, 18).translate(-150, QUAY_Y + 13, -40), lam("chimney", () => ({ color: "#8a4e3c" })));
  // ---- shipyard slip: ramp into the water, keel blocks, a half-built hull of ribs, scaffolding ----
  const SX = -128, slope = 0.045;
  const ramp = new THREE.BoxGeometry(18, 1.2, 80).rotateX(slope).translate(SX, QUAY_Y - 1.6, 12);
  b.add(strip(ramp), lam("slipway", () => ({ color: "#8f8270" })));
  const H = { L: 46, B: 9, D: 3, F: 3.2, bow: 1.4 };
  const rib = lam("rib", () => ({ color: "#8a6a52" })), keelM = lam("keel", () => ({ color: "#6e5240" }));
  const lift = 4.2; // hull sits on blocks above the ramp
  const yAt = (z: number) => QUAY_Y - 1 - (z - 12) * Math.sin(slope) + lift;
  b.add(beamBetween(V(SX, yAt(-14) - H.D, -14), V(SX, yAt(32) - H.D, 32), 0.5), keelM);
  for (let i = 0; i < 17; i++) {
    const s = 0.04 + i * 0.058, zz = -14 + s * 46, y0 = yAt(zz);
    const Bh = H.B / 2, wd = Bh * (s < 0.14 ? 0.64 + 0.36 * Math.sin((s / 0.14) * Math.PI / 2) : 1) * (s > 0.6 ? Math.cos(((s - 0.6) / 0.4) * Math.PI / 2) ** 0.8 : 1);
    let prev: THREE.Vector3 | null = null;
    for (let j = 0; j <= 16; j++) {
      const a = j / 16, t = Math.abs(a - 0.5) * 2, side2 = a < 0.5 ? -1 : 1;
      const y = y0 + H.F - (H.F + H.D) * (1 - t), w = wd * (1 - 0.42 * (1 - t) ** 2.4);
      const p = V(SX + side2 * w, y, zz);
      if (prev) b.add(beamBetween(prev, p, 0.22), rib);
      prev = p;
    }
    for (const sx of [-1, 1]) b.add(beamBetween(V(SX + sx * 2.2, yAt(zz) - H.D - lift + 0.6, zz), V(SX + sx * 1.6, yAt(zz) - H.D, zz), 0.35), keelM);   // shores
  }
  for (const sx of [-1, 1]) {
    for (let z = -16; z <= 34; z += 5) b.add(beamBetween(V(SX + sx * 7.5, yAt(z) - 6, z), V(SX + sx * 7.5, yAt(z) + 6, z), 0.18), lam("scaffold", () => ({ color: "#9a8a6a" })));
    for (const h of [0, 3]) b.add(boxGeo(V(SX + sx * 7.5 - 0.9, yAt(10) - 1 + h, -16), V(SX + sx * 7.5 + 0.9, yAt(10) - 0.85 + h, 34)), lam("plank", () => ({ color: "#c9a36a" })));
  }
  b.build(root);
  return { slipX: SX, plankY: yAt(10) - 0.85 };
};

// ---------------- the Admiralty office ----------------
export const mapTex = () => ctex("seaMap", 1024, 768, (g, r) => {
  g.fillStyle = "#e9dcc0"; g.fillRect(0, 0, 1024, 768);
  g.fillStyle = "#8fb6cf"; g.fillRect(40, 40, 944, 688);
  const land = (pts: [number, number][], col = "#d8c79e") => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 4; g.strokeStyle = "#5a4a3a"; g.stroke(); };
  land([[120, 120], [230, 90], [300, 160], [280, 260], [330, 330], [300, 430], [350, 520], [300, 600], [190, 640], [150, 560], [200, 470], [150, 380], [180, 300], [110, 220]]);
  land([[60, 300], [120, 280], [130, 360], [80, 420], [50, 380]]);
  land([[600, 560], [760, 520], [900, 470], [984, 430], [984, 728], [560, 728], [520, 640]]);
  land([[700, 140], [820, 90], [984, 80], [984, 300], [880, 330], [780, 260]]);
  g.setLineDash([14, 12]); g.lineWidth = 4; g.strokeStyle = "#7a2e2e";
  for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(330 + k * 40, 330 + k * 30); g.bezierCurveTo(500, 300 + k * 40, 620, 380, 780 + k * 20, 420 + k * 20); g.stroke(); }
  g.setLineDash([]);
  for (let k = 0; k < 9; k++) { const x = 420 + r() * 380, y = 200 + r() * 300; g.fillStyle = "#c8282e"; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.strokeStyle = "#3a1a1a"; g.lineWidth = 3; g.stroke(); }
  g.strokeStyle = "#5a4a3a"; g.lineWidth = 10; g.strokeRect(40, 40, 944, 688);
});
const portraitTex = () => ctex("portrait", 512, 640, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, "#4a3a2c"); gr.addColorStop(1, "#2a2018"); g.fillStyle = gr; g.fillRect(0, 0, 512, 640);
  g.fillStyle = "#1f2a44"; g.beginPath(); g.ellipse(256, 600, 200, 190, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#e8c8a8"; g.beginPath(); g.arc(256, 300, 110, 0, 7); g.fill();
  g.fillStyle = "#f4f1ea"; g.beginPath(); g.ellipse(256, 350, 70, 22, 0, 0, 7); g.fill();
  g.fillStyle = "#1d1b22"; for (const x of [215, 297]) { g.beginPath(); g.arc(x, 290, 9, 0, 7); g.fill(); }
  g.fillStyle = "#d9b04a"; for (const x of [150, 362]) g.fillRect(x - 40, 420, 80, 18);
});
const windowTex = () => ctex("officeWindow", 512, 640, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, "#7fb2e6"); gr.addColorStop(0.62, "#cfe3f4"); gr.addColorStop(0.64, "#8fa6b4"); gr.addColorStop(1, "#6f8696");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 640);
  g.fillStyle = "#9aa0a8"; for (const [x, w, h] of [[40, 90, 120], [170, 60, 160], [300, 110, 90], [420, 70, 140]]) g.fillRect(x, 400 - h, w, h);
  g.fillStyle = "#f7f8fb"; for (const [x, y, r] of [[120, 110, 40], [160, 100, 52], [210, 115, 38], [360, 160, 30], [395, 150, 42]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
});
export const buildOffice = (root: THREE.Object3D) => {
  const [X, Z] = OFFICE, b = new Batch(), o = (x: number, y: number, z: number) => V(X + x, y, Z + z);
  const panel = lam("wainscot", () => ({ color: "#6b4430" })), paper = lam("wallpaper", () => ({ color: "#3f6b58" })), trim = lam("officeTrim", () => ({ color: "#d9c79e" }));
  b.add(boxGeo(o(-7, -0.2, -5), o(7, 0, 5)), lam("officeFloor", () => ({ map: rep(planksHD(), 1, 1) })));
  const wall = (x0: number, x1: number, z0: number, z1: number, holes: [number, number, number, number][] = []) => {
    // wainscot to 1.1 m, wallpaper above; holes in the along-wall coordinate (from x0/z0) and y
    const along = x1 - x0 > z1 - z0, L = along ? x1 - x0 : z1 - z0;
    const cuts = [0, L, ...holes.flatMap((h) => [h[0], h[1]])].sort((a, c) => a - c);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], c = cuts[i + 1]; if (c - a < 1e-3) continue;
      const h = holes.find((k) => a >= k[0] - 1e-6 && c <= k[1] + 1e-6);
      const spans: [number, number][] = h ? [[0, h[2]], [h[3], 5]] : [[0, 5]];
      for (const [y0, y1] of spans) {
        if (y1 - y0 < 1e-3) continue;
        const seg = (ya: number, yb: number, m: THREE.Material) => { if (yb - ya < 1e-3) return; b.add(along ? boxGeo(o(x0 + a, ya, z0), o(x0 + c, yb, z1)) : boxGeo(o(x0, ya, z0 + a), o(x1, yb, z0 + c)), m); };
        seg(y0, Math.min(y1, 1.1), panel); seg(Math.max(y0, 1.1), y1, paper);
      }
    }
  };
  wall(-7, 7, -5.2, -5, [[5, 9, 1.4, 4.2]]);       // back wall, window x -2..2
  wall(-7.2, -7, -5, 5, [[3.8, 6.2, 0, 2.6]]);     // left wall, door z -1.2..1.2
  wall(7, 7.2, -5, 5);
  b.add(boxGeo(o(-7.2, 1.08, -5.05), o(7.2, 1.18, -4.95)), trim);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.8), new THREE.MeshBasicMaterial({ map: windowTex(), toneMapped: true }));
  win.position.copy(o(0, 2.8, -5.35)); win.layers.set(NOINK); root.add(win);
  for (const x of [-2.05, 2.05]) b.add(boxGeo(o(x - 0.08, 1.35, -5.25), o(x + 0.08, 4.25, -4.95)), trim);
  b.add(boxGeo(o(-2.1, 1.3, -5.25), o(2.1, 1.42, -4.9)), trim); b.add(boxGeo(o(-2.1, 4.15, -5.25), o(2.1, 4.27, -4.95)), trim);
  b.add(boxGeo(o(-0.04, 1.4, -5.22), o(0.04, 4.2, -5.0)), trim); b.add(boxGeo(o(-2, 2.75, -5.22), o(2, 2.83, -5.0)), trim);
  // the sea map and a portrait
  const map = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.7), twoTone(new THREE.MeshLambertMaterial({ map: mapTex() })));
  map.position.copy(o(4.6, 2.75, -4.97)); root.add(map);
  b.add(boxGeo(o(2.7, 1.32, -5.0), o(6.5, 4.18, -4.98)), lam("frame", () => ({ color: "#8a6a3a" })));
  const por = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.9), twoTone(new THREE.MeshLambertMaterial({ map: portraitTex() })));
  por.position.copy(o(-4.6, 2.9, -4.97)); root.add(por);
  b.add(boxGeo(o(-5.45, 1.85, -5.0), o(-3.75, 3.95, -4.98)), lam("frame", () => ({ color: "#8a6a3a" })));
  // the long table (green baize), chairs, teacups
  b.add(boxGeo(o(-3.4, 0.76, -1.5), o(3.4, 0.84, 0.9)), lam("tableWood", () => ({ color: "#5a3424" })));
  b.add(boxGeo(o(-3.25, 0.84, -1.35), o(3.25, 0.86, 0.75)), lam("baize", () => ({ color: "#2f6b48" })));
  for (const [x, z] of [[-3.1, -1.2], [3.1, -1.2], [-3.1, 0.6], [3.1, 0.6]]) b.add(boxGeo(o(x - 0.08, 0, z - 0.08), o(x + 0.08, 0.76, z + 0.08)), lam("tableWood", () => ({ color: "#5a3424" })));
  for (const x of ADM_X) {
    b.add(boxGeo(o(x - 0.32, 0.46, -2.4), o(x + 0.32, 0.54, -1.8)), lam("chair", () => ({ color: "#7a2e2a" })));
    b.add(boxGeo(o(x - 0.32, 0.54, -2.46), o(x + 0.32, 1.45, -2.36)), lam("chair", () => ({ color: "#7a2e2a" })));
    for (const [dx, dz] of [[-0.28, -2.36], [0.28, -2.36], [-0.28, -1.84], [0.28, -1.84]]) b.add(boxGeo(o(x + dx - 0.03, 0, dz - 0.03), o(x + dx + 0.03, 0.46, dz + 0.03)), lam("tableWood", () => ({ color: "#5a3424" })));
    b.add(new THREE.CylinderGeometry(0.06, 0.05, 0.08, 12).translate(X + x + 0.4, 0.9, Z - 0.7), lam("cup", () => ({ color: "#f4f1ea" })));
    b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 14).translate(X + x + 0.4, 0.865, Z - 0.7), lam("cup", () => ({ color: "#f4f1ea" })));
  }
  // the corridor beyond the door (so the doorway never shows the void): floor, walls, ceiling, a far wall with a lamp
  const hall = lam("hallWall", () => ({ color: "#8a6a4e" })), hallPaper = lam("hallPaper", () => ({ color: "#6e5a3e" }));
  b.add(boxGeo(o(-13, -0.2, -1.8), o(-7.1, 0, 1.8)), lam("officeFloor", () => ({ map: rep(planksHD(), 1, 1) })));
  for (const z of [-1.8, 1.6]) { b.add(boxGeo(o(-13, 0, z), o(-7.2, 1.1, z + 0.2)), panel); b.add(boxGeo(o(-13, 1.1, z), o(-7.2, 3.2, z + 0.2)), hallPaper); }
  b.add(boxGeo(o(-13.2, 0, -1.8), o(-13, 3.2, 1.8)), hall);
  b.add(boxGeo(o(-13, 3.0, -1.8), o(-7.2, 3.2, 1.8)), lam("hallCeil", () => ({ color: "#cfc3a8" })));
  // door frame (architrave) on the room side
  b.add(boxGeo(o(-7.0, 0, -1.32), o(-6.94, 2.72, -1.2)), trim); b.add(boxGeo(o(-7.0, 0, 1.2), o(-6.94, 2.72, 1.32)), trim);
  b.add(boxGeo(o(-7.0, 2.6, -1.32), o(-6.94, 2.74, 1.32)), trim);
  // globe in the corner
  b.add(new THREE.CylinderGeometry(0.05, 0.25, 1.0, 10).translate(X + 6.0, 0.5, Z - 4.0), lam("tableWood", () => ({ color: "#5a3424" })));
  b.add(new THREE.SphereGeometry(0.42, 20, 14).translate(X + 6.0, 1.42, Z - 4.0), lam("globe", () => ({ color: "#6fa3b8" })));
  b.build(root);
  // ceiling: never casts (the sun must still light the room)
  const ceil = new THREE.Mesh(boxGeo(o(-7.2, 5, -5.2), o(7.2, 5.2, 5)), lam("ceiling", () => ({ color: "#e9e0cc" }))); ceil.receiveShadow = true; root.add(ceil);
  // the door, hinged at its far edge
  const door = new THREE.Group();
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 2.3).translate(0, 1.25, 1.15), twoTone(new THREE.MeshLambertMaterial({ color: "#5a3424" })));
  leaf.castShadow = true; door.add(leaf);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8).translate(0.1, 1.1, 2.05), twoTone(new THREE.MeshLambertMaterial({ color: "#d9b04a" }))); door.add(knob);
  door.position.copy(o(-7.1, 0, -1.15)); root.add(door);
  return { door, o };
};

// ---------------- the U-boat control room ----------------
const dialTex = () => ctex("dial", 256, 256, (g) => {
  g.fillStyle = "#e9e2cc"; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
  g.strokeStyle = "#1d1b22"; g.lineWidth = 12; g.stroke();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.lineWidth = 6; g.beginPath(); g.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); g.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); g.stroke(); }
});
export const buildSubRoom = (root: THREE.Object3D) => {
  const [X, Z] = SUBROOM, b = new Batch(), o = (x: number, y: number, z: number) => V(X + x, y, Z + z);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 16, 32, 1, true).rotateZ(Math.PI / 2).translate(X, 1.3, Z),
    twoTone(new THREE.MeshLambertMaterial({ color: "#7d8a78", side: THREE.BackSide })));
  shell.receiveShadow = true; root.add(shell);
  const rib = lam("subRib", () => ({ color: "#5f6a5a" }));
  for (let x = -7; x <= 7; x += 1.6) { const g = new THREE.TorusGeometry(2.62, 0.09, 6, 36).rotateY(Math.PI / 2).translate(X + x, 1.3, Z); b.add(g, rib); }
  b.add(boxGeo(o(-8, -0.25, -2.2), o(8, 0, 2.2)), lam("grating", () => ({ color: "#3a3d47" })));
  const pipe = lam("pipe", () => ({ color: "#b0823e" })), pipe2 = lam("pipe2", () => ({ color: "#6a7a8a" }));
  for (const [y, z, m] of [[3.2, 1.2, pipe], [3.5, 0.7, pipe2], [3.05, -1.4, pipe2], [2.6, 2.05, pipe], [2.3, -2.2, pipe], [0.6, 2.45, pipe2], [0.4, -2.45, pipe]] as const) b.add(new THREE.CylinderGeometry(0.07, 0.07, 15.5, 10).rotateZ(Math.PI / 2).translate(X, y, Z + z), m);
  for (const [x, y, z] of [[-3, 1.6, 2.35], [2.4, 1.9, 2.3], [-1.2, 1.4, -2.38], [4.2, 1.6, -2.3]]) b.add(new THREE.TorusGeometry(0.26, 0.05, 6, 18).rotateY(Math.PI / 2).rotateX(Math.PI / 2).translate(X + x, y, Z + z), lam("valve", () => ({ color: "#c0353a" })));
  // periscope column with eyepiece and handles
  b.add(new THREE.CylinderGeometry(0.16, 0.16, 4.2, 14).translate(X, 2.0, Z), lam("periCol", () => ({ color: "#4a5048" })));
  b.add(boxGeo(o(-0.28, 1.42, -0.22), o(0.12, 1.78, 0.22)), lam("periCol", () => ({ color: "#4a5048" })));
  for (const z of [-0.42, 0.42]) b.add(boxGeo(o(-0.06, 1.48, z - 0.2), o(0.06, 1.56, z + 0.2)), lam("periCol", () => ({ color: "#4a5048" })));
  // the bow bulkhead with two torpedo tube doors
  b.add(new THREE.CylinderGeometry(2.7, 2.7, 0.2, 32).rotateZ(Math.PI / 2).translate(X + 7.9, 1.3, Z), lam("bulkhead", () => ({ color: "#6f7a68" })));
  for (const z of [-0.8, 0.8]) b.add(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 24).rotateZ(Math.PI / 2).translate(X + 7.75, 1.2, Z + z), lam("tubeDoor", () => ({ color: "#8a8f86" })));
  b.build(root);
  const dials: THREE.Mesh[] = [];
  for (const [x, y, z, ry] of [[-2.2, 2.2, 2.4, -Math.PI / 2], [-1.6, 2.6, 2.3, -Math.PI / 2], [3.2, 2.3, -2.35, Math.PI / 2], [1.6, 2.6, -2.3, Math.PI / 2]] as const) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24).rotateY(ry), twoTone(new THREE.MeshLambertMaterial({ map: dialTex() })));
    d.position.copy(o(x, y, z)); root.add(d); dials.push(d);
  }
  const lamps: THREE.Sprite[] = [];
  for (const x of [-4.5, 0.5, 5.5]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.5, 0.35) }));
    bulb.position.copy(o(x, 3.75, 0)); bulb.layers.set(NOINK); root.add(bulb);
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1.4, 0.25, 0.15), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    h.position.copy(o(x, 3.75, 0)); h.scale.setScalar(1.6); h.layers.set(NOINK); root.add(h); lamps.push(h);
  }
  // firing lever on the bulkhead
  const lever = new THREE.Group();
  lever.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.58, 0.07).translate(0, 0.29, 0), twoTone(new THREE.MeshLambertMaterial({ color: "#2a2a33" }))));
  lever.add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10).translate(0, 0.6, 0), twoTone(new THREE.MeshLambertMaterial({ color: "#d0353a" }))));
  lever.position.copy(o(-0.1, 0.72, 0.42)); root.add(lever);
  const ped = new THREE.Mesh(boxGeo(o(-0.2, 0, 0.32), o(0.0, 0.74, 0.52)), twoTone(new THREE.MeshLambertMaterial({ color: "#4a5048" }))); ped.castShadow = true; root.add(ped);
  return { lamps, lever, ped, dials, o };
};
