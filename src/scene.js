import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const uavUrl = new URL('../assets/models/uav.glb', import.meta.url).href;
const rocketUrl = new URL('../assets/models/rocket.glb', import.meta.url).href;

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Her sayfa bölümü için sahnenin hedef görünümü.
// shift: modelin ekranda yatayda kayacağı oran (+ sağ, - sol).
const STATES = {
  hero:   { cam: V(8.5, 2.2, 10.5), look: V(0, 0.2, 0),  shift: 0.17,  lift: 0.12, uav: 1, drone: 0, rocket: 0, wire: 0, dusk: 1.0 },
  about:  { cam: V(-11, 5.5, 15),   look: V(0, 0, 0),    shift: 0.27,  lift: 0.2,  uav: 1, drone: 0, rocket: 0, wire: 0, dusk: 0.45 },
  combat: { cam: V(11, 1.4, 5.5),   look: V(0, 0, 0),    shift: 0.2,   lift: 0,    uav: 1, drone: 0, rocket: 0, wire: 0, dusk: 0.75 },
  wing:   { cam: V(0.6, 14, 4),     look: V(0, 0, 0),    shift: -0.2,  lift: 0,    uav: 1, drone: 0, rocket: 0, wire: 1, dusk: 0.05 },
  drone:  { cam: V(6, 3.6, 8.5),    look: V(0, 0, 0),    shift: 0.2,   lift: 0,    uav: 0, drone: 1, rocket: 0, wire: 0, dusk: 0.55 },
  rocket: { cam: V(2, -0.5, 15),    look: V(0, 0, 0),    shift: -0.2,  lift: 0,    uav: 0, drone: 0, rocket: 1, wire: 0, dusk: 0.9 },
  cruise: { cam: V(-6, 4, 22),      look: V(0, 1, 0),    shift: 0.3,   lift: 0.25, uav: 1, drone: 0, rocket: 0, wire: 0, dusk: 0.25 },
};
const NUMERIC = ['shift', 'lift', 'uav', 'drone', 'rocket', 'wire', 'dusk'];

function radialTexture(stops) {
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

function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const x = 256 + (Math.random() - 0.5) * 330;
    const y = 140 + (Math.random() - 0.5) * 70 - (1 - Math.abs(x - 256) / 200) * 20;
    const r = 18 + Math.random() * 48;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,.17)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return new THREE.CanvasTexture(c);
}

/** Modeli merkezler, en uzun kenarı `size` olacak şekilde ölçekler. */
function normalize(object, size) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const dim = box.getSize(V(0, 0, 0));
  const center = box.getCenter(V(0, 0, 0));
  const scale = size / Math.max(dim.x, dim.y, dim.z);
  object.position.sub(center);
  const holder = new THREE.Group();
  holder.add(object);
  holder.scale.setScalar(scale);
  return holder;
}

function buildDrone() {
  const drone = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0x20283a, metalness: 0.75, roughness: 0.32 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xc9d3e8, metalness: 0.9, roughness: 0.25 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x58d6ff });
  const red = new THREE.MeshBasicMaterial({ color: 0xff4f6d });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = drone) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  add(new THREE.SphereGeometry(1, 32, 20), shell).scale.set(1.25, 0.42, 0.95);
  add(new THREE.SphereGeometry(0.55, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), trim, 0, 0.3, 0).scale.y = 0.5;
  add(new THREE.SphereGeometry(0.26, 20, 14), shell, 1.1, -0.38, 0);
  add(new THREE.SphereGeometry(0.11, 14, 10), glow, 1.33, -0.38, 0);

  const rotors = [];
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    const x = sx * 2.05, z = sz * 2.05;
    const arm = add(new THREE.CylinderGeometry(0.1, 0.14, 2.7, 10), shell, x / 2, 0, z / 2);
    arm.quaternion.setFromUnitVectors(V(0, 1, 0), V(x, 0, z).normalize());
    add(new THREE.CylinderGeometry(0.24, 0.28, 0.46, 20), trim, x, 0.08, z);
    add(new THREE.SphereGeometry(0.075, 10, 8), sx > 0 ? glow : red, x, -0.24, z);
    add(new THREE.TorusGeometry(1.18, 0.035, 8, 64), shell, x, 0.34, z).rotation.x = Math.PI / 2;

    const rotor = new THREE.Group();
    rotor.position.set(x, 0.36, z);
    add(new THREE.BoxGeometry(2.12, 0.025, 0.15), trim, 0, 0, 0, rotor);
    add(new THREE.CircleGeometry(1.08, 40), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0, rotor).rotation.x = -Math.PI / 2;
    drone.add(rotor);
    rotors.push({ rotor, dir: sx * sz });
  });

  [-0.7, 0.7].forEach((z) => {
    add(new THREE.CylinderGeometry(0.05, 0.05, 2, 8), trim, 0, -0.95, z).rotation.z = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.75, 8), trim, 0, -0.6, z * 0.85).rotation.x = -z * 0.3;
  });

  return { drone, rotors };
}

