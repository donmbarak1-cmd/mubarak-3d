# Contributing to MUBARAK 3D

Thank you for your interest in improving MUBARAK 3D. This project is a
browser-based engineering CAD viewer plus the personal MUBARAK site, built
with Three.js and Vite.

## Ways to Contribute

- **Bug reports** — open an issue with steps to reproduce, your browser and
  OS, and (if possible) the sample file that triggers the bug.
- **Feature requests** — open an issue describing the use case before
  writing code.
- **Pull requests** — fixes, documentation, tests and well-scoped features.

## Development Setup

```bash
git clone <repo-url>
cd mubarak-3d
npm install
npm run dev        # site: http://localhost:5173  ·  viewer: /viewer.html
```

Production build and local preview:

```bash
npm run build      # → dist/
npm run preview    # http://localhost:4173
```

Node.js ≥ 20 is required (tested on v26).

## Coding Guidelines

- **Match the existing style.** The codebase uses plain ES modules, no
  framework, and a self-contained CSS token system per page. Keep it that
  way — no new runtime dependencies without prior discussion in an issue.
- **Keep the viewer local-only.** Any change that would send file bytes or
  user data off the device will be rejected. The privacy model is a
  feature, not an accident.
- **Respect the design.** The black-and-gold visual identity is shared
  between the site and the viewer. Don't change colors, typography or
  spacing tokens unless the change is the subject of the PR.
- **Performance matters.** The viewer targets weak GPUs: on-demand
  rendering, capped pixel ratio, no shadows, no post-processing, explicit
  disposal of geometries/materials. Follow the same discipline in new
  code paths.
- **Dispose GPU resources.** Every geometry, material and texture created
  at runtime must be disposed when a model is replaced.

## Testing

Before submitting a PR:

1. `npm run build` succeeds with no warnings you introduced.
2. Test in both `npm run dev` and the production build (`npm run preview`).
3. Exercise the feature you changed in **both** the site (`index.html`)
   and the viewer (`viewer.html`) if applicable.
4. Check the browser console for errors — a clean console is required.
5. If your change affects file loading, test at least one sample from
   `samples/` for each affected format.

## Commits and Pull Requests

- Use clear, imperative commit messages (`fix: keep previous model on
  failed load`, not `fixed stuff`).
- Keep PRs focused: one concern per PR.
- Describe *what* changed and *why*, and note how you tested it.
- By contributing, you agree that your contribution is licensed under the
  MIT License of this project (see [LICENSE](./LICENSE)).

## Licensing Notes

- Your original contributions are accepted under MIT.
- Third-party components keep their own licenses (LGPL-2.1 for
  occt-import-js / OCCT). See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
- Don't copy code from projects with incompatible licenses.

## Questions

Contact: Donmbarak1@gmail.com
