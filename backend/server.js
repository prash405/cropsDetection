const express = require("express");
const cors = require("cors");
const multer = require("multer");

const PORT = process.env.PORT || 5000;
const MODEL_URL = process.env.MODEL_URL || "http://localhost:8000";

const app = express();
app.use(cors());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    cb(null, ["image/jpeg", "image/png"].includes(file.mimetype)),
});

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.post("/api/disease", upload.single("image"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "JPEG or PNG image required" });
  try {
    const form = new FormData();
    form.append(
      "file",
      new Blob([req.file.buffer], { type: req.file.mimetype }),
      req.file.originalname
    );
    const r = await fetch(`${MODEL_URL}/predict/disease`, { method: "POST", body: form });
    const data = await r.json();
    res.status(r.status).json(data);
  } catch {
    res.status(502).json({ error: "Model service unavailable" });
  }
});

app.listen(PORT, () => console.log(`Backend on :${PORT}`));
