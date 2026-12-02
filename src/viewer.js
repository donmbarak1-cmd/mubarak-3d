/**
 * MUBARAK 3D — Engineering Viewer
 *
 * A professional, privacy-first CAD viewer built on the site's existing
 * three.js + Vite architecture. Every file is read with the browser File API
 * and parsed locally (Web Worker + WebAssembly for OCCT formats). There is no
 * upload path in this code — model bytes only ever travel in memory.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { FORMATS, detectFormat, formatBytes, LIMITS } from './cad/formats.js';
import { parseWithOcct, disposeOcctWorker } from './cad/occt-client.js';
import { buildFromOcct, buildFromParts, buildFromGltf } from './cad/model.js';

const $ = (id) => document.getElementById(id);
/**
 * Yield one frame so progress UI can paint. rAF is suspended in background
 * tabs, so fall back to a timer — loads must complete even if the user
 * switches tabs mid-parse.
 */
const nextFrame = () => new Promise((r) => {
  let done = false;
  const finish = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(finish);
  setTimeout(finish, 120);
});
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ================================================================ */
/* DOM handles                                                       */
/* ================================================================ */

const canvas = $('v-canvas');
const viewport = $('viewport');
const emptyState = $('empty-state');
const dragGhost = $('drag-ghost');
const dropzone = $('dropzone');
const fileInput = $('file-input');
const progressEl = $('progress');
const progressLabel = $('progress-label');
const progressBar = $('progress-bar');
const toastEl = $('toast');
const measureBar = $('measure-bar');
const measureText = $('measure-text');
const measureLabel = $('measure-label');
const treeEl = $('assembly-tree');
const noticesModal = $('notices-modal');

/* ================================================================ */
/* Renderer / scene / camera                                         */
/* ================================================================ */

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
} catch (err) {
  emptyState.querySelector('.v-empty-title').textContent = 'WebGL is unavailable';
  emptyState.querySelector('.v-empty-sub').innerHTML =
    'This viewer needs WebGL. Enable hardware acceleration or try another browser.';
  throw err;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); // Intel HD 4600 friendly
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const BG_DEFAULT = '#101216';
scene.background = new THREE.Color(BG_DEFAULT);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 2000);
camera.position.set(2.4, 1.8, 3.0);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.85;
controls.panSpeed = 0.9;
controls.zoomSpeed = 0.9;
controls.minDistance = 0.05;
controls.maxDistance = 5000;
// r187 requires explicit opt-in for arrow-key panning (a11y + parity with mouse pan).
controls.listenToKeyEvents(canvas);

/* Lighting — simple, shadow-free, cheap on integrated GPUs. */
scene.add(new THREE.HemisphereLight(0xdfe6f0, 0x14161a, 0.95));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
keyLight.position.set(4, 6, 3);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0x9fb4cc, 0.55);
fillLight.position.set(-5, -2, -4);
scene.add(fillLight);

/* One-time procedural environment (no textures downloaded) so metallic
   materials read as metal instead of flat black. Generated once, ~ms cost. */
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  envScene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}

/* ================================================================ */
/* State                                                             */
/* ================================================================ */

const state = {
  model: null,
  loadSeq: 0,
  wireframe: false,
  preset: 'model',
  tint: null,
  edgesOn: false,
  bg: BG_DEFAULT,
  lightTheme: false,
  showGrid: true,
  showAxes: true,
  measureOn: false,
  measurePoints: [],
};

let gridHelper = null;
let axesHelper = null;
let needsRender = true;
const invalidate = () => { needsRender = true; };
controls.addEventListener('change', invalidate);

/* ================================================================ */
/* Grid + axes                                                       */
/* ================================================================ */

function niceSize(x) {
  if (!Number.isFinite(x) || x <= 0) return 10;
  const exp = Math.floor(Math.log10(x));
  const f = x / 10 ** exp;
  const n = f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10;
  return n * 10 ** exp;
}

