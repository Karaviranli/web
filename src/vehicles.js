// İKARUS araçları — takım fotoğrafları referans alınarak kodla modellendi.
// Eksenler: burun +X, yukarı +Y, sağ kanat +Z.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RED = '#d4141f';
const INK = '#0d0e11';
const FONT = '"Arial Black", Arial, sans-serif';

/* ---------- logo (dokulara sonradan basılır) ---------- */
const logo = new Image();
logo.src = new URL('../Source/Logo.png', import.meta.url).href;
const logoReady = new Promise((res) => { logo.onload = res; logo.onerror = res; });

function drawLogo(ctx, cx, cy, w, color) {
  if (!logo.naturalWidth) return;
  const h = (w * logo.naturalHeight) / logo.naturalWidth;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d');
  g.drawImage(logo, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(c, cx - w / 2, cy - h / 2);
}

function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    paint(ctx, w, h);
    tex.needsUpdate = true;
  };
  draw();
  logoReady.then(draw);
  return tex;
}

function label(ctx, text, cx, cy, size, color, maxWidth) {
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy, maxWidth);
}

function turkishFlag(ctx, cx, cy, g) {
  const x = cx - g * 0.75;
  const y = cy - g / 2;
  ctx.fillStyle = RED;
  ctx.fillRect(x, y, g * 1.5, g);
  const disc = (dx, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + dx * g, cy, r * g, 0, Math.PI * 2);
    ctx.fill();
  };
  disc(0.5, 0.25, '#fff');
  disc(0.5625, 0.2, RED);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI + (i * Math.PI) / 5;
    const r = (i % 2 ? 0.048 : 0.125) * g;
    ctx.lineTo(x + 0.82 * g + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.fill();
}

/* ---------- malzemeler ---------- */
const std = (color, roughness = 0.6, metalness = 0.05, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const mats = () => ({
  white: std(0xe9ebee, 0.72),
  black: std(0x121317, 0.55, 0.15),
  carbon: std(0x191b20, 0.34, 0.45),
  rubber: std(0x08090a, 0.9, 0),
  grey: std(0x8d929b, 0.45, 0.5),
  silver: std(0xc4c9d1, 0.28, 0.85),
  red: std(0xd4141f, 0.45),
  yellow: std(0xf2c230, 0.5),
  tan: std(0xc89a62, 0.65),
  blue: std(0x1f4fb8, 0.45, 0.2),
  glass: std(0x05070c, 0.08, 0.7),
});

/* ---------- geometri yardımcıları ---------- */
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

// Kesit halkalarından gövde. stations: [x, yarıGenişlik, yarıYükseklik, merkezY]
function loft(stations, material, power = 2.2, seg = 36) {
  const pos = [];
  const idx = [];
  const ring = ([x, w, h, y = 0]) => {
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos.push(x, y + Math.sign(s) * Math.abs(s) ** (2 / power) * h, Math.sign(c) * Math.abs(c) ** (2 / power) * w);
    }
  };
  stations.forEach(ring);
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j;
      const b = i * seg + ((j + 1) % seg);
      idx.push(a, a + seg, b, b, a + seg, b + seg);
    }
  }
  [[stations[0], false], [stations[stations.length - 1], true]].forEach(([st, front]) => {
    const base = pos.length / 3;
    ring(st);
    pos.push(st[0], st[3] || 0, 0);
    for (let j = 0; j < seg; j++) {
      const a = base + j;
      const b = base + ((j + 1) % seg);
      if (front) idx.push(base + seg, b, a);
      else idx.push(base + seg, a, b);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

// Profilli kanat. stations: [z, hücumKenarıX, firarKenarıX, y] (z artan sırada)
function surface(stations, { thick = 0.1, color = '#e9ebee', paint, paintBottom, roughness = 0.66, metalness = 0.05, opacity = 1 } = {}) {
  const zs = stations.map((s) => s[0]);
  const zmin = Math.min(...zs);
  const zmax = Math.max(...zs);
  const xmin = Math.min(...stations.map((s) => s[2]));
  const xmax = Math.max(...stations.map((s) => s[1]));
  const span = zmax - zmin;
  const ext = xmax - xmin;
  const s = Math.min(2048 / span, 1024 / ext);
  const W = Math.round(span * s);
  const H = Math.round(ext * s);

  // Doku üstten (veya alttan) bakıldığı gibi boyanır; üst kenar hücum kenarıdır.
  const material = (painter, bottom) => {
    const map = canvasTexture(W, H, (ctx) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, W, H);
      painter?.(ctx, {
        s, W, H,
        X: (z) => (bottom ? zmax - z : z - zmin) * s,
        Y: (x) => (xmax - x) * s,
        rect(z0, z1, x0, x1, fill) {
          const a = this.X(z0);
          const b = this.X(z1);
          ctx.fillStyle = fill;
          ctx.fillRect(Math.min(a, b), this.Y(Math.max(x0, x1)), Math.abs(b - a), Math.abs(x1 - x0) * s);
        },
      });
    });
    return std(0xffffff, roughness, metalness, { map, transparent: opacity < 1, opacity });
  };

  const N = 16;
  const pos = [];
  const uv = [];
  const idx = [];
  const g = new THREE.BufferGeometry();
  const side = (sign, bottom) => {
    const base = pos.length / 3;
    stations.forEach(([z, le, te, y = 0]) => {
      const chord = le - te;
      for (let i = 0; i <= N; i++) {
        const c = (i / N) ** 1.5;
        const t = 5 * thick * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1015 * c ** 4);
        const x = le - c * chord;
        pos.push(x, y + sign * t * Math.min(chord, 1.4) * (bottom ? 0.7 : 1), z);
        uv.push((bottom ? zmax - z : z - zmin) / span, (x - xmin) / ext);
      }
    });
    const start = idx.length;
    for (let k = 0; k < stations.length - 1; k++) {
      for (let i = 0; i < N; i++) {
        const a = base + k * (N + 1) + i;
        const b = a + N + 1;
        if (bottom) idx.push(a, b, a + 1, a + 1, b, b + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    g.addGroup(start, idx.length - start, bottom ? 1 : 0);
  };
  side(1, false);
  side(-1, true);
  // uç kapakları
  const start = idx.length;
  const bottomBase = stations.length * (N + 1);
  [0, stations.length - 1].forEach((k) => {
    for (let i = 0; i < N; i++) {
      const t = k * (N + 1) + i;
      const b = bottomBase + t;
      if (k === 0) idx.push(t, b, t + 1, t + 1, b, b + 1);
      else idx.push(t, t + 1, b, b, t + 1, b + 1);
    }
  });
  g.addGroup(start, idx.length - start, 0);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, [material(paint, false), material(paintBottom || paint, true)]);
}

const mirror = (half) => [...half.slice(1).reverse().map(([z, ...r]) => [-z, ...r]), ...half];

// Dikey kuyruk. stations: [yükseklik, hücumX, firarX]; üst doku sol (-Z), alt doku sağ (+Z) yüzdür.
function fin(stations, opts, x = 0, y = 0, z = 0) {
  const m = surface(stations.map(([h, le, te]) => [h, le, te, 0]), { thick: 0.06, ...opts });
  m.geometry.rotateX(-Math.PI / 2);
  m.position.set(x, y, z);
  return m;
}

function rod(a, b, r, material, rEnd = r) {
  const d = b.clone().sub(a);
  const m = mesh(new THREE.CylinderGeometry(rEnd, r, d.length(), 10), material);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}

function wheel(M, p, r = 0.2) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(r * 0.72, r * 0.3, 10, 26), M.rubber));
  const hub = mesh(new THREE.CylinderGeometry(r * 0.46, r * 0.46, r * 0.45, 18), M.grey);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  g.position.copy(p);
  return g;
}

