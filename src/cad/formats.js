/**
 * Format registry for the MUBARAK Engineering Viewer.
 * Only formats listed here are advertised in the UI — anything else is refused.
 */

export const FORMATS = {
  step: {
    label: 'STEP',
    exts: ['step', 'stp'],
    units: 'mm',
    engine: 'occt',
    reader: 'ReadStepFile',
    note: 'AP203 / AP214 / AP242 solid models via Open CASCADE (WebAssembly).',
  },
  iges: {
    label: 'IGES',
    exts: ['iges', 'igs'],
    units: 'mm',
    engine: 'occt',
    reader: 'ReadIgesFile',
    note: 'Surfaces and wireframe via Open CASCADE (WebAssembly).',
  },
  brep: {
    label: 'BREP',
    exts: ['brep'],
    units: 'mm',
    engine: 'occt',
    reader: 'ReadBrepFile',
    note: 'Open CASCADE B-Rep shape files via WebAssembly.',
  },
  stl: {
    label: 'STL',
    exts: ['stl'],
    units: 'units',
    engine: 'mesh',
    note: 'Binary and ASCII triangle meshes (STLLoader).',
  },
  obj: {
    label: 'OBJ',
    exts: ['obj'],
    units: 'units',
    engine: 'mesh',
    note: 'Geometry only — OBJ material (.mtl) files are not applied.',
  },
  gltf: {
    label: 'glTF / GLB',
    exts: ['gltf', 'glb'],
    units: 'm',
    engine: 'gltf',
    note: 'glTF 2.0 binary and embedded, with embedded textures.',
  },
};

const EXT_MAP = new Map();
for (const [key, fmt] of Object.entries(FORMATS)) {
  for (const ext of fmt.exts) EXT_MAP.set(ext, key);
}

export const SUPPORTED_EXTENSIONS = [...EXT_MAP.keys()];

export function detectFormat(fileName) {
  const dot = String(fileName).lastIndexOf('.');
  if (dot < 0) return null;
  const ext = String(fileName).slice(dot + 1).toLowerCase();
  return EXT_MAP.get(ext) || null;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Practical in-browser safety limits (see README → Performance). */
export const LIMITS = {
  /** Refuse files larger than this — parsing would likely exhaust memory. */
  hardMaxBytes: 150 * 1024 * 1024,
  /** Warn before parsing: tessellation can multiply memory several times over. */
  warnBytes: 60 * 1024 * 1024,
};