function buildGrid(size) {
  if (gridHelper) {
    scene.remove(gridHelper);
    gridHelper.geometry.dispose();
    gridHelper.material.dispose();
  }
  state.gridSize = size;
  const divisions = size > 400 ? 10 : 20;
  const dark = !state.lightTheme;
  gridHelper = new THREE.GridHelper(
    size,
    divisions,
    dark ? 0x3a4149 : 0x9aa0a8,
    dark ? 0x262b31 : 0xc7cbd0
  );
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = dark ? 0.9 : 0.75;
  gridHelper.visible = state.showGrid;
  scene.add(gridHelper);
}

function buildAxes(size) {
  if (axesHelper) {
    scene.remove(axesHelper);
    axesHelper.geometry.dispose();
    axesHelper.material.dispose();
  }
  axesHelper = new THREE.AxesHelper(size);
  axesHelper.visible = state.showAxes;
  scene.add(axesHelper);
}

buildGrid(10);
buildAxes(6);

/* ================================================================ */
/* Render loop — renders on demand (idle frames cost nothing)        */
/* ================================================================ */

let tween = null;
let lastFrameMs = 0;
const statusFps = $('status-fps');

function animateCamera(toPos, toTgt, dur = 550) {
  if (reducedMotion || dur === 0) {
    camera.position.copy(toPos);
    controls.target.copy(toTgt);
    invalidate();
    return;
  }
  tween = {
    fromPos: camera.position.clone(),
    fromTgt: controls.target.clone(),
    toPos: toPos.clone(),
    toTgt: toTgt.clone(),
    start: performance.now(),
    dur,
  };
}

function stepTween() {
  const t = Math.min(1, (performance.now() - tween.start) / tween.dur);
  const e = 1 - Math.pow(1 - t, 3);
  camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
  controls.target.lerpVectors(tween.fromTgt, tween.toTgt, e);
  invalidate();
  if (t >= 1) tween = null;
}

function currentViewDir() {
  const d = camera.position.clone().sub(controls.target);
  if (d.lengthSq() < 1e-12) d.set(0.5, 0.38, 0.78);
  return d.normalize();
}

const DEFAULT_DIR = new THREE.Vector3(0.5, 0.38, 0.78).normalize();

/** Frame the given box (default: whole model). */
function fit(box = null, dir = null, animate = true) {
  const target = box || (state.model && state.model.box);
  if (!target) return;
  const sphere = target.getBoundingSphere(new THREE.Sphere());
  if (!Number.isFinite(sphere.radius) || sphere.radius <= 0) sphere.radius = 1;
  const fovRad = (camera.fov * Math.PI) / 180;
  const dist = (sphere.radius / Math.sin(fovRad / 2)) * 1.18;
  const d = dir || currentViewDir();
  const toPos = sphere.center.clone().addScaledVector(d, dist);
  const toTgt = sphere.center.clone();

  camera.near = Math.max(dist / 1000, sphere.radius / 1000, 1e-4);
  camera.far = Math.max((dist + sphere.radius) * 100, 1e4);
  camera.updateProjectionMatrix();
  controls.minDistance = Math.max(sphere.radius * 0.05, 1e-4);
  controls.maxDistance = sphere.radius * 400;

  animateCamera(toPos, toTgt, animate ? 550 : 0);
}

function resetView() {
  fit(null, DEFAULT_DIR, true);
}

function loop() {
  requestAnimationFrame(loop);
  if (tween) stepTween();
  controls.update(); // damping decay dispatches 'change' → invalidates
  updateMeasureLabel();
  if (needsRender) {
    needsRender = false;
    const t0 = performance.now();
    renderer.render(scene, camera);
    lastFrameMs = lastFrameMs * 0.8 + (performance.now() - t0) * 0.2;
    statusFps.textContent = `${lastFrameMs.toFixed(1)} ms/frame`;
  }
}
requestAnimationFrame(loop);

/* ================================================================ */
/* Resize                                                            */
/* ================================================================ */

function resize() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  invalidate();
}
new ResizeObserver(resize).observe(viewport);
resize();

