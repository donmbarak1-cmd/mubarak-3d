# MUBARAK 3D

**MUBARAK 3D — Browser-Based Engineering CAD Viewer**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![three.js](https://img.shields.io/badge/three.js-r187-black)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8.4.0-purple)](https://vitejs.dev/)
[![WebGL](https://img.shields.io/badge/WebGL-2.0-blue)](https://www.khronos.org/webgl/)
[![Made in Morocco](https://img.shields.io/badge/Made%20in-Morocco%20%F0%9F%87%B2%F0%9F%87%A7-green)](#)

A professional, privacy-first **3D engineering CAD viewer that runs entirely
inside your web browser** — no installation, no account, no upload. Open a
STEP, IGES, BREP, STL, OBJ or glTF file and inspect it in seconds.

> **Developed by Mbarek Labkam — Morocco 🇲🇦**

🌐 **Live site:** https://unique-dango-12fbd3.netlify.app

---

## Table of Contents

1. [About](#about)
2. [The Problem It Solves](#the-problem-it-solves)
3. [How It Works](#how-it-works)
4. [Features](#features)
5. [Supported Formats](#supported-formats)
6. [Demo Video](#demo-video)
7. [Screenshots](#screenshots)
8. [Tech Stack](#tech-stack)
9. [Project Structure](#project-structure)
10. [Local Installation](#local-installation)
11. [Performance](#performance)
12. [Privacy & File Handling](#privacy--file-handling)
13. [Security Model](#security-model)
14. [Licensing](#licensing)
15. [Known Limitations](#known-limitations)
16. [Contributing & Contact](#contributing--contact)

---

## About

**MUBARAK 3D** is the engineering viewer of the MUBARAK project — a
personal, original web experience created by independent developer
**Mbarek Labkam**.

Most CAD files (STEP, IGES, BREP) cannot be opened without installing heavy
desktop software that is expensive, licensed, or platform-specific. MUBARAK
3D removes that barrier: it loads industrial CAD geometry directly in the
browser using **WebAssembly** and renders it with **WebGL**, while keeping
every byte of your file on your own machine.

The project ships as two pages in one application:

| Page | Purpose |
| --- | --- |
| `index.html` | The MUBARAK personal site — an original, code-generated Three.js world. |
| `viewer.html` | **MUBARAK 3D — Engineering Viewer**, the CAD inspection tool. |

Both share one visual identity — a black-and-gold design system — one Vite
build, and one rule: **nothing ever leaves your device**.

**Developer:** Mbarek Labkam · **Country:** Morocco 🇲🇦 · **License:** MIT

---

## The Problem It Solves

Engineering teams, students and clients constantly need to **look at a CAD
file quickly** — a supplier sends a STEP file, a classmate shares a mesh, a
client wants to see a part. Today that usually means:

- Installing a heavyweight CAD suite (hundreds of GB, license cost, sign-in).
- Asking the sender to convert the file to another format first.
- Uploading confidential geometry to an unknown cloud viewer — a real risk
  for proprietary parts.

**MUBARAK 3D solves this in one drag-and-drop:**

- ✅ **Zero installation** — it is a web page that works on Windows, macOS,
  Linux, and any device with a WebGL-capable browser.
- ✅ **Zero upload** — the file is read and parsed locally; there is no
  server that could receive it. Confidential geometry stays confidential.
- ✅ **Zero friction** — drag the file onto the viewport and the model is
  on screen with full assembly tree, measurements and screenshots.

---

## How It Works

```
 ┌──────────────┐   File API    ┌──────────────────┐   SharedArrayBuffer   ┌─────────────────────┐
 │  User drops   │ ───────────► │   Main thread     │ ◄──────────────────► │   Web Worker         │
 │  a CAD file   │  (in memory) │   viewer.js       │     parse request     │   occt-worker.js     │
 └──────────────┘              │   three.js scene  │                       │   OCCT WebAssembly   │
                               │   UI & tools      │                       │   (STEP/IGES/BREP)   │
                               └──────────────────┘                       └─────────────────────┘
                                        │
                                        ▼
                               WebGL canvas rendered
                               entirely on your device
```

1. **Read** — the browser's File API reads the file into memory. Nothing is
   written to disk, storage, or the network.
2. **Parse** — for STEP / IGES / BREP, the bytes are sent to a dedicated
   **Web Worker** that runs the **Open CASCADE** kernel compiled to
   **WebAssembly**. The UI never freezes while a large assembly parses.
   STL / OBJ / glTF are parsed by three.js loaders on the main thread
   (they are small and fast).
3. **Build** — the parsed geometry becomes three.js meshes with the
   assembly hierarchy preserved (names, parents, children).
4. **Render & inspect** — you orbit, zoom, measure, toggle wireframe,
   isolate components, and export a PNG. All GPU resources are disposed
   when you load the next file.

**No backend. No API. No upload code path.** Model bytes only ever travel
in memory between the page and its worker.

---

## Features

### Loading & Files

- **Drag-and-drop** onto the viewport, or use the file picker.
- **Staged progress** (read → WASM engine → parse → build) so you always
  know what is happening.
- **Clear error messages** for unsupported extensions, corrupt files and
  oversize files — and the **previous model survives a failed load**.
- **150 MB hard limit** per file (refused before reading), with a warning
  above 60 MB.

### Camera & Navigation

- Orbit (left mouse), pan (right mouse / arrow keys), zoom (wheel).
- **Fit** and **Reset** buttons plus keyboard shortcuts `F` / `R`.
- Smooth tweening; `prefers-reduced-motion` is respected.

### Display

- **Solid ↔ Wireframe** toggle.
- **5 material presets** + custom color tint.
- **4 backgrounds** including a light studio mode.
- Ground grid, coordinate axes, and **feature edges** (built on demand,
  with a warning above 200k triangles).

### Inspection Tools

- **Assembly tree** — full hierarchy from OCCT with per-component
  visibility checkboxes, show-all / show-none, and click-to-focus on any
  component.
- **Two-point distance measurement** with a floating, unit-aware label
  (shortcut `M`).
- **Model info panel** — file name, format, size, units, bounding-box
  dimensions, triangle / vertex / component counts, parse time.
- **PNG screenshot export** of the viewport (shortcut `S`).

### Site (index.html)

- Original Three.js world generated entirely in code — spiral monument,
  orbiting gold rings, floating geometry, drifting particles, cinematic
  lighting (no Blender, no external models, no templates).
- Scroll-driven camera choreography across four sections.
- Pointer parallax, mouse drag rotation, touch support.
- Loader, scroll reveals, active navigation, responsive mobile menu.
- Performance tuned for weak GPUs: capped pixel ratio, no shadows, no
  post-processing, paused when the tab is hidden, automatic quality drop
  when FPS is low.

---

## Supported Formats

| Format | Extensions | Engine | Notes |
| --- | --- | --- | --- |
| **STEP** | `.step` `.stp` | OCCT (WebAssembly, in a Worker) | AP203 / AP214 / AP242 solids and assemblies |
| **IGES** | `.iges` `.igs` | OCCT (WebAssembly, in a Worker) | Surfaces / wireframe |
| **BREP** | `.brep` | OCCT (WebAssembly, in a Worker) | Open CASCADE B-Rep shapes |
| **STL** | `.stl` | three.js `STLLoader` | Binary + ASCII |
| **OBJ** | `.obj` | three.js `OBJLoader` | Geometry only (`.mtl` not applied) |
| **glTF / GLB** | `.gltf` `.glb` | three.js `GLTFLoader` | Embedded buffers and textures |

Anything else is **refused with an explicit message** — the viewer never
pretends to support a format it cannot open.

**Verified:** every format above was tested end-to-end with a real sample
file (see [QA notes](#verified-qa-results)).

---

## Demo Video

Watch the official demo of MUBARAK 3D — a full walkthrough recorded
straight from the browser:

**▶️ [Play the 33-second demo (MP4, hosted in this repo)](./media/mubarak-3d-demo.mp4)** —
site intro → open a CAD file → display & materials → measurement tools.

[![Watch the MUBARAK 3D demo on YouTube](https://img.youtube.com/vi/tOyQikYL09w/maxresdefault.jpg)](https://youtu.be/tOyQikYL09w)

▶️ **[Watch the full walkthrough on YouTube — MUBARAK 3D: A Powerful Browser-Based CAD Viewer | Built in Morocco 🇲🇦](https://youtu.be/tOyQikYL09w)**

---

## Screenshots

All screenshots below are **real captures** of this application, stored in
[`screenshots/`](./screenshots).

### Website — Desktop

| | |
| --- | --- |
| ![Hero section](screenshots/desktop-01-hero.jpg) | ![About section](screenshots/desktop-02-about.jpg) |
| **Hero** | **About** |
| ![Vision section](screenshots/desktop-03-vision.jpg) | ![Contact section](screenshots/desktop-04-contact.jpg) |
| **Vision** | **Contact** |
| ![Footer](screenshots/desktop-05-footer.jpg) | |
| **Footer** | |

### Website — Mobile

| | |
| --- | --- |
| ![Mobile hero](screenshots/mobile-01-hero.jpg) | ![Mobile menu open](screenshots/mobile-04-menu-open.jpg) |
| **Hero** | **Menu open** |
| ![Mobile contact](screenshots/mobile-03-contact.jpg) | ![Mobile footer](screenshots/mobile-05-footer.jpg) |
| **Contact** | **Footer** |

### Engineering Viewer

| | |
| --- | --- |
| ![Assembly tree with STEP model](screenshots/viewer-assembly-tree.jpeg) | ![Two-point measurement](screenshots/viewer-measure.jpeg) |
| **Assembly tree** — full hierarchy with per-component visibility | **Measurement** — two-point distance with unit-aware label |

---

## Tech Stack

| Component | Version | License | Role |
| --- | --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js) | 0.187.0 (r187) | MIT | WebGL rendering for both pages |
| [occt-import-js](https://github.com/kovacsv/occt-import-js) | 0.0.23 | LGPL-2.1 | Emscripten glue for the OCCT kernel |
| [Open CASCADE (OCCT)](https://dev.opencascade.org/) | via WASM | LGPL-2.1 | STEP / IGES / BREP parsing kernel |
| [Vite](https://github.com/vitejs/vite) | 8.4.0 | MIT | Build tool (not shipped) |
| Node.js | ≥ 20 | — | Development runtime |
| Google Fonts | — | SIL OFL 1.1 | *Cormorant Garamond*, *Manrope* |

No framework, no UI library, no CSS framework — the interface is hand-built
HTML/CSS/JS with a self-contained design-token system per page.

---

## Project Structure

```
mubarak-3d/
├── index.html              # MUBARAK site sections & content
├── viewer.html             # MUBARAK 3D — Engineering Viewer
├── src/
│   ├── main.js             # Site UI: loader, nav, menu, reveals, scroll
│   ├── scene.js            # The Three.js world & camera choreography
│   ├── style.css           # Site design system (dark luxury, responsive)
│   ├── viewer.js           # Viewer orchestration (scene, pipeline, tools)
│   ├── viewer.css          # Viewer design system (self-contained tokens)
│   └── cad/
│       ├── formats.js      # Format registry, extension detect, size limits
│       ├── occt-client.js  # Web Worker client for OCCT parsing
│       └── model.js        # LoadedModel: builders, tree, materials, dispose
├── public/occt/
│   ├── occt-worker.js      # Classic worker: importScripts glue + WASM
│   ├── occt-import-js.js / .wasm   # Unmodified LGPL-2.1 binaries
│   └── license.*.txt       # Full LGPL texts (served with the binaries)
├── samples/                # Local test fixtures (NOT in dist/) + generator
├── screenshots/            # Verified real captures (desktop + mobile)
├── THIRD_PARTY_NOTICES.md  # Full license inventory
├── netlify.toml            # Netlify production config
├── vite.config.js          # Multi-entry build (index.html + viewer.html)
└── package.json
```

---

## Local Installation

**Requirements:** [Node.js](https://nodejs.org/) ≥ 20 (tested on v26) and a
WebGL-capable browser.

```bash
# 1. Clone
git clone <repo-url>
cd mubarak-3d

# 2. Install dependencies
npm install

# 3. Run in development
npm run dev
# → Site:   http://localhost:5173
# → Viewer: http://localhost:5173/viewer.html
```

Production build and preview:

```bash
npm run build      # → dist/  (index.html + viewer.html + occt/)
npm run preview    # http://localhost:4173
```

**Try it immediately** — no build needed:
https://unique-dango-12fbd3.netlify.app/viewer.html

---

## Performance

- OCCT parsing runs in a **Web Worker** — the UI never blocks, even on
  multi-hundred-megabyte assemblies (within the 150 MB limit).
- **On-demand rendering** — the canvas only redraws when something
  changes, instead of running a constant 60 fps loop.
- Pixel ratio capped at **1.5**, no shadows, no post-processing, one-time
  procedural environment map (no texture downloads).
- **GPU disposal on model replace** — every geometry, material and texture
  is disposed when you load a new file (verified: replacing an 18-mesh
  model with a 1-mesh model leaves `renderer.info.memory.geometries = 1`).
- Adaptive quality: the site drops pixel ratio and particle count
  automatically when FPS < 34.

---

## Privacy & File Handling

**Your files never leave your device.**

- Files are read with the browser **File API** and parsed locally
  (Web Worker + WebAssembly for OCCT formats).
- The application contains **no upload code path** — there is no server
  endpoint that could receive a file.
- **Nothing is stored**: no `localStorage`, no `sessionStorage`, no
  `IndexedDB`, no cookies. Closing the tab discards the model.
- The only external requests are **Google Fonts stylesheets** (no model or
  user data is ever sent there; offline the site falls back to system
  fonts with no loss of functionality).
- A network audit confirmed: **no request carries model bytes.**

This makes the viewer suitable for inspecting proprietary or
confidential engineering geometry.

---

## Security Model

See [SECURITY.md](./SECURITY.md) for the full policy and vulnerability
reporting instructions.

Summary:

- No backend, no upload path, no analytics, no cookies, no persistence of
  model data.
- 150 MB file-size ceiling protects against in-browser WASM memory
  exhaustion.
- Dependencies are few and mainstream (three.js, occt-import-js, Vite),
  with licenses documented in
  [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

---

## Licensing

The original MUBARAK site code and MUBARAK 3D viewer code are licensed
under the **[MIT License](./LICENSE)** — © 2026 Mbarek Labkam.

Third-party components keep their own licenses (full inventory in
[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)):

- `three.js` and `Vite` — **MIT**
- `occt-import-js` and **Open CASCADE (OCCT)** — **LGPL-2.1** (binaries
  shipped unmodified, with full license texts in `public/occt/`). You may
  replace those two binaries with your own build from their published
  sources without changing the rest of the application.
- Google Fonts — **SIL OFL 1.1**
- Sample fixtures — see `samples/README.md` (upstream test files + CC0
  generated files)

---

## Known Limitations

- OBJ material (`.mtl`) files are not applied; per-face colors from OCCT
  are not applied (meshes use a neutral material + presets).
- glTF files that reference **external** `.bin`/texture files are not
  supported — repack as `.glb` or embed buffers (`.gltf` with data URIs
  works).
- STL / OBJ units are unitless (displayed as "units"); glTF is metres;
  OCCT formats default to millimetres.
- Files over **150 MB** are refused (in-browser WASM memory would be
  exhausted).

---

## Verified QA Results

Every claim in this README was verified locally before publication.

**Site**

- Desktop (976×714) and device widths 390 / 360 / 768 via `qa-devices.html`.
- 0 JavaScript console errors; production build succeeds.
- Scene perf: ~60 fps, 41 draw calls, ~6.5k triangles.
- `mailto:` / `tel:` links, Explore/Contact buttons, active nav, burger
  menu (open / Escape / link close), Back-to-top — all tested.

**Viewer** — each format tested with a real sample file, 0 console errors:

| Test | Result |
| --- | --- |
| STEP cube / rounded cube / conical surface | 12–1,318 tri, dims correct (mm) |
| STEP assembly `as1_pe_203` | 18 components, full tree, 441 ms |
| IGES 10 mm cube | 10×10×10 mm, 169 ms |
| BREP assembly | 18 components, 164 ms |
| STL / OBJ / glTF / GLB | 28–162 ms; OBJ shows 2 parts; glTF in metres |
| Drag-and-drop (IGES onto viewport) | loads ✓ |
| Orbit / wheel zoom / arrow-key pan / Fit / Reset / `F` `R` | all verified with real input |
| Wireframe ↔ solid, 4 backgrounds, 6 materials, grid/axes, feature edges | state + UI in sync |
| Two-point measure (`M`) | raycast points, distance label, clear/exit ✓ |
| PNG screenshot export | 133 KB PNG, visually verified ✓ |
| Assembly tree visibility (24/24 nodes) + show-all + component focus | ✓ |
| Error paths: `.dxf` unsupported · corrupt STEP · 160 MB refused | clear messages, previous model kept ✓ |
| GPU disposal across replacements | `geometries = 1` after replace ✓ |
| Network audit | only localhost + Google Fonts — **no request carries model bytes** ✓ |
| Site ↔ viewer navigation (both directions) | ✓ |

---

## Contributing & Contact

Contributions are welcome — bug reports, feature requests and pull
requests. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) first.

- 📧 **Email:** Donmbarak1@gmail.com
- 📞 **Phone:** 0604992468
- 🌐 **Live site:** https://unique-dango-12fbd3.netlify.app
- 🔒 **Security:** see [SECURITY.md](./SECURITY.md) for private reporting

---

<div align="center">

**MUBARAK 3D** · Developed in Morocco 🇲🇦 · by **Mbarek Labkam**

*Creative Mind. Digital Vision.*

</div>