function puck(M, x, y, mast = 0) {
  const g = new THREE.Group();
  if (mast) g.add(rod(V(x, y, 0), V(x, y + mast, 0), 0.045, M.carbon));
  g.add(mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.09, 24), M.black, x, y + mast + 0.04, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 24), M.carbon, x, y + mast + 0.095, 0));
  return g;
}

// İki palli pervane; X ekseninde döner.
function propeller(M, radius, x, y, z, props) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.03, 0.06);
  shape.bezierCurveTo(-0.13, radius * 0.35, -0.09, radius * 0.85, -0.015, radius);
  shape.bezierCurveTo(0.06, radius * 0.92, 0.09, radius * 0.45, 0.04, 0.06);
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false });
  blade.rotateY(Math.PI / 2);
  const rotor = new THREE.Group();
  const a = mesh(blade, M.black);
  const b = mesh(blade, M.black);
  b.rotation.x = Math.PI;
  b.position.x = 0.018;
  a.rotation.y = 0.3;
  b.rotation.y = -0.3;
  const hub = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 16), M.carbon);
  hub.rotation.z = Math.PI / 2;
  rotor.add(a, b, hub);
  const disc = mesh(
    new THREE.CircleGeometry(radius, 48),
    new THREE.MeshBasicMaterial({ color: 0xaec4ff, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false }),
  );
  disc.rotation.y = Math.PI / 2;
  disc.userData.noWire = true;
  g.add(rotor, disc);
  g.position.set(x, y, z);
  props.push(rotor);
  return g;
}

const hinge = (c, p, z0, z1, x) => p.rect(z0, z1, x, x + 0.018, 'rgba(40,44,52,.55)');