/* ================================================================ */
/* UI: progress / toast                                              */
/* ================================================================ */

let toastTimer = 0;
function showProgress(label, pct) {
  progressEl.hidden = false;
  progressLabel.textContent = label;
  if (pct === null || pct === undefined) {
    progressBar.classList.add('is-indeterminate');
    progressBar.style.width = '';
  } else {
    progressBar.classList.remove('is-indeterminate');
    progressBar.style.width = `${Math.max(2, Math.min(100, pct))}%`;
  }
}
function setProgress(pct, label, indeterminate = false) {
  if (label) progressLabel.textContent = label;
  if (indeterminate) {
    progressBar.classList.add('is-indeterminate');
    progressBar.style.width = '';
  } else {
    progressBar.classList.remove('is-indeterminate');
    progressBar.style.width = `${Math.max(2, Math.min(100, pct))}%`;
  }
}
function hideProgress() {
  progressEl.hidden = true;
  progressBar.classList.remove('is-indeterminate');
}
function toast(message, type = 'error', ms = 6000) {
  clearTimeout(toastTimer);
  toastEl.hidden = false;
  toastEl.textContent = message;
  toastEl.classList.toggle('is-info', type === 'info');
  toastEl.classList.toggle('is-ok', type === 'ok');
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
}

/* ================================================================ */
/* File reading (File API — local only)                              */
/* ================================================================ */

function readFileBuffer(file, onProgress) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read the file from disk.'));
    r.onabort = () => reject(new Error('File reading was cancelled.'));
    r.readAsArrayBuffer(file);
  });
}

function readFileText(file, onProgress) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read the file from disk.'));
    r.onabort = () => reject(new Error('File reading was cancelled.'));
    r.readAsText(file);
  });
}

function parseGltf(buffer) {
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(
      buffer,
      '',
      resolve,
      (err) => reject(new Error(
        'This glTF could not be parsed' +
        (err && err.message ? ` (${err.message})` : '') +
        '. Files that reference external .bin or texture files are not supported — ' +
        'repack as .glb, or embed all buffers/textures in the .gltf.'
      ))
    );
  });
}

/* ================================================================ */
/* Load pipeline                                                     */
/* ================================================================ */

function assertSeq(seq) {
  if (seq !== state.loadSeq) {
    const e = new Error('__stale');
    e.__stale = true;
    throw e;
  }
}

