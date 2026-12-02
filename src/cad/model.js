/**
 * LoadedModel — a parsed CAD file as a Three.js group plus engineering metadata.
 *
 * Responsibilities:
 *  - build meshes from OCCT / mesh-loader / glTF results
 *  - expose assembly tree, statistics and dimensions
 *  - apply shading, material presets and feature edges
 *  - dispose every GPU resource when the model is replaced
 */

import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* geometry / material helpers                                        */
/* ------------------------------------------------------------------ */

export function makeGeometry(part) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(toFloat32(part.position), 3));
  if (part.normal) {
    geometry.setAttribute('normal', new THREE.BufferAttribute(toFloat32(part.normal), 3));
  }
  if (part.index) {
    const idx = toUint32(part.index);
    geometry.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function toFloat32(arr) {
  return arr instanceof Float32Array ? arr : new Float32Array(arr);
}
function toUint32(arr) {
  if (arr instanceof Uint32Array) return arr;
  if (arr instanceof Uint16Array) return new Uint32Array(arr);
  return new Uint32Array(arr);
}

const DEFAULT_COLOR = new THREE.Color('#aeb4bc');

export function makeMaterial(color) {
  const mat = new THREE.MeshStandardMaterial({
    color: color ? new THREE.Color(color) : DEFAULT_COLOR.clone(),
    metalness: 0.15,
    roughness: 0.55,
    side: THREE.FrontSide,
  });
  snapshotMaterial(mat);
  return mat;
}

function snapshotMaterial(mat) {
  if (mat.userData.__orig || !mat.color) return;
  mat.userData.__orig = {
    color: mat.color.clone(),
    metalness: mat.metalness ?? null,
    roughness: mat.roughness ?? null,
    map: mat.map ?? null,
  };
}

const PRESETS = {
  steel: { color: '#a8adb4', metalness: 0.9, roughness: 0.35 },
  aluminium: { color: '#c9ccd1', metalness: 0.85, roughness: 0.5 },
  gold: { color: '#c8a870', metalness: 1.0, roughness: 0.3 },
  polymer: { color: '#8b93a1', metalness: 0.0, roughness: 0.85 },
  clay: { color: '#b6a58f', metalness: 0.0, roughness: 1.0 },
};

/** Normalize OCCT color arrays (either 0..1 or 0..255) to a CSS hex-ish triple. */
function normalizeColor(c) {
  if (!Array.isArray(c) || c.length < 3) return null;
  let [r, g, b] = c;
  if (r > 1.001 || g > 1.001 || b > 1.001) {
    r /= 255; g /= 255; b /= 255;
  }
  const clamp = (v) => Math.min(1, Math.max(0, v));
  return new THREE.Color(clamp(r), clamp(g), clamp(b));
}

/* ------------------------------------------------------------------ */
/* LoadedModel                                                         */
/* ------------------------------------------------------------------ */

export class LoadedModel {
  /**
   * @param {object} o
   * @param {THREE.Group} o.group - root object added to the scene
   * @param {object} o.tree - { name, object3d, children[], mesh }
   * @param {THREE.Mesh[]} o.meshes
   * @param {object} o.meta - { fileName, fileSize, formatKey, label, units, parseMs }
   */
  constructor({ group, tree, meshes, meta }) {
    this.group = group;
    this.tree = tree;
    this.meshes = meshes;
    this.meta = meta;

    this.group.updateMatrixWorld(true);
    this.box = new THREE.Box3().setFromObject(this.group);
    if (this.box.isEmpty()) this.box.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));

    let triangles = 0;
    let vertices = 0;
    for (const mesh of this.meshes) {
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      if (!pos) continue;
      vertices += pos.count;
      triangles += geo.index ? geo.index.count / 3 : pos.count / 3;
    }
    this.stats = {
      triangles: Math.round(triangles),
      vertices,
      components: this.meshes.length,
      size: new THREE.Vector3().subVectors(this.box.max, this.box.min),
    };

    this.edgeMaterial = new THREE.LineBasicMaterial({
      color: 0xe6cfa4,
      transparent: true,
      opacity: 0.45,
      depthTest: true,
    });
    this._edgesOn = false;
    this._disposed = false;
  }

  /* ---------------- assembly tree ---------------- */

  setVisibilityAll(visible) {
    const walk = (node) => {
      node.object3d.visible = visible;
      node.children.forEach(walk);
    };
    walk(this.tree);
  }

  setNodeVisibility(node, visible) {
    // Propagate through the subtree so the tree UI stays truthful.
    const walk = (n) => {
      n.object3d.visible = visible;
      n.children.forEach(walk);
    };
    walk(node);
  }

  /* ---------------- shading ---------------- */

  setWireframe(on) {
    for (const mesh of this.meshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) m.wireframe = on;
    }
  }

  /**
   * @param {'model'|'steel'|'aluminium'|'gold'|'polymer'|'clay'} preset
   * @param {string|null} tint - '#rrggbb' custom color (null = preset default / model colors)
   */
  applyMaterial(preset, tint = null) {
    for (const mesh of this.meshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        snapshotMaterial(m);
        const orig = m.userData.__orig;
        if (preset === 'model') {
          if (orig.color) m.color.copy(orig.color);
          if (orig.metalness !== null && 'metalness' in m) m.metalness = orig.metalness;
          if (orig.roughness !== null && 'roughness' in m) m.roughness = orig.roughness;
          if ('map' in m) m.map = orig.map;
          if (tint) m.color.set(tint); // optional tint over restored model colors
          continue;
        }
        const p = PRESETS[preset];
        if (!p) continue;
        m.color.set(tint || p.color);
        if ('metalness' in m) m.metalness = p.metalness;
        if ('roughness' in m) m.roughness = p.roughness;
        if ('map' in m) m.map = null;
        m.needsUpdate = true;
      }
    }
  }

  /* ---------------- feature edges ---------------- */

  setEdgesVisible(on, lightTheme = false) {
    this.edgeMaterial.color.set(lightTheme ? 0x14161a : 0xe6cfa4);
    this.edgeMaterial.opacity = lightTheme ? 0.55 : 0.45;
    this._edgesOn = on;
    for (const mesh of this.meshes) {
      let edges = mesh.userData.__edges;
      if (on && !edges) {
        const eg = new THREE.EdgesGeometry(mesh.geometry, 25);
        edges = new THREE.LineSegments(eg, this.edgeMaterial);
        edges.name = '__edges';
        edges.raycast = () => {}; // never hit by measurement rays
        mesh.add(edges);
        mesh.userData.__edges = edges;
      }
      if (edges) edges.visible = on;
    }
  }

  /* ---------------- measurement helpers ---------------- */

  visiblePickMeshes() {
    const out = [];
    for (const mesh of this.meshes) {
      let o = mesh;
      let vis = true;
      while (o) {
        if (!o.visible) { vis = false; break; }
        o = o.parent;
      }
      if (vis) out.push(mesh);
    }
    return out;
  }

  /** Bounding box of a tree node's subtree (for component focus). */
  boxOfNode(node) {
    node.object3d.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(node.object3d);
    return box.isEmpty() ? null : box;
  }

  /* ---------------- teardown ---------------- */

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    const geos = new Set();
    const mats = new Set();
    const textures = new Set();
    this.group.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          mats.add(m);
          for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
            if (m[key]) textures.add(m[key]);
          }
        }
      }
    });
    for (const t of textures) t.dispose();
    for (const m of mats) m.dispose();
    for (const g of geos) g.dispose();
    this.group.removeFromParent();
  }
}