/* ---------- TALON (Savaşan İHA 2026/2027, Gökçe ve hedef) ---------- */
function talon(variant) {
  const gokce = variant === 'gokce';
  const next = variant === 'savasan27';
  const prey = variant === 'hedef';
  const M = mats();
  const tone = next ? '#2a2f39' : prey ? '#ff6a13' : '#e9ebee';
  const skin = next ? std(tone, 0.4, 0.35) : prey ? std(tone, 0.55, 0.05) : M.white;
  const CYAN = '#58d6ff';
  const g = new THREE.Group();
  const props = [];

  // gövde: kanadın önü uzun, köşeleri yuvarlatılmış kutu kesit; uca doğru hafif daralır
  g.add(loft([
    [-2.95, 0.04, 0.05, 0.14], [-2.6, 0.11, 0.13, 0.13], [-1.8, 0.17, 0.2, 0.1], [-0.9, 0.28, 0.34, 0.05],
    [0, 0.37, 0.45, 0], [0.8, 0.37, 0.44, -0.02], [1.5, 0.34, 0.39, -0.035], [2.1, 0.3, 0.33, -0.05],
    [2.43, 0.27, 0.29, -0.055],
  ], skin, 2.8));
  // burun kapağı: ek yeri, kısa küt silindirik uç ve düz ön yüzdeki küçük delik
  g.add(loft([[2.43, 0.252, 0.272, -0.055], [2.46, 0.252, 0.272, -0.055]], M.grey, 2.7));
  g.add(loft([
    [2.46, 0.265, 0.285, -0.055], [2.66, 0.25, 0.268, -0.055], [2.74, 0.222, 0.238, -0.055], [2.775, 0.18, 0.192, -0.055],
  ], skin, 2.5));
  const hole = mesh(new THREE.CircleGeometry(0.062, 28), M.rubber, 2.777, -0.05, 0);
  hole.rotation.y = Math.PI / 2;
  g.add(hole);
  // burun altındaki küçük yassı çıkıntı
  g.add(loft([[1.92, 0.08, 0.015, -0.372], [2.08, 0.135, 0.045, -0.39], [2.36, 0.125, 0.045, -0.365], [2.47, 0.07, 0.015, -0.33]], skin, 3.2));
  g.add(puck(M, 1.14, 0.39));

  // sol yanda kırmızı buton
  g.add(mesh(new THREE.BoxGeometry(0.25, 0.22, 0.03), M.tan, 1.08, 0.07, -0.35));
  const button = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 18), M.red, 1.08, 0.07, -0.375);
  button.rotation.x = Math.PI / 2;
  g.add(button);
  if (variant === 'savasan') {
    // burnun sol yanına yatık uzanan kırmızı-beyaz kordon
    [[0, M.red], [-0.024, M.silver]].forEach(([dy, material]) => {
      const cord = new THREE.CatmullRomCurve3([
        V(2.45, -0.12 + dy, -0.274), V(2.2, -0.03 + dy, -0.297), V(1.9, 0.1 + dy, -0.314), V(1.65, 0.2 + dy, -0.302),
      ]);
      g.add(mesh(new THREE.TubeGeometry(cord, 32, 0.01, 6), material));
    });
  }

  const paintTop = (ctx, p) => {
    p.rect(-0.16, 0.16, -0.7, 0.8, 'rgba(150,165,180,.3)');
    [-1, 1].forEach((d) => {
      hinge(ctx, p, d * 2.2, d * 4.05, -0.12);
      p.rect(d * 2.2, d * 2.218, -0.7, -0.12, 'rgba(40,44,52,.55)');
    });
    if (gokce) {
      [-1, 1].forEach((d) => {
        p.rect(d * 0.62, d * 0.82, -0.7, 0.8, RED);
        p.rect(d * 0.9, d * 0.98, -0.7, 0.8, RED);
        p.rect(d * 2.2, d * 4.05, -0.62, -0.13, RED);
        turkishFlag(ctx, p.X(d * 2.35), p.Y(0.27), 0.68 * p.s);
      });
    } else if (next) {
      [-1, 1].forEach((d) => {
        p.rect(d * 0.5, d * 0.78, -0.7, 0.8, RED);
        p.rect(d * 0.86, d * 0.92, -0.7, 0.8, '#fff');
        p.rect(d * 3.55, d * 4.4, -0.7, 0.8, RED);
        p.rect(d * 3.38, d * 3.46, -0.7, 0.8, CYAN);
        p.rect(d * 1.0, d * 3.38, 0.5, 0.58, CYAN);
      });
      label(ctx, 'İKARUS', p.X(2.15), p.Y(0.14), 0.46 * p.s, '#fff', 2.1 * p.s);
      drawLogo(ctx, p.X(-2.15), p.Y(0.12), 1.1 * p.s, '#fff');
    } else if (prey) {
      [-1, 1].forEach((d) => {
        p.rect(d * 3.45, d * 3.75, -0.7, 0.8, INK);
        p.rect(d * 3.95, d * 4.4, -0.7, 0.8, INK);
      });
      label(ctx, 'HEDEF', p.X(2.05), p.Y(0.18), 0.48 * p.s, INK, 2 * p.s);
      label(ctx, 'HEDEF', p.X(-2.05), p.Y(0.18), 0.48 * p.s, INK, 2 * p.s);
    } else {
      label(ctx, 'İKARUS', p.X(2.05), p.Y(0.2), 0.5 * p.s, INK, 2.2 * p.s);
      drawLogo(ctx, p.X(-2.55), p.Y(0.17), 1.05 * p.s, INK);
      [3.5, 3.76].forEach((z) => {
        p.rect(z, z + 0.15, -0.7, 0.8, INK);
        p.rect(-z, -z - 0.15, -0.7, 0.8, RED);
      });
    }
  };
  const paintUnder = (ctx, p) => {
    [-1, 1].forEach((d) => {
      hinge(ctx, p, d * 2.2, d * 4.05, -0.12);
      if (gokce) {
        p.rect(d * 0.62, d * 0.82, -0.7, 0.8, RED);
        p.rect(d * 2.2, d * 4.05, -0.62, -0.13, RED);
        turkishFlag(ctx, p.X(d * 2.35), p.Y(0.27), 0.68 * p.s);
      }
    });
  };
  const half = [
    [0, 0.78, -0.64, 0.4], [1, 0.76, -0.6, 0.43], [3, 0.66, -0.38, 0.49], [3.75, 0.6, -0.31, 0.51],
    [4.08, 0.51, -0.23, 0.52], [4.24, 0.37, -0.11, 0.525], [4.31, 0.19, 0.03, 0.527],
  ];
  g.add(surface(mirror(half), { thick: 0.11, color: tone, paint: paintTop, paintBottom: paintUnder }));

  if (next) {
    // 2027 taslağı: kanat ucu dikmeleri ve burun altı kamera küresi
    [-1, 1].forEach((d) => g.add(fin([[0, 0.34, -0.06], [0.5, 0.02, -0.2], [0.58, -0.08, -0.2]], { color: RED, thick: 0.05 }, 0, 0.52, d * 4.27)));
    g.add(mesh(new THREE.SphereGeometry(0.17, 28, 20), M.black, 1.72, -0.43, 0));
    g.add(mesh(new THREE.SphereGeometry(0.075, 20, 14), M.glass, 1.86, -0.47, 0));
  }

  // kanat üstü telsiz kutusu ve beyaz antenleri
  g.add(mesh(new THREE.BoxGeometry(0.72, 0.13, 0.34), skin, 0.22, 0.52, 0));
  g.add(rod(V(0.54, 0.54, 0.12), V(0.5, 1.08, 0.13), 0.025, M.white));
  g.add(rod(V(0.58, 0.54, -0.12), V(0.6, 0.57, -0.72), 0.025, M.white));

  // kanat arkasındaki sarı bant ve V antenler
  g.add(loft([[-0.86, 0.291, 0.353, 0.048], [-0.7, 0.307, 0.373, 0.039]], next ? M.red : prey ? M.black : M.yellow, 2.8));
  [-1, 1].forEach((d) => g.add(rod(V(-0.76, 0.39, d * 0.05), V(-0.98, 0.9, d * 0.34), 0.028, M.black)));

  // itici motor: gövdenin arka ucunda
  g.add(rod(V(-2.8, 0.14, 0), V(-3.08, 0.14, 0), 0.1, M.black));
  g.add(propeller(M, 0.72, -3.12, 0.14, 0, props));

  // V kuyruk
  [-1, 1].forEach((d) => {
    const st = [[0, -1.9, -2.82], [0.9, -2.14, -2.88], [1.45, -2.32, -2.93], [1.58, -2.46, -2.9]]
      .map(([z, le, te]) => [z * d, le, te, 0]);
    if (d < 0) st.reverse();
    const paint = (ctx, p) => {
      if (gokce) {
        p.rect(d * 0.18, d * 1.4, -2.9, -2.0, RED);
        label(ctx, 'GÖKLERDEDİR', p.X(d * 0.8), p.Y(-2.4), 0.19 * p.s, '#fff', 1.12 * p.s);
      } else if (next) {
        p.rect(d * 1.05, d * 1.6, -3, -2, RED);
        p.rect(d * 0.9, d * 0.98, -3, -2, CYAN);
      } else if (prey) {
        p.rect(d * 1.1, d * 1.6, -3, -2, INK);
      } else {
        p.rect(0, d * 1.5, -3, -2.6, '#c89a62');
        p.rect(d * 1.34, d * 1.6, -3, -2, d > 0 ? INK : RED);
      }
      hinge(ctx, p, 0, d * 1.58, -2.61);
    };
    const t = surface(st, { thick: 0.07, color: tone, paint });
    t.geometry.rotateX(-d * 0.72);
    t.position.y = 0.2;
    g.add(t);
  });

  if (variant === 'savasan') g.add(mesh(new THREE.BoxGeometry(0.09, 0.62, 0.012), M.black, 0, 0.05, 1.65));

  return { object: g, props };
}

