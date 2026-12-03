// 2027 görev sahneleri: kaydırma ilerlemesine (0–1) bağlı kamikaze dalışı ve avcı vuruşu.
// Her şey p'den hesaplanır; geri kaydırınca sahne aynen geri sarar.
import * as THREE from 'three';
import { buildVehicle } from './vehicles.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, smoothstep, lerp } = THREE.MathUtils;

export function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// anahtar kareler arasında yumuşak (Catmull-Rom) geçiş; her satır: [p, değerler...]
function path(keys, p) {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1];
  const span = b[0] - a[0];
  const u = clamp((p - a[0]) / span, 0, 1);
  const u2 = u * u, u3 = u2 * u;
  const slope = (k, c) => {
    const prev = keys[k - 1], next = keys[k + 1];
    return prev && next ? (next[c] - prev[c]) / (next[0] - prev[0]) : 0;
  };
  return a.slice(1).map((_, j) => {
    const c = j + 1;
    return (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * span * slope(i, c)
      + (-2 * u3 + 3 * u2) * b[c] + (u3 - u2) * span * slope(i + 1, c);
  });
}

// p aralığında yumuşak açılıp kapanan pencere
const gate = (p, from, to, soft = 0.05) => smoothstep(p, from, from + soft) * (1 - smoothstep(p, to - soft, to));

function actor(object, scale) {
  const g = new THREE.Group();
  g.rotation.order = 'YZX'; // önce sapma, sonra yunuslama, sonra yatış
  g.scale.setScalar(scale);
  g.add(object);
  return g;
}

function glow(map, color = 0xffffff, blending = THREE.AdditiveBlending) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending, opacity: 0 }));
  s.renderOrder = 2; // yarı saydam zemin efektlerin üstüne boyamasın
  return s;
}

/* ---------- SAVAŞAN 2027: kilitlenme, kamikaze dalışı, QR okuma, toparlanma ---------- */
function qrTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 290;
  const g = c.getContext('2d');
  g.fillStyle = '#e8ebf0';
  g.fillRect(0, 0, 290, 290);
  g.fillStyle = '#07090d';
  const cell = 10, o = 20, n = 25;
  let seed = 7;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      seed = (seed * 16807) % 2147483647;
      const corner = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16);
      if (!corner && seed % 100 < 48) g.fillRect(o + x * cell, o + y * cell, cell, cell);
    }
  }
  [[0, 0], [18, 0], [0, 18]].forEach(([x, y]) => {
    const px = o + x * cell, py = o + y * cell;
    g.fillRect(px, py, 70, 70);
    g.fillStyle = '#e8ebf0';
    g.fillRect(px + 10, py + 10, 50, 50);
    g.fillStyle = '#07090d';
    g.fillRect(px + 20, py + 20, 30, 30);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function diveMission(parts) {
  const group = new THREE.Group();
  const plane = actor(parts.object, 0.55);
  group.add(plane);

  //      p     x     y     yunuslama  yatış  sapma
  const keys = [
    [0, -1.0, 2.3, 0, 0, 0.12],
    [0.22, -2.8, 3.0, 0.02, 0, 0.05],
    [0.35, -2.0, 2.4, -0.72, 0, 0],
    [0.58, 0.4, -0.7, -0.82, 0, 0],
    [0.74, 2.0, -1.4, -0.04, 0.12, 0.08],
    [1, 3.4, 2.6, 0.6, 0.5, 0.28],
  ];

  const spot = new THREE.Group();
  spot.position.set(3.5, -4.1, 0);
  spot.rotation.x = -Math.PI / 2 + 0.95;
  const qr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: qrTexture(), color: 0xc9ced8, side: THREE.DoubleSide }));
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: 0.9 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.045, 8, 80), ringMat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.02, 8, 80), ringMat);
  spot.add(qr, ring, ring2);
  group.add(spot);

  // burundan hedefe uzanan kamera konisi
  const coneGeo = new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0x58d6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.renderOrder = 2;
  group.add(cone);

  // uçulan yol
  const SAMPLES = 160;
  const trailPts = Array.from({ length: SAMPLES }, (_, i) => {
    const [x, y] = path(keys, i / (SAMPLES - 1));
    return V(x, y, -0.4);
  });
  const trail = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(trailPts),
    new THREE.LineDashedMaterial({ color: 0x58d6ff, dashSize: 0.22, gapSize: 0.14, transparent: true, opacity: 0.75, depthWrite: false }),
  );
  trail.computeLineDistances();
  trail.renderOrder = 2;
  group.add(trail);

  const flash = glow(radialTexture([[0, 'rgba(255,255,255,.9)'], [0.35, 'rgba(88,255,170,.45)'], [1, 'rgba(88,255,170,0)']]));
  flash.position.copy(spot.position);
  group.add(flash);

  const DOWN = V(0, -1, 0);
  const nose = V();
  const dir = V();

  return {
    group,
    lock: spot,
    lockOn: (p) => p > 0.2 && p < 0.7,
    update(p, t) {
      const [x, y, pitch, roll, yaw] = path(keys, p);
      plane.position.set(x, y + Math.sin(t * 1.4) * 0.06, 0);
      plane.rotation.set(roll, yaw, pitch);

      const read = p > 0.58;
      ringMat.color.set(read ? 0x4dffa0 : 0xff5a3c);
      const pulse = 1 + Math.sin(t * (read ? 3 : 7)) * 0.035;
      ring.scale.setScalar(pulse * lerp(1.35, 1, smoothstep(p, 0.15, 0.55)));
      ring2.scale.setScalar(2 - pulse);

      nose.set(x + Math.cos(pitch) * 1.9, y + Math.sin(pitch) * 1.9 - 0.2, 0);
      dir.copy(spot.position).sub(nose);
      const length = dir.length();
      cone.position.copy(nose);
      cone.quaternion.setFromUnitVectors(DOWN, dir.normalize());
      cone.scale.set(1.15, length, 1.15);
      coneMat.opacity = gate(p, 0.24, 0.68) * (0.1 + Math.sin(t * 11) * 0.025);

      trail.geometry.setDrawRange(0, Math.round(p * SAMPLES));

      const u = clamp((p - 0.57) / 0.16, 0, 1);
      flash.material.opacity = p > 0.57 ? (1 - u) * 0.9 : 0;
      flash.scale.setScalar(2 + u * 6);
    },
  };
}

