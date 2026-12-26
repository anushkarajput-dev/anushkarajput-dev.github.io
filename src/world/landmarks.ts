import * as THREE from "three";
import { box, clamp01, ease, FONT, hot, type Kit, lit, mix, neon, PALETTE, panel, rod, Screen, seeded, Site, v3 } from "./kit";

/** Where a landmark's pad is, and where the camera looks while you are on it. */
export interface Stop { id: string; site: Site; pad: { x: number; z: number }; heading: number; focus: THREE.Vector3 }

const WALL = 0x1c2133, TRIM = 0x2c3450, DARK = 0x0d101a;
const loop = (t: number, period: number) => t % period;
/** 0 to 1 between a and b, eased. */
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));

function hatchback(color: number) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhongMaterial({ color, specular: 0xffffff, shininess: 50 });
  g.add(box(1.9, 0.6, 4, paint, 0, 0.65, 0), box(1.66, 0.6, 2.1, panel(0x10151f), 0, 1.22, -0.25));
  g.add(box(1.7, 0.07, 1.7, paint, 0, 1.54, -0.3));
  g.add(box(1.6, 0.09, 0.06, lit(0xfff0d0, 2.6), 0, 0.78, 2.02), box(1.6, 0.09, 0.06, lit(0xff1024, 1.9), 0, 0.82, -2.02));
  for (const x of [-0.9, 0.9]) for (const z of [-1.25, 1.25]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14), panel(0x07080c));
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.36, z);
    g.add(w);
  }
  return g;
}

/** StallBreaker: three bays, one missing part, one new plan. */
function workshop(kit: Kit): Stop {
  const s = new Site(kit, 33, 30, -Math.PI / 2);
  const W = 27, D = 11, H = 7;
  s.add(box(W, H, 0.5, panel(WALL), 0, H / 2, -D / 2));
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) { s.add(box(0.5, H, D, panel(WALL), x, H / 2, 0)); s.solid(x, H / 2, 0, 0.25, H / 2, D / 2); }
  s.add(box(W + 1, 0.6, D + 2, panel(TRIM), 0, H + 0.3, 0.4));
  s.add(box(W + 1, 1.7, 0.4, panel(DARK), 0, H + 1.2, D / 2 + 1.2));
  s.add(box(W + 1.1, 0.1, 0.1, lit(PALETTE.ember, 2.6), 0, H + 0.32, D / 2 + 1.45));
  s.solid(0, H / 2, -D / 2, W / 2, H / 2, 0.3);
  s.add(neon("STALLBREAKER", { height: 2.7, color: PALETTE.ember }), -4.2, H + 1.25, D / 2 + 1.45);
  s.add(neon("गैराज", { height: 2.3, color: PALETTE.auto }), 9.4, H + 1.25, D / 2 + 1.45);
  const bays = [-9, 0, 9];
  const lamps = bays.map((x) => {
    const l = s.add(box(6.5, 0.08, 0.3, lit(0xdfe9ff, 2.2), x, H - 0.3, 0));
    s.add(box(8, 0.04, D - 1, panel(0x252b3e), x, 0.03, 0));
    s.add(box(1.2, 1.1, 0.7, panel(0x8a2b1a), x + 3, 0.55, -4.4));
    return l;
  });
  const inside = new THREE.PointLight(0xffd9b0, 420, 40, 1.7);
  s.add(inside, 0, 5.6, 5.5);
  const cars = [hatchback(0x2a62c9), hatchback(0xb3202e), hatchback(0xc9c2b2)];
  cars.forEach((c, i) => s.add(c, bays[i], 0.04, -0.6));
  const beacon = s.add(box(0.5, 0.3, 0.3, lit(0xff2030, 3), 0, 1.85, -0.6));
  const alarm = s.glow(0, 9, 0xff3a18, 15, 1.1);
  s.glow(-9, 10, 0xffc48a, 12, 0.6); s.glow(9, 10, 0xffc48a, 12, 0.6);

  // The day's plan, on the roof
  const board = new Screen(17, 5.2, 900);
  s.add(board.mesh, 0, H + 5.4, -1);
  s.add(box(17.6, 5.8, 0.3, panel(DARK), 0, H + 5.4, -1.25));
  for (const x of [-7, 7]) s.add(box(0.35, 2.6, 0.35, panel(TRIM), x, H + 1.6, -1.2));
  const rows = ["BAY 1", "BAY 2", "BAY 3"];
  // row, start, length before and after the re-plan
  const jobs = [
    { a: [0, 0.02, 0.3], b: [0, 0.02, 0.3] }, { a: [0, 0.36, 0.34], b: [0, 0.36, 0.22] }, { a: [1, 0.08, 0.34], b: [2, 0.62, 0.34], late: true },
    { a: [1, 0.48, 0.28], b: [1, 0.08, 0.28] }, { a: [2, 0.02, 0.26], b: [2, 0.02, 0.26] }, { a: [2, 0.34, 0.3], b: [2, 0.31, 0.28] }, { a: [1, 0.8, 0.16], b: [1, 0.42, 0.16] }, { a: [0, 0.75, 0.2], b: [0, 0.62, 0.2] },
  ];
  let drawn = -1;
  const draw = (t: number) => {
    const g = board.g, w = board.w, h = board.h, left = 118, top = 62, rh = (h - top - 14) / 3;
    const missing = t > 2 && t < 5.4, moved = span(t, 5.2, 7.4) * (1 - span(t, 12.6, 13.6)), saved = t > 7.4 && t < 12.6;
    g.fillStyle = "#070b14"; g.fillRect(0, 0, w, h);
    g.font = `700 38px ${FONT.display}`; g.textBaseline = "middle"; g.textAlign = "left";
    g.fillStyle = missing ? "#ff5a3a" : saved ? "#35e6a0" : "#ffc400";
    g.fillText(missing ? "PART MISSING. RE-PLANNING THE DAY" : saved ? "NEW PLAN. EVERY PROMISE KEPT" : "TODAY", 16, 32);
    rows.forEach((r, i) => {
      g.fillStyle = "#0f1626"; g.fillRect(left, top + i * rh, w - left - 14, rh - 8);
      g.fillStyle = "#7f8db0"; g.font = `600 30px ${FONT.display}`; g.fillText(r, 16, top + (i + 0.45) * rh);
    });
    for (const j of jobs) {
      const [r, x, l] = [0, 1, 2].map((k) => mix(j.a[k], j.b[k], moved));
      const span_ = w - left - 14;
      g.fillStyle = j.late ? (missing && Math.floor(t * 5) % 2 ? "#ff2d2d" : moved > 0.5 ? "#35e6a0" : "#c9482a") : moved > 0.02 && j.a !== j.b && String(j.a) !== String(j.b) ? "#ffc400" : "#3a6fd8";
      g.beginPath(); g.roundRect(left + x * span_, top + r * rh + 7, l * span_, rh - 22, 7); g.fill();
    }
    board.done();
  };
  s.update = (time) => {
    const t = loop(time, 14), missing = t > 2 && t < 5.4;
    if (Math.floor(time * 20) !== drawn) { drawn = Math.floor(time * 20); draw(t); }
    beacon.visible = missing && Math.floor(t * 5) % 2 === 0;
    alarm.power = missing ? 1.1 + Math.sin(t * 16) * 0.6 : t > 7.4 && t < 12.6 ? 0.9 : 0.5;
    alarm.color.setHex(missing ? 0xff2a14 : t > 7.4 && t < 12.6 ? 0x20e090 : 0xffa060);
    // The red car waits outside; the cream one takes its bay.
    const out = span(t, 4.2, 5.8) * (1 - span(t, 12.4, 13.8)), swap = span(t, 5.6, 7.2) * (1 - span(t, 11.2, 12.6));
    cars[1].position.set(0, 0.04, mix(-0.6, 10.5, out));
    beacon.position.z = cars[1].position.z - 0.3;
    cars[2].position.set(mix(9, 0, swap), 0.04, -0.6 + Math.sin(swap * Math.PI) * 7);
    cars[2].rotation.y = Math.sin(swap * Math.PI) * 0.9;
    lamps[1].visible = !(missing && Math.sin(t * 40) > 0.6);
  };
  draw(0);
  return { id: "workshop", site: s, pad: { x: 14, z: 30 }, heading: -Math.PI / 2, focus: v3(32, 7, 30) };
}

