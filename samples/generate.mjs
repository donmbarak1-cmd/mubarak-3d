/**
 * Generates the hand-made sample files used to verify the MUBARAK
 * Engineering Viewer (OBJ / glTF / GLB). Run with:  node samples/generate.mjs
 *
 * Everything produced here is original work released under CC0-1.0.
 * (The STEP / IGES / BREP / STL samples were copied from the occt-import-js
 * test suite — see samples/README.md for their provenance.)
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));

/* ------------------------------------------------------------------ */
/* Shared cube geometry: 0.1 x 0.1 x 0.1 m (glTF units = metres)       */
/* ------------------------------------------------------------------ */

// 6 faces × 4 vertices, per-face normals (glTF indexed convention).
const faces = [
  { n: [0, 0, 1],  v: [[-0.05, -0.05, 0.05], [0.05, -0.05, 0.05], [0.05, 0.05, 0.05], [-0.05, 0.05, 0.05]] },
  { n: [0, 0, -1], v: [[0.05, -0.05, -0.05], [-0.05, -0.05, -0.05], [-0.05, 0.05, -0.05], [0.05, 0.05, -0.05]] },
  { n: [1, 0, 0],  v: [[0.05, -0.05, 0.05], [0.05, -0.05, -0.05], [0.05, 0.05, -0.05], [0.05, 0.05, 0.05]] },
  { n: [-1, 0, 0], v: [[-0.05, -0.05, -0.05], [-0.05, -0.05, 0.05], [-0.05, 0.05, 0.05], [-0.05, 0.05, -0.05]] },
  { n: [0, 1, 0],  v: [[-0.05, 0.05, 0.05], [0.05, 0.05, 0.05], [0.05, 0.05, -0.05], [-0.05, 0.05, -0.05]] },
  { n: [0, -1, 0], v: [[-0.05, -0.05, -0.05], [0.05, -0.05, -0.05], [0.05, -0.05, 0.05], [-0.05, -0.05, 0.05]] },
];