/* ---------- ANSIZ (2025) ---------- */
function ansiz() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];
  const BLUE = '#1f4fb8';

  const wing = (ctx, p) => {
    p.rect(-4.8, 4.8, 0.42, 0.62, BLUE);
    p.rect(-4.8, 4.8, -0.58, -0.4, BLUE);
    [-1, 1].forEach((d) => {
      p.rect(d * 4.25, d * 4.8, -0.6, 0.62, BLUE);
      p.rect(d * 1.9, d * 3.5, -0.58, -0.2, '#f2c230');
      p.rect(d * 0.3, d * 0.52, -0.58, 0.62, '#c9ced6');
      p.rect(d * 0.56, d * 0.62, -0.58, 0.62, '#fff');
    });
  };
  g.add(surface(mirror([[0, 0.6, -0.56, 0.42], [4.55, 0.6, -0.56, 0.47], [4.72, 0.5, -0.5, 0.475]]), { thick: 0.13, color: '#15171c', paint: wing, roughness: 0.42, metalness: 0.2 }));

  g.add(loft([[-1.35, 0.1, 0.12, 0.1], [-0.6, 0.32, 0.34, 0.02], [0.3, 0.4, 0.42, -0.02], [1.7, 0.36, 0.38, -0.03], [2.15, 0.27, 0.29, -0.02]], M.carbon, 4.5));
  g.add(rod(V(2.14, -0.02, 0), V(2.34, -0.02, 0), 0.11, M.black), propeller(M, 0.82, 2.37, -0.02, 0, props));
  g.add(puck(M, 1.35, 0.34, 0.38));
  g.add(rod(V(-1.2, 0.12, 0), V(-4.35, 0.14, 0), 0.075, M.carbon, 0.06));

  // H kuyruk
  g.add(surface([[-1.22, -3.72, -4.45, 0.16], [1.22, -3.72, -4.45, 0.16]], {
    thick: 0.07, color: BLUE,
    paint: (ctx, p) => {
      label(ctx, 'İKARUS', p.X(0.18), p.Y(-4.03), 0.34 * p.s, '#fff', 1.4 * p.s);
      drawLogo(ctx, p.X(-0.82), p.Y(-4.03), 0.5 * p.s, '#fff');
      hinge(ctx, p, -1.22, 1.22, -4.28);
    },
  }));
  [-1, 1].forEach((d) => {
    const side = (ctx, p) => turkishFlag(ctx, p.X(0.38), p.Y(-4.1), 0.27 * p.s);
    g.add(fin([[-0.22, -3.78, -4.5], [0.62, -3.88, -4.52], [0.74, -4.02, -4.46]], { color: BLUE, paint: side }, 0, 0.16, d * 1.24));
  });

  // üç tekerlekli iniş takımı
  g.add(rod(V(1.7, -0.3, 0), V(1.82, -1.15, 0), 0.05, M.carbon), wheel(M, V(1.82, -1.18, 0), 0.2));
  [-1, 1].forEach((d) => {
    g.add(rod(V(-0.05, -0.34, d * 0.22), V(-0.2, -1.15, d * 1.02), 0.045, M.carbon));
    g.add(wheel(M, V(-0.2, -1.18, d * 1.08), 0.22));
  });
  return { object: g, props };
}

/* ---------- BAYBARS (2023) ---------- */
function baybars() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];

  const wing = (ctx, p) => {
    [-1, 1].forEach((d) => {
      p.rect(d * 2.35, d * 2.5, -0.6, 0.65, '#e6e8ec');
      p.rect(d * 3.85, d * 4.45, -0.6, 0.65, '#dfe2e7');
      hinge(ctx, p, d * 2.5, d * 3.85, -0.3);
    });
    p.rect(-0.55, -0.4, -0.6, 0.65, '#e6e8ec');
  };
  g.add(surface(mirror([[0, 0.62, -0.58, 0.42], [4.45, 0.62, -0.58, 0.48], [4.6, 0.5, -0.48, 0.485]]), { thick: 0.13, color: '#16171b', paint: wing, roughness: 0.38, metalness: 0.28 }));

  g.add(loft([[-1.25, 0.12, 0.1, 0.18], [-0.5, 0.4, 0.3, 0.06], [0.4, 0.45, 0.37, 0], [1.5, 0.37, 0.34, -0.02], [1.95, 0.27, 0.25, -0.02], [2.15, 0.18, 0.17, -0.02], [2.24, 0.07, 0.07, -0.02]], M.carbon, 5.5));
  // itici motor: gövdenin arka ucunda, kuyruk kirişlerinin arasında
  g.add(rod(V(-1.22, 0.18, 0), V(-1.44, 0.18, 0), 0.13, M.black), propeller(M, 0.86, -1.5, 0.18, 0, props));
  g.add(mesh(new THREE.BoxGeometry(0.75, 0.03, 0.55), M.white, 0.9, -0.43, 0));

  [-1, 1].forEach((d) => {
    g.add(rod(V(0.1, 0.38, d * 1.15), V(-3.95, 0.4, d * 1.15), 0.07, M.carbon));
    const strip = (ctx, p) => p.rect(0.05, 1, -4.36, -4.18, '#e8e4d8');
    g.add(fin([[-0.12, -3.5, -4.36], [0.88, -3.92, -4.36], [0.96, -4.06, -4.34]], { color: '#16171b', paint: strip }, 0, 0.4, d * 1.15));
    g.add(rod(V(0, -0.28, d * 0.28), V(-0.22, -1.2, d * 1.1), 0.05, M.carbon));
    g.add(wheel(M, V(-0.22, -1.22, d * 1.17), 0.21));
    g.add(wheel(M, V(1.55, -1.24, d * 0.12), 0.19));
    g.add(rod(V(0.35, 0.34, d * 0.3), V(0.25, 0.95, d * 0.48), 0.022, M.black));
  });
  g.add(surface([[-1.15, -3.7, -4.28, 0.42], [1.15, -3.7, -4.28, 0.42]], { thick: 0.07, color: '#16171b', paint: (c, p) => hinge(c, p, -1.1, 1.1, -4.08) }));
  g.add(rod(V(1.55, -0.28, 0), V(1.55, -1.22, 0), 0.09, M.carbon));
  g.add(mesh(new THREE.BoxGeometry(0.26, 0.28, 0.24), M.white, 1.55, -0.62, 0));
  g.add(puck(M, 0.85, 0.32, 0.55));
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 18), M.red, 0.55, 0.42, -0.34));

  // "REMOVE BEFORE FLIGHT" şeridi — sol kanat kökü
  const tag = std(0xffffff, 0.8, 0, {
    map: canvasTexture(512, 96, (ctx, w, h) => {
      ctx.fillStyle = RED;
      ctx.fillRect(0, 0, w, h);
      label(ctx, 'REMOVE BEFORE FLIGHT', w / 2, h / 2, 40, '#fff', w - 30);
    }),
    side: THREE.DoubleSide,
  });
  const over = mesh(new THREE.PlaneGeometry(1.3, 0.24), tag, 0.02, 0.535, -0.68);
  over.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  const hang = mesh(new THREE.PlaneGeometry(0.95, 0.2), tag, 0.68, 0, -0.68);
  hang.rotation.set(0, Math.PI / 2, Math.PI / 2);
  g.add(over, hang);
  return { object: g, props };
}