export function createScene(canvas, { onProgress, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 900);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const sun = new THREE.DirectionalLight(0xffb27a, 3.2);
  sun.position.set(-8, 3, -10);
  const key = new THREE.DirectionalLight(0xdfe9ff, 1.8);
  key.position.set(6, 10, 8);
  const rim = new THREE.DirectionalLight(0x3f7bff, 2);
  rim.position.set(10, -4, -6);
  scene.add(sun, key, rim, new THREE.HemisphereLight(0x6d8cd8, 0x1a1020, 0.8));

  /* gökyüzü */
  const skyUniforms = { uDusk: { value: 1 }, uTime: { value: 0 } };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(450, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uDusk; varying vec3 vDir;
        void main(){
          float h = vDir.y;
          vec3 top = vec3(0.008,0.012,0.035);
          vec3 mid = mix(vec3(0.016,0.04,0.11), vec3(0.05,0.09,0.25), uDusk);
          vec3 hor = mix(vec3(0.03,0.09,0.19), vec3(0.78,0.27,0.12), uDusk);
          vec3 col = mix(mid, top, smoothstep(0.05, 0.6, h));
          col = mix(hor, col, smoothstep(-0.06, 0.2, h));
          col = mix(vec3(0.008,0.012,0.03), col, smoothstep(-0.4, -0.02, h));
          float s = max(dot(vDir, normalize(vec3(-0.62,0.03,-0.78))), 0.0);
          col += vec3(1.0,0.55,0.25) * (pow(s, 900.0) * 2.0 + pow(s, 24.0) * 0.35) * uDusk;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(sky);

  /* yıldızlar */
  const starPos = new Float32Array(1200 * 3);
  for (let i = 0; i < 1200; i++) {
    const v = new THREE.Vector3().randomDirection();
    v.y = Math.abs(v.y) * 0.95 + 0.05;
    v.multiplyScalar(400);
    starPos.set([v.x, v.y, v.z], i * 3);
  }
  const starGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfdcff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.7, depthWrite: false }));
  scene.add(stars);

  /* akan arazi ızgarası */
  const groundUniforms = { uTravel: { value: 0 }, uDusk: skyUniforms.uDusk };
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600, 180, 180).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: groundUniforms,
      vertexShader: `
        uniform float uTravel; varying vec2 vW; varying float vH; varying float vD;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 p = position;
          vW = vec2(p.x + uTravel, p.z);
          float n = noise(vW*0.03)*0.7 + noise(vW*0.09)*0.3;
          vH = pow(n, 2.2);
          p.y += vH * 26.0 - 36.0;
          vD = length(p.xz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
        }`,
      fragmentShader: `
        uniform float uDusk; varying vec2 vW; varying float vH; varying float vD;
        void main(){
          vec2 g = vW / 6.0;
          vec2 a = abs(fract(g - 0.5) - 0.5) / fwidth(g);
          float line = 1.0 - min(min(a.x, a.y), 1.0);
          vec3 base = vec3(0.004,0.008,0.022) + vH * vec3(0.015,0.025,0.06);
          vec3 lc = mix(vec3(0.07,0.45,0.75), vec3(0.65,0.26,0.28), uDusk * smoothstep(0.1,0.7,vH));
          vec3 col = base + lc * line * (0.28 + vH);
          float fade = 1.0 - smoothstep(70.0, 270.0, vD);
          gl_FragColor = vec4(col, fade);
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(ground);

  /* bulutlar */
  const clouds = [];
  const cloudTex = cloudTexture();
  for (let i = 0; i < 34; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0 }));
    const w = 16 + Math.random() * 30;
    s.scale.set(w, w / 2, 1);
    s.position.set((Math.random() - 0.5) * 220, -17 + Math.random() * 13, (Math.random() - 0.5) * 170);
    s.userData = { speed: 7 + Math.random() * 8, base: 0.16 + Math.random() * 0.3 };
    clouds.push(s);
    scene.add(s);
  }

  /* hız çizgileri */
  const STREAKS = 130;
  const streakPos = new Float32Array(STREAKS * 6);
  const streakData = Array.from({ length: STREAKS }, () => ({
    x: (Math.random() - 0.5) * 80, y: (Math.random() - 0.5) * 30, z: (Math.random() - 0.5) * 40,
    len: 0.4 + Math.random() * 1.8, speed: 22 + Math.random() * 30,
  }));
  const streakGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: 0xaad4ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }));
  streaks.frustumCulled = false;
  scene.add(streaks);

  /* modeller */
  const uavRig = new THREE.Group();
  const droneRig = new THREE.Group();
  const rocketRig = new THREE.Group();
  scene.add(uavRig, droneRig, rocketRig);

  const { drone, rotors } = buildDrone();
  droneRig.add(drone);

  const rocketBody = new THREE.Group();
  rocketRig.add(rocketBody);

  const solids = [];
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x58d6ff, wireframe: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const wires = [];

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_, done, total) => onProgress?.(done / total);
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  const load = (url) => loader.loadAsync(url).then((g) => {
    const lights = [];
    g.scene.traverse((o) => o.isLight && lights.push(o));
    lights.forEach((l) => l.removeFromParent());
    return g.scene;
  });

  const ready = Promise.allSettled([
    load(uavUrl).then((model) => {
      const meshes = [];
      model.traverse((o) => o.isMesh && meshes.push(o));
      meshes.forEach((m) => {
        m.material.side = THREE.DoubleSide;
        solids.push(m.material);
        const w = new THREE.Mesh(m.geometry, wireMat);
        w.visible = false;
        m.add(w);
        wires.push(w);
      });
      const holder = normalize(model, 8.6);
      holder.rotation.y = Math.PI; // modelin burnu -X'e bakıyor, uçuş yönü +X
      uavRig.add(holder);
    }),
    load(rocketUrl).then((model) => {
      rocketBody.add(normalize(model, 8.4));
    }),
  ]).then((results) => {
    results.forEach((r) => r.status === 'rejected' && console.error('Model yüklenemedi:', r.reason));
  });

  /* roket alevi */
  const flameTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,196,107,.85)'], [0.6, 'rgba(255,90,40,.25)'], [1, 'rgba(255,60,30,0)']]);
  const flames = Array.from({ length: 90 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.userData = { t: i / 90, a: Math.random() * Math.PI * 2, r: Math.random() };
    rocketRig.add(s);
    return s;
  });
  const engineLight = new THREE.PointLight(0xff8a3c, 0, 30);
  engineLight.position.y = -5;
  rocketRig.add(engineLight);

  /* durum karışımı */
  const current = { ...STATES.hero, cam: STATES.hero.cam.clone(), look: STATES.hero.look.clone() };
  const target = { ...STATES.hero, cam: STATES.hero.cam.clone(), look: STATES.hero.look.clone() };

  function setBlend(fromName, toName, t) {
    const a = STATES[fromName], b = STATES[toName];
    target.cam.lerpVectors(a.cam, b.cam, t);
    target.look.lerpVectors(a.look, b.look, t);
    NUMERIC.forEach((k) => { target[k] = THREE.MathUtils.lerp(a[k], b[k], t); });
  }

  const pointer = new THREE.Vector2();
  const smoothPointer = new THREE.Vector2();
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });

  let width = 0, height = 0;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const screenPos = V(0, 0, 0);
  let travel = 0;

  function frame(time, dt) {
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
    current.cam.lerp(target.cam, k);
    current.look.lerp(target.look, k);
    NUMERIC.forEach((n) => { current[n] += (target[n] - current[n]) * k; });
    smoothPointer.lerp(pointer, 1 - Math.exp(-dt * 3));

    const t = reducedMotion ? 0 : time;
    const move = reducedMotion ? 0 : dt;
    const portrait = camera.aspect < 0.9;

    // kamera: dar ekranda uzaklaş, modeli metnin üstüne al
    const dist = Math.max(1, 1.25 / camera.aspect);
    camera.position.copy(current.cam).sub(current.look).multiplyScalar(dist).add(current.look);
    camera.position.x += smoothPointer.x * 0.9;
    camera.position.y -= smoothPointer.y * 0.6;
    camera.lookAt(current.look);
    const shiftX = portrait ? 0 : current.shift;
    const shiftY = portrait ? 0.2 : current.lift;
    camera.setViewOffset(width, height, -shiftX * width, shiftY * height, width, height);

    skyUniforms.uDusk.value = current.dusk;
    travel += move * 14;
    groundUniforms.uTravel.value = travel;
    stars.material.opacity = 0.85 - current.dusk * 0.4;

    clouds.forEach((c) => {
      c.position.x -= c.userData.speed * move;
      if (c.position.x < -110) c.position.x += 220;
      const edge = 1 - THREE.MathUtils.smoothstep(Math.abs(c.position.x), 75, 110);
      c.material.opacity = c.userData.base * edge * (1 - current.wire * 0.8);
      c.material.color.setRGB(0.42 + current.dusk * 0.5, 0.47 + current.dusk * 0.14, 0.66);
    });

    streakData.forEach((s, i) => {
      s.x -= s.speed * move;
      if (s.x < -40) s.x += 80;
      // roket sahnesinde çizgiler dikey akar
      if (current.rocket > 0.5) streakPos.set([s.y * 1.6, s.x * 0.6, s.z, s.y * 1.6, s.x * 0.6 + s.len, s.z], i * 6);
      else streakPos.set([s.x, s.y, s.z, s.x + s.len, s.y, s.z], i * 6);
    });
    streakGeo.attributes.position.needsUpdate = true;

    // İHA (burnu +X yönünde)
    const away = 1 - current.uav;
    uavRig.visible = current.uav > 0.02;
    const calm = 1 - current.wire;
    uavRig.position.set(away * away * 45, Math.sin(t * 1.3) * 0.22 * calm + away * 8, 0);
    uavRig.rotation.set(
      (Math.sin(t * 0.7) * 0.07 + smoothPointer.x * 0.16) * calm + away * 0.9,
      Math.sin(t * 0.45) * 0.05 * calm,
      (Math.sin(t * 0.9) * 0.03 - smoothPointer.y * 0.08) * calm,
    );
    wireMat.opacity = current.wire * 0.55;
    wires.forEach((w) => { w.visible = current.wire > 0.01; });
    solids.forEach((m) => {
      const op = 1 - current.wire * 0.82;
      if (m.transparent !== op < 0.99) { m.transparent = op < 0.99; m.needsUpdate = true; }
      m.opacity = op;
    });

    // drone
    droneRig.visible = current.drone > 0.02;
    const dAway = 1 - current.drone;
    droneRig.position.set(-dAway * 14, dAway * -22 + Math.sin(t * 1.8) * 0.28, 0);
    droneRig.rotation.set(Math.sin(t * 1.1) * 0.08 + smoothPointer.y * 0.15, t * 0.35, Math.sin(t * 1.4) * 0.08 - smoothPointer.x * 0.2);
    rotors.forEach(({ rotor, dir }) => { rotor.rotation.y += dir * move * 38; });

    // roket
    rocketRig.visible = current.rocket > 0.02;
    const rAway = 1 - current.rocket;
    rocketRig.position.set(Math.sin(t * 31) * 0.018, -rAway * rAway * 30 + 0.8 + Math.sin(t * 1.2) * 0.15, 0);
    rocketRig.rotation.set(0, smoothPointer.x * 0.2, -0.14);
    rocketBody.rotation.y = t * 0.8;
    engineLight.intensity = current.rocket * (60 + Math.sin(t * 40) * 14);
    flames.forEach((f) => {
      const d = f.userData;
      d.t = (d.t + move * 1.35) % 1;
      const spread = 0.12 + d.t * d.t * 1.5;
      f.position.set(Math.cos(d.a) * d.r * spread, -4.25 - d.t * 7, Math.sin(d.a) * d.r * spread);
      f.scale.setScalar(0.55 + d.t * 2.3);
      f.material.opacity = (1 - d.t) ** 1.6 * 0.75 * current.rocket;
      f.material.color.setRGB(1, 1 - d.t * 0.45, 1 - d.t * 0.7);
    });

    camera.updateMatrixWorld();
    renderer.render(scene, camera);

    screenPos.copy(uavRig.position).project(camera);
    return { x: (screenPos.x * 0.5 + 0.5) * width, y: (-screenPos.y * 0.5 + 0.5) * height };
  }

  return { ready, frame, setBlend };
}