async function loadFile(file) {
  if (!file) return;
  const seq = ++state.loadSeq;

  const key = detectFormat(file.name);
  if (!key) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    toast(
      `Unsupported file type${ext ? `“.${ext}”` : ''}. Supported: STEP/STP, IGES/IGS, BREP, STL, OBJ, GLTF/GLB.`,
      'error', 7000
    );
    return;
  }
  if (file.size > LIMITS.hardMaxBytes) {
    toast(
      `${file.name} is ${formatBytes(file.size)} — above the ${formatBytes(LIMITS.hardMaxBytes)} practical ` +
      'limit for in-browser CAD parsing (WebAssembly memory would likely be exhausted). ' +
      'Export a simplified version or split the assembly.',
      'error', 9000
    );
    return;
  }
  if (file.size > LIMITS.warnBytes) {
    toast(`Large file (${formatBytes(file.size)}) — parsing may take a while and use significant memory.`, 'info', 7000);
  }

  const fmt = FORMATS[key];
  const meta = {
    fileName: file.name,
    fileSize: file.size,
    formatKey: key,
    label: fmt.label,
    units: fmt.units,
    engine: fmt.engine,
    parseMs: 0,
  };

  showProgress('Reading file…', 0);
  const t0 = performance.now();

  try {
    let model;

    if (fmt.engine === 'occt') {
      const buf = await readFileBuffer(file, (p) => setProgress(p * 35, 'Reading file…'));
      assertSeq(seq);
      const result = await parseWithOcct(key, buf, null, (stage) => {
        if (stage === 'engine') setProgress(45, 'Starting CAD engine (WebAssembly)…', true);
        else setProgress(55, 'Parsing geometry with Open CASCADE…', true);
      });
      assertSeq(seq);
      if (!result || result.success === false) {
        throw new Error(
          'Open CASCADE could not read this file. It may be corrupt, truncated, ' +
          'or use entities this build does not support.'
        );
      }
      setProgress(85, 'Building scene…');
      await nextFrame();
      assertSeq(seq);
      model = buildFromOcct(result, meta);

    } else if (key === 'stl') {
      const buf = await readFileBuffer(file, (p) => setProgress(p * 50, 'Reading file…'));
      assertSeq(seq);
      setProgress(70, 'Parsing mesh…');
      await nextFrame();
      assertSeq(seq);
      let geometry;
      try {
        geometry = new STLLoader().parse(buf);
      } catch {
        throw new Error('This STL could not be parsed — the file may be corrupt or truncated.');
      }
      if (!geometry.attributes.position || geometry.attributes.position.count === 0) {
        throw new Error('This STL contains no triangles.');
      }
      model = buildFromParts([{ name: file.name, geometry }], meta);

    } else if (key === 'obj') {
      const text = await readFileText(file, (p) => setProgress(p * 50, 'Reading file…'));
      assertSeq(seq);
      setProgress(70, 'Parsing mesh…');
      await nextFrame();
      assertSeq(seq);
      let parsed;
      try {
        parsed = new OBJLoader().parse(text);
      } catch {
        throw new Error('This OBJ could not be parsed — the file may be corrupt or use unsupported syntax.');
      }
      const parts = [];
      parsed.traverse((o) => {
        if (o.isMesh && o.geometry && o.geometry.attributes.position) {
          parts.push({ name: o.name || `part ${parts.length + 1}`, geometry: o.geometry });
        }
      });
      if (!parts.length) throw new Error('This OBJ contains no polygon geometry.');
      model = buildFromParts(parts, meta);

    } else if (fmt.engine === 'gltf') {
      const buf = await readFileBuffer(file, (p) => setProgress(p * 50, 'Reading file…'));
      assertSeq(seq);
      setProgress(70, 'Parsing glTF…');
      await nextFrame();
      assertSeq(seq);
      const gltf = await parseGltf(buf);
      assertSeq(seq);
      if (!gltf.scene) throw new Error('This glTF contains no scene.');
      model = buildFromGltf(gltf.scene, meta);
    }

    assertSeq(seq);

    /* ---- swap in: dispose the previous model first (no GPU leaks) ---- */
    setProgress(92, 'Fitting view…');
    meta.parseMs = performance.now() - t0;

    clearMeasure(false);
    if (state.model) state.model.dispose();
    state.model = model;
    scene.add(model.group);

    // re-apply current display settings
    model.setWireframe(state.wireframe);
    model.applyMaterial(state.preset, state.tint);
    model.setEdgesVisible(state.edgesOn, state.lightTheme);

    const size = model.stats.size;
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    buildGrid(niceSize(maxDim * 4));
    buildAxes(niceSize(maxDim * 1.6));

    fit(model.box, null, true);

    fillInfo(model);
    renderTree(model.tree);
    emptyState.classList.add('is-hidden');
    updateStatus();
    hideProgress();
    toast(`Loaded ${file.name} — ${model.stats.components} component(s), ${model.stats.triangles.toLocaleString()} triangles.`, 'ok', 4500);
    invalidate();

  } catch (err) {
    if (err && err.__stale) return;
    hideProgress();
    toast(err && err.message ? err.message : 'Unexpected error while loading the file.', 'error', 9000);
    if (!state.model) emptyState.classList.remove('is-hidden');
  }
}

/* ================================================================ */
/* Info panel + assembly tree                                        */
/* ================================================================ */

function fmtNum(v) {
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a >= 1000 || a < 0.01) return v.toPrecision(4);
  if (a >= 100) return v.toFixed(1);
  if (a >= 1) return v.toFixed(2);
  return v.toFixed(3);
}