/* ---------- eski dönem sabit kanatlar ---------- */
function conventionalTail(g, { x, y = 0.15, span = 1.2, height = 1, color = '#e9ebee', paint, finPaint }) {
  g.add(surface(mirror([[0, x + 0.62, x, y], [span, x + 0.45, x + 0.02, y]]), { thick: 0.07, color, paint }));
  g.add(fin([[0, x + 0.72, x - 0.02], [height, x + 0.3, x - 0.08], [height + 0.08, x + 0.18, x - 0.05]], { color, paint: finPaint }, 0, y, 0));
}

function gear(M, g, { nose = 1.5, main = -0.15, drop = 1.05, track = 0.9, strut = M.carbon }) {
  g.add(rod(V(nose, -0.22, 0), V(nose + 0.08, -drop, 0), 0.04, strut), wheel(M, V(nose + 0.08, -drop - 0.03, 0), 0.17));
  [-1, 1].forEach((d) => {
    g.add(rod(V(main, -0.22, d * 0.18), V(main - 0.1, -drop, d * track), 0.04, strut));
    g.add(wheel(M, V(main - 0.1, -drop - 0.03, d * (track + 0.06)), 0.19));
  });
}

function twinPlane(M, props) {
  const g = new THREE.Group();
  g.add(loft([[-3.2, 0.05, 0.06, 0.1], [-1.5, 0.2, 0.22, 0.06], [-0.2, 0.34, 0.38, 0], [1.2, 0.34, 0.36, -0.02], [1.85, 0.22, 0.23, 0]], M.white, 3.2));
  const paint = (ctx, p) => {
    [-1, 1].forEach((d) => hinge(ctx, p, d * 2.2, d * 4.2, -0.25));
    drawLogo(ctx, p.X(2.5), p.Y(0.13), 0.7 * p.s, INK);
  };
  g.add(surface(mirror([[0, 0.55, -0.55, 0.4], [4.2, 0.5, -0.45, 0.52], [4.4, 0.42, -0.4, 0.62], [4.52, 0.26, -0.36, 0.95], [4.56, 0.12, -0.34, 1.1]]), { thick: 0.12, paint }));
  conventionalTail(g, { x: -3.35, height: 1.05 });
  g.add(rod(V(1.84, 0, 0), V(2.02, 0, 0), 0.1, M.black), propeller(M, 0.7, 2.05, 0, 0, props));
  gear(M, g, { nose: 1.25, strut: M.grey });
  return g;
}

function twins() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];
  const a = twinPlane(M, props);
  const b = twinPlane(M, props);
  a.position.set(1.7, -0.7, 3.5);
  b.position.set(-1.7, 0.9, -3.5);
  g.add(a, b);
  return { object: g, props };
}

function arf() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];
  const ribs = (ctx, p) => {
    for (let z = -4.4; z <= 4.4; z += 0.4) p.rect(z, z + 0.05, -0.62, 0.62, '#0f2f6e');
    p.rect(-4.5, 4.5, 0.12, 0.17, '#0f2f6e');
    [-1, 1].forEach((d) => p.rect(d * 2.1, d * 4.4, -0.62, -0.32, RED));
  };
  g.add(surface(mirror([[0, 0.6, -0.6, 0.45], [4.45, 0.6, -0.6, 0.5]]), { thick: 0.13, color: '#3f86d8', paint: ribs, opacity: 0.78, roughness: 0.25 }));
  g.add(loft([[-0.8, 0.22, 0.24, 0.02], [0.2, 0.34, 0.36, 0], [1.55, 0.32, 0.34, 0], [1.8, 0.22, 0.24, 0]], M.silver, 8));
  g.add(rod(V(-0.7, 0.1, 0), V(-3.6, 0.14, 0), 0.06, M.silver));
  conventionalTail(g, { x: -4, span: 1.45, height: 1.2, color: '#cf1b25' });
  g.add(rod(V(1.79, 0, 0), V(1.98, 0, 0), 0.1, M.black), propeller(M, 0.78, 2.02, 0, 0, props));
  gear(M, g, { nose: 1.35, strut: M.silver });
  return { object: g, props };
}