/** Kinshift: a window goes dark, three are asked, one says yes. */
function careHouse(kit: Kit): Stop {
  const s = new Site(kit, -33, 30, Math.PI / 2);
  const W = 19, H = 15.8, D = 10;
  s.add(box(W, H, D, panel(0x182236), 0, H / 2, 0));
  s.solid(0, H / 2, 0, W / 2, H / 2, D / 2);
  s.add(box(W + 1, 0.5, D + 1, panel(TRIM), 0, H + 0.25, 0));
  s.add(box(5, 3.4, 0.4, lit(0xffc98a, 1.1), 0, 1.7, D / 2));
  s.add(box(7, 0.3, 3, panel(TRIM), 0, 3.9, D / 2 + 1.4));
  for (let f = 1; f < 5; f++) { s.add(box(W + 0.3, 0.18, 0.9, panel(TRIM), 0, 1.2 + f * 3.1, D / 2 + 0.3)); s.add(box(W + 0.3, 0.05, 0.05, lit(PALETTE.leaf, 0.9), 0, 1.3 + f * 3.1, D / 2 + 0.76)); }
  const cols = 8, floors = 4, N = cols * floors;
  const glass = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.55, 1.9), new THREE.MeshBasicMaterial(), cols * floors);
  const m = new THREE.Matrix4();
  for (let i = 0; i < cols * floors; i++) { glass.setMatrixAt(i, m.makeTranslation((i % cols - (cols - 1) / 2) * 2.25, 5.6 + Math.floor(i / cols) * 3.1, D / 2 + 0.03)); glass.setColorAt(i, new THREE.Color(0)); }
  s.add(glass);
  s.add(neon("KINSHIFT", { height: 3.1, color: 0x2ee6a6 }), -2.4, H + 2.2, D / 2 - 0.5);
  s.add(neon("घर", { height: 3, color: PALETTE.auto }), 6.2, H + 2.2, D / 2 - 0.5);
  s.add(box(15, 0.2, 0.2, panel(TRIM), 0, H + 0.7, D / 2 - 0.6));
  s.glow(0, 9, 0xffc27a, 15, 0.8);
  const mood = s.glow(0, 15, 0x2ee6a6, 13, 0.6);
  const rnd = seeded(5), base = Array.from({ length: cols * floors }, () => (rnd() > 0.45 ? 0.35 + rnd() * 0.5 : 0.05));
  const warm = new THREE.Color(1, 0.66, 0.34), c = new THREE.Color();
  const red = hot(0xff1028, 1.7), ask = hot(PALETTE.auto, 1.9), yes = hot(0x2effa8, 2.4);
  s.update = (time) => {
    const T = 9, round = Math.floor(time / T), t = time % T, r = seeded(round + 11);
    const gone = Math.floor(r() * N), asked = [Math.floor(r() * N), Math.floor(r() * N), Math.floor(r() * N)].map((x) => (x === gone ? (x + 1) % N : x));
    for (let i = 0; i < N; i++) c.copy(warm).multiplyScalar(base[i] * 1.2), glass.setColorAt(i, c);
    const blink = Math.sin(time * 9) > -0.2;
    if (t > 1 && t < 6) glass.setColorAt(gone, blink ? red : c.setRGB(0.1, 0, 0));
    asked.forEach((w, k) => { if (t > 2.2 + k * 0.7 && t < 6) glass.setColorAt(w, Math.sin(time * 6 + k) > -0.3 ? ask : c.setRGB(0.3, 0.2, 0)); });
    if (t > 6) { glass.setColorAt(asked[1], yes); glass.setColorAt(gone, yes); }
    glass.instanceColor!.needsUpdate = true;
    mood.color.setHex(t > 1 && t < 2.6 ? 0xff2438 : t < 6 && t > 1 ? PALETTE.auto : 0x2ee6a6);
  };
  return { id: "care", site: s, pad: { x: -14, z: 30 }, heading: Math.PI / 2, focus: v3(-32, 10, 30) };
}