function fillInfo(model) {
  const { meta, stats } = model;
  $('info-status').textContent = 'Loaded ✓';
  $('info-status').style.color = 'var(--ok)';
  $('info-file').textContent = meta.fileName;
  $('info-format').textContent =
    `${meta.label} · ${meta.engine === 'occt' ? 'Open CASCADE (WASM)' : meta.engine === 'gltf' ? 'GLTFLoader' : 'three.js loader'}`;
  $('info-size').textContent = formatBytes(meta.fileSize);
  $('info-units').textContent =
    meta.units === 'mm' ? 'millimetres (OCCT default)' :
    meta.units === 'm' ? 'metres (glTF spec)' : 'unitless (assumed mm)';
  $('info-dims').textContent =
    `${fmtNum(stats.size.x)} × ${fmtNum(stats.size.y)} × ${fmtNum(stats.size.z)} ${meta.units}`;
  $('info-tris').textContent = stats.triangles.toLocaleString();
  $('info-verts').textContent = stats.vertices.toLocaleString();
  $('info-parts').textContent = String(stats.components);
  $('info-time').textContent =
    meta.parseMs >= 1000 ? `${(meta.parseMs / 1000).toFixed(2)} s` : `${Math.round(meta.parseMs)} ms`;
}

function updateStatus() {
  const m = state.model;
  $('status-file').textContent = m
    ? `${m.meta.fileName} · ${m.meta.label} · ${m.stats.triangles.toLocaleString()} tri`
    : 'No file loaded';
  $('status-view').textContent = state.wireframe ? 'Wireframe' : 'Solid';
}

function countSubtreeMeshes(node) {
  if (node.mesh) return 1;
  return node.children.reduce((s, c) => s + countSubtreeMeshes(c), 0);
}

function renderTree(tree) {
  treeEl.innerHTML = '';

  const build = (node, isRoot) => {
    const wrap = document.createElement('div');
    wrap.className = 'v-tree-node' + (isRoot ? ' is-root' : '');

    const row = document.createElement('div');
    row.className = 'v-tree-row';

    const twist = document.createElement('button');
    twist.type = 'button';
    twist.className = 'v-tree-twist' + (node.children.length ? '' : ' is-leaf');
    twist.textContent = '▾';
    twist.setAttribute('aria-label', 'Toggle children');

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'v-tree-check';
    check.checked = node.object3d.visible;
    check.setAttribute('aria-label', `Show ${node.name}`);

    const name = document.createElement('span');
    name.className = 'v-tree-name' + (isRoot || node.mesh ? ' is-mesh' : '');
    name.textContent = node.name;
    name.title = `${node.name} — click to focus`;
    name.addEventListener('click', () => {
      const box = state.model && state.model.boxOfNode(node);
      fit(box || null, null, true);
    });

    row.append(twist, check, name);

    if (!node.mesh && node.children.length) {
      const count = document.createElement('span');
      count.className = 'v-tree-count';
      const n = countSubtreeMeshes(node);
      count.textContent = `${n} part${n === 1 ? '' : 's'}`;
      row.append(count);
    }

    wrap.append(row);

    if (node.children.length) {
      const kids = document.createElement('div');
      kids.className = 'v-tree-children';
      node.children.forEach((c) => kids.append(build(c, false)));
      wrap.append(kids);
      twist.addEventListener('click', () => {
        const collapsed = !kids.hidden;
        kids.hidden = collapsed;
        twist.textContent = collapsed ? '▸' : '▾';
      });
    }

    check.addEventListener('change', () => {
      if (state.model) {
        state.model.setNodeVisibility(node, check.checked);
        invalidate();
        renderTree(state.model.tree); // re-sync descendant checkboxes
      }
    });

    return wrap;
  };

  treeEl.append(build(tree, true));
}

