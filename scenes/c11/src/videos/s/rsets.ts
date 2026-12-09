// Sets for "the man who rode the thunder" (1959): a white cloud sea under the jet, the dark top of the thunderhead and a
// North Carolina forest at evening. The storm inside is pure murk plus cloud wisps (world.ts, they face the camera).
import * as THREE from "three";
import { Batch, V, lam, boxGeo } from "./build";
import { ctex } from "./paint";
import { NOINK } from "./ink";
import { HIGH, TOP, WOOD, JY, TOPY } from "./story";

const M = (key: string, color: string) => lam(key, () => ({ color }));
const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

/** puffy cloud tops seen from above: soft round lumps, lit side up-left (tiles) */
const seaTex = (key: string, base: string, lumps: string[], rim: string) => ctex(key, 1024, 1024, (g) => {
  const r = rng(key.length * 977 + 13);
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  const blob = (x: number, y: number, rad: number, col: string) => {
    for (const [dx, dy] of [[0, 0], [1024, 0], [-1024, 0], [0, 1024], [0, -1024]]) {
      const gr = g.createRadialGradient(x + dx - rad * 0.3, y + dy - rad * 0.3, rad * 0.1, x + dx, y + dy, rad);
      gr.addColorStop(0, rim); gr.addColorStop(0.55, col); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x + dx, y + dy, rad, 0, 7); g.fill();
    }
  };
  for (let i = 0; i < 170; i++) blob(r() * 1024, r() * 1024, 40 + r() * 110, lumps[i % lumps.length]);
});

const plane = (root: THREE.Object3D, tex: THREE.Texture, x: number, y: number, z: number, size: number, rep: number) => {
  const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, fog: true }));
  m.position.set(x, y, z); m.layers.set(NOINK); root.add(m); return m;
};

/** returns the scrolling cloud-sea texture under the jet */
export const buildSky = (root: THREE.Object3D) => {
  const white = seaTex("seaWhite", "#e9eef6", ["rgba(255,255,255,0.95)", "rgba(236,241,250,0.9)", "rgba(214,224,240,0.85)"], "rgba(255,255,255,1)");
  const sea = plane(root, white, HIGH[0], JY - 32, HIGH[1], 2400, 14);
  plane(root, white, TOP[0], TOPY - 26, TOP[1], 2400, 14);
  const dark = ctex("seaStormCel", 1024, 1024, (g) => {
    const r = rng(991); g.fillStyle = "#3e4656"; g.fillRect(0, 0, 1024, 1024);
    const L: [number, number, number][] = []; for (let i = 0; i < 150; i++) L.push([r() * 1024, r() * 1024, 34 + r() * 80]);
    L.sort((a, b) => a[1] - b[1]);
    for (const [x, y, rad] of L) for (const [dx, dy] of [[0, 0], [1024, 0], [-1024, 0], [0, 1024], [0, -1024]]) {
      g.fillStyle = "#353c4a"; g.beginPath(); g.arc(x + dx + rad * 0.12, y + dy + rad * 0.16, rad, 0, 7); g.fill();
      g.fillStyle = "#5d6678"; g.beginPath(); g.arc(x + dx, y + dy, rad, 0, 7); g.fill();
      g.fillStyle = "#7a8496"; g.beginPath(); g.arc(x + dx - rad * 0.22, y + dy - rad * 0.24, rad * 0.62, 0, 7); g.fill();
      g.strokeStyle = "rgba(30,34,44,0.5)"; g.lineWidth = 3; g.beginPath(); g.arc(x + dx, y + dy, rad, 0.2, 2.6); g.stroke();
    }
  });
  plane(root, dark, TOP[0], TOPY, TOP[1], 220, 2.2);
  // a few big domes rising out of the thunderhead top
  const b = new Batch(), dome = M("stormDome", "#6a7486");
  for (const [x, z, s] of [[-34, -48, 14], [30, -60, 18], [-60, -20, 12], [52, -30, 12], [6, -90, 22]]) {
    b.add(new THREE.SphereGeometry(s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(TOP[0] + x, TOPY - 0.5, TOP[1] + z), dome);
  }
  b.build(root, false);
  return (sea.material as THREE.MeshBasicMaterial).map!;
};

/** the forest he lands in: one big oak in front (the canopy snags on it), pines and oaks all around */
export const buildWood = (root: THREE.Object3D) => {
  const b = new Batch(), [X, Z] = WOOD, r = rng(4242);
  b.add(boxGeo(V(X - 300, -1, Z - 300), V(X + 300, 0, Z + 300), 0, false), M("forestFloor", "#5d8a41"));
  const trunk = M("trunkW", "#6b4a32"), oak = M("oakW", "#5a9446"), oak2 = M("oakW2", "#4f8a40"), pine = M("pineW", "#3f7440"), pine2 = M("pineW2", "#4a8247");
  const oakAt = (x: number, z: number, h: number, cr: number, m: THREE.Material) => {
    b.add(new THREE.CylinderGeometry(0.22 * cr / 2.5, 0.34 * cr / 2.5, h, 9).translate(X + x, h / 2, Z + z), trunk);
    b.add(new THREE.SphereGeometry(cr, 16, 12).scale(1, 0.85, 1).translate(X + x, h + cr * 0.45, Z + z), m);
    b.add(new THREE.SphereGeometry(cr * 0.7, 14, 10).translate(X + x + cr * 0.6, h + cr * 0.1, Z + z + cr * 0.2), m);
    b.add(new THREE.SphereGeometry(cr * 0.65, 14, 10).translate(X + x - cr * 0.65, h + cr * 0.2, Z + z - cr * 0.1), m);
  };
  const pineAt = (x: number, z: number, h: number, m: THREE.Material) => {
    b.add(new THREE.CylinderGeometry(0.16, 0.26, h * 0.45, 8).translate(X + x, h * 0.22, Z + z), trunk);
    for (let k = 0; k < 3; k++) b.add(new THREE.ConeGeometry(h * (0.3 - k * 0.06), h * 0.42, 10).translate(X + x, h * (0.42 + k * 0.2), Z + z), m);
  };
  oakAt(0.4, -1.4, 6.6, 2.6, oak);                                   // the tree that catches him
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, d = 6 + r() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d - 4;
    if (z > -1 && x > -4 && x < 12) continue;                         // keep the camera side open
    if (r() < 0.55) pineAt(x, z, 9 + r() * 7, r() < 0.5 ? pine : pine2); else oakAt(x, z, 4 + r() * 3, 1.8 + r() * 1.4, r() < 0.5 ? oak : oak2);
  }
  for (let i = 0; i < 30; i++) { const x = -6 + r() * 20, z = -3 + r() * 4; b.add(new THREE.SphereGeometry(0.35 + r() * 0.4, 8, 6).scale(1.4, 0.7, 1).translate(X + x, 0.15, Z + z), M("bushW", "#4e8a3c")); }
  b.build(root);
};
