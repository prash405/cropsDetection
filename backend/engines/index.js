/**
 * Engine registry.
 *
 * An engine is an object with this shape:
 *   id         unique string, used as ?engine=<id>
 *   label      text shown in the UI dropdown
 *   offline    true if it works without internet
 *   tasks      subset of ["disease", "crop", "pest", "weed"]
 *   available()            -> { ok: boolean, reason?: string }   (e.g. API key missing)
 *   predict(task, file)    -> same JSON shape as the local model:
 *                             { predictions: [{label, confidence}] }  or
 *                             { detections: [{label, confidence, box}] }
 *                             Throws EngineError(status, message) on failure.
 *
 * To add an engine: create backend/engines/<name>.js and add it to ENGINES below.
 */
const local = require("./local");
const gemini = require("./gemini");

const ENGINES = [local, gemini];
const DEFAULT_ENGINE = "local";

function get(id) {
  return ENGINES.find((e) => e.id === (id || DEFAULT_ENGINE));
}

/** Public description of every engine, for GET /api/engines. */
function list() {
  return ENGINES.map((e) => {
    const { ok, reason } = e.available();
    return {
      id: e.id,
      label: e.label,
      offline: e.offline,
      tasks: e.tasks,
      available: ok,
      reason: ok ? undefined : reason,
    };
  });
}

module.exports = { get, list, DEFAULT_ENGINE };