function renderEmptyTree() {
  treeEl.innerHTML =
    '<p class="v-tree-empty">Load a STEP, IGES or BREP file to browse its assembly structure. ' +
    'STL, OBJ and glTF files appear here as single components.</p>';
}
renderEmptyTree();

$('btn-show-all').addEventListener('click', () => {
  if (!state.model) return;
  state.model.setVisibilityAll(true);
  renderTree(state.model.tree);
  invalidate();
});
$('btn-hide-all').addEventListener('click', () => {
  if (!state.model) return;
  state.model.setVisibilityAll(false);
  renderTree(state.model.tree);
  invalidate();
});

/* ================================================================ */
/* Display controls                                                  */
/* ================================================================ */

const modeSolid = $('mode-solid');
const modeWire = $('mode-wire');
function setShading(wire) {
  state.wireframe = wire;
  modeSolid.classList.toggle('is-active', !wire);
  modeWire.classList.toggle('is-active', wire);
  if (state.model) state.model.setWireframe(wire);
  updateStatus();
  invalidate();
}
modeSolid.addEventListener('click', () => setShading(false));
modeWire.addEventListener('click', () => setShading(true));

const matSelect = $('mat-preset');
const matColor = $('mat-color');
matSelect.addEventListener('change', () => {
  state.preset = matSelect.value;
  state.tint = null;
  if (state.model) {
    state.model.applyMaterial(state.preset, null);
    invalidate();
  }
});
matColor.addEventListener('input', () => {
  state.tint = matColor.value;
  if (state.model) {
    state.model.applyMaterial(state.preset, state.tint);
    invalidate();
  }
});

document.querySelectorAll('.v-swatches button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.v-swatches button').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    state.bg = btn.dataset.bg;
    state.lightTheme = btn.dataset.theme === 'light';
    scene.background.set(state.bg);
    buildGrid(state.gridSize || 10);
    if (state.model) state.model.setEdgesVisible(state.edgesOn, state.lightTheme);
    invalidate();
  });
});

$('chk-grid').addEventListener('change', (e) => {
  state.showGrid = e.target.checked;
  if (gridHelper) gridHelper.visible = state.showGrid;
  invalidate();
});
$('chk-axes').addEventListener('change', (e) => {
  state.showAxes = e.target.checked;
  if (axesHelper) axesHelper.visible = state.showAxes;
  invalidate();
});

const chkEdges = $('chk-edges');
chkEdges.addEventListener('change', async () => {
  if (!state.model) {
    chkEdges.checked = false;
    return;
  }
  const heavy = state.model.stats.triangles > 200000;
  if (heavy) showProgress('Building feature edges…', null);
  if (heavy) await nextFrame();
  state.edgesOn = chkEdges.checked;
  state.model.setEdgesVisible(state.edgesOn, state.lightTheme);
  if (heavy) hideProgress();
  invalidate();
});

/* ================================================================ */
/* Measurement — two-point distance                                  */
/* ================================================================ */

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const markerGeo = new THREE.SphereGeometry(1, 18, 12);
const markerMat = new THREE.MeshBasicMaterial({ color: 0xe6cfa4, depthTest: false, transparent: true, opacity: 0.95 });
const lineMat = new THREE.LineBasicMaterial({ color: 0xe6cfa4, depthTest: false, transparent: true, opacity: 0.95 });
let measureLine = null;

function clearMeasure(updateUi = true) {
  // Markers share markerGeo/markerMat — remove from scene, never dispose per-marker.
  for (const m of state.measurePoints) scene.remove(m);
  state.measurePoints.length = 0;
  if (measureLine) {
    scene.remove(measureLine);
    measureLine.geometry.dispose();
    measureLine = null;
  }
  measureLabel.hidden = true;
  if (updateUi && state.measureOn) measureText.textContent = 'Click the first point on the model';
}

function setMeasure(on) {
  state.measureOn = on;
  measureBar.hidden = !on;
  $('btn-measure').classList.toggle('is-active', on);
  canvas.style.cursor = on ? 'crosshair' : '';
  if (on) {
    clearMeasure();
    measureText.textContent = 'Click the first point on the model';
  } else {
    clearMeasure(false);
    measureLabel.hidden = true;
  }
  invalidate();
}

