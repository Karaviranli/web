import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildVehicle } from './vehicles.js';
import { radialTexture, diveMission, strikeMission } from './missions.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Araçlar sayfadaki sırayla: yeniden eskiye.
const ORDER = ['savasan27', 'avci', 'iha27', 'talon', 'jet', 'gokce', 'ansiz', 'rocket', 'baybars', 'twins', 'arf', 'ventum', 'haysec'];
const ROCKETS = ['rocket'];
const MISSIONS = { savasan27: diveMission, avci: strikeMission };

// Her sayfa bölümü için sahnenin hedef görünümü.
// shift: modelin ekranda yatayda kayacağı oran (+ sağ, - sol).
function state(vehicle, cam, shift, dusk, { look = V(0, 0, 0), lift = 0, wire = 0, order = ORDER.indexOf(vehicle) } = {}) {
  const weights = Object.fromEntries(ORDER.map((n) => [n, n === vehicle ? 1 : 0]));
  return { cam, look, shift, lift, wire, dusk, order, ...weights };
}

const STATES = {
  hero:    state('talon',   V(8.5, 2.6, 10.5),  0.19, 1.0,  { look: V(0, 0.2, 0), lift: 0.1, order: -1 }),
  about:   state('talon',   V(-11, 6, 15),      0.28, 0.45, { lift: 0.2, order: -1 }),
  savasan27: state('savasan27', V(1.5, 2.2, 19), -0.2, 0.9),
  avci:    state('avci',    V(3, 3, 19),        0.2,  0.6),
  iha27:   state('iha27',   V(9, 6, 9),        -0.21, 0.3),
  savasan: state('talon',   V(10, 4.2, 7.5),    0.2,  0.75),
  jet:     state('jet',     V(5, 3.2, 13),     -0.21, 0.9),
  gokce:   state('gokce',   V(4.5, 10.5, 7.5),  0.2,  0.4),
  ansiz:   state('ansiz',   V(0.6, 15, 4),     -0.2,  0.05, { wire: 1 }),
  rocket:  state('rocket',  V(2, 1, 15),        0.2,  0.75),
  baybars: state('baybars', V(10, 3.4, 9),     -0.21, 0.55),
  twins:   state('twins',   V(10, 5.5, 10),     0.21, 0.35),
  arf:     state('arf',     V(6, 9, 9),        -0.2,  0.2),
  ventum:  state('ventum',  V(-9, 7, 9.5),      0.2,  0.65),
  haysec:  state('haysec',  V(5, 9.5, 8.5),    -0.2,  0.85),
  cruise:  state('talon',   V(-6, 4, 22),       0.3,  0.25, { look: V(0, 1, 0), lift: 0.25, order: ORDER.length }),
};
const NUMERIC = ['shift', 'lift', 'wire', 'dusk', 'order', ...ORDER];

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

