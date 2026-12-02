/**
 * OCCT (Open CASCADE) parse client.
 *
 * STEP / IGES / BREP parsing happens inside a dedicated Web Worker that loads
 * the occt-import-js WebAssembly build from this origin only. The model bytes
 * are transferred to the worker in memory — they never touch the network.
 *
 * The worker file lives in public/occt/ so it can `importScripts` the emscripten
 * glue without a bundler; its URL is resolved against the document base URL,
 * which works in dev and in the built (base: './') output alike.
 */

let worker = null;
let nextId = 1;
const pending = new Map();

function ensureWorker() {
  if (worker) return worker;
  const url = new URL('occt/occt-worker.js', document.baseURI).href;
  worker = new Worker(url);

  worker.onmessage = (ev) => {
    const msg = ev.data;
    const entry = pending.get(msg.id);
    if (!entry) return;
    if (msg.type === 'stage') {
      if (entry.onStage) entry.onStage(msg.stage);
      return;
    }
    pending.delete(msg.id);
    if (msg.type === 'done') entry.resolve(msg.result);
    else entry.reject(new Error(msg.message || 'CAD engine failed.'));
  };

  worker.onerror = (ev) => {
    // Worker-level failure (WASM missing, OOM, importScripts failure).
    const err = new Error(
      ev.message || 'The CAD engine could not start. The WebAssembly file may be missing or blocked.'
    );
    for (const [, entry] of pending) entry.reject(err);
    pending.clear();
    worker.terminate();
    worker = null;
  };

  return worker;
}

/**
 * Parse a CAD buffer with OCCT in the worker.
 * @param {'step'|'iges'|'brep'} format
 * @param {ArrayBuffer} buffer - transferred (detached) on send
 * @param {object} [params] - occt-import-js read parameters (null = defaults, mm units)
 * @param {(stage:'engine'|'parse')=>void} [onStage]
 */
export function parseWithOcct(format, buffer, params = null, onStage = null) {
  return new Promise((resolve, reject) => {
    const w = ensureWorker();
    const id = nextId++;
    pending.set(id, { resolve, reject, onStage });
    w.postMessage({ id, format, buffer, params }, [buffer]);
  });
}

/** Terminate the worker (frees the WASM heap). Called on page unload. */
export function disposeOcctWorker() {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  pending.clear();
}
