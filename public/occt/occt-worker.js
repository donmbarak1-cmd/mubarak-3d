/**
 * MUBARAK Engineering Viewer — OCCT parse worker.
 *
 * Runs entirely on this device: the occt-import-js emscripten glue and the
 * Open CASCADE WebAssembly binary are loaded from this origin's own public/occt
 * folder. No request carries model data — the file bytes arrive via postMessage
 * from the page that read them with the File API.
 *
 * Note: this worker is intentionally NOT bundled by Vite (it lives in public/),
 * so it must stay dependency-free beyond importScripts of its sibling files.
 */
'use strict';

var occtPromise = null;
var glueUrl = new URL('occt-import-js.js', self.location.href).href;
var wasmUrl = new URL('occt-import-js.wasm', self.location.href).href;

function getOcct() {
  if (!occtPromise) {
    importScripts(glueUrl);
    occtPromise = self.occtimportjs({
      locateFile: function () {
        return wasmUrl;
      },
    });
  }
  return occtPromise;
}

self.onmessage = async function (ev) {
  var msg = ev.data;
  try {
    self.postMessage({ id: msg.id, type: 'stage', stage: 'engine' });
    var occt = await getOcct();
    self.postMessage({ id: msg.id, type: 'stage', stage: 'parse' });

    var fn =
      msg.format === 'step' ? occt.ReadStepFile :
      msg.format === 'iges' ? occt.ReadIgesFile :
      msg.format === 'brep' ? occt.ReadBrepFile : null;

    if (!fn) throw new Error('Unsupported OCCT format: ' + msg.format);

    var result = fn.call(occt, new Uint8Array(msg.buffer), msg.params || null);

    // Note: no transfer list here on purpose. Result arrays may be views into
    // the WASM heap — transferring that buffer would detach OCCT's memory.
    // Structured clone copies them safely into the page.
    self.postMessage({ id: msg.id, type: 'done', result: result });
  } catch (err) {
    self.postMessage({
      id: msg.id,
      type: 'error',
      message: String((err && err.message) || err),
    });
  }
};