const positions = [];
const normals = [];
const indices = [];
faces.forEach((f) => {
  for (const p of f.v) {
    positions.push(...p);
    normals.push(...f.n);
  }
});
// Two triangles per quad: (0,1,2) and (0,2,3).
for (let f = 0; f < 6; f++) {
  const b = f * 4;
  indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

/* ------------------------------------------------------------------ */
/* OBJ — two objects (tests component list)                            */
/* ------------------------------------------------------------------ */

const objCube = [
  '# MUBARAK viewer sample — 20 x 20 x 20 unit cube, two objects (CC0-1.0)',
  '# Units are unitless; the viewer displays them as "units".',
  '',
  'o Base',
  ...cubeObjLines(10, [0, 0, 0]),
  '',
  'o Lid',
  ...cubeObjLines(4, [0, 0, 7]),
  '',
].join('\n');

function cubeObjLines(size, offset) {
  const h = size / 2;
  const corners = [
    [-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h],
    [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h],
  ];
  const quads = [
    [5, 6, 7, 8], [2, 1, 4, 3], [6, 2, 3, 7],
    [1, 5, 8, 4], [8, 7, 3, 4], [1, 2, 6, 5],
  ];
  const lines = [];
  for (const [x, y, z] of corners) {
    lines.push(`v ${(x + offset[0]).toFixed(4)} ${(y + offset[1]).toFixed(4)} ${(z + offset[2]).toFixed(4)}`);
  }
  lines.push('vn 0 0 -1', 'vn 0 0 1', 'vn 1 0 0', 'vn -1 0 0', 'vn 0 1 0', 'vn 0 -1 0');
  quads.forEach((q, i) => {
    const n = i + 1;
    const [a, b, c, d] = q;
    lines.push(`f ${a}//${n} ${b}//${n} ${c}//${n}`);
    lines.push(`f ${a}//${n} ${c}//${n} ${d}//${n}`);
  });
  return lines;
}
writeFileSync(join(dir, 'obj-two-parts.obj'), objCube, 'utf8');

/* ------------------------------------------------------------------ */
/* glTF 2.0 (JSON + embedded data URI) and GLB (binary)                */
/* ------------------------------------------------------------------ */

const posBuf = new Float32Array(positions);
const nrmBuf = new Float32Array(normals);
const idxBuf = new Uint16Array(indices);

const bin = Buffer.concat([
  Buffer.from(posBuf.buffer),
  Buffer.from(nrmBuf.buffer),
  Buffer.from(idxBuf.buffer),
]);

const posBytes = posBuf.byteLength;
const nrmBytes = nrmBuf.byteLength;
const idxBytes = idxBuf.byteLength;

const gltfJson = {
  asset: { version: '2.0', generator: 'MUBARAK Engineering Viewer sample generator' },
  scene: 0,
  scenes: [{ name: 'Scene', nodes: [0] }],
  nodes: [{ name: 'Steel Cube', mesh: 0 }],
  meshes: [{
    name: 'Cube',
    primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0, mode: 4 }],
  }],
  materials: [{
    name: 'Machined Steel',
    pbrMetallicRoughness: {
      baseColorFactor: [0.66, 0.68, 0.71, 1],
      metallicFactor: 0.9,
      roughnessFactor: 0.35,
    },
  }],
  buffers: [{
    uri: `data:application/octet-stream;base64,${bin.toString('base64')}`,
    byteLength: bin.length,
  }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: posBytes, target: 34962 },
    { buffer: 0, byteOffset: posBytes, byteLength: nrmBytes, target: 34962 },
    { buffer: 0, byteOffset: posBytes + nrmBytes, byteLength: idxBytes, target: 34963 },
  ],
  accessors: [
    {
      bufferView: 0, componentType: 5126, count: posBuf.length / 3, type: 'VEC3',
      min: [-0.05, -0.05, -0.05], max: [0.05, 0.05, 0.05],
    },
    { bufferView: 1, componentType: 5126, count: nrmBuf.length / 3, type: 'VEC3' },
    { bufferView: 2, componentType: 5123, count: idxBuf.length, type: 'SCALAR' },
  ],
};

const jsonText = JSON.stringify(gltfJson);
writeFileSync(join(dir, 'gltf-cube.gltf'), jsonText, 'utf8');

/* --- GLB assembly: header + JSON chunk + BIN chunk --- */
function pad4(n) { return (4 - (n % 4)) % 4; }

const jsonBuf = Buffer.from(jsonText, 'utf8');
const jsonPad = pad4(jsonBuf.length);
const binPad = pad4(bin.length);

const total = 12 + 8 + jsonBuf.length + jsonPad + 8 + bin.length + binPad;
const glb = Buffer.alloc(total);
glb.writeUInt32LE(0x46546c67, 0);  // magic 'glTF'
glb.writeUInt32LE(2, 4);           // version
glb.writeUInt32LE(total, 8);
// JSON chunk
glb.writeUInt32LE(jsonBuf.length + jsonPad, 12);
glb.writeUInt32LE(0x4e4f534a, 16); // 'JSON'
jsonBuf.copy(glb, 20);
glb.fill(0x20, 20 + jsonBuf.length, 20 + jsonBuf.length + jsonPad); // spaces
// BIN chunk
const binHeader = 20 + jsonBuf.length + jsonPad;
glb.writeUInt32LE(bin.length + binPad, binHeader);
glb.writeUInt32LE(0x004e4942, binHeader + 4); // 'BIN\0'
bin.copy(glb, binHeader + 8);
// zero padding already present

writeFileSync(join(dir, 'glb-cube.glb'), glb);

console.log('Generated: obj-two-parts.obj, gltf-cube.gltf, glb-cube.glb');
console.log(`GLB size: ${total} bytes · BIN payload: ${bin.length} bytes`);