/* ------------------------------------------------------------------ */
/* builders                                                            */
/* ------------------------------------------------------------------ */

function nodeFromObject3D(root, meshesSet) {
  // Build a UI tree from an arbitrary Object3D hierarchy (glTF / OBJ groups).
  const convert = (obj) => {
    const node = {
      name: obj.name || (obj.isMesh ? 'mesh' : 'group'),
      object3d: obj,
      mesh: obj.isMesh,
      children: [],
    };
    for (const child of obj.children) {
      if (child.name === '__edges') continue;
      node.children.push(convert(child));
    }
    if (obj.isMesh && node.children.length === 0) meshesSet.push(obj);
    return node;
  };
  return convert(root);
}

export function buildFromOcct(result, meta) {
  const group = new THREE.Group();
  group.name = meta.fileName;

  const meshes = [];
  const meshByIndex = [];
  for (const m of result.meshes || []) {
    const geometry = makeGeometry({
      position: m.attributes && m.attributes.position ? m.attributes.position.array : null,
      normal: m.attributes && m.attributes.normal ? m.attributes.normal.array : null,
      index: m.index ? m.index.array : null,
    });
    const color = normalizeColor(m.color);
    const mesh = new THREE.Mesh(geometry, makeMaterial(color));
    mesh.name = m.name || `Component ${meshes.length + 1}`;
    meshByIndex.push(mesh);
    meshes.push(mesh);
  }

  // Mirror the OCCT assembly hierarchy.
  const convert = (n) => {
    const node = {
      name: n.name || 'Assembly',
      object3d: new THREE.Group(),
      mesh: false,
      children: [],
    };
    node.object3d.name = node.name;
    for (const idx of n.meshes || []) {
      const mesh = meshByIndex[idx];
      if (!mesh) continue;
      node.object3d.add(mesh);
      node.children.push({ name: mesh.name, object3d: mesh, mesh: true, children: [] });
    }
    for (const c of n.children || []) node.children.push(convert(c));
    group.add(node.object3d);
    return node;
  };

  let root;
  if (result.root) {
    root = convert(result.root);
    root.object3d.name = root.name;
  } else {
    root = { name: meta.fileName, object3d: group, mesh: false, children: [] };
    for (const mesh of meshes) {
      group.add(mesh);
      root.children.push({ name: mesh.name, object3d: mesh, mesh: true, children: [] });
    }
  }

  // Meshes referenced by no node still must live in the graph.
  for (const mesh of meshes) {
    if (!mesh.parent) {
      group.add(mesh);
      root.children.push({ name: mesh.name, object3d: mesh, mesh: true, children: [] });
    }
  }

  return new LoadedModel({ group, tree: root, meshes, meta });
}

export function buildFromParts(parts, meta) {
  const group = new THREE.Group();
  group.name = meta.fileName;
  const meshes = [];
  const root = { name: meta.fileName, object3d: group, mesh: false, children: [] };

  parts.forEach((part, i) => {
    const geometry = part.geometry || makeGeometry(part);
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const mesh = new THREE.Mesh(geometry, makeMaterial(part.color));
    mesh.name = part.name || `${meta.label} ${i + 1}`;
    group.add(mesh);
    meshes.push(mesh);
    root.children.push({ name: mesh.name, object3d: mesh, mesh: true, children: [] });
  });

  return new LoadedModel({ group, tree: root, meshes, meta });
}

export function buildFromGltf(gltfScene, meta) {
  const group = new THREE.Group();
  group.name = meta.fileName;
  group.add(gltfScene);

  const meshes = [];
  gltfScene.traverse((o) => {
    if (o.isMesh) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(snapshotMaterial);
      if (!o.name) o.name = `mesh ${meshes.length + 1}`;
      meshes.push(o);
    }
  });

  const root = nodeFromObject3D(gltfScene, []);
  root.name = meta.fileName;

  return new LoadedModel({ group, tree: root, meshes, meta });
}