function ventum() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];
  g.add(loft([[-3.5, 0.05, 0.06, 0.12], [-1.6, 0.17, 0.2, 0.08], [-0.2, 0.34, 0.37, 0], [1.2, 0.35, 0.36, -0.02], [2, 0.22, 0.23, -0.02], [2.3, 0.05, 0.05, -0.02]], M.carbon, 2.8));
  const paint = (ctx, p) => {
    label(ctx, 'VENTUM', p.X(2.3), p.Y(0.1), 0.34 * p.s, '#e9ebee', 1.9 * p.s);
    drawLogo(ctx, p.X(-2.3), p.Y(0.1), 0.8 * p.s, '#e9ebee');
  };
  g.add(surface(mirror([[0, 0.7, -0.62, 0.4], [2, 0.58, -0.45, 0.47], [4.7, 0.32, -0.2, 0.6], [4.86, 0.18, -0.12, 0.61]]), { thick: 0.12, color: '#17181d', paint, roughness: 0.36, metalness: 0.3 }));
  conventionalTail(g, { x: -3.65, span: 1.3, height: 1.05, color: '#17181d' });
  g.add(rod(V(2.28, -0.02, 0), V(2.42, -0.02, 0), 0.08, M.black), propeller(M, 0.72, 2.45, -0.02, 0, props));
  gear(M, g, { nose: 1.45 });
  return { object: g, props };
}

function haysec() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];
  const foam = std(0x3d8fd6, 0.85);
  g.add(loft([[-3.2, 0.06, 0.08, 0.1], [-1.4, 0.16, 0.22, 0.06], [0, 0.24, 0.32, 0], [1.3, 0.23, 0.29, -0.02], [1.9, 0.14, 0.17, 0]], foam, 4));
  const paint = (ctx, p) => {
    label(ctx, 'HAYSEC', p.X(2), p.Y(-0.38), 0.4 * p.s, '#fff', 2 * p.s);
    [-1, 1].forEach((d) => hinge(ctx, p, d * 2.2, d * 3.9, -1.05 + d * 0));
  };
  g.add(surface(mirror([[0, 0.75, -0.6, 0.34], [2, 0.25, -0.82, 0.42], [4.1, -0.28, -1.05, 0.5], [4.22, -0.42, -1.02, 0.505]]), { thick: 0.11, color: '#3d8fd6', paint, roughness: 0.82 }));
  conventionalTail(g, { x: -3.35, span: 1.15, height: 0.95, color: '#3d8fd6' });
  g.add(rod(V(1.88, 0, 0), V(2.05, 0, 0), 0.08, M.black), propeller(M, 0.66, 2.08, 0, 0, props));
  gear(M, g, { nose: 1.3, drop: 0.92, track: 0.75, strut: M.grey });
  return { object: g, props };
}

/* ---------- jet motoru ---------- */
// Jet motoru: yan kesiti açık temsili turbojet. Hava girişi +X, egzoz -X.
function jetEngine() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];
  const side = (color, r, m) => std(color, r, m, { side: THREE.DoubleSide });
  const steel = side(0xb9bfc9, 0.3, 0.85);
  const dark = side(0x3a3e47, 0.45, 0.7);
  const hot = side(0x8a5a3a, 0.4, 0.8);

  // eksen boyunca dönel gövde; cut verilirse kameraya bakan yüzde pencere kalır
  const shell = (profile, material, cut = true) => {
    const geo = new THREE.LatheGeometry(profile.map(([x, r]) => new THREE.Vector2(r, x)), 56, cut ? 0.44 : 0, cut ? 4.36 : Math.PI * 2);
    geo.rotateZ(-Math.PI / 2);
    return mesh(geo, material);
  };
  const ring = (x, r, t, material) => mesh(new THREE.TorusGeometry(r, t, 10, 64), material, x, 0, 0).rotateY(Math.PI / 2);
  const tube = (x0, x1, r, material) => rod(V(x0, 0, 0), V(x1, 0, 0), r, material);

  g.add(shell([[2.15, 1.2], [2.45, 1.27], [2.7, 1.2], [2.74, 1.1], [2.55, 1.04], [2.15, 1.05]], steel, false));
  g.add(shell([[0.55, 1.0], [1.1, 1.08], [2.15, 1.2]], steel));
  g.add(shell([[-1.15, 1.0], [0.55, 1.0]], dark));
  g.add(shell([[-1.9, 0.82], [-1.15, 1.0]], steel));
  g.add(shell([[-2.85, 0.56], [-1.9, 0.82]], hot, false));
  [[2.15, 1.2], [0.55, 1.02], [-1.15, 1.02], [-1.9, 0.84]].forEach(([x, r]) => g.add(ring(x, r, 0.055, M.silver)));
  g.add(ring(-2.85, 0.56, 0.045, M.carbon));

  // mil ve egzoz konisi
  g.add(tube(-2.0, 1.9, 0.16, M.silver));
  g.add(rod(V(-1.95, 0, 0), V(-2.95, 0, 0), 0.4, dark, 0.03));

  // yanma odası ve ateş halkası
  g.add(shell([[-0.95, 0.6], [-0.75, 0.74], [0.35, 0.74], [0.5, 0.55]], hot));
  [-0.55, -0.15, 0.25].forEach((x) => g.add(ring(x, 0.745, 0.022, M.yellow)));
  const glow = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const core = tube(-0.85, 0.35, 0.42, glow);
  core.userData.noWire = true;
  g.add(core);

  // dönen kademeler: kompresör (ön) ve türbin (arka)
  const stage = (x, radius, count, material, hubR, pitch) => {
    const rotor = new THREE.Group();
    const blade = new THREE.BoxGeometry(0.035, radius - hubR, 0.17);
    blade.translate(0, (radius + hubR) / 2, 0);
    for (let i = 0; i < count; i++) {
      const arm = new THREE.Group();
      const b = mesh(blade, material);
      b.rotation.y = pitch;
      arm.add(b);
      arm.rotation.x = (i / count) * Math.PI * 2;
      rotor.add(arm);
    }
    rotor.add(tube(-0.1, 0.1, hubR, M.carbon));
    rotor.position.x = x;
    props.push(rotor);
    g.add(rotor);
  };
  stage(2.08, 1.02, 22, M.silver, 0.34, 0.62);
  stage(1.55, 0.98, 26, steel, 0.4, 0.55);
  stage(1.08, 0.92, 30, steel, 0.46, 0.5);
  stage(0.7, 0.87, 32, steel, 0.5, 0.45);
  stage(-1.3, 0.86, 28, hot, 0.44, -0.55);
  stage(-1.68, 0.76, 24, hot, 0.4, -0.55);
  g.add(rod(V(2.18, 0, 0), V(2.85, 0, 0), 0.34, M.carbon, 0.02));

  // dış borular ve bağlantı kulakları
  [2.45, 3.55, 4.4].forEach((a, i) => {
    const y = Math.cos(a) * 1.13, z = Math.sin(a) * 1.13;
    const pipe = new THREE.CatmullRomCurve3([V(1.6, y, z), V(0.8, y * 1.06, z * 1.06), V(-0.5, y * 0.98, z * 0.98), V(-1.5, y * 0.84, z * 0.84)]);
    g.add(mesh(new THREE.TubeGeometry(pipe, 32, 0.045, 8), i === 1 ? M.red : M.silver));
  });
  [0.9, -0.9].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.22, 0.3, 0.16), M.carbon, x, 1.12, -0.28)));

  // egzoz alevi
  const exhaust = [[0.44, 2.4, 0xff6a1f, 0.32], [0.3, 1.7, 0xffb347, 0.45], [0.17, 1.0, 0xcfe0ff, 0.7]].map(([r, len, color, opacity]) => {
    const geo = new THREE.ConeGeometry(r, len, 32, 1, true);
    geo.translate(0, len / 2, 0);
    geo.rotateZ(Math.PI / 2);
    const flame = mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), -2.85, 0, 0);
    flame.userData.noWire = true;
    flame.renderOrder = 2; // yarı saydam zemin alevin üstüne boyamasın
    g.add(flame);
    return flame;
  });
  return { object: g, props, exhaust };
}

