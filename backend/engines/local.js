/**
 * Local engine: our own models, served by the Python FastAPI service.
 * Works offline.
 */
const { EngineError } = require("./errors");

const MODEL_URL = process.env.MODEL_URL || "http://localhost:8000";

module.exports = {
  id: "local",
  label: "AgroScan",
  offline: true,
  tasks: ["disease", "crop", "pest", "weed"],

  available() {
    return { ok: true };
  },

  async predict(task, file) {
    const form = new FormData();
    form.append(
      "file",
      new Blob([file.buffer], { type: file.mimetype }),
      file.originalname
    );

    let res;
    try {
      res = await fetch(`${MODEL_URL}/predict/${task}`, { method: "POST", body: form });
    } catch {
      throw new EngineError(502, "Model service unavailable");
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new EngineError(res.status, data.detail || data.error || "Model error");
    }
    return data;
  },
};