/** LLM Gateway: hits fly straight through, misses go up to a model and back. */
function toll(kit: Kit): Stop {
  const s = new Site(kit, 0, -44, 0);
  for (const x of [-8, 0, 8]) {
    s.add(box(x ? 1.2 : 0.7, 7.4, 1.6, panel(TRIM), x, 3.7, 0));
    s.solid(x, 3.7, 0, x ? 0.6 : 0.35, 3.7, 0.8);
    s.add(box(0.1, 6.6, 0.1, lit(PALETTE.auto, 2.2), x, 3.5, 0.86));
  }
  s.add(box(18, 1.9, 1.8, panel(DARK), 0, 7.9, 0));
  s.add(box(18.2, 0.12, 0.12, lit(PALETTE.auto, 2.6), 0, 6.95, 0.95));
  s.add(neon("CACHE HIT  <50 ms", { height: 1.25, color: 0x2effa8 }), 4, 7.9, 0.95);
  s.add(neon("ASK A MODEL", { height: 1.25, color: PALETTE.ember }), -4, 7.9, 0.95);
  s.add(box(13, 2.5, 0.3, panel(DARK), 0, 10.6, 0.1));
  s.add(neon("LLM GATEWAY", { height: 2.5, color: PALETTE.auto }), 0, 10.6, 0.4);
  const ring = s.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 8, 60), lit(PALETTE.ember, 2.6)), -4, 16.5, 0);
  const ring2 = s.add(new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.07, 8, 50), lit(PALETTE.chilli, 2.6)), -4, 16.5, 0);
  s.add(neon("MODEL", { height: 0.9, color: 0xffffff, k: 1.1, double: true }), -4, 16.5, 0);
  s.glow(4, 4, 0x2effa8, 12, 0.9); s.glow(-4, 4, PALETTE.ember, 12, 0.9);
  const N = 18, packets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshBasicMaterial(), N);
  packets.frustumCulled = false;
  s.add(packets);
  const o = new THREE.Object3D(), green = hot(0x18f59a, 1.7), amber = hot(0xff5a14, 1.9);
  s.update = (t) => {
    for (let i = 0; i < N; i++) {
      const hit = i % 3 !== 0;
      if (hit) { const u = (t * 0.42 + i / N) % 1; o.position.set(4 + Math.sin(i * 9) * 1.3, 3.6 + Math.sin(i * 5) * 0.7, mix(17, -17, u)); }
      else {
        const u = (t * 0.11 + i / N) % 1;
        if (u < 0.3) o.position.set(-4, 3.6, mix(17, 1.4, ease(u / 0.3)));
        else if (u < 0.45) o.position.set(-4, mix(3.6, 16.5, ease((u - 0.3) / 0.15)), 1.4);
        else if (u < 0.6) o.position.set(-4 + Math.sin(u * 90) * 0.5, 16.5 + Math.cos(u * 90) * 0.5, 0);
        else if (u < 0.75) o.position.set(-4, mix(16.5, 3.6, ease((u - 0.6) / 0.15)), -1.4);
        else o.position.set(-4, 3.6, mix(-1.4, -17, (u - 0.75) / 0.25));
      }
      o.rotation.set(t * 2 + i, t * 1.6 + i, 0);
      o.updateMatrix();
      packets.setMatrixAt(i, o.matrix);
      packets.setColorAt(i, hit ? green : amber);
    }
    packets.instanceMatrix.needsUpdate = true;
    packets.instanceColor!.needsUpdate = true;
    ring.rotation.set(t * 0.7, t * 0.5, 0); ring2.rotation.set(-t * 0.9, t * 0.8, 0);
  };
  return { id: "toll", site: s, pad: { x: 0, z: -31 }, heading: 0, focus: v3(0, 8, -44) };
}