export function createScene(canvas, { onProgress, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(ratio);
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

  /* modeller: her araç kendi taşıyıcısında */
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x58d6ff, wireframe: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const solids = [];
  const wires = [];
  const vehicles = [];

  // plan görünümü (tel kafes) yalnızca Ansız için
  function addBlueprint(object) {
    const meshes = [];
    object.traverse((o) => o.isMesh && !o.userData.noWire && meshes.push(o));
    const materials = new Set(meshes.flatMap((m) => m.material));
    materials.forEach((m) => solids.push({ material: m, opacity: m.opacity, transparent: m.transparent }));
    meshes.forEach((m) => {
      const w = new THREE.Mesh(m.geometry, wireMat);
      w.visible = false;
      w.userData.noWire = true;
      m.add(w);
      wires.push(w);
    });
  }

  async function build() {
    for (const [index, name] of ORDER.entries()) {
      try {
        const parts = buildVehicle(name);
        const rig = new THREE.Group();
        const body = new THREE.Group();
        const mission = MISSIONS[name]?.(parts);
        body.add(mission ? mission.group : parts.object);
        rig.add(body);
        rig.visible = false;
        scene.add(rig);
        if (name === 'ansiz') addBlueprint(parts.object);
        vehicles[index] = { ...parts, name, index, rig, body, mission, isRocket: ROCKETS.includes(name) };
      } catch (error) {
        console.error('Model oluşturulamadı:', name, error);
      }
      onProgress?.((index + 1) / ORDER.length);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  const ready = build().then(warmUp);

  /* roket alevi: o an öndeki rokete takılır */
  const flameTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,196,107,.85)'], [0.6, 'rgba(255,90,40,.25)'], [1, 'rgba(255,60,30,0)']]);
  const fire = new THREE.Group();
  fire.matrixAutoUpdate = false;
  scene.add(fire);
  const flames = Array.from({ length: 90 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.userData = { t: i / 90, a: Math.random() * Math.PI * 2, r: Math.random() };
    s.renderOrder = 2; // yarı saydam zemin alevin üstüne boyamasın
    fire.add(s);
    return s;
  });
  const engineLight = new THREE.PointLight(0xff8a3c, 0, 30);
  scene.add(engineLight);

  /* ön ısıtma: gölgelendirici derleme ve GPU'ya yükleme kaydırırken değil,
     yükleme ekranının arkasında yapılsın */
  function warmUp() {
    const saved = [];
    scene.traverse((o) => {
      saved.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    camera.position.copy(STATES.hero.cam);
    camera.lookAt(STATES.hero.look);
    const blueprint = (on) => solids.forEach((s) => { s.material.transparent = on || s.transparent; s.material.needsUpdate = true; });
    blueprint(true);
    renderer.render(scene, camera);
    blueprint(false);
    renderer.render(scene, camera);
    saved.forEach(([o, visible, culled]) => { o.visible = visible; o.frustumCulled = culled; });
  }

  /* akıcılık: kare hızı düşük kalırsa çözünürlüğü kademeli azalt */
  let slowTime = 0, slowFrames = 0, age = 0;
  function adapt(dt) {
    age += dt;
    if (age < 3 || ratio <= 1) return;
    slowTime += dt;
    slowFrames += 1;
    if (slowTime < 2) return;
    if (slowTime / slowFrames > 0.024) {
      ratio = Math.max(1, ratio - 0.25);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    }
    slowTime = slowFrames = 0;
  }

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

  // görev sahnelerinin kaydırma ilerlemesi
  const progress = { savasan27: { now: 0, to: 0 }, avci: { now: 0, to: 0 } };
  function setProgress(values) {
    for (const name in values) if (progress[name]) progress[name].to = values[name];
  }

  const screenPos = V(0, 0, 0);
  // bir nesnenin ekrandaki yeri (hedef kilidi için)
  function toScreen(object, on) {
    object.getWorldPosition(screenPos).project(camera);
    return { x: (screenPos.x * 0.5 + 0.5) * width, y: (-screenPos.y * 0.5 + 0.5) * height, on };
  }
  let travel = 0;

  function frame(time, dt) {
    adapt(dt);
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

    // araçlar
    const calm = 1 - current.wire;
    let lead = null;
    vehicles.forEach((v) => {
      if (!v) return;
      const w = current[v.name];
      v.rig.visible = w > 0.02;
      if (!v.rig.visible) return;
      const away = 1 - w;
      // sırada geçilen araç ileri/yukarı çıkar, sıradaki arkadan/aşağıdan gelir
      // (açılıştaki Talon, order < 0 iken ileri doğru ayrılır)
      const side = current.order > v.index || (v.name === 'talon' && current.order < 0) ? 1 : -1;
      if (v.isRocket) {
        v.rig.position.set(Math.sin(t * 31) * 0.018, side * away * away * 32 + 0.5 + Math.sin(t * 1.2) * 0.15, 0);
        v.rig.rotation.set(0, smoothPointer.x * 0.2, -0.14);
        v.body.rotation.y = t * 0.55;
        if (!lead || w > current[lead.name]) lead = v;
      } else {
        const idle = v.mission ? 0.3 : 1; // görev sahnelerinde salınım az
        v.rig.position.set(side * away * away * 48, Math.sin(t * 1.3 + v.index) * 0.2 * calm * idle + side * away * 7, 0);
        v.rig.rotation.set(
          (Math.sin(t * 0.7) * 0.07 + smoothPointer.x * 0.16) * calm * idle + side * away * 0.9,
          Math.sin(t * 0.45) * 0.05 * calm * idle,
          (Math.sin(t * 0.9) * 0.03 - smoothPointer.y * 0.08) * calm * idle,
        );
      }
      if (v.mission) {
        const g = progress[v.name];
        g.now += (g.to - g.now) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 7));
        v.mission.update(g.now, t, move);
      }
      v.props.forEach((rotor) => { rotor.rotation.x += move * 34; });
      v.exhaust?.forEach((f, i) => { f.scale.x = 1 + Math.sin(t * (23 + i * 9)) * 0.09; });
    });

    wireMat.opacity = current.wire * 0.5;
    wires.forEach((w) => { w.visible = current.wire > 0.01; });
    solids.forEach((s) => {
      const op = s.opacity * (1 - current.wire * 0.8);
      const transparent = s.transparent || op < 0.99;
      if (s.material.transparent !== transparent) { s.material.transparent = transparent; s.material.needsUpdate = true; }
      s.material.opacity = op;
    });

    fire.visible = !!lead;
    engineLight.intensity = 0;
    if (lead) {
      const power = current[lead.name];
      lead.rig.updateMatrix();
      fire.matrix.copy(lead.rig.matrix);
      engineLight.position.set(0, lead.nozzle - 0.8, 0).applyMatrix4(lead.rig.matrix);
      engineLight.intensity = power * (60 + Math.sin(t * 40) * 14);
      flames.forEach((f) => {
        const d = f.userData;
        d.t = (d.t + move * 1.35) % 1;
        const spread = 0.12 + d.t * d.t * 1.5;
        f.position.set(Math.cos(d.a) * d.r * spread, lead.nozzle - d.t * 7, Math.sin(d.a) * d.r * spread);
        f.scale.setScalar(0.55 + d.t * 2.3);
        f.material.opacity = (1 - d.t) ** 1.6 * 0.75 * power;
        f.material.color.setRGB(1, 1 - d.t * 0.45, 1 - d.t * 0.7);
      });
    }

    camera.updateMatrixWorld();
    renderer.render(scene, camera);

    const locks = {};
    const talon = vehicles[ORDER.indexOf('talon')];
    if (talon) locks.savasan = toScreen(talon.rig, true);
    vehicles.forEach((v) => {
      if (v?.mission) locks[v.name] = toScreen(v.mission.lock, v.mission.lockOn(progress[v.name].now));
    });
    return locks;
  }

  return { ready, frame, setBlend, setProgress };
}