function pickAt(clientX, clientY) {
  if (!state.model) return null;
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(state.model.visiblePickMeshes(), false);
  return hits.length ? hits[0].point.clone() : null;
}

function markerScale() {
  const r = state.model ? state.model.box.getBoundingSphere(new THREE.Sphere()).radius : 1;
  return Math.max(r * 0.014, 1e-5);
}

function addMeasurePoint(clientX, clientY) {
  const pt = pickAt(clientX, clientY);
  if (!pt) return false;

  if (state.measurePoints.length >= 2) clearMeasure();

  const marker = new THREE.Mesh(markerGeo, markerMat);
  marker.scale.setScalar(markerScale());
  marker.position.copy(pt);
  marker.renderOrder = 20;
  scene.add(marker);
  state.measurePoints.push(marker);

  if (state.measurePoints.length === 1) {
    measureText.textContent = 'Click the second point on the model';
  } else {
    const [a, b] = state.measurePoints;
    const geo = new THREE.BufferGeometry().setFromPoints([a.position, b.position]);
    measureLine = new THREE.Line(geo, lineMat);
    measureLine.renderOrder = 19;
    scene.add(measureLine);

    const dist = a.position.distanceTo(b.position);
    const u = state.model.meta.units;
    measureText.textContent = `Distance: ${fmtNum(dist)} ${u}`;
    measureLabel.textContent = `${fmtNum(dist)} ${u}`;
    measureLabel.hidden = false;
  }
  invalidate();
  return true;
}

function updateMeasureLabel() {
  if (measureLabel.hidden || state.measurePoints.length < 2) return;
  const mid = state.measurePoints[0].position.clone()
    .add(state.measurePoints[1].position)
    .multiplyScalar(0.5)
    .project(camera);
  if (mid.z > 1 || mid.z < -1) { measureLabel.style.display = 'none'; return; }
  measureLabel.style.display = '';
  const rect = viewport.getBoundingClientRect();
  measureLabel.style.left = `${((mid.x + 1) / 2) * rect.width}px`;
  measureLabel.style.top = `${((-mid.y + 1) / 2) * rect.height}px`;
}

$('btn-measure').addEventListener('click', () => setMeasure(!state.measureOn));
$('btn-measure-off').addEventListener('click', () => setMeasure(false));
$('btn-measure-clear').addEventListener('click', () => clearMeasure());

/* click vs. drag: only pick when the pointer barely moved */
let downPos = null;
canvas.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY, button: e.button };
});
canvas.addEventListener('click', (e) => {
  if (!state.measureOn || !downPos) return;
  if (downPos.button !== 0) return;
  const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  if (moved > 5) return;
  addMeasurePoint(e.clientX, e.clientY);
});

/* ================================================================ */
/* Screenshot (PNG export — renders then reads the canvas locally)   */
/* ================================================================ */