/* ---------- roketler (+Y yönünde) ---------- */
function ogive(material, radius, base, length) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const k = i / 20;
    pts.push(new THREE.Vector2(Math.max(radius * Math.cos((k * Math.PI) / 2) ** 0.85, 0.001), base + k * length));
  }
  return mesh(new THREE.LatheGeometry(pts, 40), material);
}

function fins(g, material, radius, y, { root, tip, height, sweep }, count = 4) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0, root);
  s.lineTo(height, root - sweep);
  s.lineTo(height, root - sweep - tip);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false });
  geo.translate(radius - 0.02, y, -0.02);
  for (let i = 0; i < count; i++) {
    const f = mesh(geo, material);
    f.rotation.y = (i / count) * Math.PI * 2 + Math.PI / 4;
    g.add(f);
  }
}

// Orta İrtifa roketi (2024–2025): ince uzun siyah gövde, beyaz yazı
function irtifaRocket() {
  const M = mats();
  const g = new THREE.Group();
  const body = std(0xffffff, 0.34, 0.35, {
    map: canvasTexture(512, 2048, (ctx, w, h) => {
      ctx.fillStyle = '#121318';
      ctx.fillRect(0, 0, w, h);
      [0.25, 0.75].forEach((u) => {
        ctx.save();
        ctx.translate(u * w, h * 0.5);
        ctx.rotate(-Math.PI / 2);
        // gövde çevresi/boyu oranını dengelemek için yazı boyuna esnetilir
        ctx.scale(1.55, 1);
        label(ctx, 'İKARUS', -40, 0, 118, '#f4f6fa', 560);
        drawLogo(ctx, 360, 0, 170, '#f4f6fa');
        ctx.restore();
      });
      ctx.fillStyle = '#2b2e36';
      [0.17, 0.72].forEach((v) => ctx.fillRect(0, v * h, w, 8));
    }),
  });
  const R = 0.3;
  g.add(mesh(new THREE.CylinderGeometry(R, R, 6.4, 48, 1, true), body, 0, 0, 0));
  g.add(ogive(M.carbon, R, 3.2, 1.5));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.25, 32), M.grey, 0, -3.32, 0));
  g.add(mesh(new THREE.CircleGeometry(R, 32), M.black, 0, -3.2, 0).rotateX(Math.PI / 2));
  fins(g, M.carbon, R, -3.18, { root: 1.1, tip: 0.5, height: 0.66, sweep: 0.75 });
  return { object: g, props: [], nozzle: -3.45 };
}

/* ---------- AVCI DRONE (2027 hedefi) ---------- */
function avci() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];

  // gövde: karbon plaka, kırmızı üst kabuk ve batarya
  g.add(loft([[-1.0, 0.22, 0.09, 0], [-0.75, 0.48, 0.17, 0], [0.55, 0.48, 0.18, 0], [0.95, 0.27, 0.13, 0]], M.carbon, 4.5));
  g.add(loft([[-0.78, 0.2, 0.05, 0.19], [-0.45, 0.33, 0.17, 0.2], [0.35, 0.31, 0.19, 0.2], [0.8, 0.14, 0.07, 0.17]], M.red, 3));
  g.add(mesh(new THREE.BoxGeometry(0.78, 0.2, 0.42), M.black, -0.12, -0.27, 0));
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.215, 0.43), M.yellow, -0.12, -0.27, 0));
  g.add(puck(M, -0.55, 0.3, 0.32));

  // burun: arayıcı kamera ve darbe ucu
  g.add(mesh(new THREE.SphereGeometry(0.22, 32, 22), M.black, 1.02, -0.05, 0));
  g.add(mesh(new THREE.SphereGeometry(0.1, 24, 16), M.glass, 1.2, -0.05, 0));
  const bumper = mesh(new THREE.TorusGeometry(0.52, 0.035, 10, 40, Math.PI), M.silver, 1.05, -0.05, 0);
  bumper.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  g.add(bumper);

  // dört kol, motor ve pervane (pervaneler dikey eksende döner)
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([fx, fz]) => {
    const tip = V(fx * 1.5, 0.08, fz * 1.5);
    g.add(rod(V(fx * 0.4, 0.02, fz * 0.3), tip, 0.1, M.carbon, 0.075));
    g.add(mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.26, 24), M.black, tip.x, 0.17, tip.z));
    g.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.06, 24), fx > 0 ? M.red : M.silver, tip.x, 0.33, tip.z));
    const prop = propeller(M, 1.02, tip.x, 0.42, tip.z, props);
    prop.rotation.z = Math.PI / 2;
    prop.traverse((o) => { if (o.isMesh && o.material === M.black) o.material = M.grey; });
    g.add(prop);
    g.add(rod(V(tip.x, 0.02, tip.z), V(tip.x * 1.08, -0.6, tip.z * 1.08), 0.045, M.carbon));
    g.add(mesh(new THREE.SphereGeometry(0.07, 14, 10), fx > 0 ? M.red : M.rubber, tip.x * 1.08, -0.62, tip.z * 1.08));
  });
  return { object: g, props };
}

