# Third-party notices

This repository contains software developed by Mbarek Labkam (the MUBARAK
website and the MUBARAK 3D Engineering Viewer) together with third-party
components. This file lists every component that is shipped with, or loaded
by, the built site, together with its license.

**Important:** the application as a whole is *not* offered under a single MIT
license. It incorporates LGPL-2.1 licensed components (see below). The
original website code and the viewer's own code are original work by
Mbarek Labkam; third-party components keep their own licenses.

---

## Components shipped in the built site (`dist/`)

### 1. three.js — MIT License

- **Used in:** the website (`index.html`) and the viewer (`viewer.html`).
- **Version:** 0.187.0 (r187)
- **Source:** https://github.com/mrdoob/three.js
- **License:** MIT

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### 2. occt-import-js — LGPL-2.1 License

- **Used in:** the viewer only (`viewer.html` → STEP / IGES / BREP import).
- **Version:** 0.0.23
- **Author:** Viktor Kovač
- **Source:** https://github.com/kovacsv/occt-import-js
- **License:** GNU Lesser General Public License v2.1
- **Shipped files:** `occt/occt-import-js.js` (emscripten glue, unmodified
  from the package's `dist/`), `occt/license.occt-import-js.txt` (full
  license text).

### 3. Open CASCADE Technology (OCCT) — LGPL-2.1 License

- **Used in:** the viewer only (compiled to WebAssembly and loaded by
  occt-import-js; provides the STEP/IGES/BREP readers).
- **Source:** https://dev.opencascade.org/
- **License:** GNU Lesser General Public License v2.1
- **Shipped files:** `occt/occt-import-js.wasm` (unmodified from the
  occt-import-js package `dist/`), `occt/license.occt.txt` (full license
  text).

**LGPL compliance notes (components 2 and 3):**

- The library binaries are used **unmodified**, exactly as distributed by the
  occt-import-js package.
- The full license texts ship with the application at
  `public/occt/license.occt-import-js.txt` and `public/occt/license.occt.txt`
  (and are reproduced by reference in this file), and are also served to the
  browser next to the binaries.
- The LGPL permits running this software from a web server; you may replace
  `occt-import-js.js` / `occt-import-js.wasm` in `public/occt/` with your own
  build compiled from the published sources of occt-import-js / OCCT without
  changing the rest of the application.
- The complete corresponding source for these components is available from
  their upstream repositories (links above).

### 4. Google Fonts (runtime stylesheet)

- **Used in:** both pages — *Cormorant Garamond* and *Manrope*.
- **Served by:** `fonts.googleapis.com` / `fonts.gstatic.com` (a network
  request; no model or user data is ever sent there).
- **License:** SIL Open Font License 1.1 for both typefaces.
  - Cormorant Garamond: https://github.com/CatharsisFonts/Cormorant
  - Manrope: https://github.com/sharanda/manrope
- If the page is opened offline, the site falls back to system fonts
  (Georgia / Segoe UI); no functionality is lost.

---

## Build-time components (not shipped in `dist/`)

### 5. Vite — MIT License

- **Version:** 8.4.0 — used only to build and serve the project.
- **Source:** https://github.com/vitejs/vite
- **License:** MIT (including its bundled dependencies; see
  `node_modules/vite/LICENSE.md`).

Vite and its dependency tree are **not** included in the production output;
only the compiled site assets are.

---

## Sample files (`samples/` — test fixtures, not shipped)

The files in `samples/` are local test fixtures for verifying the viewer and
are **not** included in the built site. Provenance is documented in
`samples/README.md`:

- STEP / IGES / BREP / STL fixtures — copied from the **occt-import-js** test
  suite (LGPL-2.1), originating from public CAD libraries (CAx-IF,
  GrabCAD). Retained here only as test inputs.
- `obj-two-parts.obj`, `gltf-cube.gltf`, `glb-cube.glb` — generated by
  `samples/generate.mjs`, original work released under **CC0-1.0**.

---

## Privacy statement for the viewer

The viewer has no backend. Files are read with the browser File API and
parsed locally (Web Worker + WebAssembly for OCCT formats). The application
contains no upload code path; model bytes only ever travel in memory between
the page and its worker. Nothing is written to browser storage.