/** Sanas: calls stream up the mast, and the bad ones turn red. */
function tower(kit: Kit): Stop {
  const s = new Site(kit, 33, -30, -Math.PI / 2);
  s.add(box(16, 5, 9, panel(WALL), 0, 2.5, 0)); s.solid(0, 2.5, 0, 8, 2.5, 4.5);
  s.add(box(16.6, 0.12, 9.6, lit(PALETTE.sky, 1.6), 0, 5.05, 0)); s.add(box(16.4, 0.4, 9.4, panel(TRIM), 0, 5.3, 0));
  s.add(neon("SANAS", { height: 2.6, color: PALETTE.sky }), 0, 7, 4.2);
  const H = 40, steel = panel(0x39435f), at = (y: number, i: number) => { const r = mix(3.3, 0.5, (y - 5) / (H - 5)), a = Math.PI / 4 + (i * Math.PI) / 2; return v3(Math.cos(a) * r, y, Math.sin(a) * r); };
  for (let i = 0; i < 4; i++) s.add(rod(at(5, i), at(H, i), 0.13, steel));
  for (let y = 5; y < H - 3; y += 5) for (let i = 0; i < 4; i++) { s.add(rod(at(y, i), at(y + 5, (i + 1) % 4), 0.06, steel)); s.add(rod(at(y, i), at(y, (i + 1) % 4), 0.06, steel)); }
  for (const y of [15, 25, 35]) s.add(box(1.4, 0.16, 1.4, lit(PALETTE.sky, 2.4), 0, y, 0));
  const top = s.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), lit(0xffffff, 3)), 0, H + 0.6, 0);
  const waves = [0, 1, 2, 3].map(() => s.add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: hot(PALETTE.sky, 2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), 0, H + 0.6, 0));
  // A voice, as bars
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 1, 0.12), new THREE.MeshBasicMaterial(), 44);
  s.add(bars, 0, 2.5, 4.62);
  s.glow(0, 9, PALETTE.sky, 15, 0.9);
  const N = 54, calls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial(), N);
  calls.frustumCulled = false;
  s.add(calls);
  const o = new THREE.Object3D(), blue = hot(PALETTE.sky, 2.2), bad = hot(0xff1028, 2.2), rnd = seeded(77);
  const seeds = Array.from({ length: N }, () => ({ a: rnd() * Math.PI * 2, r: 14 + rnd() * 20, p: rnd(), v: 0.09 + rnd() * 0.05 }));
  s.update = (t) => {
    seeds.forEach((c, i) => {
      const u = (c.p + t * c.v) % 1, flagged = i % 8 === 0;
      if (u < 0.5) { const k = ease(u / 0.5); o.position.set(Math.cos(c.a) * mix(c.r, 0.3, k), mix(12 + (i % 5) * 2, 8, k), Math.sin(c.a) * mix(c.r, 0.3, k)); }
      else if (flagged) { const k = (u - 0.5) / 0.5; o.position.set(Math.sin(k * 9 + i) * k * 6, 8 + Math.sin(k * Math.PI) * 9, k * 9); }
      else { const k = (u - 0.5) / 0.5; o.position.set(Math.cos(k * 22 + i) * mix(1.6, 0.3, k), mix(8, H, k), Math.sin(k * 22 + i) * mix(1.6, 0.3, k)); }
      o.scale.setScalar(flagged && u > 0.42 ? 1.7 : 1);
      o.rotation.set(0, 0, 0);
      o.updateMatrix();
      calls.setMatrixAt(i, o.matrix);
      calls.setColorAt(i, flagged && u > 0.42 ? bad : blue);
    });
    calls.instanceMatrix.needsUpdate = true; calls.instanceColor!.needsUpdate = true;
    for (let i = 0; i < 44; i++) {
      const loud = Math.abs(Math.sin(t * 1.3 + i * 0.09)) * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + t * 7) * Math.sin(i * 0.61 - t * 4)));
      o.position.set((i - 21.5) * 0.31, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 0.12 + loud * 3.2, 1); o.updateMatrix();
      bars.setMatrixAt(i, o.matrix); bars.setColorAt(i, blue);
    }
    bars.instanceMatrix.needsUpdate = true; bars.instanceColor!.needsUpdate = true;
    waves.forEach((w, i) => { const u = (t * 0.34 + i / 4) % 1; w.scale.setScalar(1 + u * 26); w.material.opacity = (1 - u) ** 2; });
    top.scale.setScalar(1 + 0.25 * Math.sin(t * 5));
  };
  return { id: "tower", site: s, pad: { x: 14, z: -26 }, heading: -Math.PI / 2, focus: v3(32, 13, -30) };
}

function trophy(k: number) {
  const gold = new THREE.MeshPhongMaterial({ color: 0xd99a16, emissive: 0x5a3500, specular: 0xfff0b0, shininess: 90 });
  const pts = [[0, 0], [0.42, 0], [0.42, 0.18], [0.16, 0.28], [0.12, 0.62], [0.3, 0.8], [0.5, 1.15], [0.56, 1.6], [0.5, 1.6], [0.42, 1.2], [0, 0.95]].map(([x, y]) => new THREE.Vector2(x * k, (y - 0.8) * k));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 22), gold));
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.26 * k, 0.05 * k, 6, 16), gold); h.position.set(s * 0.62 * k, 0.45 * k, 0); g.add(h); }
  return g;
}