/* ---------- İHA (2027 hedefi): düz yüksek kanat, tek karbon bom, H kuyruk ---------- */
function iha27() {
  const M = mats();
  const g = new THREE.Group();
  const props = [];
  const SKIN = '#c9ced6';
  const silver = std(SKIN, 0.36, 0.5);

  const wing = (ctx, p) => {
    [-1, 1].forEach((d) => {
      p.rect(d * 0.5, d * 0.515, -0.55, 0.55, 'rgba(40,44,52,.4)');
      p.rect(d * 1.55, d * 1.565, -0.55, 0.55, 'rgba(40,44,52,.4)');
      p.rect(d * 4.2, d * 4.7, -0.6, 0.6, '#1f4fb8');
    });
    label(ctx, 'İKARUS', p.X(2.75), p.Y(0.06), 0.4 * p.s, INK, 1.9 * p.s);
    drawLogo(ctx, p.X(-2.75), p.Y(0.04), 0.95 * p.s, INK);
  };
  g.add(surface(mirror([[0, 0.55, -0.52, 0.62], [4.4, 0.55, -0.52, 0.62], [4.55, 0.48, -0.45, 0.62], [4.62, 0.32, -0.32, 0.62]]), { thick: 0.13, color: SKIN, paint: wing, roughness: 0.4, metalness: 0.35 }));
  // firar kenarındaki ayrı beyaz kanatçıklar ve servo kolları
  [-1, 1].forEach((d) => {
    const st = [[d * 1.6, -0.545, -0.76, 0.62], [d * 4.3, -0.545, -0.74, 0.62]];
    if (d < 0) st.reverse();
    g.add(surface(st, { thick: 0.06, color: '#f4f5f7' }));
    g.add(rod(V(-0.4, 0.66, d * 2.4), V(-0.62, 0.74, d * 2.4), 0.016, M.black));
  });

  // kısa yuvarlak gövde, kanat yuvası ve üstteki siyah kapak
  g.add(loft([[-1.0, 0.09, 0.11, 0.17], [-0.72, 0.27, 0.28, 0.1], [-0.2, 0.39, 0.4, 0.05], [0.85, 0.41, 0.43, 0.05], [1.35, 0.36, 0.37, 0.05], [1.6, 0.25, 0.26, 0.05], [1.69, 0.11, 0.11, 0.05]], silver, 2.7));
  g.add(mesh(new THREE.BoxGeometry(0.85, 0.16, 0.46), silver, 0, 0.5, 0));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.16, 0.38), M.black, 0.95, 0.49, 0));
  g.add(mesh(new THREE.BoxGeometry(0.4, 0.02, 0.28), M.carbon, 0.95, 0.575, 0));
  g.add(puck(M, -0.15, 0.7));

  // alt kamera ve pitot tüpü
  g.add(mesh(new THREE.SphereGeometry(0.18, 28, 20), M.black, 0.85, -0.42, 0));
  g.add(mesh(new THREE.SphereGeometry(0.08, 20, 14), M.glass, 0.99, -0.46, 0));
  g.add(rod(V(0.5, 0.6, -2.9), V(1.05, 0.6, -2.9), 0.018, M.silver));

  // önde çekici motor
  g.add(rod(V(1.67, 0.05, 0), V(1.84, 0.05, 0), 0.1, M.black));
  g.add(propeller(M, 0.86, 1.88, 0.05, 0, props));
  g.add(rod(V(1.9, 0.05, 0), V(2.1, 0.05, 0), 0.085, M.black, 0.01));

  // tek ince karbon bom
  g.add(rod(V(-0.85, 0.2, 0), V(-4.3, 0.22, 0), 0.068, M.carbon, 0.056));

  // H kuyruk: yatay stabilize, beyaz irtifa dümeni, uçlarda yüksek dikmeler
  g.add(surface([[-1.14, -3.82, -4.34, 0.22], [1.14, -3.82, -4.34, 0.22]], { thick: 0.07, color: SKIN, roughness: 0.4, metalness: 0.35 }));
  g.add(surface([[-1.1, -4.365, -4.57, 0.22], [1.1, -4.365, -4.57, 0.22]], { thick: 0.05, color: '#f4f5f7' }));
  [-1, 1].forEach((d) => {
    const side = (ctx, p) => {
      turkishFlag(ctx, p.X(0.5), p.Y(-4.15), 0.27 * p.s);
      p.rect(-0.3, 0.9, -4.38, -4.36, 'rgba(40,44,52,.5)');
    };
    g.add(fin([[-0.24, -3.84, -4.52], [0.74, -3.86, -4.54], [0.82, -3.96, -4.48]], { color: SKIN, paint: side, roughness: 0.4, metalness: 0.35 }, 0, 0.22, d * 1.18));
  });
  return { object: g, props };
}

/* ---------- ortak ---------- */
function normalize(parts, size) {
  const { object } = parts;
  const box = new THREE.Box3().setFromObject(object);
  const dim = box.getSize(new THREE.Vector3());
  object.position.sub(box.getCenter(new THREE.Vector3()));
  const holder = new THREE.Group();
  holder.add(object);
  const scale = size / Math.max(dim.x, dim.y, dim.z);
  holder.scale.setScalar(scale);
  if (parts.nozzle !== undefined) parts.nozzle = (parts.nozzle + object.position.y) * scale;
  return { ...parts, object: holder };
}

const BUILDERS = {
  savasan27: [() => talon('savasan27'), 8.8],
  avci: [avci, 7],
  hedef: [() => talon('hedef'), 8.8],
  iha27: [iha27, 9.4],
  talon: [() => talon('savasan'), 8.8],
  jet: [jetEngine, 8],
  gokce: [() => talon('gokce'), 8.8],
  ansiz: [ansiz, 9.2],
  rocket: [irtifaRocket, 8.8],
  baybars: [baybars, 9.2],
  twins: [twins, 10],
  arf: [arf, 9],
  ventum: [ventum, 9.2],
  haysec: [haysec, 8.6],
};

export const VEHICLE_NAMES = Object.keys(BUILDERS);

export function buildVehicle(name) {
  const [build, size] = BUILDERS[name];
  return normalize(build(), size);
}