function screenshot() {
  try {
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    const base = (state.model ? state.model.meta.fileName : 'MUBARAK-view').replace(/\.[^.]+$/, '');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    a.href = url;
    a.download = `MUBARAK-${base}-${stamp}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('Screenshot saved as PNG.', 'ok', 3500);
  } catch (err) {
    toast(`Screenshot failed: ${err.message}`, 'error');
  }
}

/* ================================================================ */
/* Drag & drop + file picker                                         */
/* ================================================================ */

let dragDepth = 0;
function onDragEnter(e) {
  e.preventDefault();
  dragDepth += 1;
  dragGhost.classList.add('is-over');
  dropzone.classList.add('is-over');
}
function onDragLeave(e) {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) {
    dragGhost.classList.remove('is-over');
    dropzone.classList.remove('is-over');
  }
}
function onDragOver(e) {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
}
function onDrop(e) {
  e.preventDefault();
  dragDepth = 0;
  dragGhost.classList.remove('is-over');
  dropzone.classList.remove('is-over');
  const files = e.dataTransfer && e.dataTransfer.files;
  if (!files || !files.length) return;
  if (files.length > 1) toast(`Multiple files dropped — loading “${files[0].name}”.`, 'info', 4000);
  loadFile(files[0]);
}

viewport.addEventListener('dragenter', onDragEnter);
viewport.addEventListener('dragleave', onDragLeave);
viewport.addEventListener('dragover', onDragOver);
viewport.addEventListener('drop', onDrop);

// Never let the browser navigate away when a file misses the viewport.
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());

function openPicker() { fileInput.click(); }
$('btn-open').addEventListener('click', openPicker);
$('btn-browse').addEventListener('click', openPicker);
fileInput.addEventListener('change', () => {
  const file = fileInput.files && fileInput.files[0];
  fileInput.value = ''; // allow re-selecting the same file
  if (file) loadFile(file);
});

/* ================================================================ */
/* Viewport quick tools                                              */
/* ================================================================ */

$('btn-fit').addEventListener('click', () => fit());
$('btn-reset').addEventListener('click', resetView);
$('btn-shot').addEventListener('click', screenshot);
$('btn-shot-2').addEventListener('click', screenshot);

/* ================================================================ */
/* Panels (mobile drawers) + modal + keyboard                        */
/* ================================================================ */

function bindPanelToggle(btnId, panelId) {
  const btn = $(btnId);
  const panel = $(panelId);
  btn.addEventListener('click', () => {
    const open = panel.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(open));
  });
}
bindPanelToggle('btn-toggle-left', 'panel-left');
bindPanelToggle('btn-toggle-right', 'panel-right');

function openNotices(open) {
  noticesModal.hidden = !open;
}
$('btn-notices').addEventListener('click', () => openNotices(true));
noticesModal.addEventListener('click', (e) => {
  if (e.target.hasAttribute('data-close') || e.target.closest('[data-close]')) openNotices(false);
});

$('btn-back').addEventListener('click', () => { window.location.href = './index.html'; });

window.addEventListener('keydown', (e) => {
  if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
  if (e.key === 'Escape') {
    if (!noticesModal.hidden) { openNotices(false); return; }
    if (state.measureOn) { setMeasure(false); return; }
    document.querySelectorAll('.v-panel.is-open').forEach((p) => p.classList.remove('is-open'));
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  switch (e.key.toLowerCase()) {
    case 'f': fit(); break;
    case 'r': resetView(); break;
    case 'm': setMeasure(!state.measureOn); break;
    case 's': screenshot(); break;
    default: break;
  }
});

/* ================================================================ */
/* Housekeeping                                                      */
/* ================================================================ */

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  toast('The 3D context was lost. Reload the page to continue.', 'error', 12000);
});

window.addEventListener('pagehide', () => {
  disposeOcctWorker();
  if (state.model) state.model.dispose();
  markerGeo.dispose();
  markerMat.dispose();
  lineMat.dispose();
});

$('status-view').textContent = 'Solid';

/* QA / automation handle (also handy in the console). */
window.__viewer = {
  THREE,
  scene,
  camera,
  renderer,
  controls,
  state,
  fit,
  reset: resetView,
  loadFile,
  screenshot,
  invalidate,
  measure: {
    enable: (on = true) => setMeasure(on),
    pickAt: (x, y) => addMeasurePoint(x, y),
    clear: () => clearMeasure(),
    distance: () => {
      if (state.measurePoints.length < 2) return null;
      return state.measurePoints[0].position.distanceTo(state.measurePoints[1].position);
    },
  },
  info: () => {
    const m = state.model;
    if (!m) return null;
    return {
      fileName: m.meta.fileName,
      format: m.meta.label,
      units: m.meta.units,
      triangles: m.stats.triangles,
      vertices: m.stats.vertices,
      components: m.stats.components,
      size: m.stats.size.toArray(),
      parseMs: Math.round(m.meta.parseMs),
    };
  },
};
