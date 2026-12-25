require("dotenv").config(); // loads backend/.env (API keys)
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const engines = require("./engines");

const PORT = process.env.PORT || 5000;

const app = express();
app.use(cors());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    cb(null, ["image/jpeg", "image/png"].includes(file.mimetype)),
});

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

// Which engines exist and which of them can be used right now.
app.get("/api/engines", (_req, res) => res.json({ engines: engines.list() }));

// POST /api/<task>?engine=<id>   (engine defaults to "local")
function analyze(task) {
  return async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "JPEG or PNG image required" });

    const engine = engines.get(req.query.engine);
    if (!engine) return res.status(400).json({ error: "Unknown engine" });
    if (!engine.tasks.includes(task)) {
      return res.status(400).json({ error: `Engine "${engine.id}" does not support ${task}` });
    }
    const { ok, reason } = engine.available();
    if (!ok) return res.status(503).json({ error: reason });

    try {
      const data = await engine.predict(task, req.file);
      res.json({ engine: engine.id, ...data });
    } catch (e) {
      res.status(e.status || 502).json({ error: e.message });
    }
  };
}

for (const task of ["disease", "crop", "pest", "weed"]) {
  app.post(`/api/${task}`, upload.single("image"), analyze(task));
}

app.listen(PORT, () => console.log(`Backend on :${PORT}`));
