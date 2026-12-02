# Changelog

All notable changes to MUBARAK 3D are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] — 2026-12-02

First public release of MUBARAK 3D.

### Added

- **MUBARAK 3D — Engineering Viewer** (`viewer.html`), a fully local,
  browser-based CAD viewer:
  - STEP / STP import via OCCT (WebAssembly, parsed in a Web Worker).
  - IGES / IGS and BREP import via OCCT.
  - STL (binary + ASCII) and OBJ import via three.js loaders.
  - glTF / GLB import (embedded buffers and textures).
  - Drag-and-drop loading, file picker, staged progress, explicit error
    messages (unsupported extension, corrupt file, oversize file).
  - Orbit / pan / zoom camera with Fit, Reset and keyboard shortcuts.
  - Solid / wireframe display, 5 material presets + custom tint,
    4 backgrounds, ground grid, coordinate axes, feature edges.
  - Assembly tree with per-component visibility and camera focus.
  - Two-point distance measurement with unit-aware labels.
  - Model info panel (format, size, units, bounding box, triangle /
    vertex / component counts, parse time).
  - PNG screenshot export.
  - 150 MB hard file-size limit, GPU memory disposal on model replace.
- **MUBARAK personal site** (`index.html`): original Three.js world with
  scroll-driven camera choreography, pointer parallax, responsive mobile
  menu, loader and scroll reveals, performance tuning for weak GPUs.
- Documentation: README, THIRD_PARTY_NOTICES.md, samples provenance.
- QA: 11 real screenshots, verified on desktop and mobile widths.

### Security

- No backend, no upload path, no analytics, no cookies, no browser storage
  of model data — files are parsed entirely on-device.