/** Achievements: an open arena with trophies in the way. */
function arena(kit: Kit): Stop {
  const s = new Site(kit, -32, -30, Math.PI / 2);
  const a0 = Math.PI * 0.36, a1 = Math.PI * 1.28;
  for (let k = 0; k < 5; k++) {
    const r = 11 + k * 1.3, h = 1.1 + k * 1.1;
    s.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, a0, a1), new THREE.MeshLambertMaterial({ color: k % 2 ? 0x27304a : 0x1c2235, side: THREE.DoubleSide })), 0, h / 2, 0);
    s.add(new THREE.Mesh(new THREE.RingGeometry(r, r + 1.3, 64, 1, a0 - Math.PI / 2, a1).rotateX(-Math.PI / 2), panel(k % 2 ? 0x2c3654 : 0x222a42)), 0, h, 0);
    const rail = s.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 90, a1).rotateX(-Math.PI / 2), lit(k === 4 ? PALETTE.auto : PALETTE.violet, k === 4 ? 2.6 : 1.3)), 0, h + 0.05, 0);
    rail.rotation.y = a0 - Math.PI / 2;
  }
  for (let i = 0; i <= 14; i++) { const a = a0 + (a1 * i) / 14; s.solid(Math.sin(a) * 12, 2, Math.cos(a) * 12, 1.6, 2, 0.8, a); }
  for (const a of [0.42, 0.8, 1.2, 1.58]) {
    const x = Math.sin(a * Math.PI) * 16.6, z = Math.cos(a * Math.PI) * 16.6;
    s.add(box(0.4, 15, 0.4, panel(TRIM), x, 7.5, z)); s.add(box(2.6, 1.3, 0.3, lit(0xfff2d8, 3.4), x, 15, z)).lookAt(s.x, 0, s.z);
  }
  const board = new Screen(15, 4.6, 900, 1);
  s.add(board.mesh, 0, 10.6, -15.6); s.add(box(15.6, 5.2, 0.3, panel(DARK), 0, 10.6, -15.85));
  for (const x of [-6, 6]) s.add(box(0.4, 9, 0.4, panel(TRIM), x, 4.5, -16));
  const lines = [["RANK 39", "CodeChef Starters 234, worldwide"], ["TOP 4", "of 62,000+ teams, TVS Credit E.P.I.C 7.0"], ["TOP 2.3%", "Amazon ML Summer School 2026"], ["FINALIST", "ChurnZero, IIT Kharagpur"]];
  const draw = (i: number) => {
    const g = board.g; g.fillStyle = "#0a0813"; g.fillRect(0, 0, board.w, board.h); g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#ffcf4a"; g.font = `700 150px ${FONT.display}`; g.fillText(lines[i][0], board.w / 2, board.h * 0.42);
    g.fillStyle = "#e9e2ff"; g.font = `600 40px ${FONT.display}`; g.fillText(lines[i][1], board.w / 2, board.h * 0.8); board.done();
  };
  s.glow(0, 0, 0xfff0d0, 17, 1.0); s.glow(0, 12, PALETTE.violet, 12, 0.6);
  const light = new THREE.PointLight(0xfff0d8, 260, 40, 1.6); s.add(light, 0, 11, 2);
  const podium: [number, number, number, number][] = [[0, -5, 1.35, 1.7], [-3.6, -4, 0.9, 1.35], [3.6, -4, 0.6, 1.25], [-2.3, 2.6, 0, 1], [2.3, 2.6, 0, 1], [0, 4.6, 0, 1.1]];
  for (const [x, z, h, k] of podium) {
    if (h) { s.add(box(2.6, h, 2.6, panel(0x33406a), x, h / 2, z)); s.add(box(2.66, 0.08, 2.66, lit(PALETTE.auto, 1.6), x, h, z)); s.solid(x, h / 2, z, 1.3, h / 2, 1.3); }
    const p = s.at(x, z);
    kit.loose(trophy(k), kit.R.ColliderDesc.cylinder(0.8 * k, 0.45 * k), p.x, h + 0.8 * k + 0.02, p.z, 0.25);
  }
  let shown = -1;
  s.update = (t) => { const i = Math.floor(t / 3.2) % lines.length; if (i !== shown) { shown = i; draw(i); } };
  return { id: "stadium", site: s, pad: { x: -14, z: -30 }, heading: Math.PI / 2, focus: v3(-33, 5, -30) };
}