/* ---------- AVCI: drone yaklaşır, turuncu Talon'a vurur, hedef düşer ---------- */
export function strikeMission(parts) {
  const group = new THREE.Group();
  const scene = new THREE.Group(); // darbede sarsılan katman
  group.add(scene);

  const hunter = actor(parts.object, 0.4);
  const preyParts = buildVehicle('hedef');
  const prey = actor(preyParts.object, 0.45);
  scene.add(hunter, prey);

  const HIT = 0.55;
  //      p      x     y     z     yunuslama  yatış
  const keys = [
    [0, -5.0, -3.5, 2.0, -0.15, 0],
    [0.2, -4.0, -1.7, 1.5, -0.3, 0.18],
    [0.42, -2.3, 0.4, 0.7, -0.45, -0.12],
    [HIT, -0.9, 1.45, 0.1, -0.38, 0],
    [0.68, -2.5, 2.7, 0.7, 0.32, 0.2],
    [1, -2.3, 2.3, 0.8, -0.1, 0],
  ];

  // vuruştan sonra düşüş: q = 0–1
  const fall = (q, out) => out.set(0.7 + q * 3.3, 1.85 - Math.pow(q, 1.6) * 7.2, -q * 0.8);

  const fireTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,200,110,.9)'], [0.6, 'rgba(255,90,40,.3)'], [1, 'rgba(255,60,30,0)']]);
  const smokeTex = radialTexture([[0, 'rgba(255,255,255,.75)'], [0.55, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]);

  const flash = glow(fireTex);
  const burn = glow(fireTex);
  flash.position.set(-0.2, 1.65, 0.6);

  const SMOKE = 44;
  const smoke = Array.from({ length: SMOKE }, (_, i) => {
    const s = glow(smokeTex, 0x5a5c66, THREE.NormalBlending);
    s.userData = { at: i / SMOKE, jx: Math.sin(i * 91.7) * 0.22, jy: Math.cos(i * 47.3) * 0.22 };
    return s;
  });

  const shard = new THREE.BoxGeometry(1, 1, 1);
  const shardMats = [new THREE.MeshStandardMaterial({ color: 0xff6a13, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.5 })];
  const debris = Array.from({ length: 28 }, (_, i) => {
    const m = new THREE.Mesh(shard, shardMats[i % 3 === 0 ? 1 : 0]);
    const a = i * 2.399, r = 1.2 + ((i * 37) % 23) / 8;
    m.userData = { v: V(Math.cos(a) * r + 1.2, Math.sin(a) * r + 1, Math.sin(a * 1.7) * r), s: 0.07 + ((i * 13) % 7) / 55, spin: 6 + (i % 9) };
    m.visible = false;
    return m;
  });
  scene.add(flash, burn, ...smoke, ...debris);

  const at = V();

  return {
    group,
    lock: prey,
    lockOn: (p) => p > 0.14 && p < HIT + 0.015,
    update(p, t, move) {
      const [x, y, z, pitch, roll] = path(keys, p);
      const idle = 1 - gate(p, 0.4, 0.66);
      hunter.position.set(x, y + Math.sin(t * 2.3) * 0.08 * idle, z);
      // hafif yaw: kameraya dört pervane de görünsün
      hunter.rotation.set(roll, 0.35 * (1 - gate(p, 0.35, 0.7, 0.15)), pitch);

      const q = clamp((p - HIT) / (1 - HIT), 0, 1);
      if (q === 0) {
        const c = p / HIT;
        prey.position.set(0.2 + c * 0.5, 2.05 - c * 0.2 + Math.sin(t * 1.7) * 0.1 * (1 - c), 0);
        prey.rotation.set(Math.sin(t * 0.9) * 0.07, 0, Math.sin(t * 1.3) * 0.03);
        preyParts.props.forEach((r) => { r.rotation.x += move * 34; });
      } else {
        fall(q, prey.position);
        prey.rotation.set(q * 7.5, q * 1.3, -Math.min(1, q * 2.2) * 0.9 - q * 0.5);
      }

      const u = clamp((p - HIT) / 0.17, 0, 1);
      flash.material.opacity = p >= HIT ? (1 - u) ** 1.4 : 0;
      flash.scale.setScalar(1.2 + Math.sqrt(u) * 6.5);

      burn.position.copy(prey.position);
      burn.position.z += 0.5;
      burn.material.opacity = q > 0 ? Math.min(1, q * 8) * (0.7 + Math.sin(t * 31) * 0.2) : 0;
      burn.scale.setScalar(1.3 + Math.sin(t * 23) * 0.18);

      smoke.forEach((s) => {
        const d = s.userData;
        const age = q - d.at;
        s.visible = age > 0;
        if (!s.visible) return;
        fall(d.at, at);
        s.position.set(at.x + d.jx * (1 + age * 3) - age * 0.9, at.y + d.jy + age * 1.3, at.z + 0.2);
        s.scale.setScalar(0.45 + age * 2.8);
        s.material.opacity = Math.min(1, age * 14) * Math.max(0, 0.75 - age * 0.7);
      });

      const e = clamp((p - HIT) / 0.4, 0, 1);
      debris.forEach((m) => {
        const d = m.userData;
        m.visible = p >= HIT && e < 1;
        if (!m.visible) return;
        m.position.set(-0.2 + d.v.x * e * 1.5, 1.65 + d.v.y * e * 1.5 - e * e * 7, 0.2 + d.v.z * e * 1.3);
        m.rotation.set(e * d.spin, e * d.spin * 0.7, 0);
        m.scale.set(d.s * 2.2, d.s * 0.6, d.s).multiplyScalar(1 - e * e);
      });

      const shake = p >= HIT && p < HIT + 0.08 ? 1 - (p - HIT) / 0.08 : 0;
      scene.position.set(Math.sin(p * 900) * 0.16 * shake, Math.cos(p * 1300) * 0.12 * shake, 0);
    },
  };
}
