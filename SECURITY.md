# Security Policy

## Reporting a Vulnerability

If you discover a security issue in MUBARAK 3D, please report it privately
instead of opening a public issue.

- **Email:** Donmbarak1@gmail.com
- **Subject:** `[SECURITY] mubarak-3d — <short description>`

Please include:

1. A description of the issue and its impact.
2. Steps to reproduce (a sample file or URL helps).
3. Your suggested fix, if any.

I will acknowledge receipt within a few days and keep you informed of
progress. Once a fix is released, credit can be given on request.

## Security Model of This Project

MUBARAK 3D is designed around **local-only processing**:

- **No backend.** The application has no server component. There is no API
  that receives user files.
- **No upload code path.** Files are read with the browser File API and
  parsed in a Web Worker using WebAssembly (OCCT formats) or three.js
  loaders (STL / OBJ / glTF). Model bytes only travel in memory between
  the page and its worker.
- **No persistence.** Nothing is written to `localStorage`,
  `sessionStorage`, `IndexedDB`, or cookies. Closing the tab discards the
  model.
- **No third-party data flow.** The only external requests are Google
  Fonts stylesheets (no model or user data is ever sent there). Model
  bytes never leave the page.
- **File-size limit.** Files over 150 MB are refused before reading, to
  avoid exhausting in-browser WASM memory.

## Scope

In scope: the source code in this repository and the deployed site at
https://unique-dango-12fbd3.netlify.app.

Out of scope: vulnerabilities in third-party components (three.js, OCCT,
occt-import-js, Vite, browsers) — report those upstream. Social
engineering, denial-of-service against the live demo, and physical attacks
are out of scope.

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