/** Contact: paper planes leave from the post office roof. */
function postOffice(kit: Kit): Stop {
  const s = new Site(kit, 0, -84, 0);
  s.add(box(30, 9, 9, panel(0x2a1a2a), 0, 4.5, 0)); s.solid(0, 4.5, 0, 15, 4.5, 4.5);
  s.add(box(31, 0.6, 10.4, panel(TRIM), 0, 9.3, 0)); s.add(box(31.1, 0.12, 0.12, lit(PALETTE.chilli, 2.6), 0, 9, 5.3));
  for (let i = -3; i <= 3; i++) { s.add(box(0.6, 9, 0.6, panel(0x3b2438), i * 4.6, 4.5, 5)); if (i < 3) s.add(box(3.1, 5.6, 0.1, lit(i % 2 ? 0xff9a6a : 0xffc68c, 0.42), i * 4.6 + 2.3, 3.6, 4.56));
    if (i < 3) { s.add(box(3.1, 0.12, 0.14, panel(DARK), i * 4.6 + 2.3, 4.9, 4.6)); s.add(box(0.12, 5.6, 0.14, panel(DARK), i * 4.6 + 2.3, 3.6, 4.6)); } }
  s.add(box(18, 3, 0.3, panel(DARK), 0, 12, 4.3));
  s.add(neon("POST OFFICE", { height: 3.4, color: PALETTE.chilli }), 0, 12, 4.6);
  s.add(neon("डाकघर", { height: 2, color: PALETTE.auto }), -9.6, 15, 4); s.add(neon("ಅಂಚೆ ಕಚೇರಿ", { height: 2, color: PALETTE.sky }), 9, 15, 4);
  // A pillar box, twice life size
  const red = new THREE.MeshPhongMaterial({ color: 0xc31226, specular: 0xff9a9a, shininess: 60 });
  const pillar = new THREE.Group();
  pillar.add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.25, 4.2, 28), red)); pillar.add(box(1.4, 0.22, 0.2, panel(0x050505), 0, 1.1, 1.14));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.36, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), red); cap.position.y = 2.1; cap.scale.y = 0.5; pillar.add(cap);
  const label = neon("SAY HELLO", { height: 0.62, color: 0xffffff, k: 1.2 }); label.position.set(0, 0.3, 1.3); pillar.add(label);
  s.add(pillar, 7, 2.1, 9.5); s.solid(7, 2.1, 9.5, 1.2, 2.1, 1.2);
  s.glow(0, 11, 0xff5a7a, 17, 0.8);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 1.1, -0.55, 0, -0.6, 0, 0, -0.35, 0, 0, 1.1, 0, 0, -0.35, 0.55, 0, -0.6, 0, 0, 1.1, 0, -0.3, -0.45, 0, 0, -0.35], 3));
  const N = 26, planes = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ color: hot(0xfff0e0, 1.25), side: THREE.DoubleSide }), N);
  planes.frustumCulled = false; s.add(planes);
  const o = new THREE.Object3D(), next = v3(0, 0, 0);
  const path = (u: number, i: number, out: THREE.Vector3) => out.set(7 * (1 - u) + Math.sin(u * 7 + i * 2.4) * (3 + u * 22), 4 + u * 34, 9.5 + Math.cos(u * 6 + i * 1.7) * (1 + u * 20) - u * 6);
  s.update = (t) => {
    for (let i = 0; i < N; i++) { const u = (t * 0.045 + i / N) % 1; path(u, i, o.position); path(u + 0.01, i, next); o.lookAt(next); o.scale.setScalar(Math.min(1, u * 12) * (1 - ease((u - 0.8) / 0.2))); o.updateMatrix(); planes.setMatrixAt(i, o.matrix); }
    planes.instanceMatrix.needsUpdate = true;
  };
  return { id: "post", site: s, pad: { x: 0, z: -71 }, heading: 0, focus: v3(0, 9, -84) };
}

/** The night market: one stall for each smaller project. */
function market(kit: Kit): Stop {
  const s = new Site(kit, -84, 0, Math.PI / 2);
  const stalls: [string, number, number][] = [["ದೋಸೆ", PALETTE.auto, 0x6a3a10], ["NDR RESCUE", PALETTE.sky, 0x2a3f66], ["चाय", PALETTE.leaf, 0x1a4a34], ["L1 TRIAGE", PALETTE.violet, 0x3a2a66], ["पान", PALETTE.chilli, 0x5a1a2c]];
  stalls.forEach(([name, color, cloth], i) => {
    const x = (i - 2) * 8, z = Math.abs(i - 2) * 1.1;
    s.add(box(6.4, 1.1, 2.2, panel(0x2b2430), x, 0.55, z + 1.4)); s.add(box(6.5, 0.08, 0.08, lit(color, 2.2), x, 1.12, z + 2.52)); s.solid(x, 1.6, z, 3.2, 1.6, 2.4);
    s.add(box(6.6, 3.6, 0.2, panel(0x1a1726), x, 1.8, z - 2.2));
    for (let k = 0; k < 6; k++) { const strip = s.add(box(1.1, 0.08, 5.4, panel(k % 2 ? cloth : 0xb8b0a4), x - 2.75 + k * 1.1, 4.1, z + 0.6)); strip.rotation.x = 0.2; }
    for (const px of [-3.2, 3.2]) s.add(box(0.12, 4, 0.12, panel(TRIM), x + px, 2, z + 2.6));
    s.add(box(6.4, 1.7, 0.16, panel(DARK), x, 5.5, z + 2.25));
    s.add(neon(name, { height: name.length < 5 ? 1.9 : 1.35, color }), x, 5.5, z + 2.4);
    s.add(box(1.2, 0.1, 0.5, lit(0xffc98a, 2.2), x, 3.6, z + 0.4));
    const p = s.at(x, z + 5);
    kit.glow(p.x, p.z, i % 2 ? 0xffb060 : color, 9, 0.8);
    // Goods on the counter
    for (let k = 0; k < 5; k++) { const h = 0.3 + ((k * 7 + i * 3) % 4) * 0.14; s.add(box(0.5, h, 0.5, panel([0x9a6b3a, 0xc2a26a, 0x6d7f9c, 0x8f3b46, 0x4f8a6b][(k + i) % 5]), x - 2.2 + k * 1.1, 1.1 + h / 2, z + 1.4)); }
  });
  const bulbs: THREE.Vector3[] = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i <= 34; i++) { const u = i / 34; bulbs.push(v3(mix(-20, 20, u), 8 - Math.abs(Math.sin(u * Math.PI * 4)) * 1.3, 3 + k * 3.4)); }
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial(), bulbs.length), m = new THREE.Matrix4();
  bulbs.forEach((b, i) => { lights.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z)); lights.setColorAt(i, hot(0xffb457, 2.6)); });
  s.add(lights);
  const light = new THREE.PointLight(0xffb060, 70, 34, 1.7); s.add(light, 0, 6, 7);
  const c = new THREE.Color();
  s.update = (t) => { for (let i = 0; i < bulbs.length; i += 3) lights.setColorAt(i, c.copy(hot(0xffb457, 1.6 + Math.sin(t * 3 + i)))); lights.instanceColor!.needsUpdate = true; };
  return { id: "market", site: s, pad: { x: -71, z: 0 }, heading: Math.PI / 2, focus: v3(-84, 4, 0) };
}

