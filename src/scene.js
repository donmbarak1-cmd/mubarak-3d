/**
 * MUBARAK — the 3D world.
 * Original scene built entirely in code: spiral monument, orbiting rings,
 * floating geometry, particles and cinematic lighting.
 * Tuned for weak GPUs (Intel HD Graphics): no shadows, no post-processing,
 * capped pixel ratio, pause when hidden, automatic quality adaptation.
 */
import * as THREE from 'three';

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const COARSE = window.matchMedia('(pointer: coarse)').matches;
const LIGHT_DEVICE = COARSE || window.innerWidth < 820;

export function createScene(canvas, { onReady } = {}) {
  /* ---------------- renderer ---------------- */
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !LIGHT_DEVICE,
    powerPreference: 'high-performance',
    stencil: false,
  });

  let pixelCap = LIGHT_DEVICE ? 1.25 : 1.5;
  const applyPR = () => renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelCap));
  applyPR();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x08080a, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  /* ---------------- scene & camera ---------------- */
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x08080a, 17, 62);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 140);
  camera.position.set(-2.6, 2.7, 13.6);

  /* ---------------- materials ---------------- */
  const matDark = new THREE.MeshStandardMaterial({ color: 0x14141a, roughness: 0.6, metalness: 0.3 });
  const matStone = new THREE.MeshStandardMaterial({ color: 0x1b1b22, roughness: 0.95, metalness: 0.03 });
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xb9924f, roughness: 0.3, metalness: 0.95,
    emissive: 0x2a1e0c, emissiveIntensity: 0.55,
  });
  const matGlow = new THREE.MeshStandardMaterial({
    color: 0xffe2b0, emissive: 0xffc37a, emissiveIntensity: 2.4, roughness: 0.4, metalness: 0,
  });

  /* ---------------- lighting (cinematic, cheap) ---------------- */
  scene.add(new THREE.HemisphereLight(0x46557a, 0x0a0a0c, 0.55));
  const key = new THREE.DirectionalLight(0xffe1b8, 2.5);
  key.position.set(7, 11, 5);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 0.9);
  rim.position.set(-9, 5, -7);
  scene.add(key, rim);
  const coreLight = new THREE.PointLight(0xffc987, 52, 28, 2);
  coreLight.position.set(0, 5.4, 0);
  scene.add(coreLight);

  /* ---------------- world ---------------- */
  const world = new THREE.Group();
  scene.add(world);

  // ground disc
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(46, 64),
    new THREE.MeshStandardMaterial({ color: 0x0b0b0f, roughness: 1, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  world.add(ground);

  // gold inlay rings on the floor
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xc8a870, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
  for (const [r0, r1] of [[3.9, 3.945], [5.7, 5.73]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.012;
    world.add(ring);
  }

  // plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.35, 0.55, 64), matStone);
  plinth.position.y = 0.275;
  world.add(plinth);
  const plinth2 = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.35, 64), matDark);
  plinth2.position.y = 0.72;
  world.add(plinth2);

  // ---- spiral monument: stacked rotating slabs ----
  const tower = new THREE.Group();
  world.add(tower);

  const SLABS = 14;
  const slabGeo = new THREE.BoxGeometry(2.3, 0.34, 1.15);
  const edgeGeo = new THREE.EdgesGeometry(slabGeo);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xc8a870, transparent: true, opacity: 0.3 });

  for (let i = 0; i < SLABS; i++) {
    const y = 1.1 + i * 0.5;
    const s = 1 - i * 0.034;
    const m = new THREE.Mesh(slabGeo, i % 4 === 3 ? matGold : matDark);
    m.position.y = y;
    m.rotation.y = i * 0.34;
    m.scale.set(s, 1, s);
    tower.add(m);

    if (i % 2 === 0) {
      const e = new THREE.LineSegments(edgeGeo, edgeMat);
      e.position.copy(m.position);
      e.rotation.copy(m.rotation);
      e.scale.copy(m.scale);
      tower.add(e);
    }
  }

  // glowing core + crown
  const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), matGlow);
  coreMesh.position.y = 1.1 + SLABS * 0.5 + 0.55;
  tower.add(coreMesh);
  coreLight.position.y = coreMesh.position.y;

  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), matGold);
  crown.position.y = coreMesh.position.y + 0.75;
  tower.add(crown);

  // ---- orbiting rings ----
  const torusA = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.05, 8, 140), matGold);
  torusA.rotation.set(Math.PI / 2.2, 0, 0.35);
  torusA.position.y = 3.7;
  world.add(torusA);

  const torusB = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.028, 8, 160), matGold);
  torusB.rotation.set(Math.PI / 1.75, 0.4, -0.2);
  torusB.position.y = 4.8;
  world.add(torusB);

  // ---- floating accents ----
  const accents = [];
  const accentGeos = [
    new THREE.OctahedronGeometry(0.2),
    new THREE.TetrahedronGeometry(0.24),
    new THREE.BoxGeometry(0.72, 0.05, 0.05),
    new THREE.IcosahedronGeometry(0.15, 0),
  ];
  const ACCENT_N = LIGHT_DEVICE ? 8 : 11;
  for (let i = 0; i < ACCENT_N; i++) {
    const mesh = new THREE.Mesh(accentGeos[i % accentGeos.length], i % 3 === 0 ? matGold : matDark);
    accents.push({
      mesh,
      ang: (i / ACCENT_N) * Math.PI * 2,
      rad: 4.6 + (i % 4) * 0.95,
      y0: 1.5 + (i % 5) * 1.15,
      spd: 0.05 + (i % 3) * 0.03,
      bob: 0.24 + (i % 4) * 0.1,
      phase: i * 1.7,
      rot: 0.18 + (i % 4) * 0.12,
    });
    world.add(mesh);
  }

  // ---- soft glow sprites (canvas gradients, no textures needed) ----
  function radialTexture(inner, outer) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const glowTex = radialTexture('rgba(217,168,98,0.55)', 'rgba(217,168,98,0)');
  const groundGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  groundGlow.scale.set(13, 13, 1);
  groundGlow.position.y = 1.4;
  world.add(groundGlow);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.set(4.2, 4.2, 1);
  halo.position.y = coreMesh.position.y;
  world.add(halo);

  // ---- particles ----
  const P_COUNT = LIGHT_DEVICE ? 420 : 1100;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(P_COUNT * 3);
  const pSpd = new Float32Array(P_COUNT);
  for (let i = 0; i < P_COUNT; i++) {
    const r = 2.5 + Math.random() * 13;
    const a = Math.random() * Math.PI * 2;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = Math.random() * 11 - 1;
    pPos[i * 3 + 2] = Math.sin(a) * r;
    pSpd[i] = 0.07 + Math.random() * 0.2;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const dotTex = radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const pMat = new THREE.PointsMaterial({
    size: 0.06, map: dotTex, color: 0xdcc79c,
    transparent: true, opacity: 0.5, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const points = new THREE.Points(pGeo, pMat);
  world.add(points);

  /* ---------------- camera choreography ----------------
     One key per section: hero → about → vision → contact. */
  const KEYS = [
    { pos: new THREE.Vector3(-2.6, 2.7, 13.6), tgt: new THREE.Vector3(-2.6, 3.6, 0) },
    { pos: new THREE.Vector3(-6.6, 3.3, 11.0), tgt: new THREE.Vector3(-2.1, 3.5, 0) },
    { pos: new THREE.Vector3(-6.8, 7.6, 9.2), tgt: new THREE.Vector3(0.8, 3.1, 0) },
    { pos: new THREE.Vector3(0.2, 1.6, 7.8), tgt: new THREE.Vector3(0, 4.7, 0) },
  ];

  let anchors = [];
  function measure() {
    anchors = [...document.querySelectorAll('[data-scene]')].map((el) => el.offsetTop);
  }
  measure();

  const smooth = (t) => t * t * (3 - 2 * t);
  function scrollProgress() {
    const y = window.scrollY;
    if (!anchors.length) return 0;
    if (y <= anchors[0]) return 0;
    for (let i = 0; i < anchors.length - 1; i++) {
      if (y < anchors[i + 1]) {
        const t = (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]);
        return i + smooth(Math.min(1, Math.max(0, t)));
      }
    }
    return anchors.length - 1;
  }

  /* ---------------- input ---------------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  // mouse-only drag rotation (touch keeps native page scrolling)
  let dragging = false, lastX = 0, rotVel = 0;
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (e.target?.closest?.('a, button, p, h1, h2, h3, li, input, textarea')) return;
    dragging = true;
    lastX = e.clientX;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotVel += (e.clientX - lastX) * 0.00042;
    lastX = e.clientX;
  }, { passive: true });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointercancel', () => { dragging = false; });

  /* ---------------- loop ---------------- */
  const clock = new THREE.Clock();
  let prog = 0;
  let worldRotY = 0;
  let ready = false;
  let adapted = false;
  let fpsTime = 0, fpsFrames = 0;

  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // camera along scroll keys, damped
    const target = scrollProgress();
    prog += (target - prog) * Math.min(1, dt * 4.5);
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3.5);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3.5);

    const i0 = Math.min(KEYS.length - 1, Math.floor(prog));
    const i1 = Math.min(KEYS.length - 1, i0 + 1);
    const f = prog - i0;
    camPos.lerpVectors(KEYS[i0].pos, KEYS[i1].pos, f);
    camTgt.lerpVectors(KEYS[i0].tgt, KEYS[i1].tgt, f);

    const sway = REDUCED ? 0 : 1;
    camPos.x += pointer.x * 1.1 + Math.sin(t * 0.22) * 0.34 * sway;
    camPos.y += -pointer.y * 0.55 + Math.sin(t * 0.17) * 0.16 * sway;
    camTgt.x += pointer.x * 0.4;
    camTgt.y += -pointer.y * 0.22;
    camera.position.copy(camPos);
    camera.lookAt(camTgt);

    // world motion
    rotVel *= 0.94;
    worldRotY += rotVel + (REDUCED ? 0 : dt * 0.016);
    world.rotation.y = worldRotY;
    tower.rotation.y = REDUCED ? 0 : t * 0.05;
    torusA.rotation.z += dt * 0.07;
    torusB.rotation.z -= dt * 0.05;
    coreMesh.rotation.y += dt * 0.4;
    coreMesh.rotation.x += dt * 0.16;
    crown.rotation.y -= dt * 0.5;

    for (const a of accents) {
      a.ang += a.spd * dt * (REDUCED ? 0.15 : 1);
      a.mesh.position.set(
        Math.cos(a.ang) * a.rad,
        a.y0 + Math.sin(t * 0.6 + a.phase) * a.bob * sway,
        Math.sin(a.ang) * a.rad
      );
      a.mesh.rotation.x += dt * a.rot;
      a.mesh.rotation.y += dt * a.rot * 0.7;
    }

    if (!REDUCED) {
      for (let i = 0; i < P_COUNT; i++) {
        pPos[i * 3 + 1] += pSpd[i] * dt;
        if (pPos[i * 3 + 1] > 10.5) pPos[i * 3 + 1] = -1;
      }
      pGeo.attributes.position.needsUpdate = true;
    }

    coreLight.intensity = 46 + Math.sin(t * 1.4) * 8;

    renderer.render(scene, camera);

    if (!ready) {
      ready = true;
      if (onReady) onReady();
    }

    // adaptive quality: drop to pixelRatio 1 if the GPU struggles
    fpsFrames++;
    fpsTime += dt;
    if (!adapted && fpsTime >= 2.5) {
      const fps = fpsFrames / fpsTime;
      if (import.meta.env.DEV) {
        console.log(`[perf] avg fps ${fps.toFixed(1)} · draws ${renderer.info.render.calls} · tris ${renderer.info.render.triangles}`);
      }
      if (fps < 34 && pixelCap > 1) {
        pixelCap = 1;
        applyPR();
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        pGeo.setDrawRange(0, Math.floor(P_COUNT * 0.55));
      }
      adapted = true;
    }
  }

  renderer.setAnimationLoop(frame);

  /* pause when tab hidden */
  function onVisibility() {
    if (document.hidden) {
      renderer.setAnimationLoop(null);
    } else {
      clock.getDelta();
      renderer.setAnimationLoop(frame);
    }
  }
  document.addEventListener('visibilitychange', onVisibility);

  /* resize */
  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    applyPR();
    measure();
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('load', measure);
  setTimeout(measure, 1200); // after fonts settle

  /* free everything if the page is unloaded */
  window.addEventListener('pagehide', () => {
    renderer.setAnimationLoop(null);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material;
      if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
    });
    glowTex.dispose();
    dotTex.dispose();
    renderer.dispose();
  });

  return { renderer, scene, camera };
}