/** Experience: the metro, with a stop for every place so far. */
function metro(kit: Kit): Stop {
  const s = new Site(kit, 84, 0, -Math.PI / 2);
  const Y = 9.5, L = 170, concrete = panel(0x2b3044);
  s.add(box(L * 2, 1.1, 5.4, concrete, 0, Y - 1, 0)); s.add(box(L * 2, 0.6, 0.25, concrete, 0, Y - 0.2, 2.6)); s.add(box(L * 2, 0.07, 0.07, lit(PALETTE.violet, 2), 0, Y - 0.5, 2.76));
  for (let x = -L; x <= L; x += 20) { s.add(box(1.8, Y - 1.5, 1.8, concrete, x + 10, (Y - 1.5) / 2, 0)); s.solid(x + 10, 4, 0, 0.9, 4, 0.9); }
  s.add(box(42, 0.5, 4, concrete, 0, Y - 0.4, 5)); s.add(box(44, 0.4, 11, panel(TRIM), 0, Y + 6.4, 1.6)); s.add(box(44, 0.1, 0.1, lit(PALETTE.violet, 2.6), 0, Y + 6.2, 7.1));
  for (let x = -20; x <= 20; x += 8) s.add(box(0.3, 6.4, 0.3, panel(TRIM), x, Y + 3, 6.4));
  s.add(box(38, 0.12, 0.5, lit(0xe8e4ff, 1.8), 0, Y + 6, 3.6));
  for (let i = 0; i < 16; i++) s.add(box(4, 0.3, 0.62, concrete, -16, 0.4 + i * 0.55, 15.6 - i * 0.6));
  s.solid(-16, 2, 11, 2, 2, 5);
  s.add(neon("LUCKNOW  →  BENGALURU", { height: 2.4, color: PALETTE.violet }), 0, Y + 8.2, 7);
  // The line map
  const map = new Screen(24, 5.2, 1100, 0.9);
  s.add(map.mesh, 3, 4.2, 6.2); s.add(box(24.5, 5.7, 0.3, panel(DARK), 3, 4.2, 6)); s.solid(3, 2.5, 6, 12, 2.5, 0.3);
  s.glow(0, 11, PALETTE.violet, 17, 0.8); s.glow(-12, 14, 0xe8e4ff, 9, 0.4);
  const stops = [["2023", "IET Lucknow"], ["Jul 2026", "The Algorithm"], ["Sep 2026", "Sanas"], ["2027", "Your team?"]];
  const draw = (pulse: number) => {
    const g = map.g, w = map.w, y = map.h * 0.5; g.fillStyle = "#0a0a16"; g.fillRect(0, 0, w, map.h);
    g.strokeStyle = "#a884ff"; g.lineWidth = 9; g.beginPath(); g.moveTo(110, y); g.lineTo(w * 0.7, y); g.stroke();
    g.setLineDash([12, 12]); g.beginPath(); g.moveTo(w * 0.7, y); g.lineTo(w - 110, y); g.stroke(); g.setLineDash([]);
    stops.forEach(([when, name], i) => {
      const x = 110 + ((w - 220) * i) / 3, last = i === 3;
      g.beginPath(); g.arc(x, y, last ? 15 + pulse * 5 : 15, 0, 7); g.fillStyle = last ? "#0a0a16" : "#fff"; g.fill(); g.lineWidth = 7; g.strokeStyle = last ? "#ffc400" : "#a884ff"; g.stroke();
      g.textAlign = "center"; g.fillStyle = last ? "#ffc400" : "#fff"; g.font = `700 38px ${FONT.display}`; g.fillText(name, x, y + 62); g.fillStyle = "#9a94c4"; g.font = `600 30px ${FONT.display}`; g.fillText(when, x, y - 44);
    });
    map.done();
  };
  const train = new THREE.Group(), shell = new THREE.MeshPhongMaterial({ color: 0x8f97ad, specular: 0xffffff, shininess: 50 });
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 13.4;
    train.add(box(13, 3.3, 3, shell, x, 1.9, 0), box(12, 1.1, 3.06, lit(0xffe6bd, 1.5), x, 2.35, 0), box(13, 0.22, 3.08, lit(PALETTE.violet, 2.2), x, 1.05, 0));
    for (let k = -2; k <= 2; k++) train.add(box(0.5, 1.2, 3.1, shell, x + k * 2.5, 2.35, 0));
  }
  for (const e of [-1, 1]) train.add(box(0.1, 0.4, 2.2, lit(e > 0 ? 0xfff2d8 : 0xff2030, 4), e * 26.7, 1.2, 0));
  s.add(train, 0, Y - 0.45, 0);
  let drawn = -1;
  s.update = (t) => {
    const T = 22, u = t % T; // in, wait, out
    train.position.x = u < 7 ? mix(-200, 0, 1 - (1 - clamp01(u / 7)) ** 2) : u < 12 ? 0 : mix(0, 220, clamp01((u - 12) / 7) ** 2);
    if (Math.floor(t * 12) !== drawn) { drawn = Math.floor(t * 12); draw(0.5 + 0.5 * Math.sin(t * 4)); }
  };
  return { id: "metro", site: s, pad: { x: 70.5, z: 0 }, heading: -Math.PI / 2, focus: v3(84, 7, 0) };
}

/** The arch at the start and the ring of text over the main crossing. */
export function buildGate(kit: Kit) {
  const s = new Site(kit, 0, 43, 0);
  for (const x of [-9, 9]) { s.add(box(1.3, 11, 1.3, panel(TRIM), x, 5.5, 0)); s.solid(x, 5.5, 0, 0.65, 5.5, 0.65); for (const e of [-0.66, 0.66]) s.add(box(0.1, 10.6, 0.1, lit(PALETTE.auto, 2.6), x + e, 5.4, 0.68)); }
  s.add(box(19.4, 0.7, 1.3, panel(DARK), 0, 7.6, 0)); s.add(box(19.4, 0.5, 1, panel(DARK), 0, 11.2, 0));
  s.add(box(19.4, 0.1, 0.1, lit(0x14ffb0, 2.4), 0, 7.2, 0.68));
  const name = s.add(neon("ANUSHKA RAJPUT", { height: 3.5, color: PALETTE.auto, k: 1.5 }), 0, 9.45, 0.72);
  s.add(neon("ಅನುಷ್ಕಾ  ·  अनुष्का", { height: 2.6, color: PALETTE.auto }), 0, 9.45, -0.72, Math.PI);
  s.glow(0, 3, PALETTE.auto, 14, 0.7);

  const text = "BUILDS AGENTS THAT RUN REAL OPERATIONS   ◆   ", c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = 4096; c.height = 200; g.font = `700 150px ${FONT.display}`; const w = g.measureText(text).width; g.setTransform(4096 / w, 0, 0, 1, 0, 0); g.fillStyle = "#38c6ff"; g.shadowColor = "#38c6ff"; g.shadowBlur = 16; g.textBaseline = "middle"; g.fillText(text, 0, 104);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 2.5, 96, 1, true), new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, fog: false, color: hot(0xffffff, 1.35) }));
  const back = new THREE.Mesh(ring.geometry, new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false, color: new THREE.Color(0.16, 0.16, 0.16) }));
  const holo = new THREE.Group(); holo.add(ring, back); holo.position.set(0, 13.5, 0); kit.scene.add(holo);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.05, 6, 96).rotateX(Math.PI / 2), lit(PALETTE.sky, 2)); hoop.position.y = -1.6; holo.add(hoop);
  kit.glow(0, 0, PALETTE.sky, 15, 0.6);
  let since = -1;
  return { update(t: number, on: boolean) {
    // The sign strikes, stutters and holds when the drive begins.
    if (on && since < 0) since = t;
    const u = since < 0 ? 0 : t - since;
    name.visible = u > 0.5;
    name.material.color.setScalar(u > 1.5 || Math.sin(u * 47) + Math.sin(u * 31) > 0.2 ? 1.5 : 0.15);
    ring.rotation.y = back.rotation.y = -t * 0.16; holo.position.y = 13.5 + Math.sin(t * 0.8) * 0.3;
  } };
}

/** Cones, crates and chai glasses. */
export function buildLooseThings(kit: Kit) {
  const { R } = kit, cone = new THREE.ConeGeometry(0.34, 0.95, 14), rnd = seeded(3);
  const orange = panel(0xff5a14), white = lit(0xffffff, 1.1);
  for (const [x, z] of [[-4.6, 34], [-3.2, 33], [4.6, 20], [5.2, 18], [3.6, 17], [-9.5, 22], [-9.5, 24], [18, -9], [20, -9], [22, -9], [-24, 9], [-26, 9], [58, 4], [58, -4], [-58, 4], [-58, -4], [5, -58], [-5, -58]]) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(cone, orange), box(0.78, 0.07, 0.78, orange, 0, -0.46, 0));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.2, 14), white); band.position.y = 0.05; g.add(band);
    kit.loose(g, R.ColliderDesc.cone(0.48, 0.36), x, 0.5, z, 0.35);
  }
  const crate = [panel(0x8a5a2c), panel(0x6e4a28), panel(0x9c6a34)];
  for (const [cx, cz] of [[-20, -9.6], [22, 9.8], [-64, 12], [60, -14], [10, -56]]) for (let i = 0; i < 6; i++) {
    const layer = i < 3 ? 0 : i < 5 ? 1 : 2, n = i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0;
    const g = new THREE.Group(); g.add(box(1.1, 1.1, 1.1, crate[Math.floor(rnd() * 3)]), box(1.13, 0.1, 1.13, panel(0x3a2614), 0, 0.3, 0), box(1.13, 0.1, 1.13, panel(0x3a2614), 0, -0.3, 0));
    kit.loose(g, R.ColliderDesc.cuboid(0.55, 0.55, 0.55), cx + n * 1.16, 0.56 + layer * 1.11, cz, 0.18);
  }
}

export function buildLandmarks(kit: Kit): Stop[] {
  return [workshop(kit), careHouse(kit), toll(kit), tower(kit), arena(kit), postOffice(kit), market(kit), metro(kit)];
}
